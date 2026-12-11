import { describe, expect, it } from "vitest";
import type { Submission } from "../src/api/codeforces";
import { overallSlip, topicStats, weakTopics } from "../src/lib/topics";

let id = 0;
/** One problem's tries, in order. */
function tries(tags: string[], verdicts: string[]): Submission[] {
  const contestId = ++id;
  return verdicts.map((verdict, i) => ({
    id: id * 100 + i,
    contestId,
    creationTimeSeconds: i,
    problem: { contestId, index: "A", name: "", tags },
    verdict,
  }));
}

describe("topicStats", () => {
  it("counts problems, solves and first-try solves per tag", () => {
    const subs = [
      ...tries(["dp", "greedy"], ["OK"]),
      ...tries(["dp"], ["COMPILATION_ERROR", "WRONG_ANSWER", "OK"]),
      ...tries(["dp", "*special"], ["TIME_LIMIT_EXCEEDED"]),
    ];
    const dp = topicStats(subs).find((t) => t.tag === "dp")!;
    expect(dp).toMatchObject({ tried: 3, solved: 2, firstTry: 1 });
    expect(dp.slip).toBeCloseTo(2 / 3);
    expect(topicStats(subs).map((t) => t.tag).sort()).toEqual(["dp", "greedy"]);
  });

  it("ignores compilation errors before the first real try", () => {
    expect(topicStats(tries(["math"], ["COMPILATION_ERROR", "OK"]))[0].firstTry).toBe(1);
  });
});

describe("weakTopics", () => {
  const subs = [
    ...Array.from({ length: 6 }, () => tries(["dp"], ["WRONG_ANSWER", "OK"])).flat(),
    ...Array.from({ length: 10 }, () => tries(["math"], ["OK"])).flat(),
    ...Array.from({ length: 3 }, () => tries(["graphs"], ["WRONG_ANSWER"])).flat(),
  ];

  it("picks topics you slip on more than usual, with enough problems", () => {
    expect(overallSlip(subs)).toBeCloseTo(9 / 19);
    // graphs is worse, but only 3 problems.
    expect(weakTopics(subs).map((t) => t.tag)).toEqual(["dp"]);
  });

  it("finds nothing when every topic goes about the same", () => {
    expect(weakTopics(Array.from({ length: 8 }, () => tries(["math"], ["OK"])).flat())).toEqual([]);
  });
});
