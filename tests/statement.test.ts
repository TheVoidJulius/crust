// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { parseStatement, sameSamples } from "../src/lib/statement";

// Shaped like a Codeforces problem page, with made-up text.
const page = (body: string) => `<html><body><div id="pageContent"><div class="problemindexholder">
<div class="ttypography"><div class="problem-statement">
<div class="header"><div class="title">A. Counting Stones</div>
<div class="time-limit"><div class="property-title">time limit per test</div>2 seconds</div>
<div class="memory-limit"><div class="property-title">memory limit per test</div>256 megabytes</div>
<div class="input-file"><div class="property-title">input</div>standard input</div></div>
<div><p>You have $$$n$$$ stones. <b>Count</b> them.</p>${body}</div>
<div class="input-specification"><div class="section-title">Input</div><p>One integer $$$n$$$ ($$$1 \\le n \\le 100$$$).</p></div>
<div class="output-specification"><div class="section-title">Output</div><p>Print the answer.</p></div>
<div class="sample-tests"><div class="section-title">Examples</div>
<div class="sample-test">
<div class="input"><div class="title">Input</div><pre data-content="2\n1 2\n">
<div class="test-example-line">2</div><div class="test-example-line">1 2</div></pre></div>
<div class="output"><div class="title">Output</div><pre>3<br></pre></div>
<div class="input"><div class="title">Input</div><pre><div class="test-example-line">1</div><div class="test-example-line">5</div></pre></div>
<div class="output"><div class="title">Output</div><pre>
5
</pre></div>
</div></div>
<div class="note"><div class="section-title">Note</div><p>See <a href="/blog/entry/1">the blog</a>.</p></div>
</div></div></div></div></body></html>`;

describe("reading a statement", () => {
  it("reads the header and sections", () => {
    const s = parseStatement(page(""), "https://codeforces.com/contest/1/problem/A")!;
    expect(s.title).toBe("A. Counting Stones");
    expect(s.timeLimit).toBe("2 seconds");
    expect(s.memoryLimit).toBe("256 megabytes");
    expect(s.legend).toBe("<p>You have $$$n$$$ stones. <b>Count</b> them.</p>");
    expect(s.input).toContain("$$$1 \\le n \\le 100$$$");
    expect(s.input).not.toContain("section-title");
    expect(s.note).toContain('href="https://codeforces.com/blog/entry/1"');
  });

  it("pulls out every example, whichever way it's written", () => {
    expect(parseStatement(page(""))!.samples).toEqual([
      { input: "2\n1 2\n", expected: "3\n" },
      { input: "1\n5\n", expected: "5\n" },
    ]);
  });

  it("removes anything that could run code or load from odd places", () => {
    const s = parseStatement(
      page(`<script>alert(1)</script><img src="x" onerror="alert(1)"><a href="javascript:alert(1)">x</a>
        <iframe src="https://evil.example"></iframe><p style="color:red" onclick="x()">styled</p>
        <img src="data:image/png;base64,AAAA">`),
    )!;
    expect(s.legend).not.toMatch(/script|onerror|onclick|javascript:|iframe|style=|data:/);
    expect(s.legend).toContain('src="https://codeforces.com/x"');
    expect(s.legend).toContain("<p>styled</p>");
  });

  it("turns maths MathJax already drew back into $$$ text", () => {
    const s = parseStatement(
      page(`<p><span class="MathJax_Preview"></span><span class="MathJax">drawn</span><script type="math/tex">x^2</script>
        and <script type="math/tex; mode=display">\\sum a_i</script></p>`),
    )!;
    expect(s.legend).toContain("$$$x^2$$$");
    expect(s.legend).toContain("$$$$$$\\sum a_i$$$$$$");
    expect(s.legend).not.toContain("drawn");
  });

  it("returns null for pages without a statement", () => {
    expect(parseStatement("<html><body>Just a moment...</body></html>")).toBeNull();
  });

  it("compares examples loosely", () => {
    expect(sameSamples([{ input: "1\n", expected: "2" }], [{ input: "1", expected: "2\n" }])).toBe(true);
    expect(sameSamples([{ input: "1", expected: "2" }], [])).toBe(false);
  });
});
