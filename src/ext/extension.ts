import { useSyncExternalStore } from "react";

/**
 * Talks to the Crust browser extension (see /extension). The extension's bridge script
 * answers window messages on Crust's pages; without it, nothing answers and Crust falls
 * back to opening Codeforces.
 */
export type ExtensionStatus = "checking" | "missing" | "ready";

export interface ProblemPage {
  url: string;
  html: string;
}

export interface Submitted {
  /** The Codeforces account that submitted, from the logged-in session. */
  handle: string;
  compiler: string;
  submittedAt: number;
}

type Reply = { source: "crust-extension"; id?: number; type?: string; version?: string; stage?: string } & (
  | { ok: true; data: unknown }
  | { ok: false; error: string }
);

let status: ExtensionStatus = "checking";
let version: string | null = null;
const subscribers = new Set<() => void>();
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
let nextId = 0;
const progressListeners = new Set<(stage: string) => void>();

/** Hears progress from a submission in flight, e.g. "verify" when you need to finish a check. */
export function onProgress(fn: (stage: string) => void): () => void {
  progressListeners.add(fn);
  return () => progressListeners.delete(fn);
}

function setStatus(next: ExtensionStatus, v: string | null = version) {
  if (next === status && v === version) return;
  status = next;
  version = v;
  subscribers.forEach((fn) => fn());
}

if (typeof window !== "undefined") {
  window.addEventListener("message", (event: MessageEvent<Reply>) => {
    if (event.source !== window || event.origin !== location.origin) return;
    const msg = event.data;
    if (!msg || msg.source !== "crust-extension") return;
    if (msg.type === "hello") {
      setStatus("ready", msg.version ?? null);
      return;
    }
    if (msg.type === "progress") {
      progressListeners.forEach((fn) => fn(msg.stage ?? ""));
      return;
    }
    const waiting = msg.id != null ? pending.get(msg.id) : undefined;
    if (!waiting) return;
    pending.delete(msg.id!);
    if (msg.ok) waiting.resolve(msg.data);
    else waiting.reject(new Error(msg.error));
  });
  // The bridge says hello when the page loads; ask again in case that was missed.
  send<{ version: string }>("ping", undefined, 1500).then(
    (r) => setStatus("ready", r.version),
    () => status === "checking" && setStatus("missing"),
  );
}

function send<T>(type: string, payload: unknown, timeoutMs: number): Promise<T> {
  const id = ++nextId;
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("The Crust extension didn't answer. Reload the page and try again."));
    }, timeoutMs);
    pending.set(id, {
      resolve: (v) => (clearTimeout(timer), resolve(v as T)),
      reject: (e) => (clearTimeout(timer), reject(e)),
    });
    window.postMessage({ source: "crust-page", id, type, payload }, location.origin);
  });
}

export const extension = {
  problem: (contestId: number, index: string) => send<ProblemPage>("problem", { contestId, index }, 45_000),
  submit: (contestId: number, index: string, language: string, source: string) =>
    // Long, because you may be finishing Codeforces' check before submitting.
    send<Submitted>("submit", { contestId, index, language, source }, 6 * 60_000),
};

export function useExtension(): { status: ExtensionStatus; version: string | null } {
  const s = useSyncExternalStore(
    (fn) => (subscribers.add(fn), () => subscribers.delete(fn)),
    () => status,
  );
  return { status: s, version };
}
