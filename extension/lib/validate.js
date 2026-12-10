// Checks every request before the extension acts on it, so a page can only ask for
// exactly these things: a ping, one problem's statement, or one submission.

export const LANGUAGES = ["cpp", "python", "java", "javascript", "kotlin", "rust", "go"];
export const MAX_SOURCE = 65536; // Codeforces' own limit is 64 KB

export class BadRequest extends Error {}

function problemRef(payload) {
  const contestId = payload?.contestId;
  const index = payload?.index;
  // Gym contests (100000 and up) have different pages, so they're left out.
  if (!Number.isInteger(contestId) || contestId < 1 || contestId >= 100000) {
    throw new BadRequest("That isn't a Codeforces contest number.");
  }
  if (typeof index !== "string" || !/^[A-Z][0-9]?$/.test(index)) {
    throw new BadRequest("That isn't a problem letter.");
  }
  return { contestId, index };
}

export function checkRequest(msg) {
  switch (msg?.type) {
    case "ping":
      return { type: "ping" };
    case "problem":
      return { type: "problem", ...problemRef(msg.payload) };
    case "submit": {
      const { language, source } = msg.payload ?? {};
      if (!LANGUAGES.includes(language)) throw new BadRequest("Crust doesn't know that language.");
      if (typeof source !== "string" || !source.trim()) throw new BadRequest("There's no code to submit.");
      if (source.length > MAX_SOURCE) throw new BadRequest("The code is longer than Codeforces allows (64 KB).");
      return { type: "submit", ...problemRef(msg.payload), language, source };
    }
    default:
      throw new BadRequest("The extension doesn't know that request.");
  }
}
