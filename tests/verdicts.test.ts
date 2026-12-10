import { describe, expect, it } from "vitest";
import type { Submission } from "../src/api/codeforces";
import { describeVerdict, findSubmission } from "../src/lib/verdicts";

const sub = (patch: Partial<Submission>): Submission => ({
  id: 1,
  problem: { contestId: 4, index: "A", name: "Watermelon", tags: [] },
  creationTimeSeconds: 1000,
  ...patch,
});

describe("verdicts", () => {
  it("says what's happening while judging", () => {
    expect(describeVerdict(sub({}))).toEqual({ text: "In queue…", tone: "plain", final: false });
    expect(describeVerdict(sub({ verdict: "TESTING", passedTestCount: 4 })).text).toBe("Running on test 5…");
  });

  it("names final verdicts, with the test where it matters", () => {
    expect(describeVerdict(sub({ verdict: "OK" }))).toEqual({ text: "Accepted", tone: "good", final: true });
    expect(describeVerdict(sub({ verdict: "WRONG_ANSWER", passedTestCount: 2 })).text).toBe("Wrong answer on test 3");
    expect(describeVerdict(sub({ verdict: "TIME_LIMIT_EXCEEDED", passedTestCount: 9 })).text).toBe(
      "Time limit exceeded on test 10",
    );
    expect(describeVerdict(sub({ verdict: "COMPILATION_ERROR" })).text).toBe("Compilation error");
    expect(describeVerdict(sub({ verdict: "SOMETHING_NEW" })).text).toBe("something new");
  });

  it("finds the submission just made", () => {
    const subs = [
      sub({ id: 5, creationTimeSeconds: 2000 }),
      sub({ id: 7, creationTimeSeconds: 2001, problem: { contestId: 71, index: "A", name: "x", tags: [] } }),
      sub({ id: 3, creationTimeSeconds: 500 }),
    ];
    expect(findSubmission(subs, 4, "A", 2000)?.id).toBe(5);
    expect(findSubmission(subs, 4, "A", 3000)).toBeUndefined();
  });
});
