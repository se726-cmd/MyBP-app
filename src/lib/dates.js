export const DAY = 86_400_000;

// Local calendar day, such as "2026-03-09". Never use toISOString for this:
// it gives the UTC day, which can be tomorrow or yesterday for the person.
export function dayKey(value) {
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function timeKey(value) {
  const d = new Date(value);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// Midnight at the start of the local day that is `back` days before `value`.
export function startOfDay(value, back = 0) {
  const d = new Date(value);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
}

export function fromFields(date, time) {
  const d = new Date(`${date}T${time}`);
  return date && time && !Number.isNaN(d.getTime()) ? d : null;
}

const show = (options) => (value) =>
  new Intl.DateTimeFormat(undefined, options).format(new Date(value));

export const formatDay = show({ month: "short", day: "numeric" });
export const formatFullDay = show({ weekday: "long", month: "long", day: "numeric" });
export const formatDate = show({ year: "numeric", month: "short", day: "numeric" });
export const formatTime = show({ hour: "numeric", minute: "2-digit" });

export function formatWhen(value, now = new Date()) {
  const key = dayKey(value);
  if (key === dayKey(now)) return `Today, ${formatTime(value)}`;
  if (key === dayKey(startOfDay(now, 1))) return `Yesterday, ${formatTime(value)}`;
  return `${formatDate(value)}, ${formatTime(value)}`;
}

export function formatGap(ms) {
  const minutes = Math.round(Math.abs(ms) / 60_000);
  if (minutes < 1) return "at the same time";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const size = [h && `${h} hr`, m && `${m} min`].filter(Boolean).join(" ");
  return `${size} ${ms < 0 ? "before" : "after"}`;
}
