import { sameOutput } from "../run/compare";
import type { RunResult } from "../run/types";

export type Run = (language: string, code: string, input: string) => Promise<RunResult>;

export interface StressSetup {
  gen: string;
  genLang: string;
  brute: string;
  bruteLang: string;
}

export type StressOutcome =
  | { kind: "passed"; rounds: number }
  /** Your solution and the brute force disagree on this input. */
  | { kind: "mismatch"; round: number; input: string; mine: string; brute: string }
  /** One of the three programs didn't run cleanly. */
  | { kind: "broke"; round: number; which: "gen" | "mine" | "brute"; input: string; result: RunResult };

/**
 * Runs the generator, then your solution and the brute force on what it printed, `rounds` times,
 * stopping at the first difference. The generator gets the round number as its input, to seed with.
 */
export async function stress(
  run: Run,
  mine: { language: string; code: string },
  setup: StressSetup,
  rounds: number,
  onRound?: (round: number) => void,
): Promise<StressOutcome> {
  for (let round = 1; round <= rounds; round++) {
    onRound?.(round);
    const gen = await run(setup.genLang, setup.gen, `${round}\n`);
    if (gen.status !== "ok") return { kind: "broke", round, which: "gen", input: `${round}`, result: gen };
    const input = gen.stdout;
    const a = await run(mine.language, mine.code, input);
    if (a.status !== "ok") return { kind: "broke", round, which: "mine", input, result: a };
    const b = await run(setup.bruteLang, setup.brute, input);
    if (b.status !== "ok") return { kind: "broke", round, which: "brute", input, result: b };
    if (!sameOutput(a.stdout, b.stdout)) return { kind: "mismatch", round, input, mine: a.stdout, brute: b.stdout };
  }
  return { kind: "passed", rounds };
}

/** Starting points: a generator that prints one small random test, and an empty brute force. */
export const GEN_TEMPLATES: Record<string, string> = {
  python: `import random, sys
random.seed(int(sys.stdin.readline()))  # the round number, so a failing test can be found again

n = random.randint(1, 8)
print(n)
print(*[random.randint(1, 10) for _ in range(n)])
`,
  javascript: `const seed = Number(require("fs").readFileSync(0, "utf8")); // the round number
let s = seed * 2654435761 % 4294967296;
const rand = (lo, hi) => { s = (s * 1103515245 + 12345) % 2147483648; return lo + (s % (hi - lo + 1)); };

const n = rand(1, 8);
console.log(n);
console.log(Array.from({ length: n }, () => rand(1, 10)).join(" "));
`,
};

const KEY = (problem: string) => `crust.stress.${problem}`;
export function readStress(problem: string, language: string, bruteTemplate: string): StressSetup {
  try {
    const s = JSON.parse(localStorage.getItem(KEY(problem)) ?? "null");
    if (s && typeof s.gen === "string") return s as StressSetup;
  } catch {
    // fall through to a fresh setup
  }
  const genLang = language === "javascript" ? "javascript" : "python";
  return { gen: GEN_TEMPLATES[genLang], genLang, brute: bruteTemplate, bruteLang: language };
}
export const writeStress = (problem: string, s: StressSetup) => localStorage.setItem(KEY(problem), JSON.stringify(s));
