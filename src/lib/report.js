import { EFFORT, labelOf, PORTION, REFERENCE, SALT, SEVERITY } from "./bp.js";
import { dayKey, formatDate, formatGap, formatTime } from "./dates.js";
import { ingredientsOf } from "./meals.js";
import { doseSummary } from "./medicines.js";
import { estimate, estimateText, probablyMore } from "./nutrition.js";
import { findPatterns, PATTERN_CAUTION, patternDetail, patternTitle } from "./patterns.js";
import { average, byTimeOfDay, countAtOrAbove, highest, inPeriod, lowest, nearestReading, newestFirst, ofType, readingsOf, symptomsOf } from "./stats.js";
import { ageOn, showHeight, showWeight } from "./validate.js";

export const PERIODS = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 0, label: "All" },
];
export const periodName = (days) => (days ? `Last ${days} days` : "All entries");
export const bp = (r) => `${r.systolic}/${r.diastolic}`;
export const count = (n, one, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export const lasted = (s) =>
  s.duration ? `${s.duration} ${s.duration === 1 ? s.durationUnit.replace(/s$/, "") : s.durationUnit}` : "";
export const nearText = (near) =>
  near
    ? `${bp(near.reading)}, ${Math.abs(near.gap) >= 30_000 ? `taken ${formatGap(near.gap)}` : "taken at the same time"}`
    : "no reading within 24 hours";

const showTime = (hhmm) => formatTime(`2000-01-01T${hhmm}`);
export const scheduleText = (times) => (times.length ? times.map(showTime).join(" and ") : "as needed");

// The name and small print for any entry, used by History and the spreadsheet.
const mealEstimate = (ingredients, { portion, salt }) =>
  estimateText(ingredients, portion) + (probablyMore(ingredients, salt) ? " from the ingredients, and probably more sodium" : "");

export function describe(entry, { meals = [], units = "metric" } = {}) {
  const parts = {
    reading: () => [bp(entry), [entry.pulse && `Pulse ${entry.pulse}`, entry.context]],
    medicine: () => [
      [entry.name, entry.dose].filter(Boolean).join(" "),
      [entry.taken ? "Taken" : "Not taken", entry.due && `due ${showTime(entry.due)}`],
    ],
    meal: () => [entry.name, [
      entry.salt && `${labelOf(SALT, entry.salt)} salt`,
      entry.portion && `${labelOf(PORTION, entry.portion)} portion`,
      mealEstimate(ingredientsOf(entry, meals), entry),
    ]],
    activity: () => [entry.name, [entry.minutes && `${entry.minutes} min`, entry.effort && `${labelOf(EFFORT, entry.effort)} effort`]],
    symptom: () => [entry.symptoms.join(", "), [SEVERITY[entry.severity], lasted(entry) && `lasted ${lasted(entry)}`]],
    weight: () => [showWeight(entry.kg, units), ["Weight"]],
    note: () => ["Note", []],
  }[entry.type]();
  return { title: parts[0], facts: parts[1].filter(Boolean) };
}

export function profileFacts(profile, entries, now = new Date()) {
  const weight = newestFirst(ofType(entries, "weight"))[0];
  return [
    profile.birthDate && `Born ${formatDate(`${profile.birthDate}T12:00`)} (age ${ageOn(profile.birthDate, now)})`,
    profile.sex && profile.sex[0].toUpperCase() + profile.sex.slice(1),
    profile.pregnant && "Pregnant",
    profile.heightCm && `Height ${showHeight(profile.heightCm, profile.units)}`,
    weight && `Weight ${showWeight(weight.kg, profile.units)} on ${formatDate(weight.at)}`,
  ].filter(Boolean);
}

export function buildReport(data, days, now = new Date()) {
  const current = inPeriod(data.entries, days, now);
  const readings = newestFirst(readingsOf(current));
  const everyReading = readingsOf(data.entries);
  const activity = ofType(current, "activity");
  const meals = ofType(current, "meal");
  const minutes = activity.reduce((sum, a) => sum + (a.minutes || 0), 0);
  const highSalt = meals.filter((m) => m.salt === "high").length;
  const weights = newestFirst(ofType(current, "weight"));
  const units = data.profile.units;
  return {
    days, now, readings,
    goal: data.profile.goal,
    about: profileFacts(data.profile, data.entries, now),
    hasSample: current.some((e) => e.sample) || Boolean(data.profile.sample),
    average: average(readings),
    highest: highest(readings),
    lowest: lowest(readings),
    above: countAtOrAbove(readings, REFERENCE),
    ...byTimeOfDay(readings),
    medicines: doseSummary(data.medicines, data.entries, days, now),
    patterns: findPatterns(current).found,
    daily: [
      meals.length && `${count(meals.length, "meal")} logged${highSalt ? `, ${highSalt} marked high in salt` : ""}`,
      activity.length && `Activity logged ${activity.length === 1 ? "once" : `${activity.length} times`}${minutes ? `, ${minutes} minutes in total` : ""}`,
      weights.length > 1 && `Weight went from ${showWeight(weights.at(-1).kg, units)} to ${showWeight(weights[0].kg, units)}`,
    ].filter(Boolean),
    symptoms: newestFirst(symptomsOf(current)).map((s) => ({ ...s, near: nearestReading(s, everyReading) })),
    notes: newestFirst(ofType(current, "note")),
  };
}

export const medicineLine = (m) => {
  const doses = [
    m.times.length && `${m.taken} taken`, m.times.length && `${m.missed} marked not taken`,
    m.unrecorded && `${m.unrecorded} not recorded`,
    m.asNeeded && `taken as needed ${m.asNeeded === 1 ? "once" : `${m.asNeeded} times`}`,
  ].filter(Boolean);
  return {
    name: [m.name, m.dose].filter(Boolean).join(" "),
    detail: `${m.stopped ? "no longer tracked" : scheduleText(m.times)}: ${doses.join(", ") || "none recorded"}`,
  };
};

export const REPORT_SOURCE = "Readings and notes were entered by the patient. MyBP is a test version that no clinician has reviewed.";

export function reportText(report, questions = "", everyReading = false) {
  const stamp = (at) => `${formatDate(at)} ${formatTime(at)}`;
  const avg = (a) => (a ? `${bp(a)} (${count(a.count, "reading")})` : "no readings");
  const lines = ["Home blood pressure summary (MyBP)", `${periodName(report.days)}, prepared ${formatDate(report.now)}`];
  if (report.hasSample) lines.push("Includes made-up sample data. Not for medical use.");
  if (report.about.length) lines.push(report.about.join(". "));
  lines.push("", `Average: ${avg(report.average)}`);
  if (report.average) {
    lines.push(
      `Before noon: ${avg(report.morning)}`,
      `Noon and later: ${avg(report.later)}`,
      `Highest: ${bp(report.highest)} on ${stamp(report.highest.at)}`,
      `Lowest: ${bp(report.lowest)} on ${stamp(report.lowest.at)}`,
      `At or above the ${bp(REFERENCE)} home reference level: ${report.above} of ${count(report.readings.length, "reading")}`,
    );
  }
  if (report.goal) lines.push(`Goal from doctor: ${bp(report.goal)}`);
  const section = (title, items) => items.length && lines.push("", title, ...items.map((i) => `- ${i}`));
  section("Medicine", report.medicines.map(medicineLine).map((m) => `${m.name}, ${m.detail}`));
  section("Possible patterns", report.patterns.map((p) => `${patternTitle(p)}. ${patternDetail(p)}`));
  if (report.patterns.length) lines.push(PATTERN_CAUTION);
  section("Meals, activity and weight", report.daily);
  section("Symptoms", report.symptoms.map((s) =>
    `${stamp(s.at)}: ${[s.symptoms.join(", "), `${SEVERITY[s.severity]} (${s.severity} of 5)`, lasted(s) && `lasted ${lasted(s)}`, `nearest reading ${nearText(s.near)}`, s.notes].filter(Boolean).join("; ")}`));
  section("Notes", report.notes.map((n) => `${stamp(n.at)}: ${n.notes}`));
  if (questions.trim()) lines.push("", "Questions for the doctor", questions.trim());
  if (everyReading) section("All readings (mm Hg)", report.readings.map((r) => `${stamp(r.at)}: ${[bp(r), r.pulse && `pulse ${r.pulse}`, r.notes].filter(Boolean).join("; ")}`));
  lines.push("", REPORT_SOURCE);
  return lines.join("\n");
}

export function toCsv(data) {
  const cell = (value) => {
    let text = String(value ?? "");
    // A leading = + - @ would run as a formula in a spreadsheet.
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const rows = newestFirst(data.entries).map((e) => {
    const { title, facts } = describe(e, { meals: data.meals, units: data.profile.units });
    const food = e.type === "meal" ? estimate(ingredientsOf(e, data.meals), e.portion) : null;
    return [
      dayKey(e.at), formatTime(e.at), e.type, e.systolic, e.diastolic, e.pulse,
      e.type === "reading" ? "" : title, e.type === "reading" ? e.context : facts.join("; "),
      food && Math.round(food.sodium), food && Math.round(food.potassium), e.notes,
    ];
  });
  return [["Date", "Time", "Type", "Systolic", "Diastolic", "Pulse", "Item", "Details", "Sodium mg (rough)", "Potassium mg (rough)", "Notes"], ...rows]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
}
