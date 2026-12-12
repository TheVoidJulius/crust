import { describe, expect, it } from "vitest";
import { hintSteps } from "../src/lib/hints";

describe("hintSteps", () => {
  it("starts with the most telling topic, then all, then the editorial", () => {
    expect(hintSteps(["implementation", "greedy", "sortings"])).toEqual([
      { kind: "firstTopic", tags: ["greedy"] },
      { kind: "allTopics", tags: ["implementation", "greedy", "sortings"] },
      { kind: "editorial", tags: ["implementation", "greedy", "sortings"] },
    ]);
  });

  it("skips the 'all topics' step when there is only one, and ignores *special", () => {
    expect(hintSteps(["dp", "*special"]).map((s) => s.kind)).toEqual(["firstTopic", "editorial"]);
    expect(hintSteps(["implementation"])[0].tags).toEqual(["implementation"]);
  });

  it("goes straight to the editorial with no topics", () => {
    expect(hintSteps([])).toEqual([{ kind: "editorial", tags: [] }]);
  });
});
