import type { Contest, Submission } from "../api/codeforces";

/** Your own timed run of a finished contest. `end` is set when you end it early. */
export interface Run {
  start: number;
  end?: number;
}

/** Where a contest's clock stands, for one person. Times are in seconds. */
export type ClockState =
  | { kind: "before"; startsIn: number | null }
  /** The real contest is running. */
  | { kind: "live"; left: number; elapsed: number }
  /** Time is up; Codeforces is running the full tests. */
  | { kind: "testing" }
  /** Your own timed run of a finished contest. */
  | { kind: "run"; left: number; elapsed: number }
  | { kind: "runOver" }
  | { kind: "finished" };

/**
 * Works the clock out from the times, not only the phase, so a contest list loaded a while ago
 * still shows the right thing when a round starts or ends while the page is open.
 */
export function contestClock(
  contest: Pick<Contest, "phase" | "startTimeSeconds" | "durationSeconds">,
  now: number,
  run: Run | null,
): ClockState {
  const start = contest.startTimeSeconds;
  if (contest.phase !== "FINISHED") {
    if (start == null) return { kind: "before", startsIn: null };
    const end = start + contest.durationSeconds;
    if (now < start) return { kind: "before", startsIn: start - now };
    if (now < end) return { kind: "live", left: end - now, elapsed: now - start };
    return { kind: "testing" };
  }
  if (run == null) return { kind: "finished" };
  const end = runEnd(contest, run);
  if (now < end) return { kind: "run", left: end - now, elapsed: Math.max(0, now - run.start) };
  return { kind: "runOver" };
}

const runEnd = (contest: Pick<Contest, "durationSeconds">, run: Run) =>
  Math.min(run.start + contest.durationSeconds, run.end ?? Infinity);

/** The time window whose submissions count: the real contest, or your run. null means all of them. */
export function countingWindow(
  contest: Pick<Contest, "phase" | "startTimeSeconds" | "durationSeconds">,
  run: Run | null,
): { from: number; to: number } | null {
  if (contest.phase !== "FINISHED" && contest.startTimeSeconds != null) {
    return { from: contest.startTimeSeconds, to: contest.startTimeSeconds + contest.durationSeconds };
  }
  if (run != null) return { from: run.start, to: runEnd(contest, run) };
  return null;
}

export interface ProblemResult {
  solved: boolean;
  /** Rejected tries before the first Accepted (or all of them, if not solved). Compilation errors don't count. */
  wrong: number;
  /** Seconds from the start of the window to the first Accepted. */
  solvedAfter?: number;
  /** A submission is still being judged. */
  judging: boolean;
}

const isJudging = (s: Submission) => !s.verdict || s.verdict === "TESTING";

/** Your result on each problem of one contest, by problem index. */
export function contestResults(
  subs: Submission[],
  window: { from: number; to: number } | null,
): Map<string, ProblemResult> {
  const results = new Map<string, ProblemResult>();
  const inWindow = subs
    .filter((s) => {
      const t = s.creationTimeSeconds ?? 0;
      return !window || (t >= window.from && t <= window.to);
    })
    .sort((a, b) => (a.creationTimeSeconds ?? 0) - (b.creationTimeSeconds ?? 0));

  for (const s of inWindow) {
    const index = s.problem.index;
    const r = results.get(index) ?? { solved: false, wrong: 0, judging: false };
    if (isJudging(s)) r.judging = true;
    else if (!r.solved) {
      if (s.verdict === "OK") {
        r.solved = true;
        if (window) r.solvedAfter = (s.creationTimeSeconds ?? window.from) - window.from;
      } else if (s.verdict !== "COMPILATION_ERROR") r.wrong++;
    }
    results.set(index, r);
  }
  return results;
}

/** "1:05:09" for a clock, or "0:14" (hours and minutes) for a solve time. */
export function clockText(seconds: number, withSeconds = true): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const sec = String(s % 60).padStart(2, "0");
  return withSeconds ? `${h}:${m}:${sec}` : `${h}:${m}`;
}

/** Recent finished rounds, newest first, for "practise a past contest". */
export function recentFinished(contests: Contest[], count: number, keep: (c: Contest) => boolean = () => true): Contest[] {
  return contests
    .filter((c) => c.phase === "FINISHED" && c.startTimeSeconds != null && keep(c))
    .sort((a, b) => b.startTimeSeconds! - a.startTimeSeconds!)
    .slice(0, count);
}

/** Reads a contest number from what someone typed: "2000", "#2000", or a codeforces.com link. */
export function parseContestId(text: string): number | null {
  const t = text.trim();
  const m = t.match(/(?:contest|gym)\/(\d{1,6})/) ?? t.match(/^#?(\d{1,6})$/);
  const id = m ? Number(m[1]) : NaN;
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Your timed runs are kept in this browser: "start" or "start-end", one per contest.
const runKey = (contestId: number) => `crust.run.${contestId}`;
export function readRun(contestId: number): Run | null {
  const m = (localStorage.getItem(runKey(contestId)) ?? "").match(/^(\d+)(?:-(\d+))?$/);
  if (!m) return null;
  return m[2] ? { start: Number(m[1]), end: Number(m[2]) } : { start: Number(m[1]) };
}
export function writeRun(contestId: number, run: Run | null): void {
  if (run == null) localStorage.removeItem(runKey(contestId));
  else localStorage.setItem(runKey(contestId), run.end != null ? `${run.start}-${run.end}` : String(run.start));
}
