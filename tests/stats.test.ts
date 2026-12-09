import { describe, expect, it } from "vitest";
import type { Submission } from "../src/api/codeforces";
import { plural } from "../src/lib/format";
import { commonestMiss, solvedByRating, solvedKeys, verdictCounts } from "../src/lib/stats";
import { verdictName } from "../src/data/verdicts";

const sub = (id: number, contestId: number, index: string, rating: number | undefined, verdict: string): Submission => ({
  id,
  verdict,
  problem: { contestId, index, name: "", rating, tags: [] },
});

const subs = [
  sub(1, 4, "A", 800, "WRONG_ANSWER"),
  sub(2, 4, "A", 800, "OK"),
  sub(3, 4, "A", 800, "OK"), // solved twice: counts once
  sub(4, 71, "A", 800, "OK"),
  sub(5, 1, "A", 1000, "TIME_LIMIT_EXCEEDED"),
  sub(6, 1, "A", 1000, "WRONG_ANSWER"),
  sub(7, 2, "B", undefined, "OK"), // unrated problem
];

describe("stats", () => {
  it("finds solved problems", () => {
    expect([...solvedKeys(subs)].sort()).toEqual(["2B", "4A", "71A"]);
  });
  it("counts distinct rated solves per difficulty", () => {
    expect(solvedByRating(subs)).toEqual([{ rating: 800, count: 2 }]);
  });
  it("counts verdicts, most common first", () => {
    expect(verdictCounts(subs)[0]).toEqual({ verdict: "OK", count: 4 });
  });
  it("finds the commonest miss", () => {
    expect(commonestMiss(subs)).toBe("WRONG_ANSWER");
    expect(commonestMiss([sub(1, 1, "A", 800, "OK")])).toBeNull();
  });
});

describe("helpers", () => {
  it("pluralises counts", () => {
    expect(plural(1, "problem")).toBe("1 problem");
    expect(plural(0, "problem")).toBe("0 problems");
  });
  it("names unknown verdicts readably", () => {
    expect(verdictName("OK")).toBe("Accepted");
    expect(verdictName("PRESENTATION_ERROR")).toBe("Presentation error");
  });
});
