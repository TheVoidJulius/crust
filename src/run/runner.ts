import { runCpp } from "./cpp";
import JsWorker from "./js.worker?worker";
import PythonWorker from "./python.worker?worker";
import { failed, type RunResult } from "./types";

/** Languages Crust can run, and how long a program may take on one example. */
export const RUNNABLE: Record<string, { limitMs: number }> = {
  cpp: { limitMs: 30_000 }, // includes compiling on Compiler Explorer, which has its own time limit
  python: { limitMs: 10_000 },
  javascript: { limitMs: 5_000 },
};
export const canRun = (language: string) => language in RUNNABLE;

/** What the page shows while a run is getting ready. */
export type Phase = "loading-python" | "running";

interface Reply {
  type?: string;
  id?: number;
  exitCode: number;
  stdout: string;
  stderr: string;
  timeMs: number;
  message?: string;
}

/**
 * Runs programs in a worker. A program that runs past its time limit can't be interrupted,
 * so the whole worker is stopped and a fresh one starts on the next run.
 */
class WorkerRunner {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private nextId = 0;

  constructor(
    private readonly make: () => Worker,
    /** Python workers say "ready" once Pyodide has loaded; JavaScript ones are ready at once. */
    private readonly waitsForReady: boolean,
  ) {}

  private start(): Promise<void> {
    if (this.worker && this.ready) return this.ready;
    const worker = this.make();
    this.worker = worker;
    this.ready = this.waitsForReady
      ? new Promise<void>((resolve, reject) => {
          const listen = (e: MessageEvent<Reply>) => {
            if (e.data.type === "ready") resolve();
            else if (e.data.type === "load-error") reject(new Error(e.data.message));
            else return;
            worker.removeEventListener("message", listen);
          };
          worker.addEventListener("message", listen);
          worker.addEventListener("error", () => reject(new Error("The Python runner couldn't start.")), { once: true });
        })
      : Promise.resolve();
    this.ready.catch(() => this.stop());
    return this.ready;
  }

  stop() {
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
  }

  get isLoaded() {
    return this.worker !== null;
  }

  async run(code: string, input: string, limitMs: number, signal: AbortSignal): Promise<RunResult> {
    await this.start();
    const worker = this.worker!;
    const id = ++this.nextId;
    return new Promise<RunResult>((resolve, reject) => {
      const finish = () => {
        clearTimeout(timer);
        worker.removeEventListener("message", listen);
        signal.removeEventListener("abort", abort);
      };
      const listen = (e: MessageEvent<Reply>) => {
        if (e.data.id !== id) return;
        finish();
        const { exitCode, stdout, stderr, timeMs } = e.data;
        resolve({ status: exitCode === 0 ? "ok" : "runtime-error", stdout, stderr, exitCode, timeMs });
      };
      const timer = setTimeout(() => {
        finish();
        this.stop();
        resolve({ status: "timeout", stdout: "", stderr: "", timeMs: limitMs });
      }, limitMs);
      const abort = () => {
        finish();
        this.stop();
        reject(new DOMException("Stopped", "AbortError"));
      };
      worker.addEventListener("message", listen);
      signal.addEventListener("abort", abort, { once: true });
      worker.postMessage({ id, code, input });
    });
  }
}

const js = new WorkerRunner(() => new JsWorker(), false);
const python = new WorkerRunner(() => new PythonWorker(), true);

/** Runs a program once. Throws an AbortError if the signal stops it. */
export async function runOnce(
  language: string,
  code: string,
  input: string,
  signal: AbortSignal,
  onPhase?: (phase: Phase) => void,
): Promise<RunResult> {
  const limit = RUNNABLE[language]?.limitMs;
  if (!limit) return failed("Crust can't run this language yet.");
  if (language === "cpp") {
    onPhase?.("running");
    const timeout = AbortSignal.timeout(limit);
    try {
      return await runCpp(code, input, AbortSignal.any([signal, timeout]));
    } catch (err) {
      if (timeout.aborted && !signal.aborted) return { status: "timeout", stdout: "", stderr: "", timeMs: limit };
      throw err;
    }
  }
  const runner = language === "python" ? python : js;
  if (language === "python" && !runner.isLoaded) onPhase?.("loading-python");
  try {
    // Loading Python can take a while the first time; the time limit only starts once it's loaded.
    const result = await runner.run(code, input, limit, signal);
    return result;
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    return failed(
      language === "python"
        ? `Python couldn't load: ${(err as Error).message}. Check your internet connection and try again.`
        : String((err as Error).message),
    );
  }
}
