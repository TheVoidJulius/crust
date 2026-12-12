import { useState } from "react";
import type { RatingChange, Submission } from "../api/codeforces";
import { dateFmt, t, type MessageKey } from "../i18n";
import { milestones } from "../lib/milestones";

const dayFmt = () => dateFmt({ day: "numeric", month: "short", year: "numeric" });

/** Badges for what you've done, worked out from your data each time. The next few to aim for show too. */
export function Milestones({ subs, history }: { subs: Submission[]; history: RatingChange[] }) {
  const [all, setAll] = useState(false);
  const list = milestones(subs, history, new Date());
  const earned = list.filter((m) => m.earned).sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  const next = list.filter((m) => !m.earned);
  const shown = all ? [...earned, ...next] : [...earned.slice(0, 6), ...next.slice(0, 3)];

  return (
    <section className="milestones" aria-labelledby="ms-title">
      <div className="block-head">
        <h3 id="ms-title">{t("ms.title")}</h3>
        <span className="sub" style={{ margin: 0 }}>
          {t("ms.count", { n: earned.length, all: list.length })}
        </span>
      </div>
      <ul className="ms-grid">
        {shown.map((m) => (
          <li key={m.id} className={m.earned ? "earned" : "next"}>
            <span className="ms-mark" aria-hidden="true">
              {m.earned ? "★" : "☆"}
            </span>
            <b>{t(`ms.${m.id}` as MessageKey)}</b>
            <span className="ms-desc">{t(`ms.${m.id}.d` as MessageKey)}</span>
            <span className="ms-when">
              {m.earned ? (m.at ? dayFmt().format(new Date(m.at * 1000)) : t("ms.done")) : t("ms.next")}
            </span>
          </li>
        ))}
      </ul>
      {(earned.length > 6 || next.length > 3) && (
        <button type="button" className="link" onClick={() => setAll(!all)}>
          {all ? t("cmp.fewer") : t("ms.all", { n: list.length })}
        </button>
      )}
    </section>
  );
}
