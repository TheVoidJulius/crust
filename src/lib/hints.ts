/** Topic tags that are about the problem's form, not how to solve it; they make poor hints. */
const FORM_TAGS = new Set(["*special", "interactive", "implementation", "brute force"]);

export interface HintStep {
  kind: "firstTopic" | "allTopics" | "editorial";
  tags: string[];
}

/**
 * The hints for one problem, from least to most revealing: one topic (the most telling one),
 * then every topic, then the editorial. Problems with no topics go straight to the editorial.
 */
export function hintSteps(tags: string[]): HintStep[] {
  const real = tags.filter((t) => !t.startsWith("*"));
  if (!real.length) return [{ kind: "editorial", tags: [] }];
  const telling = real.find((t) => !FORM_TAGS.has(t)) ?? real[0];
  const steps: HintStep[] = [{ kind: "firstTopic", tags: [telling] }];
  if (real.length > 1) steps.push({ kind: "allTopics", tags: real });
  steps.push({ kind: "editorial", tags: real });
  return steps;
}

// How many hints you've opened per problem, kept in this browser.
const hintKey = (problem: string) => `crust.hints.${problem}`;
export const readHints = (problem: string): number => Number(localStorage.getItem(hintKey(problem)) ?? 0) || 0;
export const writeHints = (problem: string, n: number): void => localStorage.setItem(hintKey(problem), String(n));
