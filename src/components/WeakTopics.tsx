import { Link, useNavigate } from "react-router";
import type { Submission } from "../api/codeforces";
import { setPractice } from "../app/store";
import { PATHS, pathTitle } from "../data/paths";
import { tagHelp } from "../data/tags";
import { t } from "../i18n";
import { overallSlip, topicStats, weakTopics } from "../lib/topics";
import { cssVars } from "./parts";

/** "Where you slip": the topics you get wrong on the first try more often than usual, with what to practise. */
export function WeakTopics({ subs }: { subs: Submission[] }) {
  const navigate = useNavigate();
  const stats = topicStats(subs);
  const tried = stats.reduce((n, s) => Math.max(n, s.tried), 0);
  if (tried < 5) return null;
  const weak = weakTopics(subs);
  const usual = Math.round((1 - overallSlip(subs)) * 100);

  return (
    <section className="weak" aria-labelledby="weak-title">
      <div className="block-head">
        <h3 id="weak-title">{t("weak.title")}</h3>
      </div>
      <p className="sub weak-sub">{t("weak.sub", { usual: String(usual) })}</p>
      {!weak.length ? (
        <p className="empty">{t("weak.none")}</p>
      ) : (
        <ul className="weak-list">
          {weak.map((w) => {
            const path = PATHS.find((p) => p.tag === w.tag);
            const rate = w.firstTry / w.tried;
            return (
              <li key={w.tag}>
                <div className="weak-head">
                  <b>{w.tag}</b>
                  <span className="mono">{Math.round(rate * 100)}%</span>
                </div>
                <div className="weak-bar" aria-hidden="true">
                  <div style={cssVars({ "--p": rate, "--u": usual / 100 })} />
                </div>
                <p className="weak-nums">
                  {t("weak.nums", { first: w.firstTry, tried: w.tried, solved: w.solved })}
                </p>
                {tagHelp(w.tag) && <p className="weak-help">{tagHelp(w.tag)}</p>}
                {path ? (
                  <Link className="link" to={`/paths/${path.id}`}>
                    {t("weak.path", { title: pathTitle(path) })}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      setPractice({ tag: w.tag, level: null });
                      navigate("/practice");
                    }}
                  >
                    {t("weak.practise", { tag: w.tag })}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
