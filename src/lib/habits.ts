import { problemKey, type Submission } from "../api/codeforces";

/**
 * Streaks and the weekly goal, from your Codeforces submissions. Days and weeks are in your own
 * time zone; a week starts on Monday.
 */

export const DEFAULT_GOAL = 5;
export const MIN_GOAL = 1;
export const MAX_GOAL = 50;

const pad = (n: number) => String(n).padStart(2, "0");
/** "2026-12-11" in local time. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Midnight at the start of the Monday of d's week. */
export function weekStart(d: Date): Date {
  return addDays(d, -((d.getDay() + 6) % 7));
}

const when = (s: Submission) => new Date((s.creationTimeSeconds ?? 0) * 1000);

/** How many different problems you got Accepted on, per day. */
export function solvesPerDay(subs: Submission[]): Map<string, number> {
  const seen = new Map<string, Set<string>>();
  for (const s of subs) {
    if (s.verdict !== "OK" || s.creationTimeSeconds == null) continue;
    const day = dayKey(when(s));
    const set = seen.get(day) ?? new Set<string>();
    set.add(problemKey(s.problem));
    seen.set(day, set);
  }
  return new Map([...seen].map(([day, set]) => [day, set.size]));
}

export interface Streak {
  /** Days in a row with a solve, ending today, or yesterday if today has none yet. */
  current: number;
  longest: number;
  /** Already solved something today. */
  today: boolean;
}

export function streak(days: ReadonlyMap<string, number>, now: Date): Streak {
  const today = days.has(dayKey(now));
  let current = 0;
  for (let d = today ? now : addDays(now, -1); days.has(dayKey(d)); d = addDays(d, -1)) current++;

  let longest = 0;
  for (const key of days.keys()) {
    const [y, m, dd] = key.split("-").map(Number);
    const d = new Date(y, m - 1, dd);
    if (days.has(dayKey(addDays(d, -1)))) continue; // only count from the first day of each run
    let run = 0;
    for (let x = d; days.has(dayKey(x)); x = addDays(x, 1)) run++;
    longest = Math.max(longest, run);
  }
  return { current, longest, today };
}

/** When you first solved each problem, in seconds. */
function firstSolves(subs: Submission[]): number[] {
  const first = new Map<string, number>();
  for (const s of subs) {
    if (s.verdict !== "OK" || s.creationTimeSeconds == null) continue;
    const k = problemKey(s.problem);
    const t = first.get(k);
    if (t == null || s.creationTimeSeconds < t) first.set(k, s.creationTimeSeconds);
  }
  return [...first.values()];
}

export interface Week {
  /** Problems solved for the first time this week. */
  solved: number;
  goal: number;
  /** Weeks in a row the goal was met, counting this week only once it's met. */
  weeksInARow: number;
  daysLeft: number;
}

export function weekProgress(subs: Submission[], goal: number, now: Date): Week {
  const firsts = firstSolves(subs);
  const countBetween = (from: Date, to: Date) =>
    firsts.filter((t) => t >= from.getTime() / 1000 && t < to.getTime() / 1000).length;

  const start = weekStart(now);
  const solved = countBetween(start, addDays(start, 7));
  let weeksInARow = solved >= goal ? 1 : 0;
  for (let w = addDays(start, -7); countBetween(w, addDays(w, 7)) >= goal; w = addDays(w, -7)) {
    weeksInARow++;
    if (weeksInARow > 520) break;
  }
  const daysLeft = 7 - ((now.getDay() + 6) % 7);
  return { solved, goal, weeksInARow, daysLeft };
}

export interface CalendarDay {
  key: string;
  date: Date;
  count: number;
  future: boolean;
}

/** The last `weeks` weeks, Monday to Sunday, as columns of seven days, oldest first. */
export function calendar(days: ReadonlyMap<string, number>, now: Date, weeks = 16): CalendarDay[][] {
  const first = addDays(weekStart(now), -7 * (weeks - 1));
  const todayKey = dayKey(now);
  let future = false;
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => {
      const date = addDays(first, w * 7 + i);
      const key = dayKey(date);
      const day = { key, date, count: days.get(key) ?? 0, future };
      if (key === todayKey) future = true;
      return day;
    }),
  );
}

/** How dark a calendar square is: 0 (none) to 3 (four or more). */
export const shade = (count: number) => (count <= 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : 3);

export function clampGoal(n: number): number {
  return Math.min(MAX_GOAL, Math.max(MIN_GOAL, Math.round(n) || DEFAULT_GOAL));
}
