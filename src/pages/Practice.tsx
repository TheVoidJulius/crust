import { api } from "../api/codeforces";
import { ratingOf, setPractice, useStore } from "../app/store";
import { cssVars, ErrorNote, ProblemRows, Skeleton } from "../components/parts";
import { colorOf } from "../data/bands";
import { STARTER_TAGS, TAG_HELP } from "../data/tags";
import { useAsync } from "../hooks/useAsync";
import { MAX_LEVEL, MIN_LEVEL, pickProblems, targetLevel } from "../lib/practice";
import { PracticeNav } from "./Paths";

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
      <h2>Practice</h2>
      <p className="sub">
        {profile
          ? level === target
            ? `Picked for ${profile.user.handle}: a little above your rating. Popular problems come first, since many solvers usually means a clear statement and fair tests.`
            : `Showing ${level}. Your suggested level is ${target}.`
          : "Popular problems at each difficulty. Enter your handle on the first tab to get a level picked for you and hide what you've solved."}
      </p>

      <div className="controls">
        <div className="stepper" role="group" aria-label="Difficulty">
          <span className="stepper-label">Difficulty</span>
          <button
            type="button"
            aria-label="Easier problems"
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
            aria-label="Harder problems"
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
          Hide problems I've solved
        </label>
      </div>

      <div className="chips" role="group" aria-label="Topic">
        <button type="button" className="chip" aria-pressed={tag === null} onClick={() => setPractice({ tag: null })}>
          Any topic
        </button>
        {STARTER_TAGS.map((t) => (
          <button key={t} type="button" className="chip" aria-pressed={tag === t} onClick={() => setPractice({ tag: t })}>
            {t}
          </button>
        ))}
      </div>
      <p className="taghelp" aria-live="polite">
        {tag ? (TAG_HELP[tag] ?? "") : "Pick a topic to see what it means and practise just that."}
      </p>

      {set.error ? (
        <ErrorNote>{set.error.message}</ErrorNote>
      ) : !set.data ? (
        <Skeleton rows={8} />
      ) : picked.length ? (
        <ProblemRows problems={picked} />
      ) : (
        <div className="empty">
          <p>No unsolved problems here{tag ? ` for ${tag}` : ""}. Nice work.</p>
          <button type="button" className="btn quiet" onClick={() => setPractice({ level: clamp(level + 100) })}>
            Try {level + 100}
          </button>
        </div>
      )}
    </>
  );
}
