import type { RatingChange, Submission, User } from "./api/codeforces";

export interface Profile {
  user: User;
  history: RatingChange[];
  subs: Submission[];
  solved: Set<string>;
}

export interface State {
  profile: Profile | null;
  /** Practice filters. `level` null means "pick one from my rating". */
  practice: { level: number | null; tag: string | null; hideSolved: boolean };
}

const HANDLE_KEY = "rungs.handle";

export const state: State = {
  profile: null,
  practice: { level: null, tag: null, hideSolved: true },
};

type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribe(fn: Listener): void {
  listeners.add(fn);
}

export function update(change: (s: State) => void): void {
  change(state);
  listeners.forEach((fn) => fn());
}

export const savedHandle = () => localStorage.getItem(HANDLE_KEY);
export const saveHandle = (h: string | null) =>
  h ? localStorage.setItem(HANDLE_KEY, h) : localStorage.removeItem(HANDLE_KEY);

/** Rating of the person using the app: undefined with no handle, null when unrated. */
export function myRating(): number | null | undefined {
  if (!state.profile) return undefined;
  return state.profile.user.rating ?? null;
}

const GUIDE_KEY = "rungs.readGuide";
export const readGuide = () => localStorage.getItem(GUIDE_KEY) === "1";
export const markGuideRead = () => localStorage.setItem(GUIDE_KEY, "1");
