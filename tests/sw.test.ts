import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The service worker is a plain script; load it with a stand-in `self` to reach its router.
const fake: { crustRouteFor?: (url: string, origin: string, mode: string) => string | null } = {};
new Function("self", readFileSync("public/sw.js", "utf8"))(fake);
const route = (url: string, mode = "cors") => fake.crustRouteFor!(url, "https://thevoidjulius.github.io", mode);

describe("service worker routes", () => {
  it("serves the page network-first and the app's files from the cache", () => {
    expect(route("https://thevoidjulius.github.io/crust/", "navigate")).toBe("page");
    expect(route("https://thevoidjulius.github.io/crust/index.html")).toBe("page");
    expect(route("https://thevoidjulius.github.io/crust/assets/index-abc123.js")).toBe("files");
  });

  it("keeps Codeforces API answers, fonts and Python, and leaves the rest alone", () => {
    expect(route("https://codeforces.com/api/user.info?handles=tourist")).toBe("api");
    expect(route("https://fonts.gstatic.com/s/x.woff2")).toBe("files");
    expect(route("https://cdn.jsdelivr.net/pyodide/v0.28.0/full/pyodide.js")).toBe("files");
    expect(route("https://codeforces.com/problemset/problem/4/A")).toBeNull();
    expect(route("https://godbolt.org/api/compilers")).toBeNull();
  });
});
