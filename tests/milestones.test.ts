import { describe, expect, it } from "vitest";
import type { RatingChange, Submission } from "../src/api/codeforces";
import { milestones } from "../src/lib/milestones";

let id = 0;
const sub = (contestId: number, verdict: string, at: number, rating = 800, type = "PRACTICE"): Submission => ({
  id: ++id,
  creationTimeSeconds: at,
  problem: { contestId, index: "A", name: "", rating, tags: [] },
  verdict,
  author: { participantType: type as never },
});
const round = (newRating: number, at: number): RatingChange => ({ contestId: 1, contestName: "", handle: "", rank: 1, ratingUpdateTimeSeconds: at, oldRating: 0, newRating });

describe("milestones", () => {
  const subs = [
    sub(1, "WRONG_ANSWER", 10, 1300, "CONTESTANT"),
    sub(1, "OK", 20, 1300), // upsolved after the round, not first try
    ...Array.from({ length: 10 }, (_, i) => sub(10 + i, "OK", 100 + i)),
  ];
  const got = new Map(milestones(subs, [round(1250, 50)], new Date(2026, 0, 1)).map((m) => [m.id, m]));

  it("counts solves and when they happened", () => {
    expect(got.get("solve1")).toEqual({ id: "solve1", earned: true, at: 20 });
    expect(got.get("solve10")?.at).toBe(108);
    expect(got.get("solve100")?.earned).toBe(false);
  });

  it("knows levels, first tries, upsolving and ranks", () => {
    expect(got.get("level1200")?.at).toBe(20);
    expect(got.get("level1600")?.earned).toBe(false);
    expect(got.get("firstTry10")?.at).toBe(109);
    expect(got.get("upsolve")?.at).toBe(20);
    expect(got.get("pupil")).toEqual({ id: "pupil", earned: true, at: 50 });
    expect(got.get("specialist")?.earned).toBe(false);
    expect(got.get("round1")?.earned).toBe(true);
  });

  it("gives an empty account nothing", () => {
    expect(milestones([], [], new Date()).every((m) => !m.earned)).toBe(true);
  });
});
