import { sameIgnoringCase, tokens, verdictFor } from "../run/compare";
import { CPP_SERVICE } from "../run/cpp";
import type { Phase } from "../run/runner";
import type { RunResult, Verdict } from "../run/types";
import { t, tn, tx } from "../i18n";
import type { TestCase } from "../lib/drafts";

export interface RunState {
  language: string;
  tests: TestCase[];
  /** One entry per example; null until that example has run. */
  results: (RunResult | null)[];
  phase: Phase;
  done: boolean;
  stopped?: boolean;
}

const label = (v: Verdict): string =>
  ({
    passed: t("runp.passed"),
    wrong: tx("verdict.WRONG_ANSWER", "Wrong answer"),
    "no-expected": t("runp.ran"),
    ok: t("runp.ran"),
    "compile-error": t("runp.noCompile"),
    "runtime-error": t("runp.crashed"),
    timeout: t("runp.tooSlow"),
    failed: t("runp.couldntRun"),
  })[v];

const explainFor = (v: Verdict): string | undefined =>
  ({
    "compile-error": t("runp.explainCompile"),
    "runtime-error": t("runp.explainRuntime"),
    timeout: t("runp.explainTimeout"),
    "no-expected": t("runp.explainNoExpected"),
  })[v as string];

const verdictClass = (v: Verdict) =>
  v === "passed" ? "good" : v === "no-expected" || v === "ok" ? "plain" : "bad";

export function RunPanel({ run, onClose }: { run: RunState; onClose: () => void }) {
  const total = run.tests.length;
  const finished = run.results.filter(Boolean).length;
  const verdicts = run.results.map((r, i) => (r ? verdictFor(r, run.tests[i].expected) : null));
  const passed = verdicts.filter((v) => v === "passed").length;
  const compared = run.tests.filter((t) => t.expected.trim()).length;

  let summary: string;
  if (!run.done) {
    summary =
      run.phase === "loading-python"
        ? t("runp.loadingPython")
        : total > 1
          ? t("runp.runningN", { i: Math.min(finished + 1, total), n: total })
          : t("run.running");
  } else if (run.stopped) summary = t("runp.stopped");
  else if (verdicts[0] === "compile-error") summary = t("runp.doesntCompile");
  else if (compared === 0) summary = total > 1 ? t("runp.ranN", { n: total }) : t("runp.ranCode");
  else if (passed === compared) summary = tn("runp.passedAll", compared);
  else summary = t("runp.passedSome", { passed, n: compared });

  const allGood = run.done && !run.stopped && compared > 0 && passed === compared;

  return (
    <section className="run-panel" aria-label={t("runp.results")}>
      <header className="run-head">
        <span className={`run-summary ${allGood ? "good" : ""}`} role="status">
          {!run.done && <span className="spinner" aria-hidden="true" />}
          {summary}
        </span>
        <button type="button" className="ws-ghost" onClick={onClose} aria-label={t("runp.close")}>
          ✕
        </button>
      </header>

      {run.tests.map((test, i) => {
        const r = run.results[i];
        const v = verdicts[i];
        // After a compile error, the other examples would show the same thing.
        if (i > 0 && verdicts[0] === "compile-error") return null;
        return (
          <details key={i} className="run-case" open={v != null && v !== "passed"}>
            <summary>
              <span>{run.tests.length > 1 ? t("ws.example", { n: i + 1 }) : t("runp.example")}</span>
              {v ? (
                <span className={`verdict ${verdictClass(v)}`}>{label(v)}</span>
              ) : (
                <span className="verdict plain">{run.done ? t("runp.notRun") : t("runp.waiting")}</span>
              )}
              {r?.timeMs != null && r.status !== "timeout" && <span className="run-time">{r.timeMs} ms</span>}
            </summary>
            {r && v && <CaseDetail result={r} test={test} verdict={v} />}
          </details>
        );
      })}

      {run.language === "cpp" && (
        <p className="run-note">
          {t("runp.cpp1")}{" "}
          <a href={CPP_SERVICE.url} target="_blank" rel="noopener">
            {CPP_SERVICE.name}
          </a>
          {t("runp.cpp2")}
        </p>
      )}
    </section>
  );
}

function CaseDetail({ result, test, verdict }: { result: RunResult; test: TestCase; verdict: Verdict }) {
  const explain = explainFor(verdict);
  if (verdict === "compile-error" || verdict === "failed") {
    return (
      <div className="run-body">
        {explain && <p className="run-explain">{explain}</p>}
        <pre className="run-err">{result.stderr || t("runp.noDetails")}</pre>
      </div>
    );
  }
  const caseOnly = verdict === "wrong" && sameIgnoringCase(result.stdout, test.expected);
  return (
    <div className="run-body">
      {explain && <p className="run-explain">{explain}</p>}
      {caseOnly && (
        <p className="run-explain">
          {t("runp.caseOnly")}
        </p>
      )}
      <div className={test.expected.trim() ? "run-io" : "run-io single"}>
        <Output title={t("runp.yourOutput")} text={result.stdout} against={verdict === "wrong" ? test.expected : undefined} />
        {test.expected.trim() && <Output title={t("runp.expected")} text={test.expected} />}
      </div>
      {result.stderr && (
        <>
          <h4 className="run-label">{result.status === "ok" ? t("runp.debug") : t("runp.error")}</h4>
          <pre className="run-err">{result.stderr}</pre>
        </>
      )}
      {result.status === "runtime-error" && result.exitCode != null && result.exitCode !== 1 && (
        <p className="run-explain">{t("runp.exit", { code: String(result.exitCode) })}</p>
      )}
    </div>
  );
}

/** Output with the lines that differ from the expected answer marked. */
function Output({ title, text, against }: { title: string; text: string; against?: string }) {
  const lines = text.replace(/\n$/, "").split("\n");
  const expected = against?.replace(/\n$/, "").split("\n");
  const differs = (i: number) => {
    if (!expected) return false;
    const a = tokens(lines[i] ?? "");
    const b = tokens(expected[i] ?? "");
    return a.length !== b.length || a.some((t, j) => t !== b[j]);
  };
  return (
    <div>
      <h4 className="run-label">{title}</h4>
      <pre className="run-out">
        {text === "" ? (
          <span className="run-empty">(nothing)</span>
        ) : (
          lines.map((line, i) => (
            <span key={i} className={differs(i) ? "diff" : undefined}>
              {line}
              {"\n"}
            </span>
          ))
        )}
        {expected && expected.length > lines.length && <span className="diff missing">(missing lines)</span>}
      </pre>
    </div>
  );
}
