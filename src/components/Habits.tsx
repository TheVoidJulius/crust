import { useMemo } from "react";
import type { Submission } from "../api/codeforces";
import { setWeeklyGoal, useStore } from "../app/store";
import { useNow } from "../hooks/useNow";
import { calendar, dayKey, MAX_GOAL, MIN_GOAL, shade, solvesPerDay, streak, weekProgress } from "../lib/habits";
import { cssVars } from "./parts";
import { dateFmt, t, tn } from "../i18n";
/** A month name over the first week of each month, skipping any that would crowd the one before. */
function monthLabels(weekStarts: Date[]): string[] {
  let lastShown = -3;
  return weekStarts.map((d, i) => {
    const starts = i === 0 || d.getMonth() !== weekStarts[i - 1].getMonth();
    // The first column gets a label only if the next month isn't about to start.
    const crowded = i - lastShown < 3 || (i === 0 && weekStarts.slice(1, 3).some((n) => n.getMonth() !== d.getMonth()));
    if (!starts || crowded) return "";
    lastShown = i;
    return dateFmt({ month: "short" }).format(d);
  });
}

const days = (n: number) => tn("time.days", n);

/** Your streak, this week's goal, and the last 16 weeks of solving. */
export function Habits({ subs }: { subs: Submission[] }) {
  const goal = useStore((s) => s.weeklyGoal);
  // Recompute when the day changes, not every second.
  const today = dayKey(new Date(useNow()));
  const { run, week, cal } = useMemo(() => {
    const now = new Date();
    const perDay = solvesPerDay(subs);
    return { run: streak(perDay, now), week: weekProgress(subs, goal, now), cal: calendar(perDay, now) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subs, goal, today]);

  const left = Math.max(0, week.goal - week.solved);
  return (
    <section className="habits" aria-labelledby="habits-title">
      <h3 id="habits-title">{t("habits.title")}</h3>
      <div className="habit-cards">
        <div className="habit">
          <span className="habit-label">{t("habits.streak")}</span>
          <span className="habit-big">{days(run.current)}</span>
          <span className="habit-note">
            {run.current === 0 ? t("habits.start") : run.today ? t("habits.today") : t("habits.keep")}
            {run.longest > 1 && " " + t("habits.longest", { n: days(run.longest) })}
          </span>
        </div>

        <div className={`habit${left === 0 ? " met" : ""}`}>
          <span className="habit-label">{t("habits.week")}</span>
          <span className="habit-big">
            {week.solved} <small>{tn("habits.ofGoal", week.goal)}</small>
          </span>
          <span className="goal-bar" aria-hidden="true">
            <i style={cssVars({ "--p": Math.min(1, week.solved / week.goal) })} />
          </span>
          <span className="habit-note">
            {left === 0
              ? week.weeksInARow > 1
                ? tn("habits.metRow", week.weeksInARow)
                : t("habits.met")
              : t("habits.toGo", { left, days: days(week.daysLeft) }) +
                (week.weeksInARow ? " " + tn("habits.soFar", week.weeksInARow) : "")}
          </span>
          <span className="goal-set" role="group" aria-label={t("habits.weeklyGoal")}>
            {t("habits.goal")}
            <button type="button" aria-label={t("habits.lower")} disabled={goal <= MIN_GOAL} onClick={() => setWeeklyGoal(goal - 1)}>
              −
            </button>
            <output aria-live="polite">{goal}</output>
            <button type="button" aria-label={t("habits.raise")} disabled={goal >= MAX_GOAL} onClick={() => setWeeklyGoal(goal + 1)}>
              +
            </button>
            {t("habits.aWeek")}
          </span>
        </div>
      </div>

      <div className="cal" role="img" aria-label={t("habits.calLabel")}>
        <div className="cal-months" aria-hidden="true">
          {monthLabels(cal.map((w) => w[0].date)).map((label, i) => (
            <span key={cal[i][0].key}>{label}</span>
          ))}
        </div>
        <div className="cal-grid">
          {cal.map((week) => (
            <div key={week[0].key} className="cal-week">
              {week.map((d) => (
                <i
                  key={d.key}
                  className={`s${shade(d.count)}${d.future ? " future" : ""}${d.key === today ? " today" : ""}`}
                  title={
                    d.future
                      ? undefined
                      : `${dateFmt({ weekday: "short", day: "numeric", month: "short" }).format(d.date)}: ${d.count ? t("habits.daySolved", { n: d.count }) : t("habits.nothing")}`
                  }
                />
              ))}
            </div>
          ))}
        </div>
        <div className="cal-key" aria-hidden="true">
          {t("habits.less")} <i className="s0" />
          <i className="s1" />
          <i className="s2" />
          <i className="s3" /> {t("habits.more")}
        </div>
      </div>
    </section>
  );
}
