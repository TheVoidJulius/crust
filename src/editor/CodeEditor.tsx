import { useEffect, useRef } from "react";
import { useTheme } from "../app/theme";
import { applyTheme, monaco } from "./monaco";

export interface Shortcut {
  /** Monaco key binding, e.g. monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS */
  keys: number;
  run: () => void;
}

interface Props {
  /** Changing this swaps in a fresh document (another problem or language). */
  docKey: string;
  value: string;
  language: string;
  onChange: (code: string) => void;
  shortcuts?: Shortcut[];
  /** Receives the editor once it exists, for things like selecting all of the code. */
  onReady?: (editor: monaco.editor.IStandaloneCodeEditor) => void;
}

/** Monaco wrapped for React. It owns its text; the parent hears about changes through onChange. */
export function CodeEditor({ docKey, value, language, onChange, shortcuts = [], onReady }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const models = useRef(new Map<string, monaco.editor.ITextModel>());
  const latest = useRef({ onChange, shortcuts });
  latest.current = { onChange, shortcuts };
  const theme = useTheme();

  // Create the editor once.
  useEffect(() => {
    const ed = monaco.editor.create(host.current!, {
      automaticLayout: true,
      fontFamily: '"JetBrains Mono", ui-monospace, monospace',
      fontLigatures: false,
      fontSize: 14,
      lineHeight: 22,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      padding: { top: 14, bottom: 14 },
      renderLineHighlight: "all",
      smoothScrolling: true,
      cursorBlinking: "smooth",
      cursorSmoothCaretAnimation: "on",
      tabSize: 4,
      bracketPairColorization: { enabled: true },
      guides: { indentation: true, bracketPairs: false },
      overviewRulerBorder: false,
      hideCursorInOverviewRuler: true,
      scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10, useShadows: false },
      stickyScroll: { enabled: false },
      ariaLabel: "Code editor",
    });
    editor.current = ed;
    onReady?.(ed);
    const sub = ed.onDidChangeModelContent(() => latest.current.onChange(ed.getValue()));
    // Handlers are looked up when a key is pressed, so the latest ones always run.
    latest.current.shortcuts.forEach((s) =>
      ed.addCommand(s.keys, () => latest.current.shortcuts.find((x) => x.keys === s.keys)?.run()),
    );
    const all = models.current;
    return () => {
      sub.dispose();
      ed.dispose();
      all.forEach((m) => m.dispose());
      all.clear();
      editor.current = null;
    };
  }, []);

  // One model per document, so each keeps its own undo history and cursor.
  useEffect(() => {
    const ed = editor.current;
    if (!ed) return;
    let model = models.current.get(docKey);
    if (!model) {
      model = monaco.editor.createModel(value, language);
      models.current.set(docKey, model);
    } else if (model.getValue() !== value) {
      // The text changed from outside the editor (for example "Reset"); keep undo working.
      model.pushEditOperations([], [{ range: model.getFullModelRange(), text: value }], () => null);
    }
    monaco.editor.setModelLanguage(model, language);
    const previous = ed.getModel();
    if (previous !== model) {
      ed.setModel(model);
      // Keep typing after a language switch, but don't grab focus (and scroll) on first load.
      if (previous) ed.focus();
    }
  }, [docKey, value, language]);

  useEffect(() => applyTheme(theme), [theme]);

  return <div className="code-editor" ref={host} />;
}

export { monaco };
