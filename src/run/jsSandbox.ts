/**
 * Runs a Node-style JavaScript solution with the given input, the way Codeforces would:
 * input comes from fs.readFileSync(0), readline or process.stdin, and output goes to
 * console.log or process.stdout.write. Runs inside a worker, so a stuck program can be stopped.
 */
export interface JsOutcome {
  stdout: string;
  stderr: string;
  exitCode: number;
}

class Exit {
  constructor(readonly code: number) {}
}

/** Formats a value the way Node's console.log does for the common cases. */
function show(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "bigint") return `${value}n`;
  if (value instanceof Error) return value.stack ?? String(value);
  if (Array.isArray(value)) return `[ ${value.map((v) => (typeof v === "string" ? `'${v}'` : show(v))).join(", ")} ]`;
  if (value && typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

/** Only the lines from the user's own code, without the sandbox around it. */
function cleanStack(err: unknown): string {
  if (!(err instanceof Error)) return `Uncaught ${show(err)}`;
  const lines = (err.stack ?? `${err.name}: ${err.message}`).split("\n");
  const head = lines[0].startsWith(err.name) ? lines[0] : `${err.name}: ${err.message}`;
  const own = lines.slice(1).filter((l) => /solution\.js|<anonymous>|eval/.test(l) && !/jsSandbox/.test(l));
  return [head, ...own.slice(0, 5)].join("\n");
}

export async function runJs(code: string, input: string): Promise<JsOutcome> {
  let stdout = "";
  let stderr = "";
  const listeners: Record<string, ((arg?: string) => void)[]> = {};
  const readlines: { line: ((l: string) => void)[]; close: (() => void)[] }[] = [];
  let pendingTimers = 0;

  const on = (event: string, cb: (arg?: string) => void) => {
    (listeners[event] ??= []).push(cb);
  };
  const process = {
    stdin: {
      on(event: string, cb: (arg?: string) => void) {
        on(event, cb);
        return this;
      },
      setEncoding() {},
      resume() {},
      fd: 0,
    },
    stdout: { write: (s: unknown) => ((stdout += String(s)), true) },
    stderr: { write: (s: unknown) => ((stderr += String(s)), true) },
    exit: (code = 0) => {
      throw new Exit(code);
    },
    argv: ["node", "solution.js"],
    env: {},
    platform: "linux",
    hrtime: { bigint: () => BigInt(Math.round(performance.now() * 1e6)) },
  };
  const consoleShim = {
    log: (...args: unknown[]) => void (stdout += args.map(show).join(" ") + "\n"),
    info: (...args: unknown[]) => void (stdout += args.map(show).join(" ") + "\n"),
    error: (...args: unknown[]) => void (stderr += args.map(show).join(" ") + "\n"),
    warn: (...args: unknown[]) => void (stderr += args.map(show).join(" ") + "\n"),
    debug: (...args: unknown[]) => void (stderr += args.map(show).join(" ") + "\n"),
  };
  const require = (name: string) => {
    const mod = name.replace(/^node:/, "");
    if (mod === "fs")
      return {
        readFileSync: (file: unknown) => {
          if (file === 0 || file === "/dev/stdin") return input;
          throw new Error(`Only standard input can be read here, not "${String(file)}"`);
        },
      };
    if (mod === "readline")
      return {
        createInterface: () => {
          const rl = { line: [] as ((l: string) => void)[], close: [] as (() => void)[] };
          readlines.push(rl);
          const api = {
            on(event: string, cb: (l: string) => void) {
              if (event === "line") rl.line.push(cb);
              if (event === "close") rl.close.push(cb as () => void);
              return api;
            },
            close() {},
            [Symbol.asyncIterator]: async function* () {
              yield* splitLines(input);
            },
          };
          return api;
        },
      };
    throw new Error(`The module "${name}" isn't available when running in Crust`);
  };
  const timer = (delay = 0) =>
    new Promise<void>((resolve) => {
      pendingTimers++;
      globalThis.setTimeout(() => {
        pendingTimers--;
        resolve();
      }, delay);
    });
  const setTimeoutShim = (cb: () => void, delay?: number) => void timer(delay).then(cb);

  let exitCode = 0;
  const guard = async (work: () => unknown) => {
    try {
      await work();
    } catch (err) {
      if (err instanceof Exit) exitCode = err.code;
      else {
        stderr += cleanStack(err) + "\n";
        exitCode = 1;
      }
      return false;
    }
    return true;
  };

  const body = `"use strict";\n${code}\n//# sourceURL=solution.js`;
  const ran = await guard(() => {
    const fn = new Function("require", "process", "console", "module", "exports", "setTimeout", "setImmediate", body);
    return fn(require, process, consoleShim, { exports: {} }, {}, setTimeoutShim, (cb: () => void) => setTimeoutShim(cb, 0));
  });

  // Feed the input to anything that's listening for it, then let pending work finish.
  if (ran) {
    await guard(async () => {
      listeners.data?.forEach((cb) => cb(input));
      listeners.end?.forEach((cb) => cb());
      for (const rl of readlines) {
        for (const line of splitLines(input)) rl.line.forEach((cb) => cb(line));
        rl.close.forEach((cb) => cb());
      }
      await new Promise((r) => globalThis.setTimeout(r, 0));
      while (pendingTimers > 0) await new Promise((r) => globalThis.setTimeout(r, 5));
    });
  }
  return { stdout, stderr, exitCode };
}

/** Input lines as readline gives them: no line endings, and no empty line after a final newline. */
function splitLines(input: string): string[] {
  const lines = input.split(/\r?\n/);
  if (lines.at(-1) === "") lines.pop();
  return lines;
}
