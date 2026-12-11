import { problemKey, type Contest, type Problem, type ProblemStatistics, type RatingChange, type Submission } from "../api/codeforces";
import type { PickedProblem } from "./practice";

export interface UpsolveProblem extends PickedProblem {
  /** You submitted something but never got Accepted. */
  tried: boolean;
}

export interface UpsolveRound {
  contestId: number;
  name: string;
  /** Unix seconds; 0 when unknown. */
  start: number;
  problems: UpsolveProblem[];
}

/** How far above your rating a problem can be and still be worth upsolving now. */
export const REACH = 300;

/**
 * Problems from rounds you took part in (rated or not) that you haven't solved yet, newest round
 * first. Only problems within reach: up to REACH above your rating, or above 1400 if you're unrated.
 */
export function upsolveRounds(opts: {
  history: RatingChange[];
  subs: Submission[];
  problems: Problem[];
  stats: ProblemStatistics[];
  contests?: Contest[];
  rating: number | null;
  rounds?: number;
}): UpsolveRound[] {
  const { history, subs, problems, stats, contests = [], rating, rounds = 10 } = opts;
  const ceiling = (rating ?? 1400) + REACH;
  const solved = new Set(subs.filter((s) => s.verdict === "OK").map((s) => problemKey(s.problem)));
  const tried = new Set(subs.map((s) => problemKey(s.problem)));

  // When you entered each round: from your rating history, or from submissions you made as a contestant.
  const entered = new Map<number, { name?: string; start: number }>();
  for (const h of history) entered.set(h.contestId, { name: h.contestName, start: h.ratingUpdateTimeSeconds });
  for (const s of subs) {
    if (s.contestId == null || s.author?.participantType !== "CONTESTANT" || entered.has(s.contestId)) continue;
    entered.set(s.contestId, { start: s.author.startTimeSeconds ?? s.creationTimeSeconds ?? 0 });
  }
  const byId = new Map(contests.map((c) => [c.id, c]));
  const solvedCount = new Map(stats.map((s) => [problemKey(s), s.solvedCount]));
  const byContest = new Map<number, Problem[]>();
  for (const p of problems) {
    if (p.contestId == null || !entered.has(p.contestId)) continue;
    byContest.set(p.contestId, [...(byContest.get(p.contestId) ?? []), p]);
  }

  const out: UpsolveRound[] = [];
  for (const [contestId, info] of entered) {
    const left = (byContest.get(contestId) ?? [])
      .filter((p) => !solved.has(problemKey(p)) && (p.rating == null || p.rating <= ceiling))
      .sort((a, b) => a.index.localeCompare(b.index, "en", { numeric: true }))
      .map((p) => ({
        ...p,
        key: problemKey(p),
        solvedCount: solvedCount.get(problemKey(p)) ?? 0,
        tried: tried.has(problemKey(p)),
      }));
    if (!left.length) continue;
    const c = byId.get(contestId);
    out.push({ contestId, name: c?.name ?? info.name ?? `#${contestId}`, start: c?.startTimeSeconds ?? info.start, problems: left });
  }
  return out.sort((a, b) => b.start - a.start).slice(0, rounds);
}

/** The single best problem to upsolve next: one you tried first, then the easiest. */
export function nextUpsolve(rounds: UpsolveRound[]): UpsolveProblem | null {
  const all = rounds.flatMap((r) => r.problems);
  const rank = (p: UpsolveProblem) => (p.tried ? 0 : 10000) + (p.rating ?? 5000);
  return all.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}
