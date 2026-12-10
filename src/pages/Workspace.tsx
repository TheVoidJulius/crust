import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent } from "react";
import { Link, useLocation, useParams } from "react-router";
import { api, links, problemKey, type Problem } from "../api/codeforces";
import { useStore } from "../app/store";
import { cssVars } from "../components/parts";
import { ExtensionSetup } from "../components/ExtensionSetup";
import { RunPanel, type RunState } from "../components/RunPanel";
import { StatementView } from "../components/StatementView";
import { SubmitStatus } from "../components/SubmitStatus";
import { colorOf } from "../data/bands";
import { LANGUAGES, languageById } from "../data/languages";
import { TAG_HELP } from "../data/tags";
import { CodeEditor, monaco, type Shortcut } from "../editor/CodeEditor";
import { useExtension } from "../ext/extension";
import { useAsync } from "../hooks/useAsync";
import { useNow } from "../hooks/useNow";
import { useStatement } from "../hooks/useStatement";
import { useSubmission } from "../hooks/useSubmission";
import { codeFor, isEmptyDraft, loadDraft, saveDraft, type Draft, type TestCase } from "../lib/drafts";
import { fmt } from "../lib/format";
import { sameSamples } from "../lib/statement";
import { canRun, runOnce } from "../run/runner";

const SPLIT_KEY = "crust.split";
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = isMac ? "⌘" : "Ctrl";

/** The problem page: what to solve on the left, your code on the right. */
export function Workspace() {
  const { contestId = "", index = "" } = useParams();
  const ref = { contestId: Number(contestId), index: index.toUpperCase() };
  const valid = Number.isInteger(ref.contestId) && ref.contestId > 0 && /^[A-Z][0-9]?$/.test(ref.index);
  if (!valid) return <NotAProblem />;
  // A new key remounts everything, so drafts never leak between problems.
  return <ProblemWorkspace key={problemKey(ref)} contestId={ref.contestId} index={ref.index} />;
}

function NotAProblem() {
  return (
    <div className="ws-missing">
      <h2>That isn't a problem address</h2>
      <p className="sub">Problem pages look like /problem/4/A: the contest number, then the letter.</p>
      <Link className="btn" to="/practice">
        Find a problem
      </Link>
    </div>
  );
}

function useDraft(key: string) {
  const [draft, setDraft] = useState<Draft>(() => loadDraft(localStorage, key));
  const [savedAt, setSavedAt] = useState<number | null>(draft.updatedAt || null);
  const pending = useRef<Draft | null>(null);

  const flush = useCallback(() => {
    if (!pending.current) return;
    const saved = saveDraft(localStorage, key, pending.current);
    pending.current = null;
    setSavedAt(saved.updatedAt);
  }, [key]);

  // Save half a second after the last change, and whenever the page is left.
  useEffect(() => {
    if (!pending.current) return;
    const t = setTimeout(flush, 500);
    return () => clearTimeout(t);
  }, [draft, flush]);
  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  const update = useCallback((change: (d: Draft) => Draft) => {
    setDraft((d) => {
      const next = change(d);
      pending.current = next;
      return next;
    });
  }, []);

  return { draft, update, flush, savedAt };
}

function ProblemWorkspace({ contestId, index }: { contestId: number; index: string }) {
  // Opened from contest mode: the way back goes to the contest.
  const from = useLocation().state as {
    contest?: { id: number; name: string };
    path?: { id: string; title: string };
  } | null;
  const fromContest = from?.contest;
  const fromPath = from?.path;
  const key = `${contestId}${index}`;
  const set = useAsync(api.problemset, []);
  const problem: Problem =
    set.data?.problems.find((p) => p.contestId === contestId && p.index === index) ?? {
      contestId,
      index,
      name: `Problem ${key}`,
      tags: [],
    };
  const solvedCount = set.data?.problemStatistics.find((s) => s.contestId === contestId && s.index === index)?.solvedCount;
  const solvedByYou = useStore((s) => s.profile?.solved.has(key) ?? false);

  const { draft, update, flush, savedAt } = useDraft(key);
  const code = codeFor(draft);
  const [toast, setToast] = useState<{ text: string; link?: boolean } | null>(null);


  useEffect(() => {
    if (!toast) return;
    // Messages with a link stay longer, so there's time to use it.
    const t = setTimeout(() => setToast(null), toast.link ? 12000 : 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const draftRef = useRef(draft);
  draftRef.current = draft;
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);

  // With the extension: the statement right here, and submitting from Crust.
  const ext = useExtension();
  const { state: statement, retry: retryStatement } = useStatement(contestId, index, ext.status);
  const samples = statement.status === "ready" ? statement.statement.samples : null;
  // Fill in the examples from the statement when you haven't typed any of your own.
  useEffect(() => {
    if (!samples?.length) return;
    const blank = draftRef.current.tests.every((t) => !t.input.trim() && !t.expected.trim());
    if (blank) update((d) => ({ ...d, tests: samples.map((t) => ({ ...t })) }));
  }, [samples, update]);

  // New contests aren't in the problem list yet; the statement still knows the name.
  const listed = set.data?.problems.some((p) => p.contestId === contestId && p.index === index) ?? false;
  const statementName =
    statement.status === "ready" ? statement.statement.title.replace(/^[A-Z][0-9]?\.\s*/, "") : "";
  const name = listed || !statementName ? problem.name : statementName;
  useEffect(() => {
    document.title = `${key}. ${name} · Crust`;
    return () => {
      document.title = "Crust";
    };
  }, [key, name]);

  const submission = useSubmission(contestId, index);
  const submitHere = useCallback(() => {
    flush();
    const d = draftRef.current;
    const lang = languageById(d.language);
    if (isEmptyDraft({ ...d, tests: [] })) {
      setToast({ text: `That's still the ${lang.name} starter code. Write your solution first.` });
      return;
    }
    void submission.submit(lang.id, codeFor(d));
  }, [flush, submission]);

  const copyAndOpen = useCallback(async () => {
    flush();
    // Copy first: once the new tab takes focus, the browser no longer allows it.
    let copied = true;
    try {
      await navigator.clipboard.writeText(codeFor(draftRef.current));
    } catch {
      copied = false;
    }
    if (!copied) {
      // Leave the code selected so one Ctrl+C is all it takes.
      const ed = editorRef.current;
      const model = ed?.getModel();
      if (ed && model) {
        ed.focus();
        ed.setSelection(model.getFullModelRange());
      }
      setToast({ text: `Your browser blocked copying, so your code is selected. Press ${MOD}+C, then paste it on Codeforces.`, link: true });
      return;
    }
    window.open(links.problem({ contestId, index, name: "", tags: [] }), "_blank", "noopener");
    setToast({ text: "Code copied. Paste it into the Submit box on the Codeforces problem page." });
  }, [flush, contestId, index]);

  // Running the examples. Starting a new run stops the one before it.
  const [run, setRun] = useState<RunState | null>(null);
  const runCtl = useRef<AbortController | null>(null);
  useEffect(() => () => runCtl.current?.abort(), []);

  const stopRun = useCallback(() => runCtl.current?.abort(), []);
  const runExamples = useCallback(async () => {
    flush();
    const d = draftRef.current;
    const lang = languageById(d.language);
    if (!canRun(lang.id)) {
      setToast({ text: `Crust can't run ${lang.name} yet. Switch to C++, Python or JavaScript to run the examples here.` });
      return;
    }
    // With no examples, run once on empty input so you still see what the program prints.
    const tests = d.tests.length ? d.tests.map((t) => ({ ...t })) : [{ input: "", expected: "" }];
    runCtl.current?.abort();
    const ctl = new AbortController();
    runCtl.current = ctl;
    const source = codeFor(d);
    setRun({ language: lang.id, tests, results: tests.map(() => null), phase: "running", done: false });
    try {
      for (let i = 0; i < tests.length; i++) {
        const result = await runOnce(lang.id, source, tests[i].input, ctl.signal, (phase) =>
          setRun((s) => (s && runCtl.current === ctl ? { ...s, phase } : s)),
        );
        if (runCtl.current !== ctl) return;
        setRun((s) => s && { ...s, phase: "running", results: s.results.map((r, j) => (j === i ? result : r)) });
        // A compile error is the same for every example, so there's no point running the rest.
        if (result.status === "compile-error") break;
      }
      setRun((s) => s && { ...s, done: true });
    } catch (err) {
      if ((err as Error).name !== "AbortError") throw err;
      if (runCtl.current === ctl) setRun((s) => s && { ...s, done: true, stopped: true });
    }
  }, [flush]);
  const running = run != null && !run.done;
  // Results belong to the language they ran in, so switching language clears them.
  useEffect(() => {
    runCtl.current?.abort();
    setRun(null);
  }, [draft.language]);

  const shortcuts: Shortcut[] = [
    { keys: monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, run: () => void runExamples() },
    {
      keys: monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS,
      run: () => {
        flush();
        setToast({ text: "Saved in this browser." });
      },
    },
    {
      keys: monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter,
      run: () => (ext.status === "ready" ? submission.busy || submitHere() : void copyAndOpen()),
    },
  ];

  const language = languageById(draft.language);
  const split = useSplit();

  return (
    <div className="ws" style={cssVars({ "--split": split.ratio })} ref={split.container}>
      <aside className="ws-brief" aria-label="Problem">
        <div className="ws-crumbs">
          {fromContest ? (
            <>
              <Link to="/contests">Contests</Link>
              <span aria-hidden="true">/</span>
              <Link to={`/contest/${fromContest.id}`}>{fromContest.name}</Link>
            </>
          ) : fromPath ? (
            <>
              <Link to="/paths">Paths</Link>
              <span aria-hidden="true">/</span>
              <Link to={`/paths/${fromPath.id}`}>{fromPath.title}</Link>
            </>
          ) : (
            <Link to="/practice">Practice</Link>
          )}
          <span aria-hidden="true">/</span>
          <span>{key}</span>
        </div>
        <header className="ws-head">
          <span className="pcode">{key}</span>
          <h1>{name}</h1>
          <div className="ws-facts">
            {problem.rating != null && (
              <span className="prate" style={cssVars({ "--c": colorOf(problem.rating) })}>
                {problem.rating}
              </span>
            )}
            {solvedCount != null && <span>{fmt(solvedCount)} solved</span>}
            {solvedByYou && <span className="ws-mine">✓ You solved this</span>}
          </div>
          {problem.tags.length > 0 && (
            <ul className="ws-tags" aria-label="Topics">
              {problem.tags.map((t) => (
                <li key={t} title={TAG_HELP[t]}>
                  {t}
                </li>
              ))}
            </ul>
          )}
        </header>

        {statement.status === "ready" ? (
          <StatementView statement={statement.statement} url={statement.url} />
        ) : statement.status === "loading" ? (
          <div className="ws-statement loading" role="status">
            <span className="spinner" aria-hidden="true" /> Loading the statement from Codeforces…
          </div>
        ) : (
          <div className="ws-statement">
            <a className="btn" href={links.problem(problem)} target="_blank" rel="noopener">
              Read the statement
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
              </svg>
            </a>
            {statement.status === "error" ? (
              <p>
                Couldn't load the statement here: {statement.error}{" "}
                <button type="button" className="link" onClick={retryStatement}>
                  Try again
                </button>
              </p>
            ) : ext.status === "missing" ? (
              <>
                <p>The statement opens on Codeforces. The Crust extension shows it right here instead.</p>
                <ExtensionSetup />
              </>
            ) : null}
          </div>
        )}

        <Examples
          tests={draft.tests}
          onChange={(tests) => update((d) => ({ ...d, tests }))}
          fromStatement={samples && samples.length && !sameSamples(draft.tests, samples) ? samples : null}
        />
      </aside>

      <div
        className="ws-handle"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize panels"
        aria-valuenow={Math.round(split.ratio * 100)}
        aria-valuemin={25}
        aria-valuemax={65}
        tabIndex={0}
        onPointerDown={split.start}
        onKeyDown={split.key}
      />

      <section className="ws-code" aria-label="Your solution">
        <div className="ws-bar">
          <label className="ws-lang">
            <span className="sr">Language</span>
            <select value={draft.language} onChange={(e) => update((d) => ({ ...d, language: e.target.value }))}>
              {LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="ws-ghost"
            onClick={() => {
              update((d) => ({ ...d, code: { ...d.code, [d.language]: language.template } }));
              setToast({ text: `Back to the starter code. ${MOD}+Z in the editor brings yours back.` });
            }}
          >
            Reset to starter code
          </button>
          <SavedLabel at={savedAt} />
          {ext.status === "ready" ? (
            <button type="button" className="btn quiet ws-submit" onClick={submitHere} disabled={submission.busy}>
              {submission.busy ? "Submitting…" : "Submit"}
            </button>
          ) : (
            <button type="button" className="btn quiet ws-submit" onClick={copyAndOpen}>
              Copy and submit
            </button>
          )}
          {running ? (
            <button type="button" className="btn ws-run" onClick={stopRun}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="6" y="6" width="12" height="12" rx="2" />
              </svg>
              Stop
            </button>
          ) : (
            <button type="button" className="btn ws-run" onClick={() => void runExamples()}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
              </svg>
              Run examples
            </button>
          )}
        </div>
        <CodeEditor
          docKey={`${key}:${draft.language}`}
          value={code}
          language={language.monaco}
          onChange={(text) => update((d) => ({ ...d, code: { ...d.code, [d.language]: text } }))}
          shortcuts={shortcuts}
          onReady={(ed) => (editorRef.current = ed)}
        />
        {submission.state && (
          <SubmitStatus state={submission.state} contestId={contestId} onClose={submission.clear} />
        )}
        {run && <RunPanel run={run} onClose={() => (stopRun(), setRun(null))} />}
        <div className="ws-foot">
          <span>
            <kbd>{MOD}</kbd>+<kbd>Enter</kbd> run
          </span>
          <span>
            <kbd>{MOD}</kbd>+<kbd>S</kbd> save
          </span>
          <span>
            <kbd>{MOD}</kbd>+<kbd>Shift</kbd>+<kbd>Enter</kbd> {ext.status === "ready" ? "submit" : "copy and submit"}
          </span>
          <span className="ws-foot-note">Drafts stay in this browser.</span>
        </div>
      </section>

      {toast && (
        <div className="toast" role="status">
          {toast.text}
          {toast.link && (
            <>
              {" "}
              <a href={links.problem(problem)} target="_blank" rel="noopener">
                Open the problem on Codeforces
              </a>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** "Saved 2 min ago", kept current by the shared clock. */
function SavedLabel({ at }: { at: number | null }) {
  const now = useNow();
  return <span className="ws-saved">{at ? `Saved ${timeAgo(at, now)}` : "Not saved yet"}</span>;
}

function timeAgo(at: number, now: number): string {
  const s = Math.round((now - at) / 1000);
  if (s < 10) return "just now";
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  return new Date(at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

function Examples({
  tests,
  onChange,
  fromStatement,
}: {
  tests: TestCase[];
  onChange: (tests: TestCase[]) => void;
  /** The statement's examples, when they differ from what's here. */
  fromStatement: TestCase[] | null;
}) {
  const edit = (i: number, field: keyof TestCase, value: string) =>
    onChange(tests.map((t, j) => (j === i ? { ...t, [field]: value } : t)));

  return (
    <section className="ws-examples" aria-labelledby="ex-title">
      <div className="block-head">
        <h2 id="ex-title">Examples</h2>
        <button type="button" className="link" onClick={() => onChange([...tests, { input: "", expected: "" }])}>
          Add example
        </button>
      </div>
      {fromStatement ? (
        <p className="sub">
          These differ from the statement's examples.{" "}
          <button type="button" className="link" onClick={() => onChange(fromStatement.map((t) => ({ ...t })))}>
            Use the statement's {fromStatement.length === 1 ? "example" : `${fromStatement.length} examples`}
          </button>
        </p>
      ) : (
        <p className="sub">Your code runs on these. Add your own to check tricky cases.</p>
      )}
      {tests.length === 0 && <p className="empty">No examples yet.</p>}
      {tests.map((t, i) => (
        <div key={i} className="ex">
          <div className="ex-head">
            <span>Example {i + 1}</span>
            <button
              type="button"
              className="ws-ghost"
              aria-label={`Remove example ${i + 1}`}
              onClick={() => onChange(tests.filter((_, j) => j !== i))}
            >
              Remove
            </button>
          </div>
          <div className="ex-io">
            <label>
              <span>Input</span>
              <textarea
                value={t.input}
                aria-label={`Example ${i + 1} input`}
                spellCheck={false}
                rows={3}
                onChange={(e) => edit(i, "input", e.target.value)}
              />
            </label>
            <label>
              <span>Expected output</span>
              <textarea
                value={t.expected}
                aria-label={`Example ${i + 1} expected output`}
                spellCheck={false}
                rows={3}
                onChange={(e) => edit(i, "expected", e.target.value)}
              />
            </label>
          </div>
        </div>
      ))}
    </section>
  );
}

/** The draggable divider between the problem and the editor; the position is remembered. */
function useSplit() {
  const container = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(() => {
    const saved = Number(localStorage.getItem(SPLIT_KEY));
    return saved >= 0.25 && saved <= 0.65 ? saved : 0.4;
  });
  const clamp = (r: number) => Math.min(0.65, Math.max(0.25, r));

  useEffect(() => localStorage.setItem(SPLIT_KEY, ratio.toFixed(3)), [ratio]);

  const start = (e: PointerEvent<HTMLDivElement>) => {
    const box = container.current?.getBoundingClientRect();
    if (!box) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    document.body.classList.add("dragging");
    const move = (ev: globalThis.PointerEvent) => setRatio(clamp((ev.clientX - box.left) / box.width));
    const up = () => {
      document.body.classList.remove("dragging");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const key = (e: ReactKeyboardEvent) => {
    const step = e.key === "ArrowLeft" ? -0.02 : e.key === "ArrowRight" ? 0.02 : 0;
    if (!step) return;
    e.preventDefault();
    setRatio((r) => clamp(r + step));
  };

  return { container, ratio, start, key };
}
