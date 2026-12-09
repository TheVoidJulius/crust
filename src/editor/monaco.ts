// Monaco, trimmed to what Crust needs: the editor core plus syntax colouring for the
// languages in data/languages.ts. No language servers, so the bundle stays small.
import * as monaco from "monaco-editor/editor/editor.api";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import "monaco-editor/languages/definitions/cpp/register";
import "monaco-editor/languages/definitions/go/register";
import "monaco-editor/languages/definitions/java/register";
import "monaco-editor/languages/definitions/javascript/register";
import "monaco-editor/languages/definitions/kotlin/register";
import "monaco-editor/languages/definitions/python/register";
import "monaco-editor/languages/definitions/rust/register";
import type { Theme } from "../app/theme";

self.MonacoEnvironment = { getWorker: () => new EditorWorker() };

/** Reads a colour from Crust's theme so the editor matches the rest of the page. */
function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Builds the editor theme from the CSS variables of the page's current theme. */
export function applyTheme(theme: Theme): void {
  const night = theme === "night";
  const name = `crust-${theme}`;
  const hex = (v: string) => v.replace("#", "");
  monaco.editor.defineTheme(name, {
    base: night ? "vs-dark" : "vs",
    inherit: true,
    rules: [
      { token: "comment", foreground: hex(token("--muted")), fontStyle: "italic" },
      { token: "keyword", foreground: hex(token("--r-cm")) },
      { token: "string", foreground: hex(token("--r-pupil")) },
      { token: "number", foreground: hex(token("--r-master")) },
      { token: "type", foreground: hex(token("--r-specialist")) },
    ],
    colors: {
      "editor.background": token("--surface"),
      "editor.foreground": token("--ink"),
      "editorLineNumber.foreground": token("--muted") + "99",
      "editorLineNumber.activeForeground": token("--ink"),
      "editor.lineHighlightBackground": token("--soft") + "80",
      "editor.lineHighlightBorder": "#00000000",
      "editorCursor.foreground": token("--accent").startsWith("#") ? token("--accent") : token("--r-expert"),
      "editor.selectionBackground": token("--r-expert") + (night ? "55" : "33"),
      "editorIndentGuide.background1": token("--rule"),
      "editorWidget.background": token("--surface"),
      "editorWidget.border": token("--rule"),
      "scrollbarSlider.background": token("--muted") + "33",
      "scrollbarSlider.hoverBackground": token("--muted") + "55",
    },
  });
  monaco.editor.setTheme(name);
}

export { monaco };
