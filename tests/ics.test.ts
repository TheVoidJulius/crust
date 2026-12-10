import { describe, expect, it } from "vitest";
import type { Contest } from "../src/api/codeforces";
import { contestsToIcs, fold, icsFileName, icsText, icsTime } from "../src/lib/ics";

const round: Contest = {
  id: 2201,
  name: "Codeforces Round 1140 (Div. 3)",
  phase: "BEFORE",
  startTimeSeconds: Date.UTC(2026, 11, 11, 14, 35) / 1000,
  durationSeconds: 8100,
};
const now = new Date(Date.UTC(2026, 11, 10, 9, 0, 0));

describe("ics pieces", () => {
  it("writes UTC times", () => {
    expect(icsTime(new Date(Date.UTC(2026, 11, 11, 14, 35)))).toBe("20261211T143500Z");
  });
  it("escapes text", () => {
    expect(icsText("a, b; c\\d\ne")).toBe("a\\, b\\; c\\\\d\\ne");
  });
  it("folds long lines at 75 bytes without splitting characters", () => {
    const line = "SUMMARY:" + "é".repeat(60);
    const parts = fold(line).split("\r\n");
    const enc = new TextEncoder();
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(enc.encode(p).length).toBeLessThanOrEqual(75);
    expect(parts.slice(1).every((p) => p.startsWith(" "))).toBe(true);
    expect(parts.map((p, i) => (i ? p.slice(1) : p)).join("")).toBe(line);
    expect(fold("SHORT")).toBe("SHORT");
  });
  it("makes tidy file names", () => {
    expect(icsFileName("Codeforces Round 1140 (Div. 3)")).toBe("codeforces-round-1140-div-3.ics");
    expect(icsFileName("!!!")).toBe("contest.ics");
  });
});

describe("contestsToIcs", () => {
  const text = contestsToIcs([round, { ...round, id: 2202, name: "Later", startTimeSeconds: undefined }], {
    now,
    note: () => "Rated for you.",
  });
  const lines = text.split("\r\n");

  it("is a calendar with one event per scheduled contest", () => {
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(lines.filter((l) => l === "BEGIN:VEVENT")).toHaveLength(1);
  });
  it("has the time, length, name and a stable id", () => {
    expect(lines).toContain("UID:codeforces-contest-2201@crust");
    expect(lines).toContain("DTSTART:20261211T143500Z");
    expect(lines).toContain("DURATION:PT2H15M");
    expect(lines).toContain("SUMMARY:Codeforces Round 1140 (Div. 3)");
    expect(lines).toContain("DTSTAMP:20261210T090000Z");
  });
  it("reminds a day and half an hour before", () => {
    expect(lines.filter((l) => l.startsWith("TRIGGER:"))).toEqual(["TRIGGER:-PT1440M", "TRIGGER:-PT30M"]);
    expect(text).toContain("starts in 1 day");
    expect(text).toContain("starts in 30 minutes");
  });
  it("links registration in the description", () => {
    const unfolded = text.replace(/\r\n /g, "");
    expect(unfolded).toContain("DESCRIPTION:Rated for you.\\nRegister: https://codeforces.com/contestRegistration/2201");
  });
  it("uses CRLF line endings only", () => {
    expect(text.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });
});
