import { nameKey } from "./meals.js";
import { DAY, dayKey, startOfDay } from "./dates.js";
import { mean, ofType, readingsOf } from "./stats.js";

// Looks for readings that tend to differ after something the person logged.
// It compares each person only with themselves and never claims a cause.
//
// How it works:
// 1. Readings taken within 10 minutes of each other count once, as their average.
// 2. A reading is "after" an event if it was taken within the event's time window.
// 3. Each one is compared with the person's other readings from the same half of
//    the day, because blood pressure differs between morning and evening.
// 4. A pattern is shown only with at least 5 readings on each side, a difference
//    of 5 mm Hg or more, and readings consistent enough (t of 3 or more) that
//    chance alone is an unlikely explanation.
// 5. The clearest pattern is settled first, then its readings are set aside before
//    looking for the next. Otherwise one salty meal would make every other meal
//    look "lower", and the same readings could be reported twice.
//
// Salt can also act over days, so there is a second kind of check. It compares the
// first morning reading after a salty stretch with other mornings:
// - A day is salty if any meal was marked high. It counts as not salty only with two
//   or more meals of known salt level and none high: a missing meal isn't a low-salt meal.
// - A morning follows salty days if at least 2 of the 3 days before were salty, and
//   doesn't if at least 2 were not. Any other morning is left out.
// - The salty mornings must come from at least 2 separate stretches, because one
//   unusual week is one event, however many readings were taken in it.
// The 6 hours and 3 days are working choices, not medical cutoffs.
export const MIN_TIMES = 5;
const MIN_DIFFERENCE = 5;
const MIN_T = 3;
const HOUR = 3_600_000;
// Lower readings after these are never shown: it could read as encouragement to
// skip medicine or eat more salt.
const HIGHER_ONLY = ["missed", "salt", "salty-days"];

export function sittings(readings) {
  const sorted = [...readings].sort((a, b) => new Date(a.at) - new Date(b.at));
  const groups = [];
  for (const r of sorted) {
    const last = groups.at(-1);
    if (last && new Date(r.at) - new Date(last[0].at) <= 10 * 60_000) last.push(r);
    else groups.push([r]);
  }
  return groups.map((g) => ({
    at: new Date(g[0].at).getTime(),
    morning: new Date(g[0].at).getHours() < 12,
    systolic: mean(g.map((r) => r.systolic)),
    diastolic: mean(g.map((r) => r.diastolic)),
  }));
}

// Each subject has a `follows` test for a reading: true, false, or null to leave it out.
const within = (times, hours) => (s) => times.some((t) => s.at > t && s.at - t <= hours * HOUR);

function saltyDays(meals, all) {
  const days = new Map();
  for (const m of meals) {
    const day = days.get(dayKey(m.at)) ?? { high: false, known: 0 };
    days.set(dayKey(m.at), { high: day.high || m.salt === "high", known: day.known + (m.salt ? 1 : 0) });
  }
  const mornings = new Map(); // first sitting of each morning
  for (const s of all) if (s.morning && !mornings.has(dayKey(s.at))) mornings.set(dayKey(s.at), s);

  const follows = new Map();
  let stretches = 0;
  let lastSalty = -Infinity;
  for (const s of mornings.values()) {
    const before = [1, 2, 3].map((back) => days.get(dayKey(startOfDay(s.at, back))));
    const salty = before.filter((d) => d?.high).length;
    const plain = before.filter((d) => d && !d.high && d.known >= 2).length;
    if (salty >= 2) {
      if (s.at - lastSalty > 3.5 * DAY) stretches += 1;
      lastSalty = s.at;
      follows.set(s.at, true);
    } else if (plain >= 2) follows.set(s.at, false);
  }
  return stretches >= 2 ? (s) => follows.get(s.at) ?? null : () => null;
}

function compare(all, subject) {
  const after = all.filter((s) => subject.follows(s) === true);
  const other = all.filter((s) => subject.follows(s) === false);
  const pairs = after
    .map((s) => ({ s, base: other.filter((o) => o.morning === s.morning) }))
    .filter((p) => p.base.length >= MIN_TIMES)
    .map(({ s, base }) => ({
      s,
      systolic: mean(base.map((b) => b.systolic)),
      diastolic: mean(base.map((b) => b.diastolic)),
    }));
  if (pairs.length < MIN_TIMES) return { count: pairs.length, found: null };

  const gaps = pairs.map((p) => p.s.systolic - p.systolic);
  const difference = mean(gaps);
  const spread = Math.sqrt(gaps.reduce((sum, g) => sum + (g - difference) ** 2, 0) / (gaps.length - 1));
  // Never treat readings as more exact than a home cuff can be.
  const t = Math.abs(difference) / (Math.max(spread, 3) / Math.sqrt(gaps.length));
  if (Math.abs(difference) < MIN_DIFFERENCE || t < MIN_T) return { count: pairs.length, found: null };
  const higher = difference > 0;
  return {
    count: pairs.length,
    t,
    found: {
      direction: higher ? "higher" : "lower",
      agree: gaps.filter((g) => (higher ? g > 0 : g < 0)).length,
      after: { systolic: Math.round(mean(pairs.map((p) => p.s.systolic))), diastolic: Math.round(mean(pairs.map((p) => p.s.diastolic))) },
      usual: { systolic: Math.round(mean(pairs.map((p) => p.systolic))), diastolic: Math.round(mean(pairs.map((p) => p.diastolic))) },
    },
  };
}

function groupByName(entries) {
  const groups = new Map();
  for (const e of entries) {
    const key = nameKey(e.name);
    groups.set(key, { name: groups.get(key)?.name ?? e.name, times: [...(groups.get(key)?.times ?? []), new Date(e.at).getTime()] });
  }
  return [...groups.values()];
}

export function findPatterns(entries) {
  const all = sittings(readingsOf(entries));
  const meals = ofType(entries, "meal");
  const at = (list) => list.map((e) => new Date(e.at).getTime());
  const subjects = [
    ...groupByName(meals).map((g) => ({ ...g, kind: "meal", hours: 6 })),
    { kind: "salt", name: "Meals you marked high in salt", times: at(meals.filter((m) => m.salt === "high")), hours: 6 },
    ...groupByName(ofType(entries, "activity")).map((g) => ({ ...g, kind: "activity", hours: 6 })),
    { kind: "missed", name: "Missed medicine", times: at(ofType(entries, "medicine").filter((m) => m.due && !m.taken)), hours: 24 },
  ]
    .filter((s) => s.times.length)
    .map((s) => ({ ...s, follows: within(s.times, s.hours) }));
  subjects.push({ kind: "salty-days", name: "Salty days", follows: saltyDays(meals, all) });

  const learning = subjects
    .filter((s) => s.kind === "meal" && s.times.length >= 2)
    .map((s) => ({ name: s.name, count: compare(all, s).count }))
    .filter((s) => s.count < MIN_TIMES);

  const found = [];
  let readings = all;
  let waiting = subjects;
  for (;;) {
    let best = null;
    for (const subject of waiting) {
      const result = compare(readings, subject);
      if (!result.found || (HIGHER_ONLY.includes(subject.kind) && result.found.direction === "lower")) continue;
      if (!best || result.t > best.result.t) best = { subject, result };
    }
    if (!best) break;
    const { subject, result } = best;
    found.push({ kind: subject.kind, name: subject.name, hours: subject.hours, count: result.count, ...result.found });
    readings = readings.filter((s) => subject.follows(s) !== true);
    waiting = waiting.filter((s) => s !== subject);
  }
  return { found, learning };
}

const SUBJECT = {
  meal: (p) => `“${p.name}”`,
  salt: () => "meals you marked high in salt",
  activity: (p) => `“${p.name}”`,
  missed: () => "a missed dose",
};
export const patternTitle = (p) => p.kind === "salty-days"
  ? "Your morning readings were often higher after a few salty days"
  : `Your readings were often ${p.direction} after ${SUBJECT[p.kind](p)}`;
export const patternDetail = (p) => p.kind === "salty-days"
  ? `${p.agree} of ${p.count} mornings that followed salty days were higher than your other mornings. They averaged ${p.after.systolic}/${p.after.diastolic}, against ${p.usual.systolic}/${p.usual.diastolic}.`
  : `${p.agree} of ${p.count} readings taken within ${p.hours} hours were ${p.direction} than your usual for that time of day. They averaged ${p.after.systolic}/${p.after.diastolic}, against ${p.usual.systolic}/${p.usual.diastolic}.`;
export const PATTERN_CAUTION = "This doesn’t show a cause. Stress, sleep, activity, timing or chance could explain it.";
