import { describe, expect, it } from "vitest";
import { firstSteps, nextStep, showFirstSteps, stepsDone } from "../src/lib/firstSteps";

const fresh = { hasSolved: false, hasRated: false, readGuide: false };

describe("firstSteps", () => {
  it("starts with the account already made", () => {
    const steps = firstSteps(fresh);
    expect(steps.map((s) => s.id)).toEqual(["account", "solve", "guide", "round"]);
    expect(stepsDone(steps)).toBe(1);
    expect(nextStep(steps)?.id).toBe("solve");
  });

  it("ticks steps off from real progress", () => {
    const steps = firstSteps({ hasSolved: true, hasRated: false, readGuide: true });
    expect(stepsDone(steps)).toBe(3);
    expect(nextStep(steps)?.id).toBe("round");
  });

  it("can skip ahead: reading the guide before solving anything", () => {
    expect(nextStep(firstSteps({ ...fresh, readGuide: true }))?.id).toBe("solve");
  });

  it("has no next step when everything is done", () => {
    expect(nextStep(firstSteps({ hasSolved: true, hasRated: true, readGuide: true }))).toBeUndefined();
  });
});

describe("showFirstSteps", () => {
  it("shows until the first rated round", () => {
    expect(showFirstSteps(fresh)).toBe(true);
    expect(showFirstSteps({ ...fresh, hasSolved: true })).toBe(true);
    expect(showFirstSteps({ ...fresh, hasRated: true })).toBe(false);
  });
});
