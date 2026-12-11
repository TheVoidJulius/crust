import { describe, expect, it } from "vitest";
import type { Problem, RatingChange, Submission } from "../src/api/codeforces";
import { nextUpsolve, upsolveRounds } from "../src/lib/upsolve";

const p = (contestId: number, index: string, rating?: number): Problem => ({ contestId, index, name: `${contestId}${index}`, rating, tags: [] });
const sub = (problem: Problem, verdict: string, type = "PRACTICE", time = 100): Submission => ({
  id: Math.random(),
  contestId: problem.contestId,
  creationTimeSeconds: time,
  problem,
  verdict,
  author: { participantType: type as never },
});
const rated = (contestId: number, time: number): RatingChange => ({
  contestId,
  contestName: `Round ${contestId}`,
  handle: "me",
  rank: 1,
  ratingUpdateTimeSeconds: time,
  oldRating: 1200,
  newRating: 1250,
});

const problems = [p(10, "A", 800), p(10, "B", 1200), p(10, "C", 1500), p(10, "D", 2400), p(20, "A", 900), p(20, "B"), p(30, "A", 800)];

describe("upsolveRounds", () => {
  it("lists unsolved problems within reach, from rounds you entered, newest first", () => {
    const subs = [sub(problems[0], "OK", "CONTESTANT"), sub(problems[1], "WRONG_ANSWER", "CONTESTANT"), sub(problems[4], "OK", "CONTESTANT", 500)];
    const rounds = upsolveRounds({ history: [rated(10, 1000)], subs, problems, stats: [], rating: 1250 });
    expect(rounds.map((r) => r.contestId)).toEqual([10, 20]);
    expect(rounds[0].name).toBe("Round 10");
    // 10A solved, 10D too hard (2400 > 1250 + 300).
    expect(rounds[0].problems.map((x) => [x.key, x.tried])).toEqual([
      ["10B", true],
      ["10C", false],
    ]);
    // Unrated problems stay in.
    expect(rounds[1].problems.map((x) => x.key)).toEqual(["20B"]);
  });

  it("ignores rounds you only practised, and rounds with nothing left", () => {
    const subs = [sub(problems[6], "WRONG_ANSWER", "PRACTICE"), sub(problems[4], "OK", "CONTESTANT"), sub(problems[5], "OK", "PRACTICE")];
    expect(upsolveRounds({ history: [], subs, problems, stats: [], rating: null })).toEqual([]);
  });

  it("uses 1400 as the ceiling when unrated, and keeps the round count", () => {
    const rounds = upsolveRounds({ history: [rated(10, 1)], subs: [], problems, stats: [], rating: null, rounds: 1 });
    expect(rounds[0].problems.map((x) => x.key)).toEqual(["10A", "10B", "10C"]);
  });
});

describe("nextUpsolve", () => {
  it("prefers a problem you tried, then the easiest", () => {
    const rounds = upsolveRounds({ history: [rated(10, 1)], subs: [sub(problems[1], "WRONG_ANSWER")], problems, stats: [], rating: 1300 });
    expect(nextUpsolve(rounds)?.key).toBe("10B");
    expect(nextUpsolve([])).toBeNull();
  });
});
