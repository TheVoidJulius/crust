import { describe, expect, it } from "vitest";
import type { Contest, Submission } from "../src/api/codeforces";
import {
  clockText,
  contestClock,
  contestResults,
  countingWindow,
  parseContestId,
  recentFinished,
} from "../src/lib/contestMode";

const contest = (phase: Contest["phase"], start = 1000, duration = 7200): Contest => ({
  id: 1,
  name: "Round",
  phase,
  startTimeSeconds: start,
  durationSeconds: duration,
});

const sub = (index: string, t: number, verdict?: string): Submission => ({
  id: t,
  contestId: 1,
  creationTimeSeconds: t,
  problem: { contestId: 1, index, name: index, tags: [] },
  verdict,
});

describe("contestClock", () => {
  it("counts down to the start", () => {
    expect(contestClock(contest("BEFORE"), 400, null)).toEqual({ kind: "before", startsIn: 600 });
  });
  it("is live between start and end, even if the phase loaded earlier still says BEFORE", () => {
    expect(contestClock(contest("BEFORE"), 1600, null)).toEqual({ kind: "live", left: 6600, elapsed: 600 });
    expect(contestClock(contest("CODING"), 1600, null).kind).toBe("live");
  });
  it("waits for system testing after the end", () => {
    expect(contestClock(contest("SYSTEM_TEST"), 9000, null)).toEqual({ kind: "testing" });
    expect(contestClock(contest("CODING"), 8300, null)).toEqual({ kind: "testing" });
  });
  it("runs your own timer for a finished contest", () => {
    const c = contest("FINISHED");
    expect(contestClock(c, 50_000, null)).toEqual({ kind: "finished" });
    expect(contestClock(c, 50_060, { start: 50_000 })).toEqual({ kind: "run", left: 7140, elapsed: 60 });
    expect(contestClock(c, 57_200, { start: 50_000 })).toEqual({ kind: "runOver" });
    expect(contestClock(c, 50_200, { start: 50_000, end: 50_100 })).toEqual({ kind: "runOver" });
  });
  it("handles a contest with no start time yet", () => {
    expect(contestClock({ phase: "BEFORE", durationSeconds: 60 }, 0, null)).toEqual({ kind: "before", startsIn: null });
  });
});

describe("countingWindow", () => {
  it("is the real contest, then your run, else everything", () => {
    expect(countingWindow(contest("CODING"), null)).toEqual({ from: 1000, to: 8200 });
    expect(countingWindow(contest("FINISHED"), { start: 50_000 })).toEqual({ from: 50_000, to: 57_200 });
    // Ending early cuts the window; it never reaches back before the start.
    expect(countingWindow(contest("FINISHED"), { start: 50_000, end: 50_100 })).toEqual({ from: 50_000, to: 50_100 });
    expect(countingWindow(contest("FINISHED"), null)).toBeNull();
  });
});

describe("contestResults", () => {
  const subs = [
    sub("A", 1100, "WRONG_ANSWER"),
    sub("A", 1050, "COMPILATION_ERROR"),
    sub("A", 1300, "OK"),
    sub("A", 1400, "WRONG_ANSWER"), // after solving: doesn't count
    sub("B", 1500, "TIME_LIMIT_EXCEEDED"),
    sub("B", 1600, "TIME_LIMIT_EXCEEDED"),
    sub("C", 1700),
    sub("D", 900, "OK"), // before the window
  ];

  it("counts solves, wrong tries and judging within the window", () => {
    const r = contestResults(subs, { from: 1000, to: 8200 });
    expect(r.get("A")).toEqual({ solved: true, wrong: 1, solvedAfter: 300, judging: false });
    expect(r.get("B")).toEqual({ solved: false, wrong: 2, judging: false });
    expect(r.get("C")).toEqual({ solved: false, wrong: 0, judging: true });
    expect(r.has("D")).toBe(false);
  });
  it("counts everything without a window", () => {
    const r = contestResults(subs, null);
    expect(r.get("D")?.solved).toBe(true);
    expect(r.get("A")?.solvedAfter).toBeUndefined();
  });
});

describe("helpers", () => {
  it("formats clocks", () => {
    expect(clockText(3909)).toBe("1:05:09");
    expect(clockText(840, false)).toBe("0:14");
    expect(clockText(-5)).toBe("0:00:00");
  });
  it("reads contest numbers", () => {
    expect(parseContestId("2000")).toBe(2000);
    expect(parseContestId(" #1950 ")).toBe(1950);
    expect(parseContestId("https://codeforces.com/contest/2033/problem/B")).toBe(2033);
    expect(parseContestId("round 5")).toBeNull();
    expect(parseContestId("0")).toBeNull();
  });
  it("lists recent finished rounds, newest first", () => {
    const list = [contest("FINISHED", 10), { ...contest("FINISHED", 30), id: 2 }, { ...contest("BEFORE", 99), id: 3 }];
    expect(recentFinished(list, 5).map((c) => c.id)).toEqual([2, 1]);
  });
});
