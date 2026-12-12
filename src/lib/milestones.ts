import { problemKey, type RatingChange, type Submission } from "../api/codeforces";
import { solvesPerDay, streak } from "./habits";

export type MilestoneId =
  | "solve1"
  | "solve10"
  | "solve100"
  | "solve500"
  | "round1"
  | "round10"
  | "level1200"
  | "level1600"
  | "level2000"
  | "firstTry10"
  | "upsolve"
  | "streak7"
  | "streak30"
  | "pupil"
  | "specialist"
  | "expert"
  | "cm";

export interface Milestone {
  id: MilestoneId;
  earned: boolean;
  /** Unix seconds when it was earned, when known. */
  at?: number;
}

/** Ranks worth a milestone: reaching their first rating at any point. */
const RANKS: Array<[MilestoneId, number]> = [
  ["pupil", 1200],
  ["specialist", 1400],
  ["expert", 1600],
  ["cm", 1900],
];

/** Every milestone, earned or not, from your submissions and rating history. Nothing is stored. */
export function milestones(subs: Submission[], history: RatingChange[], now: Date): Milestone[] {
  const sorted = [...subs].sort((a, b) => (a.creationTimeSeconds ?? 0) - (b.creationTimeSeconds ?? 0));
  const firstOk = new Map<string, Submission>();
  const triedBefore = new Map<string, number>();
  const triedLive = new Set<string>();
  for (const s of sorted) {
    const k = problemKey(s.problem);
    if (s.author?.participantType === "CONTESTANT" && s.verdict !== "OK") triedLive.add(k);
    if (s.verdict === "OK") {
      if (!firstOk.has(k)) firstOk.set(k, s);
    } else if (s.verdict && s.verdict !== "COMPILATION_ERROR" && !firstOk.has(k)) {
      triedBefore.set(k, (triedBefore.get(k) ?? 0) + 1);
    }
  }
  const solves = [...firstOk.values()];
  const nth = (n: number) => solves[n - 1]?.creationTimeSeconds;
  const firstAtLevel = (r: number) => solves.find((s) => (s.problem.rating ?? 0) >= r)?.creationTimeSeconds;
  const firstTries = solves.filter((s) => !triedBefore.has(problemKey(s.problem)));
  const upsolved = solves.find((s) => triedLive.has(problemKey(s.problem)) && s.author?.participantType !== "CONTESTANT");
  const longest = streak(solvesPerDay(subs), now).longest;
  const reached = (r: number) => history.find((h) => h.newRating >= r)?.ratingUpdateTimeSeconds;

  const list: Array<[MilestoneId, boolean, number | undefined]> = [
    ["solve1", solves.length >= 1, nth(1)],
    ["solve10", solves.length >= 10, nth(10)],
    ["solve100", solves.length >= 100, nth(100)],
    ["solve500", solves.length >= 500, nth(500)],
    ["round1", history.length >= 1, history[0]?.ratingUpdateTimeSeconds],
    ["round10", history.length >= 10, history[9]?.ratingUpdateTimeSeconds],
    ["level1200", firstAtLevel(1200) != null, firstAtLevel(1200)],
    ["level1600", firstAtLevel(1600) != null, firstAtLevel(1600)],
    ["level2000", firstAtLevel(2000) != null, firstAtLevel(2000)],
    ["firstTry10", firstTries.length >= 10, firstTries[9]?.creationTimeSeconds],
    ["upsolve", upsolved != null, upsolved?.creationTimeSeconds],
    ["streak7", longest >= 7, undefined],
    ["streak30", longest >= 30, undefined],
    ...RANKS.map(([id, r]): [MilestoneId, boolean, number | undefined] => [id, reached(r) != null, reached(r)]),
  ];
  return list.map(([id, earned, at]) => ({ id, earned, at: earned ? at : undefined }));
}
