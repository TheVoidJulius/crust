import { problemKey, type Problem, type ProblemStatistics } from "../api/codeforces";

export const MIN_LEVEL = 800;
export const MAX_LEVEL = 3500;
export const LEVELS = Array.from({ length: (MAX_LEVEL - MIN_LEVEL) / 100 + 1 }, (_, i) => MIN_LEVEL + i * 100);

/** A good practice difficulty: about 100 above your rating, rounded to a Codeforces level. */
export function targetLevel(rating: number | null | undefined): number {
  if (rating == null) return MIN_LEVEL;
  return Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.round((rating + 100) / 100) * 100));
}

export interface PickOptions {
  level: number;
  tag?: string | null;
  solved?: ReadonlySet<string>;
  limit?: number;
}

export interface PickedProblem extends Problem {
  key: string;
  solvedCount: number;
}

/**
 * Problems at one level, most-solved first. Popular problems tend to have clear
 * statements and fair tests, which is what a newcomer needs.
 */
export function pickProblems(
  problems: Problem[],
  stats: ProblemStatistics[],
  { level, tag = null, solved = new Set(), limit = 24 }: PickOptions,
): PickedProblem[] {
  const solvedCount = new Map(stats.map((s) => [problemKey(s), s.solvedCount]));
  return problems
    .filter((p) => p.rating === level && !p.tags.includes("*special"))
    .filter((p) => !tag || p.tags.includes(tag))
    .map((p) => ({ ...p, key: problemKey(p), solvedCount: solvedCount.get(problemKey(p)) ?? 0 }))
    .filter((p) => !solved.has(p.key))
    .sort((a, b) => b.solvedCount - a.solvedCount)
    .slice(0, limit);
}

/** Tags worth showing on a card: no internal "*" tags, at most three. */
export function visibleTags(tags: string[]): string[] {
  return tags.filter((t) => !t.startsWith("*")).slice(0, 3);
}
