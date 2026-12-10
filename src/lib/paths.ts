import { problemKey, type Problem, type ProblemStatistics } from "../api/codeforces";
import type { PathDef } from "../data/paths";
import type { PickedProblem } from "./practice";

export const PATH_LENGTH = 10;

/** The rating of each step: evenly from `from` to `to`, rounded to Codeforces' 100s. */
export function stepLevels(from: number, to: number, length = PATH_LENGTH): number[] {
  return Array.from({ length }, (_, i) => Math.round((from + ((to - from) * i) / (length - 1)) / 100) * 100);
}

/**
 * Picks a path's problems. For each step, the most-solved problem at that rating where the topic is
 * central (three tags or fewer, when there's one). Popular problems tend to have clear statements and
 * fair tests. A problem appears only once.
 */
export function buildPath(problems: Problem[], stats: ProblemStatistics[], def: PathDef): PickedProblem[] {
  const solvedCount = new Map(stats.map((s) => [problemKey(s), s.solvedCount]));
  const pool = problems
    .filter(
      (p) =>
        p.contestId != null &&
        p.rating != null &&
        p.tags.includes(def.tag) &&
        !p.tags.includes("*special") &&
        (def.tag === "interactive" || !p.tags.includes("interactive")),
    )
    .map((p) => ({ ...p, key: problemKey(p), solvedCount: solvedCount.get(problemKey(p)) ?? 0 }))
    .sort((a, b) => b.solvedCount - a.solvedCount);

  const used = new Set<string>();
  const steps: PickedProblem[] = [];
  for (const level of stepLevels(def.from, def.to)) {
    const at = pool.filter((p) => p.rating === level && !used.has(p.key));
    const pick = at.find((p) => p.tags.filter((t) => !t.startsWith("*")).length <= 3) ?? at[0];
    if (!pick) continue;
    used.add(pick.key);
    steps.push(pick);
  }
  return steps;
}

export interface PathProgress {
  done: number;
  total: number;
  /** The first problem not solved yet, or null when the path is finished. */
  next: PickedProblem | null;
}

export function pathProgress(steps: PickedProblem[], solved: ReadonlySet<string>): PathProgress {
  return {
    done: steps.filter((p) => solved.has(p.key)).length,
    total: steps.length,
    next: steps.find((p) => !solved.has(p.key)) ?? null,
  };
}
