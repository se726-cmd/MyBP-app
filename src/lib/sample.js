import { dayKey, startOfDay } from "./dates.js";
import { doseId } from "./medicines.js";
import { EMPTY } from "./store.js";

// Made-up data for trying the app. Fixed numbers, dated back from today.
const HIGH_SALT_DAYS = [31, 26, 22, 17, 13, 8, 4];
const HIGH_SALT_LUNCHES = [30, 21, 12, 7]; // the day after a high-salt dinner
const AFTER_SALTY_DAYS = [29, 28, 20, 19, 11, 10, 6, 5];
const MISSED_DAYS = [29, 19, 6];

const ingredient = (food, name, amount = 1) => ({ food, name, amount });
const MEALS = [
  ["noodles", "Noodle soup", [ingredient("06583", "Instant noodles, dry packet"), ingredient("01129", "Egg, boiled"), ingredient("11110", "Cabbage, cooked")]],
  ["rice", "Rice and beans", [ingredient("20445", "Rice, white, cooked"), ingredient("16028", "Beans, kidney, cooked"), ingredient("11530", "Tomatoes, cooked", 0.5)]],
  ["fish", "Fish and vegetables", [ingredient("15262", "Tilapia, cooked"), ingredient("11458", "Spinach, cooked"), ingredient("11367", "Potato, boiled")]],
  ["oats", "Oatmeal and banana", [ingredient("08121", "Oatmeal, cooked"), ingredient("09040", "Banana")]],
];

export function makeSample(now = new Date()) {
  const tag = { sample: true };
  const at = (days, hour, minute) => {
    const d = startOfDay(now, days);
    d.setHours(hour, minute);
    return d.toISOString();
  };
  const meals = MEALS.map(([id, name, ingredients]) => ({ id: `sample-${id}`, name, ingredients, ...tag }));
  const start = dayKey(startOfDay(now, 34));
  const medicines = [
    { id: "sample-med", name: "Sample medicine A", schedule: [{ from: start, dose: "10 mg", times: ["08:00"] }], ...tag },
  ];

  const entries = [];
  const add = (type, id, when, rest) => entries.push({ id: `sample-${type}-${id}`, type, at: when, notes: "", ...rest, ...tag });
  const meal = (id, when, name, salt, portion = "usual") =>
    add("meal", id, when, { name, salt, portion, ingredients: meals.find((m) => m.name === name)?.ingredients ?? [] });

  for (let day = 34; day >= 1; day -= 1) {
    const wave = [0, 3, -2, 1, -3, 2, -1][day % 7];
    const base = 129 + Math.round(day * 0.25) + wave;
    if (day % 3 !== 0) {
      const more = AFTER_SALTY_DAYS.includes(day);
      add("reading", `${day}am`, at(day, 7, 30), { systolic: base + (more ? 8 : 0), diastolic: 79 + Math.round(day * 0.18) + (more ? 3 : 0), pulse: 71 + (day % 6) });
    }
    if (day === 1) add("reading", "1am2", at(1, 7, 32), { systolic: base - 2, diastolic: 78, pulse: 70 });
    meal(`${day}am`, at(day, 7, 50), "Oatmeal and banana", "low");
    if (HIGH_SALT_LUNCHES.includes(day)) meal(`${day}noon`, at(day, 12, 30), "Pizza", "high");
    else meal(`${day}noon`, at(day, 12, 30), "Chicken sandwich", day % 9 === 0 ? "" : "regular");
    add("medicine", `${day}`, at(day, 8, MISSED_DAYS.includes(day) ? 0 : (day * 7) % 25), {
      id: doseId("sample-med", dayKey(at(day, 12, 0)), "08:00"),
      medicineId: "sample-med", name: "Sample medicine A", dose: "10 mg", due: "08:00", taken: !MISSED_DAYS.includes(day),
    });
    const salty = HIGH_SALT_DAYS.includes(day);
    if (salty || day % 2 === 0) {
      const name = salty ? "Noodle soup" : day % 4 === 0 ? "Rice and beans" : "Fish and vegetables";
      meal(`${day}pm`, at(day, 18, 45), name, salty ? "high" : "regular", day === 13 ? "large" : "usual");
      add("reading", `${day}pm`, at(day, 20, 30), {
        systolic: base + 2 + (salty ? 9 : 0), diastolic: 80 + Math.round(day * 0.18) + (salty ? 4 : 0), pulse: 74 + (day % 5),
      });
    }
    if (day % 6 === 2) add("activity", `${day}`, at(day, 17, 15), { name: "Walking", minutes: 30, effort: "moderate" });
  }
  [[34, 82.4], [27, 82.1], [20, 81.6], [13, 81.3], [6, 80.8]].forEach(([d, kg]) => add("weight", d, at(d, 7, 10), { kg }));
  add("symptom", "1", at(26, 21, 0), { symptoms: ["Headache"], severity: 3, duration: 2, durationUnit: "hours", notes: "Long day, not much water." });
  add("symptom", "2", at(12, 19, 40), { symptoms: ["Lightheadedness"], severity: 2, duration: 10, durationUnit: "minutes" });
  add("symptom", "3", at(4, 21, 15), { symptoms: ["Headache", "Fatigue"], severity: 2, duration: 1, durationUnit: "hours" });

  return {
    ...EMPTY, entries, medicines, meals,
    profile: { units: "metric", birthDate: "1974-05-14", sex: "female", heightCm: 165, pregnant: false, goal: { systolic: 130, diastolic: 80 }, sample: true },
  };
}
