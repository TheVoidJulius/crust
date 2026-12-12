import { problemKey, type RatingChange, type Submission } from "../api/codeforces";
import { nextBand } from "../data/bands";
import { MAX_LEVEL, MIN_LEVEL } from "./practice";

const WEEK = 7 * 86400;
export const PLAN_LENGTHS = [4, 8, 12];
/** New problems to solve each week, at or above the week's level. */
export const PER_WEEK = 6;

export interface Plan {
  /** Unix seconds when week 1 starts. */
  start: number;
  weeks: number;
  /** Rating you started from, and the rating you're aiming for. */
  from: number;
  goal: number;
}

export interface PlanWeek {
  index: number;
  start: number;
  /** Practise at this rating or above. */
  level: number;
  solved: number;
  rounds: number;
}

const round100 = (n: number) => Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.round(n / 100) * 100));

/** A plan to reach the next rank: aim for its first rating, or 200 more at the top. */
export function makePlan(rating: number | null, weeks: number, now: number): Plan {
  const from = rating ?? 0;
  const goal = rating == null ? 1200 : (nextBand(rating)?.min ?? rating + 200);
  return { start: now, weeks, from, goal };
}

/** The level for each week: from a bit above where you are to a bit above the goal. */
export function weekLevel(plan: Plan, index: number): number {
  const low = Math.max(plan.from, 700) + 100;
  const high = plan.goal + 100;
  return round100(low + ((high - low) * index) / Math.max(1, plan.weeks - 1));
}

/** Each week of the plan with what you've done in it: problems at the level, and rated rounds. */
export function planWeeks(plan: Plan, subs: Submission[], history: RatingChange[]): PlanWeek[] {
  const weeks: PlanWeek[] = [];
  const seen = new Set<string>();
  // Problems solved before the plan don't count again.
  for (const s of subs) if (s.verdict === "OK" && (s.creationTimeSeconds ?? 0) < plan.start) seen.add(problemKey(s.problem));
  const ok = subs.filter((s) => s.verdict === "OK").sort((a, b) => (a.creationTimeSeconds ?? 0) - (b.creationTimeSeconds ?? 0));
  for (let i = 0; i < plan.weeks; i++) {
    const start = plan.start + i * WEEK;
    const end = start + WEEK;
    const level = weekLevel(plan, i);
    let solved = 0;
    for (const s of ok) {
      const at = s.creationTimeSeconds ?? 0;
      const k = problemKey(s.problem);
      if (at < start || at >= end || seen.has(k)) continue;
      seen.add(k);
      if ((s.problem.rating ?? 0) >= level) solved++;
    }
    const rounds = history.filter((h) => h.ratingUpdateTimeSeconds >= start && h.ratingUpdateTimeSeconds < end).length;
    weeks.push({ index: i, start, level, solved, rounds });
  }
  return weeks;
}

/** Which week `now` falls in: -1 before the plan, `weeks` after it. */
export const currentWeek = (plan: Plan, now: number) => (now < plan.start ? -1 : Math.min(plan.weeks, Math.floor((now - plan.start) / WEEK)));

const PLAN_KEY = "crust.plan";
export function readPlan(): Plan | null {
  try {
    const p = JSON.parse(localStorage.getItem(PLAN_KEY) ?? "null");
    return p && typeof p.start === "number" && typeof p.weeks === "number" ? (p as Plan) : null;
  } catch {
    return null;
  }
}
export const writePlan = (p: Plan | null) => (p ? localStorage.setItem(PLAN_KEY, JSON.stringify(p)) : localStorage.removeItem(PLAN_KEY));
