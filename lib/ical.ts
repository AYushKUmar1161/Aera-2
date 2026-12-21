// Reads an Airbnb (or any) iCal calendar link and returns its booked ranges.

export type CalendarEvent = { start: string; end: string; uid: string; summary: string };

function toDate(value: string): string | null {
  const m = value.match(/(\d{4})(\d{2})(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

export function parseIcal(text: string): CalendarEvent[] {
  // Unfold folded lines (a line starting with a space continues the previous one).
  const lines = text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const events: CalendarEvent[] = [];
  let cur: Partial<CalendarEvent> | null = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") cur = {};
    else if (line === "END:VEVENT") {
      if (cur?.start && cur.end) events.push({ start: cur.start, end: cur.end, uid: cur.uid ?? "", summary: cur.summary ?? "" });
      cur = null;
    } else if (cur) {
      const idx = line.indexOf(":");
      if (idx < 0) continue;
      const key = line.slice(0, idx).split(";")[0].toUpperCase();
      const value = line.slice(idx + 1).trim();
      if (key === "DTSTART") cur.start = toDate(value) ?? undefined;
      else if (key === "DTEND") cur.end = toDate(value) ?? undefined;
      else if (key === "UID") cur.uid = value.slice(0, 200);
      else if (key === "SUMMARY") cur.summary = value.replace(/\\,/g, ",").slice(0, 120);
    }
  }
  return events;
}

export async function fetchIcal(url: string): Promise<CalendarEvent[]> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("The calendar link is not a valid web address.");
  }
  if (parsed.protocol !== "https:") throw new Error("The calendar link must start with https://");
  const res = await fetch(parsed, { signal: AbortSignal.timeout(15_000), redirect: "follow", headers: { accept: "text/calendar" } });
  if (!res.ok) throw new Error(`The calendar site answered ${res.status}.`);
  const text = await res.text();
  if (text.length > 3_000_000) throw new Error("The calendar is too large.");
  if (!text.includes("BEGIN:VCALENDAR")) throw new Error("That link did not return a calendar (.ics).");
  return parseIcal(text);
}
