import { tx } from "../i18n";

/** One-line, beginner-friendly explanations of Codeforces problem tags. */
export const TAG_HELP: Record<string, string> = {
  implementation: "Do exactly what the statement says. The challenge is careful coding, not a clever idea.",
  math: "A formula or arithmetic observation does most of the work.",
  greedy: "Make the best-looking choice at each step, and convince yourself it never hurts later.",
  "brute force": "Try every possibility. Works when the limits are small enough.",
  "constructive algorithms": "Build any valid answer (an array, a string, a grid) that meets the rules.",
  sortings: "Sorting the input first makes the answer easy to see.",
  strings: "Work with characters, substrings and patterns.",
  "number theory": "Divisibility, primes, GCD and remainders.",
  dp: "Dynamic programming: build the answer from answers to smaller versions of the problem.",
  "binary search": "Guess the answer, check it, and halve the range each time.",
  "two pointers": "Move two indices through an array to scan ranges in linear time.",
  graphs: "Things connected by edges: roads, friendships, dependencies.",
  "dfs and similar": "Walk through a graph or grid to find what's reachable.",
  "data structures": "Needs a structure like a set, map, heap or segment tree to be fast enough.",
  combinatorics: "Count arrangements or choices, often modulo a big prime.",
  bitmasks: "Use the bits of an integer to represent sets or flags.",
  trees: "Graphs with no cycles: parents, children, subtrees.",
  games: "Two players move in turns; find who wins with perfect play.",
  geometry: "Points, lines and shapes on a plane.",
  interactive: "Your program asks the judge questions and must flush output after each one.",
};

/** Topics shown as filter chips on the Practice tab, most beginner-friendly first. */
export const STARTER_TAGS = [
  "implementation",
  "math",
  "greedy",
  "brute force",
  "constructive algorithms",
  "sortings",
  "strings",
  "number theory",
  "binary search",
  "dp",
] as const;

/** A topic's one-line explanation in the current language ("" if there isn't one). */
export const tagHelp = (tag: string): string => (TAG_HELP[tag] ? tx(`tag.${tag}`, TAG_HELP[tag]) : "");
