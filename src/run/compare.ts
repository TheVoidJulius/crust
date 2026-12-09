import type { RunResult, Verdict } from "./types";

/** Splits output into words, the way most Codeforces checkers read it. */
export const tokens = (text: string) => text.split(/\s+/).filter(Boolean);

/**
 * True when the output matches the expected answer, ignoring spacing and line breaks,
 * which is how Codeforces checks most problems.
 */
export function sameOutput(actual: string, expected: string): boolean {
  const a = tokens(actual);
  const b = tokens(expected);
  return a.length === b.length && a.every((t, i) => t === b[i]);
}

/** True when the only difference is upper or lower case, as in "yes" vs "YES". */
export function sameIgnoringCase(actual: string, expected: string): boolean {
  return sameOutput(actual.toLowerCase(), expected.toLowerCase());
}

export function verdictFor(result: RunResult, expected: string): Verdict {
  if (result.status !== "ok") return result.status;
  if (!expected.trim()) return "no-expected";
  return sameOutput(result.stdout, expected) ? "passed" : "wrong";
}
