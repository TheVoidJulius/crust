import type { TestCase } from "./drafts";

/**
 * Turns a Codeforces problem page into a safe statement for Crust to show: only plain
 * formatting tags survive, links and images must point to the web, and the examples are
 * pulled out as text so they can fill in the Examples panel.
 */
export interface Statement {
  title: string;
  timeLimit: string;
  memoryLimit: string;
  /** Sanitized HTML, still holding $$$…$$$ maths for the page to render. */
  legend: string;
  input: string;
  output: string;
  interaction: string;
  note: string;
  samples: TestCase[];
}

const CF = "https://codeforces.com";

const ALLOWED = new Set([
  "p", "div", "span", "br", "b", "strong", "i", "em", "u", "s", "sub", "sup", "small", "big",
  "ul", "ol", "li", "pre", "code", "center", "blockquote", "hr",
  "table", "thead", "tbody", "tr", "td", "th", "img", "a", "h1", "h2", "h3", "h4",
]);
/** Elements dropped along with everything inside them. */
const DROPPED = new Set(["script", "style", "iframe", "object", "embed", "form", "input", "button", "textarea", "select", "svg", "math", "link", "meta", "noscript", "template"]);
const KEEP_CLASSES = /^(tex-font-style-\w+|tex-span|tex-graphics|tex-tabular)$/;

function safeUrl(value: string | null, base: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, base);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Puts MathJax-rendered maths back to $$$…$$$ text, for pages read after MathJax ran. */
function unrenderMath(root: Element) {
  root.querySelectorAll('script[type^="math/tex"]').forEach((s) => {
    const display = /mode=display/.test(s.getAttribute("type") ?? "");
    const fence = display ? "$$$$$$" : "$$$";
    s.replaceWith(root.ownerDocument.createTextNode(`${fence}${s.textContent ?? ""}${fence}`));
  });
  root.querySelectorAll(".MathJax_Preview, .MathJax, .MathJax_Display, .MJX_Assistive_MathML, mjx-container").forEach((e) =>
    e.remove(),
  );
}

function clean(node: Element, base: string) {
  for (const child of [...node.children]) {
    const tag = child.tagName.toLowerCase();
    if (DROPPED.has(tag)) {
      child.remove();
      continue;
    }
    clean(child, base);
    if (!ALLOWED.has(tag)) {
      child.replaceWith(...child.childNodes); // keep the text, lose the tag
      continue;
    }
    const keep: [string, string][] = [];
    const classes = (child.getAttribute("class") ?? "").split(/\s+/).filter((c) => KEEP_CLASSES.test(c));
    if (classes.length) keep.push(["class", classes.join(" ")]);
    if (tag === "a") {
      const href = safeUrl(child.getAttribute("href"), base);
      if (href) keep.push(["href", href], ["target", "_blank"], ["rel", "noopener noreferrer"]);
    }
    if (tag === "img") {
      const src = safeUrl(child.getAttribute("src"), base);
      if (!src) {
        child.remove();
        continue;
      }
      keep.push(["src", src], ["alt", child.getAttribute("alt") ?? ""], ["loading", "lazy"]);
    }
    if (tag === "td" || tag === "th") {
      for (const a of ["colspan", "rowspan"]) {
        const v = child.getAttribute(a);
        if (v && /^\d{1,2}$/.test(v)) keep.push([a, v]);
      }
    }
    for (const a of [...child.attributes]) child.removeAttribute(a.name);
    for (const [k, v] of keep) child.setAttribute(k, v);
  }
}

/** Section content without its heading ("Input", "Note", …), as safe HTML. */
function section(root: Element, selector: string, base: string): string {
  const el = root.querySelector(selector);
  if (!el) return "";
  const copy = el.cloneNode(true) as Element;
  copy.querySelector(":scope > .section-title")?.remove();
  clean(copy, base);
  return copy.innerHTML.trim();
}

/** The text of an example box, line by line. */
function preText(pre: Element): string {
  const exact = pre.getAttribute("data-content");
  if (exact != null) return exact;
  const lines = pre.querySelectorAll(".test-example-line");
  if (lines.length) return [...lines].map((l) => l.textContent ?? "").join("\n") + "\n";
  const copy = pre.cloneNode(true) as Element;
  copy.querySelectorAll("br").forEach((br) => br.replaceWith(pre.ownerDocument.createTextNode("\n")));
  const text = copy.textContent ?? "";
  return text.replace(/^\n/, "").replace(/\s*$/, "\n");
}

/** The value of a header line like "time limit per test: 1 second". */
function property(root: Element, selector: string): string {
  const el = root.querySelector(selector)?.cloneNode(true) as Element | undefined;
  if (!el) return "";
  el.querySelector(".property-title")?.remove();
  return (el.textContent ?? "").trim();
}

export function parseStatement(html: string, pageUrl = CF): Statement | null {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const root = doc.querySelector(".problem-statement");
  if (!root) return null;
  unrenderMath(root);

  const samples: TestCase[] = [];
  root.querySelectorAll(".sample-test").forEach((block) => {
    const inputs = block.querySelectorAll(".input pre");
    const outputs = block.querySelectorAll(".output pre");
    inputs.forEach((pre, i) => {
      const out = outputs[i];
      samples.push({ input: preText(pre), expected: out ? preText(out) : "" });
    });
  });

  // The legend is the unnamed block right after the header.
  const legendEl = root.querySelector(":scope > .header + div:not([class])");
  let legend = "";
  if (legendEl) {
    const copy = legendEl.cloneNode(true) as Element;
    clean(copy, pageUrl);
    legend = copy.innerHTML.trim();
  }

  return {
    title: (root.querySelector(".header .title")?.textContent ?? "").trim(),
    timeLimit: property(root, ".header .time-limit"),
    memoryLimit: property(root, ".header .memory-limit"),
    legend,
    input: section(root, ".input-specification", pageUrl),
    output: section(root, ".output-specification", pageUrl),
    interaction: section(root, ".interaction-specification", pageUrl),
    note: section(root, ".note", pageUrl),
    samples,
  };
}

/** True when the examples in a draft are the statement's, or empty. */
export function sameSamples(a: TestCase[], b: TestCase[]): boolean {
  const norm = (s: string) => s.replace(/\r/g, "").trim();
  return a.length === b.length && a.every((t, i) => norm(t.input) === norm(b[i].input) && norm(t.expected) === norm(b[i].expected));
}
