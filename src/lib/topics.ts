import { problemKey, type Submission } from "../api/codeforces";

export interface TopicStat {
  tag: string;
  /** Distinct problems you submitted to. */
  tried: number;
  solved: number;
  /** Problems whose first judged try was Accepted. Compilation errors don't count as tries. */
  firstTry: number;
  /** Share of tried problems that were not accepted on the first try: 0 to 1. */
  slip: number;
}

/** Tags that describe a problem's form rather than what it takes to solve it. */
const NOT_TOPICS = new Set(["*special", "interactive", "schedules", "expression parsing", "chinese remainder theorem"]);

/** How each topic went for you, from your submissions. */
export function topicStats(subs: Submission[]): TopicStat[] {
  const byProblem = new Map<string, Submission[]>();
  for (const s of subs) {
    if (!s.verdict || s.verdict === "TESTING" || s.verdict === "COMPILATION_ERROR" || s.verdict === "SKIPPED") continue;
    const k = problemKey(s.problem);
    byProblem.set(k, [...(byProblem.get(k) ?? []), s]);
  }
  const stats = new Map<string, { tried: number; solved: number; firstTry: number }>();
  for (const list of byProblem.values()) {
    list.sort((a, b) => (a.creationTimeSeconds ?? 0) - (b.creationTimeSeconds ?? 0) || a.id - b.id);
    const solved = list.some((s) => s.verdict === "OK");
    const first = list[0].verdict === "OK";
    for (const tag of list[0].problem.tags) {
      if (NOT_TOPICS.has(tag)) continue;
      const st = stats.get(tag) ?? { tried: 0, solved: 0, firstTry: 0 };
      st.tried++;
      if (solved) st.solved++;
      if (first) st.firstTry++;
      stats.set(tag, st);
    }
  }
  return [...stats].map(([tag, s]) => ({ tag, ...s, slip: 1 - s.firstTry / s.tried }));
}

/** Overall share of tried problems not accepted on the first try. */
export function overallSlip(subs: Submission[]): number {
  const all = topicStats(subs.map((s) => ({ ...s, problem: { ...s.problem, tags: ["*all"] } })));
  return all[0]?.slip ?? 0;
}

export const MIN_TRIED = 5;

/**
 * Your weakest topics: where you slip clearly more often than you do overall, worst first.
 * A topic needs at least MIN_TRIED problems so a couple of bad days don't count.
 */
export function weakTopics(subs: Submission[], limit = 4): TopicStat[] {
  const overall = overallSlip(subs);
  return topicStats(subs)
    .filter((t) => t.tried >= MIN_TRIED && t.slip >= overall + 0.05)
    .sort((a, b) => b.slip - a.slip || b.tried - a.tried)
    .slice(0, limit);
}
