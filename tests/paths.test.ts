import { describe, expect, it } from "vitest";
import type { Problem, ProblemStatistics } from "../src/api/codeforces";
import { PATHS } from "../src/data/paths";
import { TAG_HELP } from "../src/data/tags";
import { buildPath, pathProgress, stepLevels } from "../src/lib/paths";

const def = { id: "greedy", tag: "greedy", title: "Greedy", from: 800, to: 1000, intro: "" };

let id = 1;
function problem(rating: number, solved: number, tags: string[] = ["greedy"]): [Problem, ProblemStatistics] {
  const contestId = id++;
  return [
    { contestId, index: "A", name: `P${contestId}`, rating, tags },
    { contestId, index: "A", solvedCount: solved },
  ];
}

function build(rows: Array<[Problem, ProblemStatistics]>, d = def) {
  return buildPath(
    rows.map((r) => r[0]),
    rows.map((r) => r[1]),
    d,
  );
}

describe("stepLevels", () => {
  it("climbs evenly in steps of 100", () => {
    expect(stepLevels(800, 1400)).toEqual([800, 900, 900, 1000, 1100, 1100, 1200, 1300, 1300, 1400]);
    expect(stepLevels(800, 800, 3)).toEqual([800, 800, 800]);
  });
});

describe("buildPath", () => {
  it("picks the most-solved problem at each level, never twice", () => {
    const rows = [problem(800, 50), problem(800, 90), problem(900, 10), problem(1000, 5), problem(1000, 70)];
    const steps = build(rows, { ...def, from: 800, to: 1000 });
    // Levels: 800, 800, 800, 800, 900, 900, 900, 1000, 1000, 1000: two problems at 800 exist, then it runs out.
    expect(steps.map((p) => p.solvedCount)).toEqual([90, 50, 10, 70, 5]);
  });

  it("prefers problems where the topic is central", () => {
    const busy = problem(800, 999, ["greedy", "math", "dp", "strings"]);
    const focused = problem(800, 10, ["greedy", "*special-free"]);
    const steps = build([busy, focused], { ...def, from: 800, to: 800 });
    expect(steps[0].solvedCount).toBe(10);
    expect(steps[1].solvedCount).toBe(999); // still used once the focused ones run out
  });

  it("skips other topics, special and interactive problems", () => {
    const rows = [
      problem(800, 5, ["math"]),
      problem(800, 5, ["greedy", "*special"]),
      problem(800, 5, ["greedy", "interactive"]),
    ];
    expect(build(rows)).toEqual([]);
  });
});

describe("pathProgress", () => {
  it("counts solved problems and finds the next one", () => {
    const steps = build([problem(800, 3), problem(800, 2), problem(800, 1)], { ...def, from: 800, to: 800 });
    const solved = new Set([steps[0].key, steps[2].key]);
    expect(pathProgress(steps, solved)).toEqual({ done: 2, total: 3, next: steps[1] });
    expect(pathProgress(steps, new Set(steps.map((s) => s.key))).next).toBeNull();
  });
});

describe("PATHS", () => {
  it("have unique ids, a known topic, and a sensible range", () => {
    expect(new Set(PATHS.map((p) => p.id)).size).toBe(PATHS.length);
    for (const p of PATHS) {
      expect(TAG_HELP[p.tag], p.tag).toBeTruthy();
      expect(p.from).toBeLessThanOrEqual(p.to);
      expect(p.from % 100 + p.to % 100).toBe(0);
    }
  });
});
