import { useMemo } from "react";
import type { Submission } from "../api/codeforces";
import { setWeeklyGoal, useStore } from "../app/store";
import { useNow } from "../hooks/useNow";
import { calendar, dayKey, MAX_GOAL, MIN_GOAL, shade, solvesPerDay, streak, weekProgress } from "../lib/habits";
import { cssVars } from "./parts";

const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });
const monthFmt = new Intl.DateTimeFormat(undefined, { month: "short" });
/** A month name over the first week of each month, skipping any that would crowd the one before. */
function monthLabels(weekStarts: Date[]): string[] {
  let lastShown = -3;
  return weekStarts.map((d, i) => {
    const starts = i === 0 || d.getMonth() !== weekStarts[i - 1].getMonth();
    // The first column gets a label only if the next month isn't about to start.
    const crowded = i - lastShown < 3 || (i === 0 && weekStarts.slice(1, 3).some((n) => n.getMonth() !== d.getMonth()));
    if (!starts || crowded) return "";
    lastShown = i;
    return monthFmt.format(d);
  });
}

const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;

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
      <h3 id="habits-title">Keep it going</h3>
      <div className="habit-cards">
        <div className="habit">
          <span className="habit-label">Streak</span>
          <span className="habit-big">{days(run.current)}</span>
          <span className="habit-note">
            {run.current === 0
              ? "Solve a problem today to start one."
              : run.today
                ? "Solved today. See you tomorrow."
                : "Solve one today to keep it going."}
            {run.longest > 1 && ` Longest: ${days(run.longest)}.`}
          </span>
        </div>

        <div className={`habit${left === 0 ? " met" : ""}`}>
          <span className="habit-label">This week</span>
          <span className="habit-big">
            {week.solved} <small>of {week.goal} new problems</small>
          </span>
          <span className="goal-bar" aria-hidden="true">
            <i style={cssVars({ "--p": Math.min(1, week.solved / week.goal) })} />
          </span>
          <span className="habit-note">
            {left === 0
              ? week.weeksInARow > 1
                ? `Goal met, ${week.weeksInARow} weeks in a row.`
                : "Goal met. Nice work."
              : `${left} to go, ${days(week.daysLeft)} left.${week.weeksInARow ? ` Goal met ${week.weeksInARow} week${week.weeksInARow === 1 ? "" : "s"} in a row so far.` : ""}`}
          </span>
          <span className="goal-set" role="group" aria-label="Weekly goal">
            Goal
            <button type="button" aria-label="Lower the goal" disabled={goal <= MIN_GOAL} onClick={() => setWeeklyGoal(goal - 1)}>
              −
            </button>
            <output aria-live="polite">{goal}</output>
            <button type="button" aria-label="Raise the goal" disabled={goal >= MAX_GOAL} onClick={() => setWeeklyGoal(goal + 1)}>
              +
            </button>
            a week
          </span>
        </div>
      </div>

      <div className="cal" role="img" aria-label="Days you solved problems over the last 16 weeks">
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
                  title={d.future ? undefined : `${dayFmt.format(d.date)}: ${d.count ? `${d.count} solved` : "nothing solved"}`}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="cal-key" aria-hidden="true">
          Less <i className="s0" />
          <i className="s1" />
          <i className="s2" />
          <i className="s3" /> More
        </div>
      </div>
    </section>
  );
}
