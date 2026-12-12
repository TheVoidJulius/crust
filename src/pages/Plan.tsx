import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { setPractice, useStore, type Profile } from "../app/store";
import { cssVars } from "../components/parts";
import { bandOf, colorOf } from "../data/bands";
import { dateFmt, t, tn } from "../i18n";
import { currentWeek, makePlan, PER_WEEK, PLAN_LENGTHS, planWeeks, readPlan, writePlan, type Plan as PlanState } from "../lib/plan";

const dayFmt = () => dateFmt({ day: "numeric", month: "short" });
const WEEK = 7 * 86400;

export function Plan() {
  const profile = useStore((s) => s.profile);
  const [plan, setPlanState] = useState(readPlan);
  const setPlan = (p: PlanState | null) => {
    writePlan(p);
    setPlanState(p);
  };

  return (
    <>
      <h2>{t("plan.title")}</h2>
      {!profile ? (
        <p className="empty">{t("drill.noHandle")}</p>
      ) : plan ? (
        <PlanView plan={plan} profile={profile} onClear={() => setPlan(null)} />
      ) : (
        <Setup profile={profile} onStart={setPlan} />
      )}
    </>
  );
}

function Setup({ profile, onStart }: { profile: Profile; onStart: (p: PlanState) => void }) {
  const rating = profile.user.rating ?? null;
  const goal = makePlan(rating, 8, 0).goal;
  return (
    <div className="plan-setup">
      <p className="sub">{t("plan.sub", { goal: String(goal), band: bandOf(goal).name, n: PER_WEEK })}</p>
      <div className="plan-lengths">
        {PLAN_LENGTHS.map((w) => (
          <button key={w} type="button" className="btn quiet" onClick={() => onStart(makePlan(rating, w, Math.floor(Date.now() / 1000)))}>
            {tn("plan.weeks", w)}
          </button>
        ))}
      </div>
    </div>
  );
}

function PlanView({ plan, profile, onClear }: { plan: PlanState; profile: Profile; onClear: () => void }) {
  const navigate = useNavigate();
  const now = Math.floor(Date.now() / 1000);
  const weeks = planWeeks(plan, profile.subs, profile.history);
  const current = currentWeek(plan, now);
  const rating = profile.user.rating ?? 0;
  const reached = rating >= plan.goal;
  const practise = (level: number) => {
    setPractice({ level, tag: null });
    navigate("/practice");
  };

  return (
    <div className="plan">
      <p className="sub">
        {t("plan.aim", { band: bandOf(plan.goal).name, goal: String(plan.goal), date: dayFmt().format(new Date((plan.start + plan.weeks * WEEK) * 1000)) })}{" "}
        {reached ? <b className="plan-reached">{t("plan.reached")}</b> : current >= plan.weeks ? t("plan.over") : t("plan.weekOf", { n: current + 1, all: plan.weeks })}
      </p>
      <ol className="plan-weeks">
        {weeks.map((w) => {
          const state = w.index < current ? "past" : w.index === current ? "now" : "next";
          return (
            <li key={w.index} className={state}>
              <div className="plan-when">
                <b>{t("plan.week", { n: w.index + 1 })}</b>
                <span className="muted">{dayFmt().format(new Date(w.start * 1000))}</span>
              </div>
              <div className="plan-goals">
                <div>
                  <span>{t("plan.problems", { n: PER_WEEK })} </span>
                  <span className="prate" style={cssVars({ "--c": colorOf(w.level) })}>
                    {w.level}+
                  </span>
                  <span className={`mono plan-count${w.solved >= PER_WEEK ? " met" : ""}`}>
                    {Math.min(w.solved, PER_WEEK)}/{PER_WEEK}
                  </span>
                </div>
                <div>
                  <span>{t("plan.round")}</span>
                  <span className={`mono plan-count${w.rounds >= 1 ? " met" : ""}`}>{Math.min(w.rounds, 1)}/1</span>
                </div>
              </div>
              {state === "now" && (
                <div className="plan-actions">
                  <button type="button" className="btn small" onClick={() => practise(w.level)}>
                    {t("practice.try", { level: String(w.level) })}
                  </button>
                  <Link className="btn quiet small" to="/contests">
                    {t("climb.allContests")}
                  </Link>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <button type="button" className="link" onClick={onClear}>
        {t("plan.clear")}
      </button>
    </div>
  );
}

/** One line on "Your climb": start a plan, or where this week stands. */
export function PlanTeaser({ profile }: { profile: Profile }) {
  const plan = readPlan();
  const now = Math.floor(Date.now() / 1000);
  if (!plan) {
    return (
      <p className="cmp-cta up-cta">
        <Link to="/plan">{t("plan.cta")}</Link> {t("plan.ctaRest")}
      </p>
    );
  }
  const i = currentWeek(plan, now);
  if (i < 0 || i >= plan.weeks) return null;
  const w = planWeeks(plan, profile.subs, profile.history)[i];
  return (
    <p className="cmp-cta up-cta">
      <Link to="/plan">{t("plan.teaser", { n: i + 1, all: plan.weeks })}</Link> {t("plan.teaserRest", { solved: Math.min(w.solved, PER_WEEK), per: PER_WEEK, level: String(w.level) })}
    </p>
  );
}
