import { useSyncExternalStore } from "react";
import { api, CodeforcesError, problemKey, type RatingChange, type Submission, type User } from "../api/codeforces";
import { clampGoal, DEFAULT_GOAL } from "../lib/habits";
import { solvedKeys } from "../lib/stats";
import { read, write } from "./storage";

export interface Profile {
  user: User;
  history: RatingChange[];
  subs: Submission[];
  solved: Set<string>;
}

export interface PracticeFilters {
  /** null means "pick a level from my rating". */
  level: number | null;
  tag: string | null;
  hideSolved: boolean;
}

export interface State {
  profile: Profile | null;
  /** Handle being looked up right now, if any. */
  lookingUp: string | null;
  error: string | null;
  practice: PracticeFilters;
  guideRead: boolean;
  /** New problems to solve each week. */
  weeklyGoal: number;
}

let state: State = {
  profile: null,
  lookingUp: null,
  error: null,
  practice: { level: null, tag: null, hideSolved: true },
  guideRead: read("guideRead") === "1",
  weeklyGoal: read("weeklyGoal") ? clampGoal(Number(read("weeklyGoal"))) : DEFAULT_GOAL,
};

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

function set(patch: Partial<State>): void {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}

export const getState = () => state;

/** Read a slice of app state. The selector must return a value already in state (not a new object). */
export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => select(state));
}

/** Rating of the person using Crust: undefined with no handle, null when unrated. */
export const ratingOf = (s: State): number | null | undefined => (s.profile ? (s.profile.user.rating ?? null) : undefined);

export async function loadHandle(handle: string): Promise<void> {
  handle = handle.trim();
  if (!handle || state.lookingUp) return;
  set({ lookingUp: handle, error: null });
  try {
    const user = await api.userInfo(handle);
    const [history, subs] = await Promise.all([api.userRating(user.handle), api.userStatus(user.handle)]);
    write("handle", user.handle);
    set({
      profile: { user, history, subs, solved: solvedKeys(subs) },
      lookingUp: null,
      practice: { ...state.practice, level: null },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    set({
      lookingUp: null,
      error: /not found/i.test(message)
        ? `There's no Codeforces account called “${handle}”. Check the spelling; handles aren't case-sensitive.`
        : message,
    });
  }
}

/** Loads a real Pupil-level participant from the latest finished Div. 3 round. */
export async function loadSampleHandle(): Promise<string | null> {
  set({ error: null });
  try {
    const contests = await api.contests();
    const div3 = contests
      .filter((c) => c.phase === "FINISHED" && /div\. 3/i.test(c.name))
      .sort((a, b) => (b.startTimeSeconds ?? 0) - (a.startTimeSeconds ?? 0))[0];
    if (!div3) throw new CodeforcesError("Couldn't find a recent Div. 3 round to pick a sample from.");
    const pool = (await api.ratingChanges(div3.id)).filter((c) => c.newRating >= 1150 && c.newRating < 1400);
    if (!pool.length) throw new CodeforcesError("Couldn't find a sample handle right now. Try typing one instead.");
    const pick = pool[Math.floor(Math.random() * pool.length)].handle;
    await loadHandle(pick);
    return pick;
  } catch (err) {
    set({ error: err instanceof Error ? err.message : String(err) });
    return null;
  }
}

export function signOut(): void {
  write("handle", null);
  set({ profile: null, error: null, practice: { ...state.practice, level: null } });
}

export function setPractice(patch: Partial<PracticeFilters>): void {
  set({ practice: { ...state.practice, ...patch } });
}

export function markGuideRead(): void {
  if (state.guideRead) return;
  write("guideRead", "1");
  set({ guideRead: true });
}

export const savedHandle = () => read("handle");

/** Records an Accepted from Crust's own submit, if it was the signed-in account, so streaks and goals update now. */
export function markSolved(handle: string, sub: Submission): void {
  const p = state.profile;
  if (!p || p.user.handle.toLowerCase() !== handle.toLowerCase() || p.subs.some((s) => s.id === sub.id)) return;
  set({
    profile: { ...p, subs: [sub, ...p.subs], solved: new Set([...p.solved, problemKey(sub.problem)]) },
  });
}

export function setWeeklyGoal(goal: number): void {
  const g = clampGoal(goal);
  write("weeklyGoal", String(g));
  set({ weeklyGoal: g });
}
