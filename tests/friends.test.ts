import { describe, expect, it } from "vitest";
import type { Submission } from "../src/api/codeforces";
import { addFriend, board, MAX_FRIENDS, solvedSince } from "../src/lib/friends";

const sub = (contestId: number, verdict: string, at: number): Submission => ({ id: at, creationTimeSeconds: at, problem: { contestId, index: "A", name: "", tags: [] }, verdict });

describe("solvedSince", () => {
  it("counts distinct accepted problems since a time", () => {
    expect(solvedSince([sub(1, "OK", 50), sub(2, "OK", 150), sub(2, "OK", 160), sub(3, "WRONG_ANSWER", 170), sub(4, "OK", 200)], 100)).toBe(2);
  });
});

describe("board", () => {
  it("ranks by problems this week, then rating, and marks you", () => {
    const users = [{ handle: "Me", rating: 1500 }, { handle: "a", rating: 1200 }, { handle: "b", rating: 1800 }, { handle: "new" }];
    const subs = new Map([
      ["me", [sub(1, "OK", 200)]],
      ["a", [sub(1, "OK", 200), sub(2, "OK", 300)]],
      ["b", [sub(1, "OK", 200)]],
    ]);
    expect(board(users, subs, 100, "ME").map((r) => [r.handle, r.week, r.you])).toEqual([
      ["a", 2, false],
      ["b", 1, false],
      ["Me", 1, true],
      ["new", 0, false],
    ]);
  });
});

describe("addFriend", () => {
  it("skips duplicates and stops at the limit", () => {
    expect(addFriend(["Tourist"], "tourist")).toEqual(["Tourist"]);
    const full = Array.from({ length: MAX_FRIENDS }, (_, i) => `f${i}`);
    expect(addFriend(full, "one")).toBe(full);
    expect(addFriend([], "x")).toEqual(["x"]);
  });
});
