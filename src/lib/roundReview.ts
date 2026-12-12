import type { RatingChange, Submission } from "../api/codeforces";
import { contestResults, type ProblemResult } from "./contestMode";

/** Your results in the live round only: submissions made as a contestant, timed from the start. */
export function liveResults(subs: Submission[], start: number, duration: number): Map<string, ProblemResult> {
  return contestResults(
    subs.filter((s) => s.author?.participantType === "CONTESTANT"),
    { from: start, to: start + duration },
  );
}

export interface Peers {
  /** How many rated participants started within `spread` of your rating. */
  count: number;
  /** Their median place. */
  medianRank: number;
  /** Share of them you finished above: 0 to 1. */
  beat: number;
}

/** How people who started the round at about your rating did, from its rating changes. */
export function peers(changes: RatingChange[], handle: string, spread = 100): Peers | null {
  const me = changes.find((c) => c.handle.toLowerCase() === handle.toLowerCase());
  if (!me) return null;
  const near = changes.filter((c) => c !== me && Math.abs(c.oldRating - me.oldRating) <= spread);
  if (near.length < 5) return null;
  const ranks = near.map((c) => c.rank).sort((a, b) => a - b);
  return {
    count: near.length,
    medianRank: ranks[Math.floor(ranks.length / 2)],
    beat: near.filter((c) => c.rank > me.rank).length / near.length,
  };
}
