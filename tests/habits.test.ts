import { describe, expect, it } from "vitest";
import type { Submission } from "../src/api/codeforces";
import { calendar, clampGoal, dayKey, shade, solvesPerDay, streak, weekProgress, weekStart } from "../src/lib/habits";

let id = 1;
/** A submission at a local date and hour. */
function sub(index: string, y: number, m: number, d: number, verdict = "OK", hour = 12): Submission {
  return {
    id: id++,
    creationTimeSeconds: new Date(y, m - 1, d, hour).getTime() / 1000,
    problem: { contestId: 1, index, name: index, tags: [] },
    verdict,
  };
}

// Thursday 10 December 2026, evening.
const now = new Date(2026, 11, 10, 20);

describe("dates", () => {
  it("keys days and finds the Monday", () => {
    expect(dayKey(now)).toBe("2026-12-10");
    expect(dayKey(weekStart(now))).toBe("2026-12-07");
    expect(dayKey(weekStart(new Date(2026, 11, 13)))).toBe("2026-12-07"); // Sunday
    expect(dayKey(weekStart(new Date(2026, 11, 14)))).toBe("2026-12-14"); // Monday
  });
});

describe("solvesPerDay", () => {
  it("counts different problems accepted each day", () => {
    const days = solvesPerDay([
      sub("A", 2026, 12, 10),
      sub("A", 2026, 12, 10),
      sub("B", 2026, 12, 10),
      sub("C", 2026, 12, 10, "WRONG_ANSWER"),
      sub("D", 2026, 12, 9),
    ]);
    expect(Object.fromEntries(days)).toEqual({ "2026-12-10": 2, "2026-12-09": 1 });
  });
});

describe("streak", () => {
  const days = (keys: string[]) => new Map(keys.map((k) => [k, 1]));

  it("counts back from today", () => {
    expect(streak(days(["2026-12-10", "2026-12-09", "2026-12-08", "2026-12-06"]), now)).toEqual({
      current: 3,
      longest: 3,
      today: true,
    });
  });
  it("stays alive until today ends", () => {
    expect(streak(days(["2026-12-09", "2026-12-08"]), now)).toEqual({ current: 2, longest: 2, today: false });
  });
  it("breaks after a missed day, but remembers the longest", () => {
    expect(streak(days(["2026-12-08", "2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04"]), now)).toEqual({
      current: 0,
      longest: 4,
      today: false,
    });
  });
  it("runs across a month end", () => {
    expect(streak(days(["2026-12-01", "2026-11-30"]), new Date(2026, 11, 1)).current).toBe(2);
  });
});

describe("weekProgress", () => {
  it("counts only first-ever solves this week, and weeks in a row", () => {
    const subs = [
      sub("A", 2026, 12, 8),
      sub("B", 2026, 12, 9),
      sub("C", 2026, 12, 1), // solved last week...
      sub("C", 2026, 12, 9), // ...so solving it again doesn't count
      sub("D", 2026, 12, 2),
      sub("E", 2026, 11, 24),
      sub("F", 2026, 11, 25),
    ];
    expect(weekProgress(subs, 2, now)).toEqual({ solved: 2, goal: 2, weeksInARow: 3, daysLeft: 4 });
    expect(weekProgress(subs, 3, now)).toEqual({ solved: 2, goal: 3, weeksInARow: 0, daysLeft: 4 });
  });
  it("keeps last week's run alive while this week is still going", () => {
    const subs = [sub("A", 2026, 12, 1), sub("B", 2026, 12, 2)];
    expect(weekProgress(subs, 2, now).weeksInARow).toBe(1);
  });
});

describe("calendar", () => {
  it("lays out whole weeks ending with this one", () => {
    const cal = calendar(new Map([["2026-12-09", 2]]), now, 2);
    expect(cal.map((w) => dayKey(w[0].date))).toEqual(["2026-11-30", "2026-12-07"]);
    const week = cal[1];
    expect(week.find((d) => d.key === "2026-12-09")?.count).toBe(2);
    expect(week.map((d) => d.future)).toEqual([false, false, false, false, true, true, true]);
  });
  it("shades by count", () => {
    expect([0, 1, 2, 3, 4, 9].map(shade)).toEqual([0, 1, 2, 2, 3, 3]);
  });
  it("keeps goals in range", () => {
    expect([0, 3, 7.4, 99, NaN].map(clampGoal)).toEqual([5, 3, 7, 50, 5]);
  });
});
