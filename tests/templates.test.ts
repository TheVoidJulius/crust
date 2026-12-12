// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vitest";
import { languageById } from "../src/data/languages";
import { codeFor, isEmptyDraft, newDraft } from "../src/lib/drafts";
import { forgetStarter, isStarter, myStarter, saveStarter, starterFor } from "../src/lib/templates";

const builtIn = languageById("cpp").template;
const mine = "#include <bits/stdc++.h>\nusing namespace std;\n#define int long long\n";

describe("starter code", () => {
  beforeEach(() => localStorage.clear());

  it("uses yours once saved, and Crust's after you forget it", () => {
    expect(starterFor("cpp")).toBe(builtIn);
    saveStarter("cpp", mine);
    expect(starterFor("cpp")).toBe(mine);
    expect(starterFor("python")).toBe(languageById("python").template);
    forgetStarter("cpp");
    expect(myStarter("cpp")).toBeNull();
  });

  it("saving Crust's own starter just forgets yours", () => {
    saveStarter("cpp", mine);
    saveStarter("cpp", builtIn);
    expect(myStarter("cpp")).toBeNull();
  });

  it("new problems open with it, and it doesn't count as written code", () => {
    saveStarter("cpp", mine);
    const d = newDraft("cpp");
    expect(codeFor(d)).toBe(mine);
    expect(isStarter("cpp", builtIn)).toBe(true);
    expect(isEmptyDraft({ ...d, code: { cpp: mine } })).toBe(true);
    expect(isEmptyDraft({ ...d, code: { cpp: mine + "int main() {}" } })).toBe(false);
  });
});
