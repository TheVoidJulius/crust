/// <reference lib="webworker" />
// Python in the browser with Pyodide. It's downloaded from the jsDelivr CDN the first time
// you run Python (about 10 MB, then cached by the browser), so nothing is bundled with Crust.
const PYODIDE_VERSION = "314.0.8";
const INDEX_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

// Runs one program with fresh globals and its own stdin, stdout and stderr, so runs never
// share state. Tracebacks start at the user's code, not at this wrapper.
const RUNNER = `
import sys, io, traceback

def __crust_run(src, data):
    out, err = io.BytesIO(), io.BytesIO()
    sys.stdin = io.TextIOWrapper(io.BytesIO(data.encode("utf-8")), encoding="utf-8")
    sys.stdout = io.TextIOWrapper(out, encoding="utf-8", write_through=True)
    sys.stderr = io.TextIOWrapper(err, encoding="utf-8", write_through=True)
    code = 0
    try:
        exec(compile(src, "solution.py", "exec"), {"__name__": "__main__", "__builtins__": __builtins__})
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else (0 if e.code is None else 1)
        if not isinstance(e.code, (int, type(None))):
            print(e.code, file=sys.stderr)
    except BaseException as e:
        traceback.print_exception(type(e), e, e.__traceback__.tb_next)
        code = 1
    finally:
        for stream in (sys.stdout, sys.stderr):
            try:
                stream.flush()
            except Exception:
                pass
        # Read the output before swapping the streams back: dropping a wrapper closes its buffer.
        result = [code, out.getvalue().decode("utf-8", "replace"), err.getvalue().decode("utf-8", "replace")]
        sys.stdin, sys.stdout, sys.stderr = sys.__stdin__, sys.__stdout__, sys.__stderr__
    return result
`;

interface Pyodide {
  runPython(code: string): unknown;
  globals: { get(name: string): (...args: unknown[]) => { toJs(): unknown[]; destroy(): void } };
}

const ready: Promise<Pyodide> = (async () => {
  const { loadPyodide } = await import(/* @vite-ignore */ `${INDEX_URL}pyodide.mjs`);
  const py: Pyodide = await loadPyodide({ indexURL: INDEX_URL });
  py.runPython(RUNNER);
  return py;
})();

ready.then(
  () => self.postMessage({ type: "ready" }),
  (err) => self.postMessage({ type: "load-error", message: String(err?.message ?? err) }),
);

self.onmessage = async (e: MessageEvent<{ id: number; code: string; input: string }>) => {
  const { id, code, input } = e.data;
  const py = await ready;
  const start = performance.now();
  try {
    const proxy = py.globals.get("__crust_run")(code, input);
    const [exitCode, stdout, stderr] = proxy.toJs() as [number, string, string];
    proxy.destroy();
    self.postMessage({ type: "result", id, exitCode, stdout, stderr, timeMs: Math.round(performance.now() - start) });
  } catch (err) {
    // Something went wrong in Crust's runner itself; say so rather than hanging.
    const message = String((err as Error)?.message ?? err);
    self.postMessage({ type: "result", id, exitCode: 1, stdout: "", stderr: `Crust's Python runner failed: ${message}`, timeMs: 0 });
  }
};
