// Picks the Codeforces compiler for a Crust language from the submit page's own list,
// so new compiler versions on Codeforces work without updating the extension.

/** Patterns tried in order; the first one with any match wins. */
const PREFERENCES = {
  cpp: [/\bG\+\+\s?\d+/i, /\bClang\+\+/i],
  python: [/^Python 3/i, /^PyPy 3/i],
  java: [/^Java \d+/i],
  javascript: [/Node\.?js/i, /JavaScript/i],
  kotlin: [/^Kotlin/i],
  rust: [/^Rust/i],
  go: [/^Go\b/i],
};

/** The number that tells versions apart: the C++ standard for G++, else the first number. */
function versionOf(name) {
  const std = name.match(/G\+\+\s?(\d+)/i);
  const m = std ?? name.match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : 0;
}

/**
 * @param {{ id: string, name: string }[]} options the compilers Codeforces offers
 * @param {string} language a Crust language id
 * @returns {string | null} the chosen option's id
 */
export function pickLanguage(options, language) {
  for (const pattern of PREFERENCES[language] ?? []) {
    const matches = options.filter((o) => pattern.test(o.name));
    if (!matches.length) continue;
    // Newest version first; between equals, prefer 64-bit.
    matches.sort((a, b) => versionOf(b.name) - versionOf(a.name) || /64/.test(b.name) - /64/.test(a.name));
    return matches[0].id;
  }
  return null;
}
