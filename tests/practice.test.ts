import { describe, expect, it } from "vitest";
import type { Problem, ProblemStatistics } from "../src/api/codeforces";
import { pickProblems, targetLevel, visibleTags } from "../src/lib/practice";

describe("targetLevel", () => {
  it.each([
    [undefined, 800],
    [null, 800],
    [0, 800],
    [1198, 1300],
    [1534, 1600],
    [4000, 3500],
  ])("rating %s practises at %i", (rating, level) => {
    expect(targetLevel(rating)).toBe(level);
  });
});

describe("pickProblems", () => {
  const problems: Problem[] = [
    { contestId: 4, index: "A", name: "Watermelon", rating: 800, tags: ["math", "brute force"] },
    { contestId: 71, index: "A", name: "Way Too Long Words", rating: 800, tags: ["strings"] },
    { contestId: 1, index: "A", name: "Theatre Square", rating: 1000, tags: ["math"] },
    { contestId: 9, index: "Z", name: "Special", rating: 800, tags: ["*special"] },
  ];
  const stats: ProblemStatistics[] = [
    { contestId: 4, index: "A", solvedCount: 300 },
    { contestId: 71, index: "A", solvedCount: 500 },
    { contestId: 1, index: "A", solvedCount: 200 },
  ];

  it("keeps one level, most-solved first", () => {
    expect(pickProblems(problems, stats, { level: 800 }).map((p) => p.key)).toEqual(["71A", "4A"]);
  });
  it("filters by tag", () => {
    expect(pickProblems(problems, stats, { level: 800, tag: "math" }).map((p) => p.key)).toEqual(["4A"]);
  });
  it("hides solved problems", () => {
    expect(pickProblems(problems, stats, { level: 800, solved: new Set(["71A"]) }).map((p) => p.key)).toEqual(["4A"]);
  });
  it("skips special problems", () => {
    expect(pickProblems(problems, stats, { level: 800 }).some((p) => p.key === "9Z")).toBe(false);
  });
  it("respects the limit", () => {
    expect(pickProblems(problems, stats, { level: 800, limit: 1 })).toHaveLength(1);
  });
});

describe("visibleTags", () => {
  it("drops internal tags and keeps three", () => {
    expect(visibleTags(["*special", "a", "b", "c", "d"])).toEqual(["a", "b", "c"]);
  });
});
