import { Link } from "react-router";
import { api, links, type Contest, type Problem, type RatingChange, type Submission } from "../api/codeforces";
import { useAsync } from "../hooks/useAsync";
import { t, tn } from "../i18n";
import { clockText } from "../lib/contestMode";
import { liveResults, peers } from "../lib/roundReview";

/** After a rated round you took part in: your place and change, how people at your level did, and each problem. */
export function RoundReview({
  contest,
  entry,
  subs,
  problems,
  handle,
}: {
  contest: Contest;
  entry: RatingChange;
  subs: Submission[] | null;
  problems: Problem[];
  handle: string;
}) {
  const changes = useAsync(() => api.ratingChanges(contest.id), [contest.id]);
  const near = changes.data ? peers(changes.data, handle) : null;
  const results = subs && contest.startTimeSeconds != null ? liveResults(subs, contest.startTimeSeconds, contest.durationSeconds) : null;
  const delta = entry.newRating - entry.oldRating;

  return (
    <section className="round-review" aria-labelledby="rr-title">
      <h3 id="rr-title">{t("rr.title")}</h3>
      <div className="rr-top">
        <span className="rr-place">{t("rr.place", { rank: entry.rank })}</span>
        <span className={`delta ${delta >= 0 ? "up" : "down"}`}>
          {entry.oldRating} → {entry.newRating} ({delta >= 0 ? "+" : "−"}
          {Math.abs(delta)})
        </span>
      </div>
      {near && (
        <p className="rr-note">
          {t("rr.peers", { count: near.count, median: near.medianRank, pct: Math.round(near.beat * 100) })}
        </p>
      )}
      {results && problems.length > 0 && (
        <ul className="rr-list">
          {problems.map((p) => {
            const r = results.get(p.index);
            return (
              <li key={p.index} className={r?.solved ? "solved" : r?.wrong ? "tried" : ""}>
                <span className="cm-letter">{p.index}</span>
                <span className="rr-name">{p.name}</span>
                <span className="rr-status">
                  {r?.solved
                    ? `${t("cm.solvedAt", { time: clockText(r.solvedAfter ?? 0, false) })}${r.wrong ? ` · ${tn("cm.tries", r.wrong)}` : ""}`
                    : r?.wrong
                      ? tn("cm.tries", r.wrong)
                      : t("rr.notTried")}
                </span>
                {!r?.solved && (
                  <Link className="link" to={`/problem/${contest.id}/${p.index}`}>
                    {t("up.nav")}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="rr-note">
        {t("rr.editorial")}{" "}
        <a href={links.contest(contest.id)} target="_blank" rel="noopener">
          {t("cm.onCf")}
        </a>
      </p>
    </section>
  );
}
