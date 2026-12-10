import { useCallback, useEffect, useRef, useState } from "react";
import { api, type Submission } from "../api/codeforces";
import { markSolved } from "../app/store";
import { extension, onProgress } from "../ext/extension";
import { describeVerdict, findSubmission } from "../lib/verdicts";

export type SubmitState =
  /** waitingForYou: Codeforces' anti-bot check is open in its tab for you to finish. */
  | { phase: "sending"; waitingForYou?: boolean }
  | { phase: "judging"; handle: string; compiler: string; submittedAt: number; sub?: Submission; slow?: boolean }
  | { phase: "error"; error: string };

const POLL_MS = 3000;
/** After this long, stop watching and point to Codeforces instead. */
const GIVE_UP_MS = 5 * 60_000;

/** Submits through the extension, then follows the verdict with the public API. */
export function useSubmission(contestId: number, index: string) {
  const [state, setState] = useState<SubmitState | null>(null);
  const generation = useRef(0);

  const submit = useCallback(
    async (language: string, source: string) => {
      const gen = ++generation.current;
      setState({ phase: "sending" });
      const stop = onProgress((stage) => {
        if (stage === "verify" && gen === generation.current) setState({ phase: "sending", waitingForYou: true });
      });
      try {
        const r = await extension.submit(contestId, index, language, source);
        if (gen === generation.current) setState({ phase: "judging", ...r });
      } catch (err) {
        if (gen === generation.current) setState({ phase: "error", error: (err as Error).message });
      } finally {
        stop();
      }
    },
    [contestId, index],
  );

  const judging = state?.phase === "judging" ? state : null;
  const done = judging?.sub ? describeVerdict(judging.sub).final : false;

  // Poll until the verdict is final.
  useEffect(() => {
    if (!judging || done || judging.slow) return;
    const gen = generation.current;
    const started = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const subs = await api.recentSubmissions(judging.handle, 10);
        if (gen !== generation.current) return;
        const sub = findSubmission(subs, contestId, index, judging.submittedAt);
        if (sub) {
          setState((s) => (s?.phase === "judging" ? { ...s, sub } : s));
          if (describeVerdict(sub).final) {
            if (sub.verdict === "OK") markSolved(judging.handle, `${contestId}${index}`);
            return;
          }
        }
      } catch {
        // The API can be busy; just try again on the next tick.
      }
      if (Date.now() - started > GIVE_UP_MS) {
        setState((s) => (s?.phase === "judging" ? { ...s, slow: true } : s));
        return;
      }
      timer = setTimeout(tick, POLL_MS);
    };
    timer = setTimeout(tick, 1500);
    return () => clearTimeout(timer);
    // Restart only for a new submission, not for each verdict update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [judging?.submittedAt, judging?.handle, done, judging?.slow, contestId, index]);

  const clear = useCallback(() => {
    generation.current++;
    setState(null);
  }, []);

  return { state, submit, clear, busy: state?.phase === "sending" || (judging != null && !done && !judging.slow) };
}
