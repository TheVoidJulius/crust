import { describe, expect, it } from "vitest";
import type { RatingChange, Submission } from "../src/api/codeforces";
import {
  headToHead,
  parseHandle,
  solvedProblems,
  solvedSplit,
  theySolvedYouHavent,
  topicCounts,
} from "../src/lib/compareHandles";

const change = (contestId: number, rank: number, oldRating: number, newRating: number): RatingChange => ({
  contestId,
  contestName: `Round ${contestId}`,
  handle: "x",
  rank,
  ratingUpdateTimeSeconds: contestId * 1000,
  oldRating,
  newRating,
});

let id = 1;
const ok = (contestId: number, index: string, rating?: number, tags: string[] = []): Submission => ({
  id: id++,
  problem: { contestId, index, name: `${contestId}${index}`, rating, tags },
  verdict: "OK",
});

describe("headToHead", () => {
  it("finds shared rounds, newest first, and who placed higher", () => {
    const a = [change(1, 100, 1200, 1250), change(2, 500, 1250, 1200), change(3, 300, 1200, 1210), change(5, 7, 0, 0)];
    const b = [change(1, 200, 1300, 1290), change(3, 300, 1290, 1300), change(4, 1, 0, 0), change(2, 50, 1290, 1350)];
    const h = headToHead(a, b);
    expect(h.rounds.map((r) => r.contestId)).toEqual([3, 2, 1]);
    expect(h).toMatchObject({ a: 1, b: 1, ties: 1 });
    expect(h.rounds[2]).toMatchObject({ rankA: 100, rankB: 200, deltaA: 50, deltaB: -10 });
  });
});

describe("solved problems", () => {
  it("splits solved sets", () => {
    expect(solvedSplit(new Set(["1A", "2B", "3C"]), new Set(["2B", "4D"]))).toEqual({ both: 1, onlyA: 2, onlyB: 1 });
  });
  it("lists each solved problem once", () => {
    const subs = [ok(1, "A"), ok(1, "A"), { ...ok(2, "B"), verdict: "WRONG_ANSWER" }];
    expect([...solvedProblems(subs).keys()]).toEqual(["1A"]);
  });
  it("suggests what they solved near your level, easiest first", () => {
    const b = [ok(1, "A", 800), ok(2, "A", 1100), ok(3, "A", 1300), ok(4, "A", 1700), ok(5, "A", 1250), ok(6, "A")];
    const picks = theySolvedYouHavent(b, new Set(["5A"]), 1200);
    expect(picks.map((p) => p.contestId)).toEqual([2, 3]);
    expect(theySolvedYouHavent(b, new Set(), null, 2).map((p) => p.rating)).toEqual([800, 1100]);
  });
  it("spreads suggestions across levels, two per level", () => {
    const b = [1000, 1000, 1000, 1000, 1100, 1100, 1100, 1200].map((r, i) => ok(100 + i, "A", r));
    expect(theySolvedYouHavent(b, new Set(), 1000, 5).map((p) => p.rating)).toEqual([1000, 1000, 1100, 1100, 1200]);
    // With room to spare, the rest fill in, easiest first.
    expect(theySolvedYouHavent(b, new Set(), 1000, 7).map((p) => p.rating)).toEqual([1000, 1000, 1000, 1000, 1100, 1100, 1200]);
  });
  it("counts topics for both", () => {
    const a = [ok(1, "A", 800, ["greedy", "math"]), ok(2, "A", 800, ["greedy"])];
    const b = [ok(3, "A", 800, ["math"])];
    expect(topicCounts(a, b, ["greedy", "math", "dp"])).toEqual([
      { topic: "greedy", a: 2, b: 0 },
      { topic: "math", a: 1, b: 1 },
      { topic: "dp", a: 0, b: 0 },
    ]);
  });
});

describe("parseHandle", () => {
  it("reads handles and profile links", () => {
    expect(parseHandle(" tourist ")).toBe("tourist");
    expect(parseHandle("https://codeforces.com/profile/Um_nik")).toBe("Um_nik");
    expect(parseHandle("a b")).toBeNull();
    expect(parseHandle("x")).toBeNull();
  });
});
