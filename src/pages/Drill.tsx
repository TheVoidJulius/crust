import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api, problemKey } from "../api/codeforces";
import { ratingOf, useStore } from "../app/store";
import { cssVars, ErrorNote } from "../components/parts";
import { colorOf } from "../data/bands";
import { useAsync } from "../hooks/useAsync";
import { useNow } from "../hooks/useNow";
import { t } from "../i18n";
import { clockText } from "../lib/contestMode";
import { DRILL_SIZE, drillLevel, drillSolves, pickDrill, readBest, readDrill, saveBest, writeDrill, type Drill as DrillState } from "../lib/drill";
import { MAX_LEVEL, MIN_LEVEL } from "../lib/practice";
import { PracticeNav } from "./Paths";

const REFRESH_MS = 30_000;

export function Drill() {
  const profile = useStore((s) => s.profile);
  const rating = useStore(ratingOf);
  const [drill, setDrillState] = useState(readDrill);
  const setDrill = (d: DrillState | null) => {
    writeDrill(d);
    setDrillState(d);
  };

  return (
    <>
      <PracticeNav />
      <h2>{t("drill.title")}</h2>
      <p className="sub">{t("drill.sub", { n: DRILL_SIZE })}</p>
      {!profile ? (
        <p className="empty">{t("drill.noHandle")}</p>
      ) : drill ? (
        <Running drill={drill} handle={profile.user.handle} onChange={setDrill} />
      ) : (
        <Setup initial={drillLevel(rating)} solved={profile.solved} onStart={setDrill} />
      )}
    </>
  );
}

function Setup({ initial, solved, onStart }: { initial: number; solved: ReadonlySet<string>; onStart: (d: DrillState) => void }) {
  const [level, setLevel] = useState(initial);
  const set = useAsync(api.problemset, []);
  const best = readBest(level);
  const start = () => {
    if (!set.data) return;
    const picked = pickDrill(set.data.problems, set.data.problemStatistics, level, solved);
    onStart({ level, start: Math.floor(Date.now() / 1000), problems: picked.map((p) => ({ contestId: p.contestId!, index: p.index, name: p.name })) });
  };
  return (
    <div className="drill-setup">
      <div className="stepper" role="group" aria-label={t("practice.difficulty")}>
        <span className="stepper-label">{t("practice.difficulty")}</span>
        <button type="button" aria-label={t("practice.easier")} disabled={level <= MIN_LEVEL} onClick={() => setLevel(level - 100)}>
          −
        </button>
        <output aria-live="polite" style={cssVars({ "--lvl": colorOf(level) })}>
          {level}
        </output>
        <button type="button" aria-label={t("practice.harder")} disabled={level >= MAX_LEVEL} onClick={() => setLevel(level + 100)}>
          +
        </button>
      </div>
      <p className="sub">{best ? t("drill.best", { time: clockText(best) }) : t("drill.noBest")}</p>
      {set.error && <ErrorNote>{set.error.message}</ErrorNote>}
      <button type="button" className="btn" onClick={start} disabled={!set.data}>
        {t("drill.start", { n: DRILL_SIZE })}
      </button>
    </div>
  );
}

function Running({ drill, handle, onChange }: { drill: DrillState; handle: string; onChange: (d: DrillState | null) => void }) {
  const now = Math.floor(useNow() / 1000);
  const [tick, setTick] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const running = drill.end == null;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => document.visibilityState === "visible" && setTick((n) => n + 1), REFRESH_MS);
    return () => clearInterval(id);
  }, [running]);
  const subs = useAsync(() => api.recentSubmissions(handle, 60), [handle, tick]);
  const solves = subs.data ? drillSolves(drill, subs.data) : new Map<string, number>();
  const done = solves.size === drill.problems.length && drill.problems.length > 0;

  // Everything solved: stop the clock at the last solve and keep the best time.
  useEffect(() => {
    if (!running || !done) return;
    const total = Math.max(...solves.values());
    setNewBest(saveBest(drill.level, total));
    onChange({ ...drill, end: drill.start + total });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, done]);

  const elapsed = (drill.end ?? now) - drill.start;
  return (
    <div className="drill">
      <div className={`cm-clock${running ? " run" : ""}`}>
        <span className="cm-label">{running ? t("drill.running", { level: String(drill.level) }) : done ? t("drill.done") : t("drill.ended")}</span>
        <span className="cm-time" role="timer">
          {clockText(elapsed)}
        </span>
        {!running && done && newBest && <p className="drill-best">{t("drill.newBest")}</p>}
        <div className="cm-actions">
          {running ? (
            <>
              <button type="button" className="btn quiet" onClick={() => setTick((n) => n + 1)} disabled={subs.loading}>
                {subs.loading ? t("cm.checking") : t("cm.refresh")}
              </button>
              <button type="button" className="btn quiet" onClick={() => onChange({ ...drill, end: now })}>
                {t("drill.end")}
              </button>
            </>
          ) : (
            <button type="button" className="btn" onClick={() => onChange(null)}>
              {t("drill.again")}
            </button>
          )}
        </div>
      </div>
      {subs.error && <ErrorNote>{subs.error.message}</ErrorNote>}
      <div className="plist cm-list">
        {drill.problems.map((p, i) => {
          const at = solves.get(problemKey(p));
          return (
            <Link key={problemKey(p)} className={`prow cm-row ${at != null ? "solved" : ""}`} to={`/problem/${p.contestId}/${p.index}`}>
              <span className="cm-letter">{i + 1}</span>
              <span>
                <span className="pname">{p.name}</span>
                {at != null && <span className="ptags">{t("cm.solvedAt", { time: clockText(at, false) })}</span>}
              </span>
              <span className="psolved">{at != null ? "✓" : ""}</span>
              <span />
            </Link>
          );
        })}
      </div>
      {running && <p className="hint">{t("drill.how")}</p>}
    </div>
  );
}
