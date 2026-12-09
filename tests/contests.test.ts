import { describe, expect, it } from "vitest";
import type { Contest } from "../src/api/codeforces";
import { contestFit, countdown, divisionOf, durationText, upcoming } from "../src/lib/contests";

describe("divisionOf", () => {
  it.each([
    ["Codeforces Round 1140 (Div. 3)", "Div. 3"],
    ["Codeforces Round 999 (Div. 4)", "Div. 4"],
    ["Educational Codeforces Round 197 (Rated for Div. 2)", "Educational"],
    ["Codeforces Round 1000 (Div. 1 + Div. 2)", "Div. 1 + 2"],
    ["Codeforces Round 950 (Div. 1)", "Div. 1"],
    ["Codeforces Round 951 (Div. 2)", "Div. 2"],
    ["ICPC Finals (Unrated, Online Mirror)", "Unrated round"],
  ])("reads %s as %s", (name, label) => {
    expect(divisionOf(name)?.label).toBe(label);
  });

  it("returns null when the name doesn't say", () => {
    expect(divisionOf("Kotlin Heroes: Episode 12")).toBeNull();
  });
});

describe("contestFit", () => {
  const div3 = { name: "Codeforces Round (Div. 3)" };
  const div1 = { name: "Codeforces Round (Div. 1)" };

  it("recommends Div. 3 to someone with no handle", () => {
    expect(contestFit(div3, undefined)).toMatchObject({ level: "counts" });
  });
  it("counts Div. 3 for an unrated account", () => {
    expect(contestFit(div3, null).level).toBe("counts");
  });
  it("is practice-only once you're above the limit", () => {
    expect(contestFit(div3, 1600).level).toBe("practice");
  });
  it("closes Div. 1 below 1900", () => {
    expect(contestFit(div1, 1700).level).toBe("closed");
    expect(contestFit(div1, 1900).level).toBe("counts");
  });
  it("marks unrated rounds as practice", () => {
    expect(contestFit({ name: "Something (Unrated)" }, 1200).level).toBe("practice");
  });
});

describe("upcoming", () => {
  it("keeps only future contests, soonest first", () => {
    const list = [
      { id: 1, name: "a", phase: "BEFORE", durationSeconds: 7200, startTimeSeconds: 300 },
      { id: 2, name: "b", phase: "FINISHED", durationSeconds: 7200, startTimeSeconds: 100 },
      { id: 3, name: "c", phase: "BEFORE", durationSeconds: 7200, startTimeSeconds: 200 },
    ] satisfies Contest[];
    expect(upcoming(list).map((c) => c.id)).toEqual([3, 1]);
  });
});

describe("countdown", () => {
  it("shows days when far away", () => expect(countdown(2 * 86400 + 3 * 3600 + 4 * 60)).toBe("2d 3h 4m"));
  it("shows seconds when under a day", () => expect(countdown(3 * 3600 + 4 * 60 + 9)).toBe("3h 04m 09s"));
  it("never goes negative", () => expect(countdown(-50)).toBe("0h 00m 00s"));
});

describe("durationText", () => {
  it.each([
    [3600, "1 hour"],
    [7200, "2 hours"],
    [9000, "2 hours 30 minutes"],
    [8100, "2 hours 15 minutes"],
    [2700, "45 minutes"],
  ])("%i seconds is %s", (s, text) => expect(durationText(s)).toBe(text));
});
