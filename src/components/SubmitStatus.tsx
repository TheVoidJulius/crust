import { links } from "../api/codeforces";
import type { SubmitState } from "../hooks/useSubmission";
import { t } from "../i18n";
import { describeVerdict } from "../lib/verdicts";

/** The strip under the editor that follows a submission from sending to its verdict. */
export function SubmitStatus({
  state,
  contestId,
  onClose,
}: {
  state: SubmitState;
  contestId: number;
  onClose: () => void;
}) {
  let body: React.ReactNode;
  let tone = "plain";
  let busy = false;

  if (state.phase === "sending") {
    busy = true;
    body = state.waitingForYou ? (
      <>
        <strong>{t("sub.overToYou")}</strong>
        <span>{t("sub.check")}</span>
      </>
    ) : (
      t("sub.submitting")
    );
  } else if (state.phase === "error") {
    tone = "bad";
    body = <>{t("sub.notSubmitted")} {state.error}</>;
  } else {
    const view = state.sub ? describeVerdict(state.sub) : { text: t("sub.waiting"), tone: "plain", final: false };
    tone = view.tone;
    busy = !view.final && !state.slow;
    const sub = state.sub;
    const facts =
      view.final && sub && sub.verdict !== "COMPILATION_ERROR"
        ? [
            sub.timeConsumedMillis != null && `${sub.timeConsumedMillis} ms`,
            sub.memoryConsumedBytes != null && `${Math.round(sub.memoryConsumedBytes / 1024)} KB`,
          ].filter(Boolean)
        : [];
    body = (
      <>
        <strong>{view.text}</strong>
        {facts.length > 0 && <span className="sub-facts">{facts.join(" · ")}</span>}
        {state.slow && <span>{t("sub.slow")}</span>}
        <span className="sub-who">
          {t("sub.as", { handle: state.handle })}
          {state.compiler && ` · ${state.compiler}`}
        </span>
        {sub ? (
          <a href={links.submission(contestId, sub.id)} target="_blank" rel="noopener">
            {t("sub.view")}
          </a>
        ) : (
          state.slow && (
            <a href={`https://codeforces.com/submissions/${encodeURIComponent(state.handle)}`} target="_blank" rel="noopener">
              {t("sub.yours")}
            </a>
          )
        )}
      </>
    );
  }

  return (
    <div className={`submit-status ${tone}`} role="status">
      {busy && <span className="spinner" aria-hidden="true" />}
      <span className="submit-text">{body}</span>
      {!busy && (
        <button type="button" className="ws-ghost" onClick={onClose} aria-label={t("sub.close")}>
          ✕
        </button>
      )}
    </div>
  );
}
