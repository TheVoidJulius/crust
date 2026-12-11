import { useState } from "react";
import { api, type Contest, type Problem } from "../api/codeforces";
import type { Profile } from "../app/store";
import { t, fmtNum } from "../i18n";
import type { ProblemResult } from "../lib/contestMode";
import { divisionOf } from "../lib/contests";
import { estimateChange, scoreFrom, type Estimate } from "../lib/predict";
import { ErrorNote } from "./parts";

type Status = { kind: "idle" } | { kind: "loading" } | { kind: "done"; est: Estimate; at: number } | { kind: "none" } | { kind: "error"; message: string };

/** "Rating change estimate": on demand, because it downloads recent rounds' ratings. */
export function Predict({
  contest,
  profile,
  problems,
  results,
}: {
  contest: Contest;
  profile: Profile;
  problems: Problem[];
  results: Map<string, ProblemResult>;
}) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const d = divisionOf(contest.name);

  const run = async () => {
    setStatus({ kind: "loading" });
    try {
      const [rows, ratings] = await Promise.all([api.standingsRows(contest.id), api.recentRatings(contest.startTimeSeconds ?? Date.now() / 1000)]);
      const handle = profile.user.handle;
      const scores = rows
        .filter((r) => r.party.participantType === "CONTESTANT" && r.party.members.length === 1)
        .map((r) => ({ handle: r.party.members[0].handle, points: r.points, penalty: r.penalty }));
      const listed = scores.find((s) => s.handle.toLowerCase() === handle.toLowerCase());
      // Codeforces leaves some people out of the public standings; then your score comes from your submissions.
      const mine = listed ?? (results.size ? { handle, ...scoreFrom(results, problems, contest.type) } : null);
      if (!mine) return setStatus({ kind: "none" });
      const est = estimateChange({
        rows: scores,
        ratings,
        bounds: { below: d?.below, atLeast: d?.atLeast },
        me: { ...mine, handle, shown: profile.user.rating ?? 0, rounds: profile.history.length },
      });
      setStatus({ kind: "done", est, at: Date.now() });
    } catch (err) {
      setStatus({ kind: "error", message: err instanceof Error ? err.message : String(err) });
    }
  };

  const sign = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "±") + fmtNum(Math.abs(n));

  return (
    <section className="predict" aria-labelledby="predict-title" aria-live="polite">
      <h3 id="predict-title">{t("pred.title")}</h3>
      {status.kind === "done" ? (
        <>
          <div className="predict-num">
            <span className={status.est.delta >= 0 ? "up" : "down"}>{t("pred.about", { delta: sign(status.est.delta) })}</span>
            <span className="muted">{t("pred.place", { rank: status.est.rank, field: status.est.field })}</span>
          </div>
          {status.est.bonus > 0 && <p className="predict-note">{t("pred.bonus", { bonus: status.est.bonus })}</p>}
          <p className="predict-note">{t("pred.note")}</p>
          <button type="button" className="btn quiet small" onClick={run}>
            {t("pred.again")}
          </button>
        </>
      ) : (
        <>
          <p className="predict-note">{status.kind === "none" ? t("pred.notYet") : t("pred.explain")}</p>
          {status.kind === "error" && <ErrorNote>{status.message}</ErrorNote>}
          <button type="button" className="btn small" onClick={run} disabled={status.kind === "loading"}>
            {status.kind === "loading" ? t("pred.loading") : t("pred.go")}
          </button>
        </>
      )}
    </section>
  );
}

/** Whether to offer an estimate: a round rated for you that's running or just ended, before ratings are out. */
export function canPredict(contest: Contest, profile: Profile | null, nowSec: number, counts: boolean): boolean {
  if (!profile || !counts || contest.startTimeSeconds == null || nowSec < contest.startTimeSeconds) return false;
  if (profile.history.some((h) => h.contestId === contest.id)) return false;
  const end = contest.startTimeSeconds + contest.durationSeconds;
  return contest.phase !== "FINISHED" || nowSec - end < 3 * 86400;
}
