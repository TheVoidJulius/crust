import { describe, expect, it } from "vitest";
import type { ParticipantType, Submission } from "../src/api/codeforces";
import { leader, rivalFrom, solvedBy, tally } from "../src/lib/race";

let id = 0;
const sub = (index: string, verdict: string, at: number, type: ParticipantType = "CONTESTANT", start = 1000): Submission => ({
  id: ++id,
  contestId: 1,
  relativeTimeSeconds: at,
  creationTimeSeconds: start + at,
  problem: { contestId: 1, index, name: index, tags: [] },
  verdict,
  author: { participantType: type, startTimeSeconds: start },
});

describe("rivalFrom", () => {
  it("takes the live entry, with wrong tries before each solve", () => {
    const r = rivalFrom("f", [sub("A", "OK", 300), sub("B", "WRONG_ANSWER", 900), sub("B", "COMPILATION_ERROR", 950), sub("B", "OK", 1200), sub("A", "OK", 2000), sub("C", "OK", 1100, "PRACTICE")], 7200)!;
    expect(r.kind).toBe("live");
    expect([...r.solves]).toEqual([
      ["A", { at: 300, wrong: 0 }],
      ["B", { at: 1200, wrong: 1 }],
    ]);
  });

  it("falls back to the first virtual run, and ignores solves after time", () => {
    const r = rivalFrom("f", [sub("A", "OK", 100, "VIRTUAL", 5000), sub("A", "OK", 50, "VIRTUAL", 9000), sub("B", "OK", 8000, "VIRTUAL", 5000)], 7200)!;
    expect(r.kind).toBe("virtual");
    expect([...r.solves.keys()]).toEqual(["A"]);
    expect(r.solves.get("A")!.at).toBe(100);
  });

  it("is null when they never took part", () => {
    expect(rivalFrom("f", [sub("A", "OK", 1, "PRACTICE")], 7200)).toBeNull();
  });
});

describe("the race", () => {
  const solves = new Map([
    ["A", { at: 300, wrong: 0 }],
    ["B", { at: 1500, wrong: 2 }],
  ]);

  it("shows only what has happened so far", () => {
    expect([...solvedBy(solves, 1000).keys()]).toEqual(["A"]);
    expect(solvedBy(solves, 1500).size).toBe(2);
  });

  it("counts solved, then penalty", () => {
    expect(tally(solves)).toEqual({ solved: 2, penalty: 5 + 25 + 20 });
    expect(leader({ solved: 3, penalty: 999 }, { solved: 2, penalty: 0 })).toBe(1);
    expect(leader({ solved: 2, penalty: 60 }, { solved: 2, penalty: 50 })).toBe(-1);
    expect(leader({ solved: 0, penalty: 0 }, { solved: 0, penalty: 0 })).toBe(0);
  });
});
