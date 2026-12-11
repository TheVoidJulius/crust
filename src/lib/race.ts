import type { Submission } from "../api/codeforces";

export interface Solve {
  /** Seconds from the start of their contest. */
  at: number;
  /** Rejected tries before it (compilation errors don't count). */
  wrong: number;
}

export interface Rival {
  handle: string;
  /** "live": they took part in the real round; "virtual": a virtual run, as they had no live entry. */
  kind: "live" | "virtual";
  solves: Map<string, Solve>;
}

/**
 * A friend's round, from their submissions to one contest: their live entry if they had one,
 * else their first virtual run. Only solves within the contest's length count.
 */
export function rivalFrom(handle: string, subs: Submission[], duration: number): Rival | null {
  const live = subs.filter((s) => s.author?.participantType === "CONTESTANT");
  let picked = live;
  let kind: Rival["kind"] = "live";
  if (!live.length) {
    const virtual = subs.filter((s) => s.author?.participantType === "VIRTUAL");
    if (!virtual.length) return null;
    const first = Math.min(...virtual.map((s) => s.author?.startTimeSeconds ?? Infinity));
    picked = virtual.filter((s) => (s.author?.startTimeSeconds ?? Infinity) === first);
    kind = "virtual";
  }
  const solves = new Map<string, Solve>();
  const wrong = new Map<string, number>();
  for (const s of [...picked].sort((a, b) => (a.relativeTimeSeconds ?? 0) - (b.relativeTimeSeconds ?? 0))) {
    const at = s.relativeTimeSeconds ?? Infinity;
    const index = s.problem.index;
    if (at > duration || solves.has(index) || !s.verdict || s.verdict === "TESTING") continue;
    if (s.verdict === "OK") solves.set(index, { at, wrong: wrong.get(index) ?? 0 });
    else if (s.verdict !== "COMPILATION_ERROR") wrong.set(index, (wrong.get(index) ?? 0) + 1);
  }
  return { handle, kind, solves };
}

/** What has happened by `elapsed` seconds: the solves so far, keyed by problem. */
export function solvedBy(solves: Map<string, Solve>, elapsed: number): Map<string, Solve> {
  return new Map([...solves].filter(([, s]) => s.at <= elapsed));
}

export interface Tally {
  solved: number;
  /** ICPC-style tie-break: minutes to each solve plus 10 per wrong try. */
  penalty: number;
}

export function tally(solves: Map<string, Solve>): Tally {
  let penalty = 0;
  for (const s of solves.values()) penalty += Math.floor(s.at / 60) + 10 * s.wrong;
  return { solved: solves.size, penalty };
}

/** 1 if you're ahead, -1 if they are, 0 if level: more solved first, then less penalty. */
export function leader(you: Tally, them: Tally): 1 | -1 | 0 {
  if (you.solved !== them.solved) return you.solved > them.solved ? 1 : -1;
  if (you.penalty !== them.penalty) return you.penalty < them.penalty ? 1 : -1;
  return 0;
}

// The friend you're racing in a contest, kept in this browser.
const raceKey = (contestId: number) => `crust.race.${contestId}`;
export const readRace = (contestId: number): string | null => localStorage.getItem(raceKey(contestId));
export function writeRace(contestId: number, handle: string | null): void {
  if (handle) localStorage.setItem(raceKey(contestId), handle);
  else localStorage.removeItem(raceKey(contestId));
}
