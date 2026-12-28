import { atOrAbove, isLow, isVeryHigh } from "./bp.js";
import { DAY, dayKey, startOfDay } from "./dates.js";

export const ofType = (entries, type) => entries.filter((e) => e.type === type);
export const readingsOf = (entries) => ofType(entries, "reading");
export const symptomsOf = (entries) => ofType(entries, "symptom");
export const newestFirst = (entries) =>
  [...entries].sort((a, b) => new Date(b.at) - new Date(a.at));

// "Last 7 days" is today and the 6 calendar days before it. days = 0 means all.
export function inPeriod(entries, days, now = new Date()) {
  if (!days) return entries;
  const from = startOfDay(now, days - 1);
  const to = startOfDay(now, -1);
  return entries.filter((e) => new Date(e.at) >= from && new Date(e.at) < to);
}

export const mean = (list) => list.reduce((sum, n) => sum + n, 0) / list.length;

export function average(readings) {
  if (!readings.length) return null;
  const pulses = readings.map((r) => r.pulse).filter((p) => p != null);
  return {
    systolic: Math.round(mean(readings.map((r) => r.systolic))),
    diastolic: Math.round(mean(readings.map((r) => r.diastolic))),
    pulse: pulses.length ? Math.round(mean(pulses)) : null,
    count: readings.length,
  };
}

// This week against the person's own four weeks before. Only says "changed" for
// 5 mm Hg or more, and only with enough readings on both sides.
export function weekAgainstUsual(readings, now = new Date()) {
  const week = inPeriod(readings, 7, now);
  const before = inPeriod(readings, 35, now).filter((r) => !week.includes(r));
  if (week.length < 3 || before.length < 8) return null;
  const a = average(week);
  const b = average(before);
  const diff = a.systolic - b.systolic;
  return { week: a, usual: b, direction: diff >= 5 ? "higher" : diff <= -5 ? "lower" : "same" };
}

export function byDay(readings) {
  const days = new Map();
  for (const r of readings) {
    const key = dayKey(r.at);
    days.set(key, [...(days.get(key) || []), r]);
  }
  return [...days]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([key, list]) => ({ key, at: startOfDay(list[0].at), ...average(list) }));
}

export function byTimeOfDay(readings) {
  const morning = (r) => new Date(r.at).getHours() < 12;
  return {
    morning: average(readings.filter(morning)),
    later: average(readings.filter((r) => !morning(r))),
  };
}

const total = (r) => r.systolic * 1000 + r.diastolic;
export const highest = (readings) => readings.reduce((a, r) => (!a || total(r) > total(a) ? r : a), null);
export const lowest = (readings) => readings.reduce((a, r) => (!a || total(r) < total(a) ? r : a), null);
export const countAtOrAbove = (readings, line) => readings.filter((r) => atOrAbove(r, line)).length;

// The reading closest in time to a symptom, if one was taken within 24 hours.
// `gap` is negative when the reading came first.
export function nearestReading(symptom, readings) {
  let best = null;
  for (const reading of readings) {
    const gap = new Date(reading.at) - new Date(symptom.at);
    if (Math.abs(gap) <= DAY && (!best || Math.abs(gap) < Math.abs(best.gap))) best = { reading, gap };
  }
  return best;
}

// The latest reading, if it was taken in the last 24 hours.
export function recentReading(entries, now = new Date()) {
  const latest = newestFirst(readingsOf(entries))[0];
  return latest && now - new Date(latest.at) < DAY ? latest : null;
}

// What the symptom notices need to know. `typed` holds readings in the form being
// filled in. They replace the saved one when working out if the reading is low.
export function situationNow({ entries, profile }, typed = [], now = new Date()) {
  const recent = recentReading(entries, now);
  const readings = [...typed, ...(recent ? [recent] : [])];
  return {
    pregnant: profile.pregnant,
    veryHigh: readings.some((r) => isVeryHigh(r, profile.pregnant)),
    low: (typed.length ? typed : readings).some(isLow),
  };
}
