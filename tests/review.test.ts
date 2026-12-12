import { describe, expect, it } from "vitest";
import type { Submission } from "../src/api/codeforces";
import { dueNow, reviewItems, STAGES } from "../src/lib/review";

const DAY = 86400;
let id = 0;
const sub = (index: string, verdict: string, day: number): Submission => ({
  id: ++id,
  contestId: 1,
  creationTimeSeconds: day * DAY,
  problem: { contestId: 1, index, name: index, tags: [] },
  verdict,
});

describe("reviewItems", () => {
  it("picks problems solved only after wrong tries, due a week later", () => {
    const items = reviewItems([sub("A", "WRONG_ANSWER", 10), sub("A", "OK", 10), sub("B", "OK", 10), sub("C", "WRONG_ANSWER", 10)], 0);
    expect(items.map((i) => [i.key, i.stage, i.due / DAY, i.wrong])).toEqual([["1A", 0, 17, 1]]);
  });

  it("moves to the next stage when solved again after the due date", () => {
    const subs = [sub("A", "TIME_LIMIT_EXCEEDED", 0), sub("A", "OK", 0), sub("A", "OK", 3), sub("A", "OK", 8)];
    const [item] = reviewItems(subs, 0);
    expect(item.stage).toBe(1);
    expect(item.due / DAY).toBe(8 + STAGES[1]);
  });

  it("drops problems that passed every stage, and old ones", () => {
    const done = [sub("A", "WRONG_ANSWER", 0), sub("A", "OK", 0), sub("A", "OK", 7), sub("A", "OK", 37), sub("A", "OK", 127)];
    expect(reviewItems(done, 0)).toEqual([]);
    expect(reviewItems([sub("B", "WRONG_ANSWER", 1), sub("B", "OK", 1)], 5 * DAY)).toEqual([]);
  });

  it("splits what's due from what's coming", () => {
    const items = reviewItems([sub("A", "WRONG_ANSWER", 0), sub("A", "OK", 0), sub("B", "WRONG_ANSWER", 20), sub("B", "OK", 20)], 0);
    expect(dueNow(items, 10 * DAY).map((i) => i.key)).toEqual(["1A"]);
  });
});
