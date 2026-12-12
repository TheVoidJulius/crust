import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent } from "react";
import { Link, useLocation, useParams } from "react-router";
import { api, links, problemKey, type Problem } from "../api/codeforces";
import { useStore } from "../app/store";
import { cssVars } from "../components/parts";
import { ExtensionSetup } from "../components/ExtensionSetup";
import { RunPanel, type RunState } from "../components/RunPanel";
import { Stress } from "../components/Stress";
import { forgetStarter, myStarter, saveStarter, starterFor } from "../lib/templates";
import { StatementView } from "../components/StatementView";
import { SubmitStatus } from "../components/SubmitStatus";
import { Hints } from "../components/Hints";
import { colorOf } from "../data/bands";
import { LANGUAGES, languageById } from "../data/languages";
import { pathTitle } from "../data/paths";
import { dateFmt, t, tn } from "../i18n";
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
      <h2>{t("ws.notProblem")}</h2>
      <p className="sub">{t("ws.notProblemSub")}</p>
      <Link className="btn" to="/practice">
        {t("ws.find")}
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
      setToast({ text: t("ws.stillStarter", { lang: lang.name }) });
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
      setToast({ text: t("ws.copyBlocked", { mod: MOD }), link: true });
      return;
    }
    window.open(links.problem({ contestId, index, name: "", tags: [] }), "_blank", "noopener");
    setToast({ text: t("ws.copied") });
  }, [flush, contestId, index]);

  // Running the examples. Starting a new run stops the one before it.
  const [run, setRun] = useState<RunState | null>(null);
  const runCtl = useRef<AbortController | null>(null);
  const [stressOpen, setStressOpen] = useState(false);
  const [starterTick, setStarterTick] = useState(0);
  useEffect(() => () => runCtl.current?.abort(), []);

  const stopRun = useCallback(() => runCtl.current?.abort(), []);
  const runExamples = useCallback(async () => {
    flush();
    const d = draftRef.current;
    const lang = languageById(d.language);
    if (!canRun(lang.id)) {
      setToast({ text: t("ws.cantRun", { lang: lang.name }) });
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
        setToast({ text: t("ws.saved") });
      },
    },
    {
      keys: monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter,
      run: () => (ext.status === "ready" ? submission.busy || submitHere() : void copyAndOpen()),
    },
  ];

  const language = languageById(draft.language);
  // Read again whenever you save or forget your starter.
  const mine = useMemo(() => myStarter(language.id), [language.id, starterTick]);
  const split = useSplit();

  return (
    <div className="ws" style={cssVars({ "--split": split.ratio })} ref={split.container}>
      <aside className="ws-brief" aria-label={t("ws.problem")}>
        <div className="ws-crumbs">
          {fromContest ? (
            <>
              <Link to="/contests">{t("nav.contests")}</Link>
              <span aria-hidden="true">/</span>
              <Link to={`/contest/${fromContest.id}`}>{fromContest.name}</Link>
            </>
          ) : fromPath ? (
            <>
              <Link to="/paths">{t("paths.paths")}</Link>
              <span aria-hidden="true">/</span>
              <Link to={`/paths/${fromPath.id}`}>{pathTitle(fromPath)}</Link>
            </>
          ) : (
            <Link to="/practice">{t("nav.practice")}</Link>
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
            {solvedCount != null && <span>{t("common.nSolved", { n: fmt(solvedCount) })}</span>}
            {solvedByYou && <span className="ws-mine">✓ {t("ws.youSolved")}</span>}
          </div>
          {set.data && <Hints problemKey={key} contestId={contestId} tags={problem.tags} solved={solvedByYou} />}
        </header>

        {statement.status === "ready" ? (
          <StatementView statement={statement.statement} url={statement.url} />
        ) : statement.status === "loading" ? (
          <div className="ws-statement loading" role="status">
            <span className="spinner" aria-hidden="true" /> {t("ws.loadingStatement")}
          </div>
        ) : (
          <div className="ws-statement">
            <a className="btn" href={links.problem(problem)} target="_blank" rel="noopener">
              {t("ws.readStatement")}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
              </svg>
            </a>
            {statement.status === "error" ? (
              <p>
                {t("ws.statementError", { error: statement.error })}{" "}
                <button type="button" className="link" onClick={retryStatement}>
                  {t("ws.tryAgain")}
                </button>
              </p>
            ) : ext.status === "missing" ? (
              <>
                <p>{t("ws.opensOnCf")}</p>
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
        aria-label={t("ws.resize")}
        aria-valuenow={Math.round(split.ratio * 100)}
        aria-valuemin={25}
        aria-valuemax={65}
        tabIndex={0}
        onPointerDown={split.start}
        onKeyDown={split.key}
      />

      <section className="ws-code" aria-label={t("ws.solution")}>
        <div className="ws-bar">
          <label className="ws-lang">
            <span className="sr">{t("ws.language")}</span>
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
              update((d) => ({ ...d, code: { ...d.code, [d.language]: starterFor(d.language) } }));
              setToast({ text: t("ws.backToStarter", { mod: MOD }) });
            }}
          >
            {t("ws.reset")}
          </button>
          {mine != null && code === mine ? (
            <button
              type="button"
              className="ws-ghost"
              onClick={() => {
                forgetStarter(language.id);
                setStarterTick((n) => n + 1);
                update((d) => ({ ...d, code: { ...d.code, [d.language]: language.template } }));
                setToast({ text: t("tpl.forgot", { lang: language.name }) });
              }}
            >
              {t("tpl.forget")}
            </button>
          ) : (
            <button
              type="button"
              className="ws-ghost"
              title={t("tpl.saveHint")}
              onClick={() => {
                flush();
                saveStarter(language.id, codeFor(draftRef.current));
                setStarterTick((n) => n + 1);
                setToast({ text: t("tpl.saved", { lang: language.name }) });
              }}
            >
              {t("tpl.save")}
            </button>
          )}
          <SavedLabel at={savedAt} />
          {canRun(language.id) && (
            <button type="button" className="ws-ghost" aria-pressed={stressOpen} onClick={() => setStressOpen(!stressOpen)}>
              {t("stress.open")}
            </button>
          )}
          {ext.status === "ready" ? (
            <button type="button" className="btn quiet ws-submit" onClick={submitHere} disabled={submission.busy}>
              {submission.busy ? t("ws.submitting") : t("ws.submit")}
            </button>
          ) : (
            <button type="button" className="btn quiet ws-submit" onClick={copyAndOpen}>
              {t("ws.copySubmit")}
            </button>
          )}
          {running ? (
            <button type="button" className="btn ws-run" onClick={stopRun}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="6" y="6" width="12" height="12" rx="2" />
              </svg>
              {t("ws.stop")}
            </button>
          ) : (
            <button type="button" className="btn ws-run" onClick={() => void runExamples()}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
              </svg>
              {t("ws.runExamples")}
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
        {stressOpen && canRun(language.id) && (
          <Stress key={`${key}:${language.id}`} problem={key} language={language.id} getCode={() => (flush(), codeFor(draftRef.current))} onClose={() => setStressOpen(false)} />
        )}
        <div className="ws-foot">
          <span>
            <kbd>{MOD}</kbd>+<kbd>Enter</kbd> {t("ws.kRun")}
          </span>
          <span>
            <kbd>{MOD}</kbd>+<kbd>S</kbd> {t("ws.kSave")}
          </span>
          <span>
            <kbd>{MOD}</kbd>+<kbd>Shift</kbd>+<kbd>Enter</kbd> {ext.status === "ready" ? t("ws.kSubmit") : t("ws.kCopySubmit")}
          </span>
          <span className="ws-foot-note">{t("ws.drafts")}</span>
        </div>
      </section>

      {toast && (
        <div className="toast" role="status">
          {toast.text}
          {toast.link && (
            <>
              {" "}
              <a href={links.problem(problem)} target="_blank" rel="noopener">
                {t("ws.openOnCf")}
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
  return <span className="ws-saved">{at ? t("ws.savedAgo", { when: timeAgo(at, now) }) : t("ws.notSaved")}</span>;
}

function timeAgo(at: number, now: number): string {
  const s = Math.round((now - at) / 1000);
  if (s < 10) return t("ws.justNow");
  if (s < 60) return t("ws.secAgo", { s: String(s) });
  if (s < 3600) return t("ws.minAgo", { m: String(Math.floor(s / 60)) });
  return dateFmt({ day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(at));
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
        <h2 id="ex-title">{t("ws.examples")}</h2>
        <button type="button" className="link" onClick={() => onChange([...tests, { input: "", expected: "" }])}>
          {t("ws.addExample")}
        </button>
      </div>
      {fromStatement ? (
        <p className="sub">
          {t("ws.differ")}{" "}
          <button type="button" className="link" onClick={() => onChange(fromStatement.map((x) => ({ ...x })))}>
            {tn("ws.useStatement", fromStatement.length)}
          </button>
        </p>
      ) : (
        <p className="sub">{t("ws.examplesSub")}</p>
      )}
      {tests.length === 0 && <p className="empty">{t("ws.noExamples")}</p>}
      {tests.map((test, i) => (
        <div key={i} className="ex">
          <div className="ex-head">
            <span>{t("ws.example", { n: i + 1 })}</span>
            <button
              type="button"
              className="ws-ghost"
              aria-label={t("ws.removeExample", { n: i + 1 })}
              onClick={() => onChange(tests.filter((_, j) => j !== i))}
            >
              {t("ws.remove")}
            </button>
          </div>
          <div className="ex-io">
            <label>
              <span>{t("ws.input")}</span>
              <textarea
                value={test.input}
                aria-label={`${t("ws.example", { n: i + 1 })}: ${t("ws.input")}`}
                spellCheck={false}
                rows={3}
                onChange={(e) => edit(i, "input", e.target.value)}
              />
            </label>
            <label>
              <span>{t("ws.expected")}</span>
              <textarea
                value={test.expected}
                aria-label={`${t("ws.example", { n: i + 1 })}: ${t("ws.expected")}`}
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
