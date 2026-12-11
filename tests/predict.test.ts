import { describe, expect, it } from "vitest";
import { effectiveRating, estimateChange, placesFrom, predictDeltas, scoreFrom, shownDelta, winChance } from "../src/lib/predict";

describe("winChance", () => {
  it("is even for equal ratings and about 76% for a 200-point edge", () => {
    expect(winChance(1500, 1500)).toBe(0.5);
    expect(winChance(1700, 1500)).toBeCloseTo(0.76, 2);
  });
});

describe("placesFrom", () => {
  it("orders by points then penalty, and ties share the lower place", () => {
    const rows = [
      { h: "a", points: 3, penalty: 50 },
      { h: "b", points: 4, penalty: 90 },
      { h: "c", points: 3, penalty: 50 },
      { h: "d", points: 3, penalty: 10 },
    ];
    expect(placesFrom(rows).map((r) => [r.h, r.rank])).toEqual([
      ["b", 1],
      ["d", 2],
      ["a", 4],
      ["c", 4],
    ]);
  });
});

describe("predictDeltas", () => {
  // Real rows from Codeforces Round 1139 (Div. 2) would be large; a small field shows the shape.
  const field = Array.from({ length: 200 }, (_, i) => ({ handle: `u${i}`, rating: 1000 + ((i * 37) % 1000), rank: i + 1 }));
  const d = predictDeltas(field);

  it("rewards a better place than your rating suggests and punishes a worse one", () => {
    // u1 is rated 1037 and came 2nd; u199 is rated about 1363 and came last.
    expect(d.get("u1")!).toBeGreaterThan(100);
    expect(d.get("u199")!).toBeLessThan(-50);
  });

  it("keeps the total change slightly negative", () => {
    const sum = [...d.values()].reduce((a, b) => a + b, 0);
    expect(sum).toBeLessThanOrEqual(0);
    expect(sum).toBeGreaterThan(-3 * field.length);
  });

  it("moves the middle of an even field far less than its ends", () => {
    const even = predictDeltas(Array.from({ length: 101 }, (_, i) => ({ handle: `e${i}`, rating: 1500, rank: i + 1 })));
    expect(Math.abs(even.get("e50")!)).toBeLessThan(30);
    expect(even.get("e0")!).toBeGreaterThan(150);
    expect(even.get("e100")!).toBeLessThan(-80);
  });
});

describe("newcomers", () => {
  it("count as 1400 at first and get the bonus on top", () => {
    expect(effectiveRating(0, 0)).toBe(1400);
    expect(effectiveRating(600, 1)).toBe(1500);
    expect(effectiveRating(1650, 6)).toBe(1650);
    expect(shownDelta(-20, 0)).toBe(480);
    expect(shownDelta(-20, 7)).toBe(-20);
  });
});

describe("scoreFrom", () => {
  const results = new Map([
    ["A", { solved: true, wrong: 1, solvedAfter: 10 * 60 }],
    ["B", { solved: true, wrong: 0, solvedAfter: 50 * 60 }],
    ["C", { solved: false, wrong: 3 }],
  ]);
  const problems = [
    { index: "A", points: 500 },
    { index: "B", points: 1000 },
    { index: "C", points: 1500 },
  ];

  it("scores ICPC rounds by solved count and penalty minutes", () => {
    expect(scoreFrom(results, problems, "ICPC")).toEqual({ points: 2, penalty: 10 + 10 + 50 });
  });

  it("scores points rounds with the falling value and 50 per wrong try", () => {
    // A: 500 - 2*10 - 50 = 430. B: 1000 - 4*50 = 800.
    expect(scoreFrom(results, problems, "CF")).toEqual({ points: 1230, penalty: 0 });
  });
});

describe("estimateChange", () => {
  it("places you among the rated field and adds the newcomer bonus", () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ handle: `p${i}`, points: 100 - i, penalty: 0 }));
    const ratings = new Map(rows.map((r, i) => [r.handle, 1200 + (i % 7) * 20]));
    ratings.set("p0", 2500); // above the Div. 2 limit: not rated, so not in the field
    const e = estimateChange({ rows, ratings, bounds: { below: 2100 }, me: { handle: "Me", points: 95, penalty: 0, shown: 0, rounds: 0 } });
    expect(e.field).toBe(100);
    // Tied on points with p5, so you share the lower place.
    expect(e.rank).toBe(6);
    expect(e.bonus).toBe(500);
    expect(e.delta).toBeGreaterThan(500);
  });
});
