import type { Submission } from "../api/codeforces";
import { t, tx } from "../i18n";

/** How a Codeforces verdict reads in Crust, and whether it's still changing. */
export interface VerdictView {
  text: string;
  tone: "good" | "bad" | "plain";
  final: boolean;
}

const NAMES: Record<string, string> = {
  WRONG_ANSWER: "Wrong answer",
  TIME_LIMIT_EXCEEDED: "Time limit exceeded",
  MEMORY_LIMIT_EXCEEDED: "Memory limit exceeded",
  RUNTIME_ERROR: "Runtime error",
  IDLENESS_LIMIT_EXCEEDED: "Idleness limit exceeded",
  PRESENTATION_ERROR: "Presentation error",
  SECURITY_VIOLATED: "Security violated",
  CRASHED: "Judge crashed",
  INPUT_PREPARATION_CRASHED: "Judge crashed",
  CHALLENGED: "Hacked",
  SKIPPED: "Skipped",
  REJECTED: "Rejected",
  FAILED: "Failed",
  PARTIAL: "Partial",
};

export function describeVerdict(sub: Submission): VerdictView {
  const test = (sub.passedTestCount ?? 0) + 1;
  switch (sub.verdict) {
    case undefined:
      return { text: t("run.queue"), tone: "plain", final: false };
    case "TESTING":
      return { text: sub.passedTestCount ? t("run.onTest", { test }) : t("run.running"), tone: "plain", final: false };
    case "OK":
      return { text: tx("verdict.OK", "Accepted"), tone: "good", final: true };
    case "COMPILATION_ERROR":
      return { text: tx("verdict.COMPILATION_ERROR", "Compilation error"), tone: "bad", final: true };
    default: {
      const name = tx(`verdict.${sub.verdict}`, NAMES[sub.verdict] ?? sub.verdict.replaceAll("_", " ").toLowerCase());
      // These verdicts happen on one particular test, which is worth knowing.
      const onTest = /^(WRONG_ANSWER|TIME_LIMIT|MEMORY_LIMIT|RUNTIME_ERROR|IDLENESS|PRESENTATION)/.test(sub.verdict);
      return { text: onTest ? t("verdict.onTest", { name, test }) : name, tone: "bad", final: true };
    }
  }
}

/**
 * The submission Crust just made: the newest one for this problem, made no earlier than
 * shortly before Submit was pressed (clocks can differ a little).
 */
export function findSubmission(
  subs: Submission[],
  contestId: number,
  index: string,
  submittedAt: number,
): Submission | undefined {
  return subs
    .filter(
      (s) =>
        s.problem.contestId === contestId &&
        s.problem.index === index &&
        (s.creationTimeSeconds ?? 0) >= submittedAt - 60,
    )
    .sort((a, b) => b.id - a.id)[0];
}
