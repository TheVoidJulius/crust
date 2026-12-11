import { api } from "../api/codeforces";
import { ratingOf, setPractice, useStore } from "../app/store";
import { cssVars, ErrorNote, ProblemRows, Skeleton } from "../components/parts";
import { colorOf } from "../data/bands";
import { STARTER_TAGS, tagHelp } from "../data/tags";
import { useAsync } from "../hooks/useAsync";
import { MAX_LEVEL, MIN_LEVEL, pickProblems, targetLevel } from "../lib/practice";
import { PracticeNav } from "./Paths";
import { t } from "../i18n";

const clamp = (n: number) => Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, n));

export function Practice() {
  const profile = useStore((s) => s.profile);
  const rating = useStore(ratingOf);
  const { level: chosen, tag, hideSolved } = useStore((s) => s.practice);
  const target = targetLevel(rating);
  const level = chosen ?? target;
  const set = useAsync(api.problemset, []);

  const picked = set.data
    ? pickProblems(set.data.problems, set.data.problemStatistics, {
        level,
        tag,
        solved: hideSolved && profile ? profile.solved : new Set(),
      })
    : [];

  return (
    <>
      <PracticeNav />
      <h2>{t("nav.practice")}</h2>
      <p className="sub">
        {profile
          ? level === target
            ? t("practice.picked", { handle: profile.user.handle })
            : t("practice.showing", { level: String(level), target: String(target) })
          : t("practice.anon")}
      </p>

      <div className="controls">
        <div className="stepper" role="group" aria-label={t("practice.difficulty")}>
          <span className="stepper-label">{t("practice.difficulty")}</span>
          <button
            type="button"
            aria-label={t("practice.easier")}
            disabled={level <= MIN_LEVEL}
            onClick={() => setPractice({ level: clamp(level - 100) })}
          >
            −
          </button>
          <output aria-live="polite" style={cssVars({ "--lvl": colorOf(level) })}>
            {level}
          </output>
          <button
            type="button"
            aria-label={t("practice.harder")}
            disabled={level >= MAX_LEVEL}
            onClick={() => setPractice({ level: clamp(level + 100) })}
          >
            +
          </button>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={hideSolved && !!profile}
            disabled={!profile}
            onChange={(e) => setPractice({ hideSolved: e.target.checked })}
          />{" "}
          {t("practice.hideSolved")}
        </label>
      </div>

      <div className="chips" role="group" aria-label={t("practice.topic")}>
        <button type="button" className="chip" aria-pressed={tag === null} onClick={() => setPractice({ tag: null })}>
          {t("practice.anyTopic")}
        </button>
        {[...STARTER_TAGS, ...(tag && !(STARTER_TAGS as readonly string[]).includes(tag) ? [tag] : [])].map((name) => (
          <button key={name} type="button" className="chip" aria-pressed={tag === name} onClick={() => setPractice({ tag: name })}>
            {name}
          </button>
        ))}
      </div>
      <p className="taghelp" aria-live="polite">
        {tag ? tagHelp(tag) : t("practice.pickTopic")}
      </p>

      {set.error ? (
        <ErrorNote>{set.error.message}</ErrorNote>
      ) : !set.data ? (
        <Skeleton rows={8} />
      ) : picked.length ? (
        <ProblemRows problems={picked} />
      ) : (
        <div className="empty">
          <p>{tag ? t("practice.noneTag", { tag }) : t("practice.none")}</p>
          <button type="button" className="btn quiet" onClick={() => setPractice({ level: clamp(level + 100) })}>
            {t("practice.try", { level: String(level + 100) })}
          </button>
        </div>
      )}
    </>
  );
}
