// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import type { Problem, ProblemStatistics, Submission } from "../src/api/codeforces";
import { drillLevel, drillSolves, pickDrill, readBest, saveBest, type Drill } from "../src/lib/drill";

describe("drillLevel", () => {
  it("is 300 below your rating, rounded, never under 800", () => {
    expect(drillLevel(1617)).toBe(1300);
    expect(drillLevel(900)).toBe(800);
    expect(drillLevel(null)).toBe(800);
  });
});

describe("pickDrill", () => {
  const problems: Problem[] = Array.from({ length: 50 }, (_, i) => ({ contestId: i + 1, index: "A", name: `P${i}`, rating: 800, tags: i === 0 ? ["interactive"] : [] }));
  const stats: ProblemStatistics[] = problems.map((p, i) => ({ contestId: p.contestId, index: "A", solvedCount: 1000 - i }));

  it("picks five different unsolved problems from the popular ones", () => {
    const picked = pickDrill(problems, stats, 800, new Set(["2A"]), () => 0);
    expect(picked.map((p) => p.key)).toEqual(["3A", "4A", "5A", "6A", "7A"]);
  });
});

describe("drillSolves", () => {
  const drill: Drill = { level: 800, start: 1000, problems: [{ contestId: 1, index: "A", name: "" }, { contestId: 2, index: "A", name: "" }] };
  const sub = (contestId: number, verdict: string, at: number): Submission => ({ id: at, creationTimeSeconds: at, problem: { contestId, index: "A", name: "", tags: [] }, verdict });

  it("times the first Accepted of each drill problem after the start", () => {
    const solves = drillSolves(drill, [sub(1, "OK", 900), sub(1, "WRONG_ANSWER", 1100), sub(1, "OK", 1300), sub(1, "OK", 1400), sub(3, "OK", 1200)]);
    expect([...solves]).toEqual([["1A", 300]]);
  });
});

describe("best times", () => {
  beforeEach(() => localStorage.clear());
  it("keeps only the fastest", () => {
    expect(saveBest(800, 600)).toBe(true);
    expect(saveBest(800, 700)).toBe(false);
    expect(saveBest(800, 500)).toBe(true);
    expect(readBest(800)).toBe(500);
    expect(readBest(900)).toBeNull();
  });
});
