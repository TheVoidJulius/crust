export type StepId = "account" | "solve" | "guide" | "round";

export interface Step {
  id: StepId;
  title: string;
  done: boolean;
}

export interface Progress {
  /** At least one accepted submission. */
  hasSolved: boolean;
  /** At least one rated round on the rating history. */
  hasRated: boolean;
  /** Has opened the Learn the ropes tab in this browser. */
  readGuide: boolean;
}

/**
 * The first things to do on a new Codeforces account, in order.
 * Each step ticks itself off from real data, so nobody has to mark anything.
 */
export function firstSteps(p: Progress): Step[] {
  return [
    { id: "account", title: "Make a Codeforces account", done: true },
    { id: "solve", title: "Solve your first problem", done: p.hasSolved },
    { id: "guide", title: "Learn how a contest works", done: p.readGuide },
    { id: "round", title: "Play your first rated round", done: p.hasRated },
  ];
}

/** New accounts get the checklist until they've played a rated round. */
export const showFirstSteps = (p: Progress) => !p.hasRated;

export function stepsDone(steps: Step[]): number {
  return steps.filter((s) => s.done).length;
}

/** The first step that isn't done yet, which the checklist highlights. */
export function nextStep(steps: Step[]): Step | undefined {
  return steps.find((s) => !s.done);
}
