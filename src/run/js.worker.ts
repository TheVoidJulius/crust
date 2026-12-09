/// <reference lib="webworker" />
import { runJs } from "./jsSandbox";

// One program at a time; the page stops this worker if a program runs too long.
self.onmessage = async (e: MessageEvent<{ id: number; code: string; input: string }>) => {
  const { id, code, input } = e.data;
  const start = performance.now();
  const outcome = await runJs(code, input);
  self.postMessage({ id, ...outcome, timeMs: Math.round(performance.now() - start) });
};
