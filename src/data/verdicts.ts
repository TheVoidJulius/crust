import { tx } from "../i18n";

export type Tone = "ok" | "bad" | "warn" | "muted";

export interface VerdictInfo {
  /** Verdict code as the Codeforces API returns it. */
  code: string;
  /** Name shown to people. */
  name: string;
  /** How the judge prints it, as an example. */
  sample: string;
  /** What it means and what to try. */
  help: string;
  tone: Tone;
}

export const VERDICTS: readonly VerdictInfo[] = [
  { code: "OK", name: "Accepted", sample: "Accepted", tone: "ok", help: "Your solution passed every test. Well done." },
  {
    code: "WRONG_ANSWER",
    name: "Wrong answer",
    sample: "Wrong answer on test 3",
    tone: "bad",
    help: "Your output didn't match the expected answer on that test. Test 1 is the first example, so check the examples first, then edge cases: the smallest input, the largest input, all values equal.",
  },
  {
    code: "TIME_LIMIT_EXCEEDED",
    name: "Time limit exceeded",
    sample: "Time limit exceeded on test 7",
    tone: "warn",
    help: "Too slow. Roughly 10⁸ simple operations fit in a second, so compare your algorithm's complexity with the input limits. In C++, fast input and output also helps.",
  },
  {
    code: "MEMORY_LIMIT_EXCEEDED",
    name: "Memory limit exceeded",
    sample: "Memory limit exceeded on test 12",
    tone: "warn",
    help: "Your program used more memory than allowed. Look for arrays that are bigger than they need to be, or data you don't need to keep.",
  },
  {
    code: "RUNTIME_ERROR",
    name: "Runtime error",
    sample: "Runtime error on test 2",
    tone: "bad",
    help: "The program crashed: an index out of range, a division by zero, or a stack overflow from deep recursion.",
  },
  {
    code: "COMPILATION_ERROR",
    name: "Compilation error",
    sample: "Compilation error",
    tone: "muted",
    help: "The code didn't compile. Check that you picked the right language and compiler. This one costs no penalty.",
  },
  {
    code: "IDLENESS_LIMIT_EXCEEDED",
    name: "Idleness limit exceeded",
    sample: "Idleness limit exceeded on test 1",
    tone: "warn",
    help: "Your program waited for input that never came. This usually happens in interactive problems when output isn't flushed.",
  },
  {
    code: "CHALLENGED",
    name: "Hacked",
    sample: "Hacked",
    tone: "bad",
    help: "During the round, another participant found a test that breaks your accepted solution.",
  },
  {
    code: "SKIPPED",
    name: "Skipped",
    sample: "Skipped",
    tone: "muted",
    help: "The judge ignored this submission, usually because a later submission to the same problem replaced it.",
  },
];

const byCode = new Map(VERDICTS.map((v) => [v.code, v]));

/** A verdict's name and help in the current language. */
export function verdictInfo(code: string): VerdictInfo | undefined {
  const v = byCode.get(code);
  return (
    v && {
      ...v,
      name: tx(`verdict.${v.code}`, v.name),
      sample: tx(`verdict.${v.code}.sample`, v.sample),
      help: tx(`verdict.${v.code}.help`, v.help),
    }
  );
}

/** Every verdict, in the current language. */
export const verdictList = (): VerdictInfo[] => VERDICTS.map((v) => verdictInfo(v.code)!);

/** Readable name for any verdict code, including ones not in the list. */
export function verdictName(code: string): string {
  const known = byCode.get(code);
  if (known) return tx(`verdict.${code}`, known.name);
  const words = code.replace(/_/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const verdictTone = (code: string): Tone => byCode.get(code)?.tone ?? "muted";
