import { problemKey, type Problem, type RatingChange, type Submission } from "../api/codeforces";

/** Comparing two Codeforces accounts: "a" is you (or the first handle), "b" the other one. */

export interface SharedRound {
  contestId: number;
  contestName: string;
  time: number;
  rankA: number;
  rankB: number;
  deltaA: number;
  deltaB: number;
}

export interface HeadToHead {
  rounds: SharedRound[];
  /** Rounds where a placed higher, b placed higher, or they tied. */
  a: number;
  b: number;
  ties: number;
}

/** Rated rounds both took part in, newest first, and who placed higher in each. */
export function headToHead(historyA: RatingChange[], historyB: RatingChange[]): HeadToHead {
  const byContest = new Map(historyB.map((h) => [h.contestId, h]));
  const rounds: SharedRound[] = [];
  for (const x of historyA) {
    const y = byContest.get(x.contestId);
    if (!y) continue;
    rounds.push({
      contestId: x.contestId,
      contestName: x.contestName,
      time: x.ratingUpdateTimeSeconds,
      rankA: x.rank,
      rankB: y.rank,
      deltaA: x.newRating - x.oldRating,
      deltaB: y.newRating - y.oldRating,
    });
  }
  rounds.sort((p, q) => q.time - p.time);
  return {
    rounds,
    a: rounds.filter((r) => r.rankA < r.rankB).length,
    b: rounds.filter((r) => r.rankB < r.rankA).length,
    ties: rounds.filter((r) => r.rankA === r.rankB).length,
  };
}

export interface SolvedSplit {
  both: number;
  onlyA: number;
  onlyB: number;
}

export function solvedSplit(a: ReadonlySet<string>, b: ReadonlySet<string>): SolvedSplit {
  let both = 0;
  for (const k of a) if (b.has(k)) both++;
  return { both, onlyA: a.size - both, onlyB: b.size - both };
}

/** Each solved problem once, with its details. */
export function solvedProblems(subs: Submission[]): Map<string, Problem> {
  const out = new Map<string, Problem>();
  for (const s of subs) {
    if (s.verdict !== "OK" || s.problem.contestId == null) continue;
    const k = problemKey(s.problem);
    if (!out.has(k)) out.set(k, s.problem);
  }
  return out;
}

/**
 * Problems b solved that a hasn't, around a's level: from a bit below a's rating to a bit above,
 * easiest first, at most two per difficulty so the list climbs. With no rating, the easiest ones.
 */
export function theySolvedYouHavent(
  subsB: Submission[],
  solvedA: ReadonlySet<string>,
  ratingA: number | null,
  limit = 10,
): Problem[] {
  const lo = ratingA == null ? 0 : ratingA - 200;
  const hi = ratingA == null ? Infinity : ratingA + 300;
  const all = [...solvedProblems(subsB).entries()]
    .filter(([k, p]) => !solvedA.has(k) && p.rating != null && p.rating >= lo && p.rating <= hi)
    .map(([, p]) => p)
    .sort((p, q) => p.rating! - q.rating! || (q.contestId ?? 0) - (p.contestId ?? 0));
  const perLevel = new Map<number, number>();
  const spread = all.filter((p) => {
    const n = perLevel.get(p.rating!) ?? 0;
    perLevel.set(p.rating!, n + 1);
    return n < 2;
  });
  // Too few levels to fill the list two at a time: top it up with the rest, easiest first.
  const rest = all.filter((p) => !spread.includes(p));
  return [...spread, ...rest].slice(0, limit).sort((p, q) => p.rating! - q.rating!);
}

/** Problems solved per topic for both accounts, for the given topics. */
export function topicCounts(
  subsA: Submission[],
  subsB: Submission[],
  topics: readonly string[],
): Array<{ topic: string; a: number; b: number }> {
  const count = (subs: Submission[]) => {
    const m = new Map<string, number>();
    for (const p of solvedProblems(subs).values()) for (const t of p.tags) m.set(t, (m.get(t) ?? 0) + 1);
    return m;
  };
  const ca = count(subsA);
  const cb = count(subsB);
  return topics.map((topic) => ({ topic, a: ca.get(topic) ?? 0, b: cb.get(topic) ?? 0 }));
}

/** Reads a handle from what someone typed: a handle, or a codeforces.com/profile link. */
export function parseHandle(text: string): string | null {
  const t = text.trim();
  const m = t.match(/codeforces\.com\/profile\/([\w.-]+)/i);
  const h = m ? m[1] : t;
  return /^[\w.-]{3,24}$/.test(h) ? h : null;
}
