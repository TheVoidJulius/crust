import { problemKey, type Problem, type ProblemStatistics, type Submission } from "../api/codeforces";
import { pickProblems, MIN_LEVEL, type PickedProblem } from "./practice";

export const DRILL_SIZE = 5;

export interface Drill {
  level: number;
  /** Unix seconds. */
  start: number;
  /** Set when you end it early or solve everything. */
  end?: number;
  problems: Array<{ contestId: number; index: string; name: string }>;
}

/** A good drill level: easy for you, 300 below your rating, at least 800. */
export const drillLevel = (rating: number | null | undefined) =>
  Math.max(MIN_LEVEL, Math.round(((rating ?? MIN_LEVEL) - 300) / 100) * 100);

/** Five problems at one level you haven't solved, picked at random from the 40 most solved. */
export function pickDrill(
  problems: Problem[],
  stats: ProblemStatistics[],
  level: number,
  solved: ReadonlySet<string>,
  random: () => number = Math.random,
): PickedProblem[] {
  const pool = pickProblems(problems, stats, { level, solved, limit: 40 }).filter((p) => !p.tags.includes("interactive"));
  const out: PickedProblem[] = [];
  while (out.length < DRILL_SIZE && pool.length) out.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  return out;
}

/** Seconds from the start to each problem's first Accepted, for problems in the drill. */
export function drillSolves(drill: Drill, subs: Submission[]): Map<string, number> {
  const keys = new Set(drill.problems.map((p) => problemKey(p)));
  const end = drill.end ?? Infinity;
  const out = new Map<string, number>();
  for (const s of [...subs].sort((a, b) => (a.creationTimeSeconds ?? 0) - (b.creationTimeSeconds ?? 0))) {
    const k = problemKey(s.problem);
    const at = s.creationTimeSeconds ?? 0;
    if (s.verdict === "OK" && keys.has(k) && !out.has(k) && at >= drill.start && at <= end) out.set(k, at - drill.start);
  }
  return out;
}

// The drill in progress and your best full-drill time per level, kept in this browser.
const DRILL_KEY = "crust.drill";
const bestKey = (level: number) => `crust.drillBest.${level}`;
export function readDrill(): Drill | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRILL_KEY) ?? "null");
    return d && Array.isArray(d.problems) ? (d as Drill) : null;
  } catch {
    return null;
  }
}
export const writeDrill = (d: Drill | null) => (d ? localStorage.setItem(DRILL_KEY, JSON.stringify(d)) : localStorage.removeItem(DRILL_KEY));
export const readBest = (level: number): number | null => Number(localStorage.getItem(bestKey(level))) || null;
/** Saves a time if it beats the best; returns true when it's a new best. */
export function saveBest(level: number, seconds: number): boolean {
  const best = readBest(level);
  if (best != null && best <= seconds) return false;
  localStorage.setItem(bestKey(level), String(seconds));
  return true;
}
