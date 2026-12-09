import { describe, expect, it } from "vitest";
import { languageById } from "../src/data/languages";
import { runJs } from "../src/run/jsSandbox";

describe("running JavaScript", () => {
  it("runs the starter code", async () => {
    const r = await runJs(languageById("javascript").template, "42\n");
    expect(r).toEqual({ stdout: "42\n", stderr: "", exitCode: 0 });
  });

  it("reads input with readline", async () => {
    const code = `
      const rl = require("readline").createInterface({ input: process.stdin });
      const lines = [];
      rl.on("line", (l) => lines.push(l));
      rl.on("close", () => console.log(lines.map(Number).reduce((a, b) => a + b, 0)));
    `;
    expect((await runJs(code, "1\n2\n3\n")).stdout).toBe("6\n");
  });

  it("reads input with process.stdin events", async () => {
    const code = `
      let data = "";
      process.stdin.on("data", (c) => (data += c));
      process.stdin.on("end", () => process.stdout.write(data.trim().split(" ").reverse().join(" ")));
    `;
    expect((await runJs(code, "a b c")).stdout).toBe("c b a");
  });

  it("reports errors with the message", async () => {
    const r = await runJs("const x = null; x.length;", "");
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toMatch(/TypeError/);
  });

  it("respects process.exit", async () => {
    const r = await runJs("console.log(1); process.exit(0); console.log(2);", "");
    expect(r).toEqual({ stdout: "1\n", stderr: "", exitCode: 0 });
  });

  it("waits for timers to finish", async () => {
    expect((await runJs("setTimeout(() => console.log('late'), 10);", "")).stdout).toBe("late\n");
  });

  it("explains unsupported modules", async () => {
    expect((await runJs("require('child_process')", "")).stderr).toMatch(/isn't available/);
  });
});
