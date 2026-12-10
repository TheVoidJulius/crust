import { useCallback, useEffect, useState } from "react";
import { extension, type ExtensionStatus } from "../ext/extension";
import { parseStatement, type Statement } from "../lib/statement";

export type StatementState =
  | { status: "off" }
  | { status: "loading" }
  | { status: "ready"; statement: Statement; url: string }
  | { status: "error"; error: string };

/** Statements already read this visit, so moving between problems doesn't fetch twice. */
const seen = new Map<string, { statement: Statement; url: string }>();

/** Loads a problem's statement through the extension, once it's known to be installed. */
export function useStatement(contestId: number, index: string, ext: ExtensionStatus) {
  const key = `${contestId}${index}`;
  const [state, setState] = useState<StatementState>(() => {
    const hit = seen.get(key);
    return hit ? { status: "ready", ...hit } : { status: ext === "ready" ? "loading" : "off" };
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (ext !== "ready") {
      setState((s) => (s.status === "ready" ? s : { status: "off" }));
      return;
    }
    const hit = seen.get(key);
    if (hit) {
      setState({ status: "ready", ...hit });
      return;
    }
    let live = true;
    setState({ status: "loading" });
    extension.problem(contestId, index).then(
      ({ url, html }) => {
        if (!live) return;
        const statement = parseStatement(html, url);
        if (!statement) {
          setState({ status: "error", error: "Codeforces sent a page without a statement on it." });
          return;
        }
        seen.set(key, { statement, url });
        setState({ status: "ready", statement, url });
      },
      (err: Error) => live && setState({ status: "error", error: err.message }),
    );
    return () => {
      live = false;
    };
  }, [contestId, index, key, ext, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
