import { describe, expect, it } from "vitest";
import { sameIgnoringCase, sameOutput, verdictFor } from "../src/run/compare";

const ok = (stdout: string) => ({ status: "ok" as const, stdout, stderr: "" });

describe("comparing output", () => {
  it("ignores spacing, blank lines and line endings", () => {
    expect(sameOutput("1 2 3\n", "1 2 3")).toBe(true);
    expect(sameOutput("1  2\r\n3\n\n", "1 2 3")).toBe(true);
    expect(sameOutput("YES", "YES\n")).toBe(true);
  });

  it("notices different or missing words", () => {
    expect(sameOutput("1 2", "1 2 3")).toBe(false);
    expect(sameOutput("NO", "YES")).toBe(false);
    expect(sameOutput("", "0")).toBe(false);
  });

  it("is strict about case, with a separate check for it", () => {
    expect(sameOutput("yes", "YES")).toBe(false);
    expect(sameIgnoringCase("yes", "YES")).toBe(true);
  });

  it("gives a verdict per example", () => {
    expect(verdictFor(ok("YES\n"), "YES")).toBe("passed");
    expect(verdictFor(ok("NO"), "YES")).toBe("wrong");
    expect(verdictFor(ok("anything"), "  \n")).toBe("no-expected");
    expect(verdictFor({ status: "timeout", stdout: "", stderr: "" }, "YES")).toBe("timeout");
    expect(verdictFor({ status: "compile-error", stdout: "", stderr: "x" }, "YES")).toBe("compile-error");
  });
});
