// All functions take API instants (ISO 8601 UTC) and present them in the viewer's time zone.

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const timeFormatter = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });

/** "Sun, 14 Mar 2027 · 7:30 pm" */
export function formatEventDate(iso: string): string {
  const date = new Date(iso);
  return `${dateFormatter.format(date)} · ${timeFormatter.format(date)}`;
}

const stubFormatter = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

/** The month/day/weekday shown in the "ticket stub" block on event cards. */
export function dateStub(iso: string): { month: string; day: string; weekday: string } {
  const parts = stubFormatter.formatToParts(new Date(iso));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return { month: part('month'), day: part('day'), weekday: part('weekday') };
}

/**
 * Mirrors the backend rule (an event is bookable only while eventDate > now). The server
 * stays authoritative; this only decides what the UI offers.
 */
export function hasStarted(iso: string, now: Date = new Date()): boolean {
  return new Date(iso).getTime() <= now.getTime();
}

const pad = (n: number) => String(n).padStart(2, '0');

/** API instant -> value for <input type="datetime-local"> ("2027-03-14T19:30"), local time. */
export function toDateTimeLocalValue(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * <input type="datetime-local"> value -> UTC ISO instant. The input has no zone; the browser
 * parses "YYYY-MM-DDTHH:mm" as local time, which is what the admin meant.
 */
export function fromDateTimeLocalValue(value: string): string {
  return new Date(value).toISOString();
}

const shortTimeFormatter = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });

/** "7:30 pm" in the viewer's zone. */
export function formatTime(iso: string): string {
  return shortTimeFormatter.format(new Date(iso));
}
