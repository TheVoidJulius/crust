import { problemKey, type Problem, type Submission } from "../api/codeforces";

const DAY = 86400;
/** Days until each review, counted from the last time you solved it. */
export const STAGES = [7, 30, 90];

export interface ReviewItem {
  key: string;
  problem: Problem;
  /** How many reviews you've already passed (0 to STAGES.length). */
  stage: number;
  /** Unix seconds when the next review is due. */
  due: number;
  /** Rejected tries before your first Accepted. */
  wrong: number;
}

/**
 * Problems worth solving again from scratch: ones you got only after wrong tries. Each is due
 * STAGES[i] days after you last solved it; solving it again (any Accepted after the due date)
 * moves it to the next stage. All from your submissions, so nothing needs saving.
 */
export function reviewItems(subs: Submission[], since: number): ReviewItem[] {
  const byProblem = new Map<string, Submission[]>();
  for (const s of subs) {
    if (!s.verdict || s.verdict === "COMPILATION_ERROR" || s.verdict === "TESTING" || s.verdict === "SKIPPED") continue;
    const k = problemKey(s.problem);
    byProblem.set(k, [...(byProblem.get(k) ?? []), s]);
  }
  const out: ReviewItem[] = [];
  for (const [key, list] of byProblem) {
    list.sort((a, b) => (a.creationTimeSeconds ?? 0) - (b.creationTimeSeconds ?? 0));
    const firstOk = list.findIndex((s) => s.verdict === "OK");
    if (firstOk <= 0) continue; // never solved, or solved first time
    const solvedAt = list[firstOk].creationTimeSeconds ?? 0;
    if (solvedAt < since) continue;
    let stage = 0;
    let last = solvedAt;
    for (const s of list.slice(firstOk + 1)) {
      if (stage >= STAGES.length) break;
      const at = s.creationTimeSeconds ?? 0;
      if (s.verdict === "OK" && at >= last + STAGES[stage] * DAY) {
        stage++;
        last = at;
      }
    }
    if (stage >= STAGES.length) continue;
    out.push({ key, problem: list[firstOk].problem, stage, due: last + STAGES[stage] * DAY, wrong: firstOk });
  }
  return out.sort((a, b) => a.due - b.due);
}

export const dueNow = (items: ReviewItem[], now: number) => items.filter((i) => i.due <= now);

// Problems you chose to drop from review, kept in this browser.
const DROP_KEY = "crust.reviewDropped";
export const droppedReviews = (): Set<string> => new Set((localStorage.getItem(DROP_KEY) ?? "").split(",").filter(Boolean));
export function dropReview(key: string): void {
  const s = droppedReviews();
  s.add(key);
  localStorage.setItem(DROP_KEY, [...s].join(","));
}
