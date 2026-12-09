import { problemKey, type Submission } from "../api/codeforces";

/** Keys ("1900A") of every problem with at least one accepted submission. */
export function solvedKeys(subs: Submission[]): Set<string> {
  return new Set(subs.filter((s) => s.verdict === "OK").map((s) => problemKey(s.problem)));
}

/** How many distinct rated problems were solved at each difficulty, sorted by difficulty. */
export function solvedByRating(subs: Submission[]): Array<{ rating: number; count: number }> {
  const seen = new Set<string>();
  const counts = new Map<number, number>();
  for (const s of subs) {
    const k = problemKey(s.problem);
    if (s.verdict !== "OK" || seen.has(k) || !s.problem.rating) continue;
    seen.add(k);
    counts.set(s.problem.rating, (counts.get(s.problem.rating) ?? 0) + 1);
  }
  return [...counts].map(([rating, count]) => ({ rating, count })).sort((a, b) => a.rating - b.rating);
}

/** Submission counts per verdict, most common first. */
export function verdictCounts(subs: Submission[]): Array<{ verdict: string; count: number }> {
  const counts = new Map<string, number>();
  for (const s of subs) {
    if (!s.verdict) continue;
    counts.set(s.verdict, (counts.get(s.verdict) ?? 0) + 1);
  }
  return [...counts].map(([verdict, count]) => ({ verdict, count })).sort((a, b) => b.count - a.count);
}

/** The most common verdict that isn't Accepted, if any. */
export function commonestMiss(subs: Submission[]): string | null {
  return verdictCounts(subs).find((v) => v.verdict !== "OK")?.verdict ?? null;
}
