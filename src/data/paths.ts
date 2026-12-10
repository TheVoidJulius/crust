import { tx } from "../i18n";

/** Problem paths: ten problems on one topic, from easy to a bit harder. The problems are picked from Codeforces' data (see lib/paths.ts). */
export interface PathDef {
  id: string;
  /** The Codeforces tag the path follows. */
  tag: string;
  title: string;
  /** Ratings of the first and last problem. */
  from: number;
  to: number;
  /** What to look out for, in a sentence or two. */
  intro: string;
}

export const PATHS: PathDef[] = [
  {
    id: "implementation",
    tag: "implementation",
    title: "Read carefully, code carefully",
    from: 800,
    to: 1200,
    intro:
      "These problems say exactly what to do. Read every line of the statement, check the limits, and test the examples before you submit.",
  },
  {
    id: "math",
    tag: "math",
    title: "Find the formula",
    from: 800,
    to: 1300,
    intro:
      "Try small cases by hand and write the answers down. A pattern usually appears, and the code ends up short.",
  },
  {
    id: "greedy",
    tag: "greedy",
    title: "First steps in greedy",
    from: 800,
    to: 1400,
    intro:
      "Take the choice that looks best right now. Before submitting, try to break it with a small case; if you can't, you probably have it.",
  },
  {
    id: "brute-force",
    tag: "brute force",
    title: "Try everything (when it's small)",
    from: 800,
    to: 1300,
    intro:
      "Check the limits first: if n is small, trying every possibility is fast enough. Work out roughly how many steps that is.",
  },
  {
    id: "constructive",
    tag: "constructive algorithms",
    title: "Build an answer",
    from: 800,
    to: 1400,
    intro:
      "Any valid answer is accepted. Start from tiny inputs, find one simple shape that always works, and then prove it to yourself.",
  },
  {
    id: "sortings",
    tag: "sortings",
    title: "Sort it first",
    from: 800,
    to: 1300,
    intro: "When order doesn't matter in the input, sorting it often makes the answer obvious.",
  },
  {
    id: "strings",
    tag: "strings",
    title: "Working with strings",
    from: 800,
    to: 1300,
    intro:
      "Indexes, substrings and counting letters. Watch out for off-by-one mistakes and for building long strings inside a loop.",
  },
  {
    id: "number-theory",
    tag: "number theory",
    title: "Divisors, primes and remainders",
    from: 900,
    to: 1500,
    intro: "GCD, divisors up to the square root, and remainders. Use 64-bit integers when products get big.",
  },
  {
    id: "binary-search",
    tag: "binary search",
    title: "Binary search the answer",
    from: 1000,
    to: 1600,
    intro:
      "If you can check “is x enough?” quickly, and the answer only flips once as x grows, you can binary search for the smallest x that works.",
  },
  {
    id: "two-pointers",
    tag: "two pointers",
    title: "Two pointers",
    from: 1000,
    to: 1600,
    intro: "Move a left and a right index through the array so each one only goes forward. That turns O(n²) into O(n).",
  },
  {
    id: "dp",
    tag: "dp",
    title: "First steps in dynamic programming",
    from: 1000,
    to: 1700,
    intro:
      "Say in words what dp[i] means, how it comes from smaller answers, and where it starts. Then the code mostly writes itself.",
  },
  {
    id: "graphs",
    tag: "dfs and similar",
    title: "Walking through graphs",
    from: 1000,
    to: 1700,
    intro: "Store the graph as adjacency lists, then explore it with DFS or BFS. Grids are graphs too.",
  },
];

export const pathById = (id: string) => PATHS.find((p) => p.id === id);

/** A path's title and intro in the current language. */
export const pathTitle = (p: Pick<PathDef, "id" | "title">) => tx(`path.${p.id}.title`, pathById(p.id)?.title ?? p.title);
export const pathIntro = (p: PathDef) => tx(`path.${p.id}.intro`, p.intro);
