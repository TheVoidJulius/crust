import { failed, type RunResult } from "./types";

/**
 * C++ is compiled and run by Compiler Explorer (godbolt.org), a free public service,
 * because compilers are far too big to ship in a web page. Your code is sent to it to run.
 */
export const CPP_SERVICE = { name: "Compiler Explorer", url: "https://godbolt.org" };
/** GCC 14.2 with C++20, close to what Codeforces offers. */
const COMPILER = "g142";
const FLAGS = "-O2 -std=c++20 -fdiagnostics-color=never";

interface Line {
  text: string;
}
interface Response {
  code: number;
  didExecute: boolean;
  timedOut?: boolean;
  execTime?: number | string;
  stdout: Line[];
  stderr: Line[];
  buildResult?: { code: number; timedOut?: boolean; stderr: Line[] };
}

// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;]*[A-Za-z]/g;
const text = (lines: Line[] = []) =>
  lines
    .map((l) => l.text.replace(ANSI, "").replaceAll("<source>", "solution.cpp"))
    .join("\n");
const withNewline = (s: string) => (s && !s.endsWith("\n") ? s + "\n" : s);

export async function runCpp(code: string, input: string, signal?: AbortSignal): Promise<RunResult> {
  let res: globalThis.Response;
  try {
    res = await fetch(`${CPP_SERVICE.url}/api/compiler/${COMPILER}/compile`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      signal,
      body: JSON.stringify({
        source: code,
        lang: "c++",
        allowStoreCodeDebug: false,
        options: {
          userArguments: FLAGS,
          executeParameters: { args: [], stdin: input },
          compilerOptions: { executorRequest: true, skipAsm: true },
          filters: { execute: true },
          tools: [],
          libraries: [],
        },
      }),
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    return failed(`Couldn't reach ${CPP_SERVICE.name} to run C++. Check your internet connection and try again.`);
  }
  if (res.status === 429) return failed(`${CPP_SERVICE.name} is busy. Wait a minute and run again.`);
  if (!res.ok) return failed(`${CPP_SERVICE.name} couldn't run the code right now (error ${res.status}). Try again soon.`);

  const r = (await res.json()) as Response;
  const build = r.buildResult;
  if (build && build.code !== 0) {
    return { status: build.timedOut ? "timeout" : "compile-error", stdout: "", stderr: text(build.stderr) };
  }
  const result: RunResult = {
    status: "ok",
    stdout: withNewline(text(r.stdout)),
    stderr: text(r.stderr),
    exitCode: r.code,
    timeMs: r.execTime == null ? undefined : Number(r.execTime),
  };
  if (r.timedOut) return { ...result, status: "timeout" };
  if (!r.didExecute) return { ...result, status: "failed", stderr: result.stderr || "The program didn't run." };
  if (r.code !== 0) return { ...result, status: "runtime-error" };
  return result;
}
