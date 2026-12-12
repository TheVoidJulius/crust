import { useEffect, useRef, useState } from "react";
import { languageById } from "../data/languages";
import { t } from "../i18n";
import { GEN_TEMPLATES, readStress, stress, writeStress, type StressOutcome, type StressSetup } from "../lib/stress";
import { canRun, RUNNABLE, runOnce } from "../run/runner";
import { starterFor } from "../lib/templates";

const ROUNDS = [10, 50, 200];
const GEN_LANGS = ["python", "javascript"];

/**
 * Stress testing: a generator makes random small tests, and your solution is checked against
 * a slow but obviously right brute force until they disagree.
 */
export function Stress({ problem, language, getCode, onClose }: { problem: string; language: string; getCode: () => string; onClose: () => void }) {
  const [setup, setSetupState] = useState<StressSetup>(() => readStress(problem, language, starterFor(language)));
  const setSetup = (patch: Partial<StressSetup>) =>
    setSetupState((s) => {
      const next = { ...s, ...patch };
      writeStress(problem, next);
      return next;
    });
  const [rounds, setRounds] = useState(language === "cpp" ? 10 : 50);
  const [round, setRound] = useState(0);
  const [outcome, setOutcome] = useState<StressOutcome | "stopped" | null>(null);
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);
  const running = ctl.current != null && outcome == null && round > 0;

  const start = async () => {
    ctl.current?.abort();
    const c = new AbortController();
    ctl.current = c;
    setOutcome(null);
    setRound(0);
    try {
      const out = await stress((lang, code, input) => runOnce(lang, code, input, c.signal), { language, code: getCode() }, setup, rounds, (r) => {
        if (ctl.current === c) setRound(r);
      });
      if (ctl.current === c) setOutcome(out);
    } catch (err) {
      if ((err as Error).name !== "AbortError") throw err;
      if (ctl.current === c) setOutcome("stopped");
    }
  };
  const stop = () => ctl.current?.abort();

  const langSelect = (value: string, options: string[], onChange: (v: string) => void, label: string) => (
    <label className="st-lang">
      <span className="sr">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((id) => (
          <option key={id} value={id}>
            {languageById(id).name}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <section className="stress" aria-labelledby="st-title">
      <div className="st-head">
        <h3 id="st-title">{t("stress.title")}</h3>
        <button type="button" className="ws-ghost" onClick={() => (stop(), onClose())} aria-label={t("stress.close")}>
          ×
        </button>
      </div>
      <p className="st-how">{t("stress.how")}</p>
      <div className="st-cols">
        <div>
          <div className="st-label">
            <b>{t("stress.gen")}</b>
            {langSelect(setup.genLang, GEN_LANGS, (genLang) => setSetup({ genLang, gen: GEN_TEMPLATES[genLang] }), t("stress.gen"))}
          </div>
          <textarea className="st-code" spellCheck={false} value={setup.gen} onChange={(e) => setSetup({ gen: e.target.value })} aria-label={t("stress.gen")} />
        </div>
        <div>
          <div className="st-label">
            <b>{t("stress.brute")}</b>
            {langSelect(setup.bruteLang, Object.keys(RUNNABLE), (bruteLang) => setSetup({ bruteLang }), t("stress.brute"))}
          </div>
          <textarea className="st-code" spellCheck={false} value={setup.brute} onChange={(e) => setSetup({ brute: e.target.value })} aria-label={t("stress.brute")} />
        </div>
      </div>
      <div className="st-bar">
        <label>
          {t("stress.rounds")}{" "}
          <select value={rounds} onChange={(e) => setRounds(Number(e.target.value))}>
            {ROUNDS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {running ? (
          <button type="button" className="btn small" onClick={stop}>
            {t("ws.stop")}
          </button>
        ) : (
          <button type="button" className="btn small" onClick={() => void start()} disabled={!canRun(language)}>
            {t("stress.start")}
          </button>
        )}
        {(language === "cpp" || setup.bruteLang === "cpp") && <span className="muted st-note">{t("stress.cppSlow")}</span>}
      </div>
      <div className="st-out" role="status" aria-live="polite">
        {running && <p>{t("stress.round", { n: round, all: rounds })}</p>}
        {outcome === "stopped" && <p>{t("runp.stopped")}</p>}
        {outcome && outcome !== "stopped" && <Outcome out={outcome} />}
      </div>
    </section>
  );
}

function Outcome({ out }: { out: StressOutcome }) {
  if (out.kind === "passed") return <p className="st-good">{t("stress.passed", { n: out.rounds })}</p>;
  if (out.kind === "mismatch") {
    return (
      <>
        <p className="st-bad">{t("stress.mismatch", { n: out.round })}</p>
        <div className="st-cases">
          <Block label={t("stress.input")} text={out.input} copy />
          <Block label={t("stress.mine")} text={out.mine} />
          <Block label={t("stress.bruteOut")} text={out.brute} />
        </div>
      </>
    );
  }
  const who = { gen: t("stress.gen"), mine: t("stress.mine"), brute: t("stress.brute") }[out.which];
  return (
    <>
      <p className="st-bad">{t("stress.broke", { who, n: out.round, status: out.result.status })}</p>
      <div className="st-cases">
        {out.which !== "gen" && <Block label={t("stress.input")} text={out.input} copy />}
        <Block label={t("stress.errors")} text={out.result.stderr || out.result.stdout} />
      </div>
    </>
  );
}

function Block({ label, text, copy }: { label: string; text: string; copy?: boolean }) {
  return (
    <div className="st-block">
      <div className="st-label">
        <b>{label}</b>
        {copy && (
          <button type="button" className="link" onClick={() => void navigator.clipboard?.writeText(text)}>
            {t("stress.copy")}
          </button>
        )}
      </div>
      <pre>{text.length > 2000 ? text.slice(0, 2000) + "…" : text || " "}</pre>
    </div>
  );
}
