import { describe, expect, it } from "vitest";
import type { RatingChange, Submission } from "../src/api/codeforces";
import { currentWeek, makePlan, planWeeks, weekLevel } from "../src/lib/plan";

const WEEK = 7 * 86400;

describe("makePlan", () => {
  it("aims for the next rank, or 1200 when unrated", () => {
    expect(makePlan(1150, 8, 0)).toMatchObject({ from: 1150, goal: 1200, weeks: 8 });
    expect(makePlan(1617, 8, 0).goal).toBe(1900);
    expect(makePlan(null, 4, 0)).toMatchObject({ from: 0, goal: 1200 });
  });
});

describe("weekLevel", () => {
  it("rises from just above you to just above the goal", () => {
    const plan = makePlan(1000, 4, 0);
    expect([0, 1, 2, 3].map((i) => weekLevel(plan, i))).toEqual([1100, 1200, 1200, 1300]);
    expect(weekLevel(makePlan(null, 4, 0), 0)).toBe(800);
  });
});

describe("planWeeks", () => {
  const sub = (contestId: number, rating: number, at: number, verdict = "OK"): Submission => ({ id: at, creationTimeSeconds: at, problem: { contestId, index: "A", name: "", rating, tags: [] }, verdict });
  const round = (at: number): RatingChange => ({ contestId: 1, contestName: "", handle: "", rank: 1, ratingUpdateTimeSeconds: at, oldRating: 0, newRating: 0 });

  it("counts new problems at the week's level, and rated rounds, per week", () => {
    const plan = { start: 1000, weeks: 2, from: 1000, goal: 1200 };
    const subs = [sub(1, 1100, 500), sub(1, 1100, 2000), sub(2, 1200, 2000), sub(3, 900, 2000), sub(4, 1300, 3000, "WRONG_ANSWER"), sub(5, 1400, 1000 + WEEK + 5)];
    const weeks = planWeeks(plan, subs, [round(1500), round(1000 + WEEK + 1)]);
    // Week 1 (level 1100): 2A counts; 1A was solved before the plan; 3A is too easy.
    expect(weeks.map((w) => [w.level, w.solved, w.rounds])).toEqual([
      [1100, 1, 1],
      [1300, 1, 1],
    ]);
  });

  it("knows which week it is", () => {
    const plan = { start: 1000, weeks: 4, from: 0, goal: 1200 };
    expect(currentWeek(plan, 999)).toBe(-1);
    expect(currentWeek(plan, 1000 + WEEK)).toBe(1);
    expect(currentWeek(plan, 1000 + 10 * WEEK)).toBe(4);
  });
});
