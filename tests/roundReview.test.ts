import { describe, expect, it } from "vitest";
import type { RatingChange, Submission } from "../src/api/codeforces";
import { liveResults, peers } from "../src/lib/roundReview";

const change = (handle: string, oldRating: number, rank: number): RatingChange => ({
  contestId: 1,
  contestName: "R",
  handle,
  rank,
  ratingUpdateTimeSeconds: 0,
  oldRating,
  newRating: oldRating,
});

describe("peers", () => {
  const changes = [change("me", 1500, 100), ...[40, 90, 150, 300, 500, 800].map((r, i) => change(`p${i}`, 1450 + i * 20, r)), change("far", 2000, 1)];

  it("compares you with people who started within 100 of you", () => {
    expect(peers(changes, "ME")).toEqual({ count: 6, medianRank: 300, beat: 4 / 6 });
  });

  it("needs you in the round and enough people near you", () => {
    expect(peers(changes, "nobody")).toBeNull();
    expect(peers(changes.slice(0, 4), "me")).toBeNull();
  });
});

describe("liveResults", () => {
  const sub = (index: string, verdict: string, at: number, type: string): Submission => ({
    id: at,
    creationTimeSeconds: 1000 + at,
    problem: { index, name: index, tags: [] },
    verdict,
    author: { participantType: type as never },
  });

  it("counts only what you did as a contestant during the round", () => {
    const r = liveResults([sub("A", "WRONG_ANSWER", 60, "CONTESTANT"), sub("A", "OK", 600, "CONTESTANT"), sub("B", "OK", 700, "PRACTICE"), sub("C", "OK", 9000, "CONTESTANT")], 1000, 7200);
    expect(r.get("A")).toMatchObject({ solved: true, wrong: 1, solvedAfter: 600 });
    expect(r.has("B")).toBe(false);
    expect(r.has("C")).toBe(false);
  });
});
