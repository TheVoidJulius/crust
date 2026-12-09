import { sameIgnoringCase, tokens, verdictFor } from "../run/compare";
import { CPP_SERVICE } from "../run/cpp";
import type { Phase } from "../run/runner";
import type { RunResult, Verdict } from "../run/types";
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

const LABEL: Record<Verdict, string> = {
  passed: "Passed",
  wrong: "Wrong answer",
  "no-expected": "Ran",
  ok: "Ran",
  "compile-error": "Doesn't compile",
  "runtime-error": "Crashed",
  timeout: "Too slow",
  failed: "Couldn't run",
};

const EXPLAIN: Partial<Record<Verdict, string>> = {
  "compile-error": "The compiler found a mistake before running anything. The first error is usually the one to fix.",
  "runtime-error": "The program stopped with an error partway through.",
  timeout: "It didn't finish in time. Look for a loop that never ends, or one doing far too much work.",
  "no-expected": "There's no expected output for this example, so there's nothing to compare against.",
};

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
        ? "Loading Python. The first run takes a few seconds…"
        : total > 1
          ? `Running example ${Math.min(finished + 1, total)} of ${total}…`
          : "Running…";
  } else if (run.stopped) summary = "Stopped.";
  else if (verdicts[0] === "compile-error") summary = "Your code doesn't compile yet.";
  else if (compared === 0) summary = total > 1 ? `Ran ${total} examples.` : "Ran your code.";
  else if (passed === compared) summary = compared === 1 ? "Passed the example." : `Passed all ${compared} examples.`;
  else summary = `Passed ${passed} of ${compared} examples.`;

  const allGood = run.done && !run.stopped && compared > 0 && passed === compared;

  return (
    <section className="run-panel" aria-label="Results">
      <header className="run-head">
        <span className={`run-summary ${allGood ? "good" : ""}`} role="status">
          {!run.done && <span className="spinner" aria-hidden="true" />}
          {summary}
        </span>
        <button type="button" className="ws-ghost" onClick={onClose} aria-label="Close results">
          ✕
        </button>
      </header>

      {run.tests.map((t, i) => {
        const r = run.results[i];
        const v = verdicts[i];
        // After a compile error, the other examples would show the same thing.
        if (i > 0 && verdicts[0] === "compile-error") return null;
        return (
          <details key={i} className="run-case" open={v != null && v !== "passed"}>
            <summary>
              <span>{run.tests.length > 1 ? `Example ${i + 1}` : "Example"}</span>
              {v ? (
                <span className={`verdict ${verdictClass(v)}`}>{LABEL[v]}</span>
              ) : (
                <span className="verdict plain">{run.done ? "Not run" : "Waiting"}</span>
              )}
              {r?.timeMs != null && r.status !== "timeout" && <span className="run-time">{r.timeMs} ms</span>}
            </summary>
            {r && v && <CaseDetail result={r} test={t} verdict={v} />}
          </details>
        );
      })}

      {run.language === "cpp" && (
        <p className="run-note">
          C++ is compiled and run by{" "}
          <a href={CPP_SERVICE.url} target="_blank" rel="noopener">
            {CPP_SERVICE.name}
          </a>
          , a free public service, so your code is sent there. Python and JavaScript run inside your browser.
        </p>
      )}
    </section>
  );
}

function CaseDetail({ result, test, verdict }: { result: RunResult; test: TestCase; verdict: Verdict }) {
  const explain = EXPLAIN[verdict];
  if (verdict === "compile-error" || verdict === "failed") {
    return (
      <div className="run-body">
        {explain && <p className="run-explain">{explain}</p>}
        <pre className="run-err">{result.stderr || "No details were given."}</pre>
      </div>
    );
  }
  const caseOnly = verdict === "wrong" && sameIgnoringCase(result.stdout, test.expected);
  return (
    <div className="run-body">
      {explain && <p className="run-explain">{explain}</p>}
      {caseOnly && (
        <p className="run-explain">
          Only upper and lower case differ. Many problems accept any case (YES, yes, Yes), so check the statement.
        </p>
      )}
      <div className={test.expected.trim() ? "run-io" : "run-io single"}>
        <Output title="Your output" text={result.stdout} against={verdict === "wrong" ? test.expected : undefined} />
        {test.expected.trim() && <Output title="Expected" text={test.expected} />}
      </div>
      {result.stderr && (
        <>
          <h4 className="run-label">{result.status === "ok" ? "Debug output (stderr)" : "Error"}</h4>
          <pre className="run-err">{result.stderr}</pre>
        </>
      )}
      {result.status === "runtime-error" && result.exitCode != null && result.exitCode !== 1 && (
        <p className="run-explain">Exit code {result.exitCode}.</p>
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
