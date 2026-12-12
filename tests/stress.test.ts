import { describe, expect, it } from "vitest";
import { stress, type Run } from "../src/lib/stress";

// A fake runner: "gen" echoes its seed as a number, "sq" squares it, "buggy" is wrong on 3.
const run: Run = async (_lang, code, input) => {
  const n = Number(input.trim());
  if (code === "gen") return { status: "ok", stdout: `${n}\n`, stderr: "" };
  if (code === "sq") return { status: "ok", stdout: `${n * n}`, stderr: "" };
  if (code === "buggy") return { status: "ok", stdout: n === 3 ? "10" : `${n * n}\n`, stderr: "" };
  if (code === "crash") return { status: "runtime-error", stdout: "", stderr: "boom", exitCode: 1 };
  throw new Error(code);
};
const setup = { gen: "gen", genLang: "python", brute: "sq", bruteLang: "python" };

describe("stress", () => {
  it("passes when the outputs agree, ignoring spacing", async () => {
    const rounds: number[] = [];
    expect(await stress(run, { language: "cpp", code: "sq" }, setup, 5, (r) => rounds.push(r))).toEqual({ kind: "passed", rounds: 5 });
    expect(rounds).toEqual([1, 2, 3, 4, 5]);
  });

  it("stops at the first difference with the input", async () => {
    expect(await stress(run, { language: "cpp", code: "buggy" }, setup, 10)).toEqual({ kind: "mismatch", round: 3, input: "3\n", mine: "10", brute: "9" });
  });

  it("says which program broke", async () => {
    const out = await stress(run, { language: "cpp", code: "crash" }, setup, 10);
    expect(out).toMatchObject({ kind: "broke", round: 1, which: "mine", input: "1\n" });
    expect(await stress(run, { language: "cpp", code: "sq" }, { ...setup, gen: "crash" }, 10)).toMatchObject({ kind: "broke", which: "gen" });
  });
});
