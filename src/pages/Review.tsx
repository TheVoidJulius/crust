import { useState } from "react";
import { Link } from "react-router";
import { useStore, type Profile } from "../app/store";
import { cssVars } from "../components/parts";
import { colorOf } from "../data/bands";
import { dateFmt, t, tn } from "../i18n";
import { droppedReviews, dropReview, dueNow, reviewItems, STAGES, type ReviewItem } from "../lib/review";
import { PracticeNav } from "./Paths";

/** Only problems first solved within this window, so a long history doesn't flood the list. */
const WINDOW = 90 * 86400;
/** How many due problems show at once. */
const SHOWN = 10;
const dayFmt = () => dateFmt({ day: "numeric", month: "short" });

function useReview(profile: Profile | null) {
  const [dropped, setDropped] = useState(droppedReviews);
  const now = Math.floor(Date.now() / 1000);
  const items = profile ? reviewItems(profile.subs, now - WINDOW).filter((i) => !dropped.has(i.key)) : [];
  const drop = (key: string) => {
    dropReview(key);
    setDropped(droppedReviews());
  };
  return { items, due: dueNow(items, now), drop };
}

export function Review() {
  const profile = useStore((s) => s.profile);
  const { items, due, drop } = useReview(profile);
  const later = items.filter((i) => !due.includes(i));

  return (
    <>
      <PracticeNav />
      <h2>{t("rev.title")}</h2>
      <p className="sub">{t("rev.sub", { a: STAGES[0], b: STAGES[1], c: STAGES[2] })}</p>
      {!profile ? (
        <p className="empty">{t("up.noHandle")}</p>
      ) : !items.length ? (
        <p className="empty">{t("rev.none")}</p>
      ) : (
        <>
          <h3 className="rev-head">{tn("rev.dueCount", due.length)}</h3>
          {due.length ? <ReviewRows items={due.slice(0, SHOWN)} onDrop={drop} /> : <p className="empty">{t("rev.nothingDue")}</p>}
          {due.length > SHOWN && <p className="sub rev-later">{t("rev.more", { n: due.length - SHOWN })}</p>}
          {later.length > 0 && (
            <p className="sub rev-later">
              {tn("rev.later", later.length, { date: dayFmt().format(new Date(later[0].due * 1000)) })}
            </p>
          )}
        </>
      )}
    </>
  );
}

function ReviewRows({ items, onDrop }: { items: ReviewItem[]; onDrop: (key: string) => void }) {
  return (
    <div className="plist">
      {items.map((i) => (
        <div key={i.key} className="rev-row">
          <Link className="prow" to={`/problem/${i.problem.contestId}/${i.problem.index}`}>
            <span className="pcode">{i.key}</span>
            <span>
              <span className="pname">{i.problem.name}</span>
              <span className="ptags">
                {t("rev.stage", { n: i.stage + 1, all: STAGES.length })} · {tn("cm.tries", i.wrong)}
              </span>
            </span>
            <span />
            <span className="prate" style={cssVars({ "--c": colorOf(i.problem.rating) })}>
              {i.problem.rating}
            </span>
          </Link>
          <button type="button" className="link rev-drop" onClick={() => onDrop(i.key)} aria-label={t("rev.dropLabel", { key: i.key })}>
            {t("rev.drop")}
          </button>
        </div>
      ))}
    </div>
  );
}

/** One line on "Your climb" when problems are due. */
export function ReviewTeaser({ profile }: { profile: Profile }) {
  const { due } = useReview(profile);
  if (!due.length) return null;
  return (
    <p className="cmp-cta up-cta">
      {tn("rev.teaser", due.length)} <Link to="/review">{t("rev.go")}</Link>
    </p>
  );
}
