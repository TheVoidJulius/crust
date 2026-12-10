import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript module from the extension
import { pickLanguage } from "../extension/lib/languages.js";
// @ts-expect-error plain JavaScript module from the extension
import { checkRequest } from "../extension/lib/validate.js";

// A sample of what Codeforces' submit page lists.
const OPTIONS = [
  { id: "43", name: "GNU GCC C11 5.1.0" },
  { id: "54", name: "GNU G++17 7.3.0" },
  { id: "89", name: "GNU G++20 13.2 (64 bit, winlibs)" },
  { id: "91", name: "GNU G++23 14.2 (64 bit, msys 2)" },
  { id: "52", name: "Clang++17 Diagnostics" },
  { id: "87", name: "Java 21 64bit" },
  { id: "60", name: "Java 8 32bit" },
  { id: "83", name: "Kotlin 1.7.20" },
  { id: "99", name: "Kotlin 2.2.0" },
  { id: "31", name: "Python 3.13.2" },
  { id: "70", name: "PyPy 3.10 (7.3.15, 64bit)" },
  { id: "75", name: "Rust 1.89.0 (2021)" },
  { id: "32", name: "Go 1.22.2" },
  { id: "34", name: "JavaScript V8 4.8.0" },
  { id: "55", name: "Node.js 15.8.0 (64bit)" },
];

describe("picking the Codeforces compiler", () => {
  it("chooses the newest fitting compiler", () => {
    expect(pickLanguage(OPTIONS, "cpp")).toBe("91");
    expect(pickLanguage(OPTIONS, "java")).toBe("87");
    expect(pickLanguage(OPTIONS, "kotlin")).toBe("99");
  });

  it("uses CPython and Node.js, which match how Crust runs code", () => {
    expect(pickLanguage(OPTIONS, "python")).toBe("31");
    expect(pickLanguage(OPTIONS, "javascript")).toBe("55");
  });

  it("falls back when the first choice is missing", () => {
    expect(pickLanguage(OPTIONS.filter((o) => !o.name.startsWith("Python")), "python")).toBe("70");
    expect(pickLanguage([{ id: "1", name: "Clang++20 Diagnostics" }], "cpp")).toBe("1");
  });

  it("returns nothing when the language isn't offered", () => {
    expect(pickLanguage([{ id: "1", name: "Pascal" }], "rust")).toBeNull();
    expect(pickLanguage(OPTIONS, "cobol")).toBeNull();
  });
});

describe("checking requests", () => {
  const submit = (payload: object) => checkRequest({ type: "submit", payload });
  const good = { contestId: 4, index: "A", language: "cpp", source: "int main(){}" };

  it("accepts the three kinds of request", () => {
    expect(checkRequest({ type: "ping" })).toEqual({ type: "ping" });
    expect(checkRequest({ type: "problem", payload: { contestId: 1520, index: "F2" } })).toEqual({
      type: "problem",
      contestId: 1520,
      index: "F2",
    });
    expect(submit(good)).toEqual({ type: "submit", ...good });
  });

  it("refuses anything else", () => {
    expect(() => checkRequest({ type: "fetch", payload: { url: "https://example.com" } })).toThrow();
    expect(() => checkRequest({ type: "problem", payload: { contestId: "4", index: "A" } })).toThrow();
    expect(() => checkRequest({ type: "problem", payload: { contestId: 100001, index: "A" } })).toThrow();
    expect(() => checkRequest({ type: "problem", payload: { contestId: 4, index: "../x" } })).toThrow();
    expect(() => submit({ ...good, language: "brainfuck" })).toThrow();
    expect(() => submit({ ...good, source: "   " })).toThrow();
    expect(() => submit({ ...good, source: "x".repeat(70000) })).toThrow();
  });
});
