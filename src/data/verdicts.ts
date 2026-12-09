export interface VerdictInfo {
  /** Verdict code as the Codeforces API returns it. */
  code: string;
  /** Name shown to people. */
  name: string;
  /** What it means and what to try. */
  help: string;
  color?: string;
}

export const VERDICTS: readonly VerdictInfo[] = [
  { code: "OK", name: "Accepted", help: "Your solution passed every test. Well done.", color: "var(--ok)" },
  {
    code: "WRONG_ANSWER",
    name: "Wrong answer",
    help: "Your output was different from the expected answer on that test. Test 1 is the first example, so check the examples first, then edge cases: smallest input, largest input, equal values.",
  },
  {
    code: "TIME_LIMIT_EXCEEDED",
    name: "Time limit exceeded",
    help: "Too slow. Roughly 10⁸ simple operations fit in a second, so compare your algorithm's complexity with the limits. In C++, fast input/output also helps.",
  },
  {
    code: "MEMORY_LIMIT_EXCEEDED",
    name: "Memory limit exceeded",
    help: "Your program used more memory than allowed. Look for arrays that are too large or data you can avoid storing.",
  },
  {
    code: "RUNTIME_ERROR",
    name: "Runtime error",
    help: "The program crashed: an index out of bounds, division by zero, or a stack overflow from deep recursion.",
  },
  {
    code: "COMPILATION_ERROR",
    name: "Compilation error",
    help: "The code didn't compile. Check that you picked the right language and compiler. This one costs no penalty.",
  },
  {
    code: "IDLENESS_LIMIT_EXCEEDED",
    name: "Idleness limit exceeded",
    help: "Your program waited for input that never came, usually in interactive problems where output wasn't flushed.",
  },
  {
    code: "CHALLENGED",
    name: "Hacked",
    help: "Another participant found a test that breaks your accepted solution during the round.",
  },
  {
    code: "SKIPPED",
    name: "Skipped",
    help: "The submission was ignored, usually because a later submission to the same problem replaced it.",
  },
];

const byCode = new Map(VERDICTS.map((v) => [v.code, v]));

export function verdictInfo(code: string): VerdictInfo | undefined {
  return byCode.get(code);
}

/** Readable name for any verdict code, including ones not in the list. */
export function verdictName(code: string): string {
  const known = byCode.get(code);
  if (known) return known.name;
  const words = code.replace(/_/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
