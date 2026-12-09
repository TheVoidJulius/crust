import { describe, expect, it } from "vitest";
import { BANDS, bandOf, colorOf, ladderPosition, nextBand, progressInBand, UNRATED_COLOR } from "../src/data/bands";

describe("bandOf", () => {
  it.each([
    [0, "Newbie"],
    [1199, "Newbie"],
    [1200, "Pupil"],
    [1599, "Specialist"],
    [1600, "Expert"],
    [2099, "Candidate Master"],
    [2399, "International Master"],
    [3000, "Legendary GM"],
    [3900, "Legendary GM"],
  ])("puts %i in %s", (rating, name) => {
    expect(bandOf(rating).name).toBe(name);
  });

  it("has no gaps or overlaps between bands", () => {
    for (let i = 1; i < BANDS.length; i++) expect(BANDS[i].min).toBe(BANDS[i - 1].max + 1);
  });
});

describe("nextBand", () => {
  it("returns the rank above", () => expect(nextBand(1198)?.name).toBe("Pupil"));
  it("returns null at the top", () => expect(nextBand(3500)).toBeNull());
});

describe("colorOf", () => {
  it("uses grey for unrated", () => {
    expect(colorOf(null)).toBe(UNRATED_COLOR);
    expect(colorOf(undefined)).toBe(UNRATED_COLOR);
  });
  it("uses the band colour", () => expect(colorOf(1700)).toBe(bandOf(1700).color));
});

describe("ladderPosition", () => {
  it("is 0 at the bottom and grows with rating", () => {
    expect(ladderPosition(0)).toBe(0);
    expect(ladderPosition(1300)).toBeGreaterThan(ladderPosition(1200));
    expect(ladderPosition(2000)).toBeGreaterThan(ladderPosition(1900));
  });
  it("never leaves the ladder", () => {
    expect(ladderPosition(4999)).toBeLessThanOrEqual(1);
  });
});

describe("progressInBand", () => {
  it("measures the way to the next rank", () => {
    expect(progressInBand(1200)).toBe(0);
    expect(progressInBand(1300)).toBe(0.5);
    expect(progressInBand(600)).toBe(0.5);
  });
  it("is full at the top of the ladder", () => expect(progressInBand(3500)).toBe(1));
});

describe("theme colours", () => {
  it("gives every rank its own CSS variable", () => {
    expect(new Set(BANDS.map((b) => b.color)).size).toBe(BANDS.length);
    for (const b of BANDS) expect(b.color).toMatch(/^var\(--r-[a-z]+\)$/);
  });
});
