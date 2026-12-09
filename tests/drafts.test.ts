import { describe, expect, it } from "vitest";
import { languageById } from "../src/data/languages";
import { codeFor, draftKey, isEmptyDraft, loadDraft, newDraft, saveDraft, type KeyValue } from "../src/lib/drafts";

function memoryStore(): KeyValue & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe("drafts", () => {
  it("starts a new problem in C++ with starter code and one empty example", () => {
    const d = loadDraft(memoryStore(), "4A");
    expect(d.language).toBe("cpp");
    expect(codeFor(d)).toBe(languageById("cpp").template);
    expect(d.tests).toEqual([{ input: "", expected: "" }]);
  });

  it("saves and loads code and examples", () => {
    const store = memoryStore();
    const d = newDraft("python");
    d.code.python = "print(42)";
    d.tests = [{ input: "8", expected: "YES" }];
    saveDraft(store, "4A", d, 1000);

    const back = loadDraft(store, "4A");
    expect(back).toEqual({ language: "python", code: { python: "print(42)" }, tests: [{ input: "8", expected: "YES" }], updatedAt: 1000 });
  });

  it("keeps code per language", () => {
    const d = newDraft("cpp");
    d.code.cpp = "int main() {}";
    expect(codeFor(d, "python")).toBe(languageById("python").template);
    expect(codeFor(d, "cpp")).toBe("int main() {}");
  });

  it("opens new problems in the language used last", () => {
    const store = memoryStore();
    const d = newDraft("rust");
    d.code.rust = "fn main() {}";
    saveDraft(store, "4A", d);
    expect(loadDraft(store, "71A").language).toBe("rust");
  });

  it("doesn't store drafts that only hold starter code", () => {
    const store = memoryStore();
    const d = newDraft("cpp");
    d.code.cpp = languageById("cpp").template;
    expect(isEmptyDraft(d)).toBe(true);
    saveDraft(store, "4A", d);
    expect(store.data.has(draftKey("4A"))).toBe(false);
  });

  it("removes a stored draft once it's back to starter code", () => {
    const store = memoryStore();
    const d = newDraft("cpp");
    d.code.cpp = "changed";
    saveDraft(store, "4A", d);
    d.code.cpp = languageById("cpp").template;
    saveDraft(store, "4A", d);
    expect(store.data.has(draftKey("4A"))).toBe(false);
  });

  it("ignores broken or foreign data", () => {
    const store = memoryStore();
    store.setItem(draftKey("4A"), "{not json");
    expect(loadDraft(store, "4A").tests).toHaveLength(1);
    store.setItem(draftKey("4A"), JSON.stringify({ language: "cobol", code: { cobol: 1, cpp: "x" }, tests: [{ input: 1 }] }));
    const d = loadDraft(store, "4A");
    expect(d.language).toBe("cpp");
    expect(d.code).toEqual({ cpp: "x" });
    expect(d.tests).toEqual([]);
  });
});
