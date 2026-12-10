import { useEffect } from "react";
import { markGuideRead } from "../app/store";
import { verdictList } from "../data/verdicts";
import { t, type MessageKey } from "../i18n";

const divisions = (): string[][] => [
  ["Div. 4", t("learn.under", { r: "1400" }), t("learn.div4")],
  ["Div. 3", t("learn.under", { r: "1600" }), t("learn.div3")],
  [t("div.educational"), t("learn.under", { r: "2100" }), t("learn.edu")],
  ["Div. 2", t("learn.under", { r: "2100" }), t("learn.div2")],
  ["Div. 1 + 2", t("learn.everyone"), t("learn.div12")],
  ["Div. 1", t("learn.andUp", { r: "1900" }), t("learn.div1")],
];

const STEPS = ["register", "readA", "submit", "system", "editorial"] as const;

export function Learn() {
  // Opening the guide ticks it off the first-steps checklist.
  useEffect(markGuideRead, []);

  return (
    <>
      <h2>{t("learn.title")}</h2>
      <p className="sub">{t("learn.sub")}</p>
      <ol className="timeline">
        {STEPS.map((s) => (
          <li key={s}>
            <h3>{t(`learn.${s}.h` as MessageKey)}</h3>
            <p>
              {s === "submit" ? (
                <>
                  {t("learn.submit.p1")} <span className="v bad">{t("learn.submit.sample")}</span>
                  {t("learn.submit.p2")}
                </>
              ) : (
                t(`learn.${s}.p` as MessageKey)
              )}
            </p>
          </li>
        ))}
      </ol>

      <h2 className="spaced">{t("learn.judge")}</h2>
      <p className="sub">{t("learn.judgeSub")}</p>
      <dl className="verdicts">
        {verdictList().map((v) => (
          <div key={v.code}>
            <dt>
              <span className={`v ${v.tone}`}>{v.sample}</span>
            </dt>
            <dd>{v.help}</dd>
          </div>
        ))}
      </dl>

      <h2 className="spaced">{t("learn.count")}</h2>
      <p className="sub">{t("learn.countSub")}</p>
      <div className="table-wrap">
        <table className="divs">
          <thead>
            <tr>
              <th scope="col">{t("learn.colRound")}</th>
              <th scope="col">{t("learn.colRated")}</th>
              <th scope="col">{t("learn.colGood")}</th>
            </tr>
          </thead>
          <tbody>
            {divisions().map(([round, rated, good]) => (
              <tr key={round}>
                <td>{round}</td>
                <td className="mono">{rated}</td>
                <td>{good}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="sub after">{t("learn.after")}</p>
    </>
  );
}
