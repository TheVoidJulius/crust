import { t } from "../i18n";
/**
 * A small client for the public Codeforces API (https://codeforces.com/apiHelp).
 * Calls are spaced out and retried, because the API allows only a few calls per second.
 */

export interface User {
  handle: string;
  rating?: number;
  maxRating?: number;
  rank?: string;
  maxRank?: string;
}

export interface RatingChange {
  contestId: number;
  contestName: string;
  handle: string;
  rank: number;
  ratingUpdateTimeSeconds: number;
  oldRating: number;
  newRating: number;
}

export interface Problem {
  contestId?: number;
  index: string;
  name: string;
  rating?: number;
  tags: string[];
}

export interface ProblemStatistics {
  contestId?: number;
  index: string;
  solvedCount: number;
}

export interface Submission {
  id: number;
  contestId?: number;
  creationTimeSeconds?: number;
  problem: Problem;
  /** Missing while the submission waits in the queue. */
  verdict?: string;
  passedTestCount?: number;
  timeConsumedMillis?: number;
  memoryConsumedBytes?: number;
  programmingLanguage?: string;
  /** Seconds from the start of the contest (or of a virtual run). */
  relativeTimeSeconds?: number;
  author?: { participantType?: ParticipantType; startTimeSeconds?: number };
}

export type ParticipantType = "CONTESTANT" | "PRACTICE" | "VIRTUAL" | "MANAGER" | "OUT_OF_COMPETITION";

export type ContestPhase =
  | "BEFORE"
  | "CODING"
  | "PENDING_SYSTEM_TEST"
  | "SYSTEM_TEST"
  | "FINISHED";

export interface Contest {
  id: number;
  name: string;
  phase: ContestPhase;
  durationSeconds: number;
  startTimeSeconds?: number;
}

export class CodeforcesError extends Error {}

const API = "https://codeforces.com/api/";
const SPACING_MS = 700;
const RETRY_MS = 2100;

let nextSlot = 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function call<T>(method: string, params: Record<string, string | number | boolean> = {}): Promise<T> {
  const now = Date.now();
  const wait = Math.max(0, nextSlot - now);
  nextSlot = now + wait + SPACING_MS;
  if (wait) await sleep(wait);

  const query = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  const url = `${API}${method}?${query}`;

  for (let attempt = 0; attempt < 3; attempt++) {
    let data: { status: string; result?: T; comment?: string };
    try {
      data = await (await fetch(url)).json();
    } catch {
      throw new CodeforcesError(
        t("err.offline"),
      );
    }
    if (data.status === "OK") return data.result as T;
    if (/limit exceeded/i.test(data.comment ?? "")) {
      await sleep(RETRY_MS);
      continue;
    }
    throw new CodeforcesError(data.comment ?? t("err.cf"));
  }
  throw new CodeforcesError(t("err.busy"));
}

/** Caches a promise by key; a failed call is forgotten so it can be retried. */
const cache = new Map<string, Promise<unknown>>();
export function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = cache.get(key) as Promise<T> | undefined;
  if (!p) {
    p = load().catch((err) => {
      cache.delete(key);
      throw err;
    });
    cache.set(key, p);
  }
  return p;
}

export const api = {
  userInfo: (handle: string) => call<User[]>("user.info", { handles: handle }).then((r) => r[0]),
  userRating: (handle: string) => call<RatingChange[]>("user.rating", { handle }),
  userStatus: (handle: string) => call<Submission[]>("user.status", { handle, from: 1, count: 5000 }),
  recentSubmissions: (handle: string, count = 10) => call<Submission[]>("user.status", { handle, from: 1, count }),
  problemset: () =>
    cached("problemset", () =>
      call<{ problems: Problem[]; problemStatistics: ProblemStatistics[] }>("problemset.problems"),
    ),
  contests: () => cached("contests", () => call<Contest[]>("contest.list", { gym: false })),
  ratingChanges: (contestId: number) => call<RatingChange[]>("contest.ratingChanges", { contestId }),
  /**
   * A contest's problems, once it has started. They come from the problem list when it has them;
   * a live or brand-new round needs its standings, which Codeforces only sends whole (megabytes).
   */
  contestProblems: (contestId: number) =>
    cached(`problems:${contestId}`, async () => {
      const listed = (await api.problemset()).problems.filter((p) => p.contestId === contestId);
      const problems = listed.length
        ? listed
        : (await call<{ problems: Problem[] }>("contest.standings", { contestId })).problems;
      return [...problems].sort((a, b) => a.index.localeCompare(b.index, "en", { numeric: true }));
    }),
  /** One person's submissions in one contest. */
  contestSubmissions: (contestId: number, handle: string) =>
    call<Submission[]>("contest.status", { contestId, handle, from: 1, count: 500 }),
};

export const problemKey = (p: { contestId?: number; index: string }) => `${p.contestId ?? ""}${p.index}`;

export const links = {
  register: "https://codeforces.com/register",
  problem: (p: Problem) => `https://codeforces.com/problemset/problem/${p.contestId}/${p.index}`,
  contestRegistration: (id: number) => `https://codeforces.com/contestRegistration/${id}`,
  contest: (id: number) => `https://codeforces.com/contest/${id}`,
  virtual: (id: number) => `https://codeforces.com/contest/${id}/virtual`,
  apiHelp: "https://codeforces.com/apiHelp",
  submission: (contestId: number, id: number) => `https://codeforces.com/contest/${contestId}/submission/${id}`,
};
