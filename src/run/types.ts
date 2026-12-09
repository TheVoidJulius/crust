/** What happened when a program ran on one input. */
export type RunStatus = "ok" | "compile-error" | "runtime-error" | "timeout" | "failed";

export interface RunResult {
  status: RunStatus;
  stdout: string;
  /** Error output: compiler messages, tracebacks, or anything the program wrote to stderr. */
  stderr: string;
  /** Exit code when the program ran; 0 means it finished normally. */
  exitCode?: number;
  timeMs?: number;
}

/** The verdict for one example, after comparing the output with what was expected. */
export type Verdict = "passed" | "wrong" | "no-expected" | RunStatus;

/** Message for the cases where a run never produced output to compare. */
export const failed = (stderr: string): RunResult => ({ status: "failed", stdout: "", stderr });
