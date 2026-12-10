import { t } from "../i18n";
import { useEffect, useRef } from "react";
import type { Statement } from "../lib/statement";

const MATH = /\$\$\$\$\$\$([\s\S]+?)\$\$\$\$\$\$|\$\$\$([\s\S]+?)\$\$\$/g;

// KaTeX only loads when a statement is shown, which needs the extension.
const loadKatex = () =>
  Promise.all([import("katex"), import("katex/dist/katex.min.css")]).then(([m]) => m.default);
type Katex = Awaited<ReturnType<typeof loadKatex>>;

/** Replaces $$$…$$$ (inline) and $$$$$$…$$$$$$ (display) maths in text with KaTeX. */
function renderMath(root: HTMLElement, katex: Katex) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) {
    const t = walker.currentNode as Text;
    if (t.data.includes("$$$")) nodes.push(t);
  }
  for (const node of nodes) {
    const frag = document.createDocumentFragment();
    let last = 0;
    for (const m of node.data.matchAll(MATH)) {
      frag.append(node.data.slice(last, m.index));
      const display = m[1] != null;
      const span = document.createElement("span");
      // KaTeX escapes everything it outputs, so this HTML is safe.
      span.innerHTML = katex.renderToString((m[1] ?? m[2]).trim(), { displayMode: display, throwOnError: false });
      frag.append(span);
      last = m.index + m[0].length;
    }
    frag.append(node.data.slice(last));
    node.replaceWith(frag);
  }
}

/** Shows sanitized statement HTML (see lib/statement.ts) with its maths drawn. */
function Html({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = html;
    if (!html.includes("$$$")) return;
    let live = true;
    loadKatex().then((katex) => live && renderMath(el, katex));
    return () => {
      live = false;
    };
  }, [html]);
  return <div className="st-body" ref={ref} />;
}

export function StatementView({ statement, url }: { statement: Statement; url: string }) {
  const s = statement;
  return (
    <article className="statement" aria-label={t("ws.statement")}>
      <div className="st-limits">
        {s.timeLimit && <span>⏱ {s.timeLimit}</span>}
        {s.memoryLimit && <span>💾 {s.memoryLimit}</span>}
        <a href={url} target="_blank" rel="noopener">
          {t("cm.onCf")}
        </a>
      </div>
      {s.legend && <Html html={s.legend} />}
      {s.input && (
        <>
          <h3>{t("st.input")}</h3>
          <Html html={s.input} />
        </>
      )}
      {s.output && (
        <>
          <h3>{t("st.output")}</h3>
          <Html html={s.output} />
        </>
      )}
      {s.interaction && (
        <>
          <h3>{t("st.interaction")}</h3>
          <Html html={s.interaction} />
        </>
      )}
      {s.note && (
        <>
          <h3>{t("st.note")}</h3>
          <Html html={s.note} />
        </>
      )}
    </article>
  );
}
