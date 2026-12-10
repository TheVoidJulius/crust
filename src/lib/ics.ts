import { t, tn } from "../i18n";
import type { Contest } from "../api/codeforces";

/**
 * Calendar files (.ics, RFC 5545) for upcoming contests. Google Calendar, Outlook and Apple
 * Calendar all open them. Each contest keeps the same UID, so adding it again updates it
 * instead of making a copy.
 */

export interface ReminderOptions {
  /** Alerts, in minutes before the start. */
  alarms?: number[];
  /** Extra lines for the description, e.g. whether it's rated for you. */
  note?: (c: Contest) => string | undefined;
  now?: Date;
}

export const DEFAULT_ALARMS = [24 * 60, 30];

/** 20261214T143500Z */
export function icsTime(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Escapes text values: backslash, semicolon, comma and newlines. */
export function icsText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Folds a line to at most 75 bytes, continuing with a space, without splitting a character. */
export function fold(line: string): string {
  const enc = new TextEncoder();
  const parts: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    const limit = parts.length ? 74 : 75; // continuation lines start with a space
    if (bytes + n > limit) {
      parts.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  parts.push(cur);
  return parts.join("\r\n ");
}

const duration = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return `PT${h ? `${h}H` : ""}${m || !h ? `${m}M` : ""}`;
};

const alarmText = (minutes: number) =>
  minutes >= 1440 && minutes % 1440 === 0
    ? tn("time.days", minutes / 1440)
    : minutes >= 60 && minutes % 60 === 0
      ? tn("time.hours", minutes / 60)
      : tn("time.minutes", minutes);

export function contestsToIcs(contests: Contest[], opts: ReminderOptions = {}): string {
  const { alarms = DEFAULT_ALARMS, note, now = new Date() } = opts;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Crust//Codeforces contests//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const c of contests) {
    if (c.startTimeSeconds == null) continue;
    const url = `https://codeforces.com/contests/${c.id}`;
    const description = [note?.(c), `${t("ics.register")} https://codeforces.com/contestRegistration/${c.id}`, `${t("ics.contest")} ${url}`]
      .filter(Boolean)
      .join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:codeforces-contest-${c.id}@crust`,
      `DTSTAMP:${icsTime(now)}`,
      `DTSTART:${icsTime(new Date(c.startTimeSeconds * 1000))}`,
      `DURATION:${duration(c.durationSeconds)}`,
      `SUMMARY:${icsText(c.name)}`,
      `DESCRIPTION:${icsText(description)}`,
      `URL:${url}`,
    );
    for (const m of alarms) {
      lines.push(
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${icsText(t("ics.startsIn", { name: c.name, when: alarmText(m) }))}`,
        `TRIGGER:-PT${m}M`,
        "END:VALARM",
      );
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** A safe file name: "codeforces-round-1140-div-3.ics". */
export function icsFileName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .replace(/-$/, "");
  return `${slug || "contest"}.ics`;
}

/** Saves the file through the browser's normal download. */
export function downloadIcs(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
