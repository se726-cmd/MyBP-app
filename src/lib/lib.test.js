import { describe, expect, it } from "vitest";
import { atOrAbove, isLow, isVeryHigh, notices, suddenOnes, unanswered } from "./bp.js";
import { dayKey, formatGap } from "./dates.js";
import { FOODS } from "./foods.js";
import { mealChoices } from "./meals.js";
import { changeSchedule, doseId, dosesOn, doseSummary } from "./medicines.js";
import { estimate, estimateText, findFoods, probablyMore, roughly } from "./nutrition.js";
import { findPatterns, patternDetail } from "./patterns.js";
import { buildReport, reportText, toCsv } from "./report.js";
import { mealDays, mostLogged, symptomDays } from "./rows.js";
import { makeSample } from "./sample.js";
import { average, inPeriod, nearestReading, situationNow, weekAgainstUsual } from "./stats.js";
import { step } from "../ui/NumberBox.jsx";
import { clean, createLocalStore, EMPTY, KEY } from "./store.js";
import { ageOn, checkActivity, checkMeal, checkProfile, checkReading, checkSymptom, checkWeight, isEntry, isMeal, isMedicine, isProfile, isWholeReading, showHeight, showWeight } from "./validate.js";

const now = new Date(2026, 2, 20, 15, 0);
const on = (day, hour = 8, minute = 0) => new Date(2026, 2, day, hour, minute);
let n = 0;
const entry = (type, at, rest) => ({ id: `${type}${(n += 1)}`, type, at: new Date(at).toISOString(), notes: "", ...rest });
const reading = (at, systolic, diastolic = 80, rest) => entry("reading", at, { systolic, diastolic, pulse: null, ...rest });
const meal = (at, name, rest) => entry("meal", at, { name, salt: "regular", portion: "usual", ingredients: [], ...rest });
const data = (entries, rest) => ({ ...EMPTY, entries, ...rest });
const timing = { when: "now", date: "", time: "", notes: "" };
const form = (over) => ({ systolic: "120", diastolic: "75", pulse: "", ...timing, ...over });
const fakeStorage = (start = {}) => {
  const saved = { ...start };
  return { saved, getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } };
};

describe("levels", () => {
  it.each([[134, 84, false], [135, 70, true], [120, 85, true]])("average %i/%i against 135/85", (systolic, diastolic, is) =>
    expect(atOrAbove({ systolic, diastolic })).toBe(is));
  it.each([
    [180, 120, false, false], [181, 80, false, true], [130, 121, false, true],
    [159, 109, true, false], [160, 80, true, true], [120, 110, true, true], [165, 100, false, false],
  ])("%i/%i, pregnant %s", (systolic, diastolic, pregnant, is) => expect(isVeryHigh({ systolic, diastolic }, pregnant)).toBe(is));
});

describe("symptom notices", () => {
  const shown = (symptoms, answers, situation) => notices({ symptoms: [symptoms].flat(), ...answers }, situation);
  it.each(["Chest pain", "Shortness of breath", "Change in vision", "Difficulty speaking", "Confusion", "Face drooping"])("always shows for %s", (s) => {
    expect(shown(s)).toEqual(["check"]);
    expect(shown(s, {}, { veryHigh: true })).toEqual(["now"]);
  });
  it.each(["Numbness", "Weakness", "Loss of balance"])("asks about %s first", (s) => {
    expect(suddenOnes([s])).toEqual([s]);
    expect(unanswered({ symptoms: [s] })).toEqual({ sudden: "Choose Yes or No." });
    expect([shown(s), shown(s, { sudden: "no" }), shown(s, { sudden: "yes" })]).toEqual([[], [], ["now"]]);
    expect(shown(s, {}, { veryHigh: true })).toEqual(["now"]);
  });
  it("asks if a headache is sudden and severe, also with a very high reading", () => {
    expect(unanswered({ symptoms: ["Headache"] }, { veryHigh: true })).toEqual({ suddenHeadache: "Choose Yes or No." });
    expect([shown("Headache"), shown("Headache", { suddenHeadache: "no" }), shown("Headache", { suddenHeadache: "yes" })]).toEqual([[], [], ["now"]]);
  });
  it("ignores an answer left over from a symptom no longer chosen", () =>
    expect(shown("Fatigue", { sudden: "yes", suddenHeadache: "yes" })).toEqual([]));
  it("shows for back pain only with a very high reading", () => {
    expect(shown("Back pain")).toEqual([]);
    expect(shown("Back pain", {}, { veryHigh: true })).toEqual(["now"]);
  });
  it("shows every listed symptom in pregnancy without asking", () => {
    for (const s of ["Back pain", "Numbness", "Headache", "Swelling", "Loss of balance"]) expect(shown(s, {}, { pregnant: true })).toEqual(["check"]);
    expect(unanswered({ symptoms: ["Numbness", "Headache"] }, { pregnant: true })).toEqual({});
  });
  it("handles feeling unwell with a low reading, and fainting", () => {
    for (const s of ["Dizziness", "Lightheadedness", "Nausea"]) expect([shown(s), shown(s, {}, { low: true })]).toEqual([[], ["low"]]);
    expect([shown("Fainting"), shown("Fainting", {}, { low: true })]).toEqual([["faint"], ["now"]]);
    expect(shown(["Chest pain", "Dizziness"], {}, { low: true })).toEqual(["check", "low"]);
  });
  it.each([[89, 70, true], [110, 59, true], [90, 60, false]])("%i/%i is low: %s", (systolic, diastolic, is) => expect(isLow({ systolic, diastolic })).toBe(is));
  it("uses the latest reading only for a day, and typed readings first for low", () => {
    const list = data([reading(on(20, 9), 190, 100)]);
    expect(situationNow(list, [], now)).toMatchObject({ veryHigh: true, low: false });
    expect(situationNow(list, [], on(21, 10)).veryHigh).toBe(false);
    expect(situationNow(data([...list.entries, reading(on(20, 10), 85, 55)]), [], now)).toMatchObject({ veryHigh: false, low: true });
    expect(situationNow(data([reading(on(20, 10), 85, 55)]), [{ systolic: 120, diastolic: 80 }], now).low).toBe(false);
  });
});

describe("messages while typing a reading", () => {
  it.each([[58, 35], [40, 20], [60, 35], [89, 59], [190, 100], [300, 200]])("counts %i/%i, which can be saved", (systolic, diastolic) => {
    const typed = { systolic, diastolic };
    expect(checkReading(form({ systolic: String(systolic), diastolic: String(diastolic) }), now).entry).toBeTruthy();
    expect(isWholeReading(typed)).toBe(true);
  });
  it("calls for help with 58/35 and fainting", () => {
    const situation = situationNow(data([]), [{ systolic: 58, diastolic: 35 }], now);
    expect(notices({ symptoms: ["Fainting"] }, situation)).toEqual(["now"]);
  });
  it.each([["12", "80"], ["120", "8"], ["5", "35"], ["120", ""]])("ignores half-typed %s/%s", (systolic, diastolic) =>
    expect(isWholeReading({ systolic, diastolic })).toBe(false));
});

describe("up and down buttons", () => {
  const limits = { start: 120, min: 40, max: 300 };
  it.each([["", 1, "120"], ["", -1, "120"], ["120", 1, "121"], ["133", -1, "132"], ["300", 1, "300"], ["40", -1, "40"], ["x", 1, "120"]])(
    "%s and %i gives %s", (value, by, next) => expect(step(value, by, limits)).toBe(next));
});

describe("averages and periods", () => {
  it("averages and ignores missing pulses", () => {
    expect(average([reading(now, 120, 80, { pulse: 70 }), reading(now, 131, 85)])).toEqual({ systolic: 126, diastolic: 83, pulse: 70, count: 2 });
    expect(average([])).toBeNull();
  });
  it("counts whole calendar days", () => {
    const list = [reading(on(14, 0, 1), 120), reading(on(13, 23, 59), 130), reading(on(20, 23), 125)];
    expect(inPeriod(list, 7, now).map((r) => r.systolic)).toEqual([120, 125]);
    expect(inPeriod(list, 0, now)).toHaveLength(3);
  });
  it("compares this week with the weeks before", () => {
    const before = [1, 2, 3, 4, 5, 6, 7, 8].map((d) => reading(on(d), 130));
    const week = (v) => [15, 16, 17].map((d) => reading(on(d), v));
    expect(weekAgainstUsual([...before, ...week(136)], now).direction).toBe("higher");
    expect(weekAgainstUsual([...before, ...week(133)], now).direction).toBe("same");
    expect(weekAgainstUsual([...before.slice(1), ...week(150)], now)).toBeNull();
  });
  it("finds the reading nearest a symptom within a day", () => {
    const symptom = entry("symptom", now, { symptoms: ["Headache"], severity: 3 });
    expect(nearestReading(symptom, [reading(now - 40 * 60_000, 150), reading(now - 5 * 3_600_000, 120)]).reading.systolic).toBe(150);
    expect(nearestReading(symptom, [reading(now - 25 * 3_600_000, 120)])).toBeNull();
    expect(formatGap(65 * 60_000)).toBe("1 hr 5 min after");
  });
});

describe("possible patterns", () => {
  // Evening readings on 14 days. "Soup" on some of them, each followed by a reading.
  const evenings = (soupDays, extra) =>
    Array.from({ length: 14 }, (_, i) => i + 1).flatMap((d) => {
      const soup = soupDays.includes(d);
      return [...(soup ? [meal(on(d, 18), "Soup")] : []), reading(on(d, 20), 128 + (d % 4) + (soup ? extra : 0))];
    });
  it("flags a meal after 5 consistent higher readings, with the counts", () => {
    const { found } = findPatterns(evenings([2, 4, 6, 8, 10], 10));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ kind: "meal", name: "Soup", direction: "higher", count: 5, agree: 5 });
  });
  it("does not flag 4 times, small differences, or meals with no reading after", () => {
    expect(findPatterns(evenings([2, 4, 6, 8], 20))).toMatchObject({ found: [], learning: [{ name: "Soup", count: 4 }] });
    expect(findPatterns(evenings([2, 4, 6, 8, 10], 3)).found).toEqual([]);
    expect(findPatterns(evenings([], 0).concat([1, 2, 3, 4, 5, 6].map((d) => meal(on(d, 21), "Cake")))).found).toEqual([]);
  });
  it("does not flag one spike among normal readings", () => {
    const list = evenings([2, 4, 6, 8, 10], 0);
    list.filter((e) => e.type === "reading")[1].systolic = 185;
    expect(findPatterns(list).found).toEqual([]);
  });
  it("does not blame an evening meal for evenings being higher than mornings", () => {
    const list = Array.from({ length: 14 }, (_, i) => i + 1).flatMap((d) => [
      reading(on(d, 7), 118 + (d % 3)), reading(on(d, 20), 134 + (d % 3)), ...(d % 2 ? [meal(on(d, 18), "Dinner")] : []),
    ]);
    expect(findPatterns(list).found).toEqual([]);
  });
  it("counts two readings a minute apart once", () => {
    const list = evenings([2, 4, 6], 12);
    const doubled = list.concat(list.filter((e) => e.type === "reading").map((r) => ({ ...r, id: `${r.id}b`, at: new Date(Date.parse(r.at) + 60_000).toISOString() })));
    expect(findPatterns(doubled).found).toEqual([]);
  });
  // One morning reading a day in February and March, and two meals a day.
  const mornings = (saltyOn, extra, { meals = 2, count = 28 } = {}) =>
    Array.from({ length: count }, (_, i) => i - 8).flatMap((d) => {
      const after = [1, 2, 3].filter((back) => saltyOn.includes(d - back)).length >= 2;
      return [
        reading(on(d, 7), 126 + (Math.abs(d) % 3) + (after ? extra : 0)),
        ...(saltyOn.includes(d) ? [meal(on(d, 12), "Lunch", { salt: "high" })]
          : Array.from({ length: meals }, (_, i) => meal(on(d, 12 + i * 6), `Meal ${i}`))),
      ];
    });
  const saltyDays = (list) => findPatterns(list).found.filter((p) => p.kind === "salty-days");
  it("finds higher mornings after salty days, from separate stretches", () => {
    const [p] = saltyDays(mornings([-4, -3, 4, 5, 12, 13], 9));
    expect(p).toMatchObject({ direction: "higher", count: 6, agree: 6 });
    expect(patternDetail(p)).toContain("6 of 6 mornings");
  });
  it("needs two stretches, enough meals logged, and a higher result", () => {
    expect(saltyDays(mornings([4, 5, 6, 7, 8, 9], 12))).toEqual([]);
    expect(saltyDays(mornings([-4, -3, 4, 5, 12, 13], 9, { meals: 1 }))).toEqual([]);
    expect(saltyDays(mornings([-4, -3, 4, 5, 12, 13], -12))).toEqual([]);
    expect(saltyDays(mornings([-4, -3, 4, 5, 12, 13], 2))).toEqual([]);
  });
  it("never shows lower readings after missed medicine", () => {
    const missed = (extra) => Array.from({ length: 14 }, (_, i) => i + 1).flatMap((d) => [
      reading(on(d, 20), 130 + (d % 3) + (d % 2 === 0 ? extra : 0)),
      ...(d % 2 === 0 ? [entry("medicine", on(d, 19), { name: "A", due: "19:00", taken: false })] : []),
    ]);
    expect(findPatterns(missed(-15)).found).toEqual([]);
  });
  it("finds the pattern built into the sample data", () => {
    expect(findPatterns(makeSample(now).entries).found.map((p) => p.name)).toEqual(expect.arrayContaining(["Noodle soup", "Salty days"]));
    expect(findPatterns(makeSample(now).entries).found).toHaveLength(2);
  });
  it("does not call one meal lower only because another was higher, or report the same readings twice", () => {
    const list = Array.from({ length: 24 }, (_, i) => i - 4).flatMap((d) => {
      const soup = d % 2 === 0;
      const fish = !soup && d % 4 !== 1;
      return [
        ...(soup ? [meal(on(d, 18), "Soup", { salt: "high" })] : fish ? [meal(on(d, 18), "Fish")] : []),
        reading(on(d, 20), 130 + (Math.abs(d) % 3) + (soup ? 14 : 0)),
      ];
    });
    expect(findPatterns(list).found.map((p) => [p.name, p.direction])).toEqual([["Soup", "higher"]]);
  });
});

describe("meals and symptoms lines", () => {
  it("shows each day's saltiest meal, and not sure only when every meal was", () => {
    const list = [meal(on(1), "A", { salt: "low" }), meal(on(1, 19), "B", { salt: "high" }), meal(on(2), "A", { salt: "" }), meal(on(3), "A", { salt: "" }), meal(on(3, 19), "B")];
    expect(mealDays(list)).toEqual([{ day: "2026-03-01", salt: "high" }, { day: "2026-03-02", salt: "" }, { day: "2026-03-03", salt: "regular" }]);
    expect(mealDays(list, " b ").map((d) => d.day)).toEqual(["2026-03-01", "2026-03-03"]);
  });
  it("counts symptoms per day, or just one of them", () => {
    const list = [entry("symptom", on(1), { symptoms: ["Headache", "Nausea"] }), entry("symptom", on(1, 14), { symptoms: ["Dizziness"] }), entry("symptom", on(2), { symptoms: ["Nausea"] })];
    expect(symptomDays(list)).toEqual([{ day: "2026-03-01", count: 3 }, { day: "2026-03-02", count: 1 }]);
    expect(symptomDays(list, "Dizziness")).toEqual([{ day: "2026-03-01", count: 1 }]);
  });
  it("lists the most logged first and adds saved meals never logged", () =>
    expect(mostLogged(["Soup", "pizza", "Pizza"], ["Pizza", "Cake"])).toEqual(["pizza", "Soup", "Cake"]));
});

describe("medicine", () => {
  const med = { id: "m", name: "A", schedule: [{ from: "2026-03-10", dose: "5 mg", times: ["08:00", "20:00"] }] };
  const dose = (day, due, taken) => entry("medicine", `${day}T${due}`, { id: doseId("m", day, due), medicineId: "m", name: "A", dose: "5 mg", due, taken });
  it("keeps missed and unrecorded doses apart, and ignores doses not due yet", () => {
    const saved = [dose("2026-03-19", "08:00", true), dose("2026-03-19", "20:00", false)];
    expect(doseSummary([med], saved, 2, now)[0]).toMatchObject({ taken: 1, missed: 1, unrecorded: 1 });
  });
  it("starts counting when the medicine was added", () => {
    expect(doseSummary([med], [], 0, now)[0].unrecorded).toBe(21);
    expect(doseSummary([med], [], 30, now)[0].unrecorded).toBe(21);
  });
  it("changes the schedule from today on, not in the past", () => {
    const changed = changeSchedule(med, { dose: "10 mg", times: ["09:00"] }, "2026-03-20");
    expect(dosesOn([changed], "2026-03-19").map((d) => [d.dose, d.due])).toEqual([["5 mg", "08:00"], ["5 mg", "20:00"]]);
    expect(dosesOn([changed], "2026-03-20").map((d) => [d.dose, d.due])).toEqual([["10 mg", "09:00"]]);
    expect(dosesOn([{ ...changed, stoppedOn: "2026-03-20" }], "2026-03-20")).toEqual([]);
  });
});

describe("food estimates", () => {
  it("adds ingredients and scales by portion", () => {
    const list = [{ food: "02047", name: "Salt", amount: 1 }, { food: "09040", name: "Banana", amount: 1 }];
    expect(Math.round(estimate(list).sodium)).toBe(583);
    expect(Math.round(estimate(list).potassium)).toBe(423);
    expect(Math.round(estimate(list, "large").sodium)).toBe(874);
  });
  it("says a High meal probably has more sodium, unless salt is counted", () => {
    const egg = { food: "01129", name: "Egg", amount: 1 };
    expect(probablyMore([egg], "high")).toBe(true);
    expect([probablyMore([egg], "low"), probablyMore([egg], ""), probablyMore([], "high"), probablyMore([egg, { food: "02047", name: "Salt", amount: 1 }], "high")]).toEqual([false, false, false, false]);
  });
  it("names what it could not count", () => {
    expect(estimate([{ food: null, name: "Secret sauce", amount: 1 }])).toBeNull();
    expect(estimateText([{ food: "02047", name: "Salt", amount: 1 }, { food: null, name: "Secret sauce", amount: 1 }], "usual"))
      .toBe("About 580 mg sodium and under 10 mg potassium, not counting Secret sauce");
    expect(roughly(1234)).toBe("1,200 mg");
  });
  it("has sound data and finds foods by other names", () => {
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length);
    for (const f of FOODS) expect([f.grams > 0, f.sodium >= 0, f.potassium >= 0, f.sodium < 40000]).toEqual([true, true, true, true]);
    expect(findFoods("groundnut")[0].name).toMatch(/Peanut/);
    expect(findFoods("egg")[0].name).toMatch(/^Egg/);
    expect(findFoods("zzz")).toEqual([]);
  });
  it("lists the latest meal first", () => {
    const meals = [{ id: "1", name: "Apple pie" }, { id: "2", name: "Stew" }];
    expect(mealChoices(meals, [meal(now, "stew ")]).map((m) => m.name)).toEqual(["Stew", "Apple pie"]);
  });
});

describe("form checks", () => {
  it("accepts a good reading", () => expect(checkReading(form(), now)).toMatchObject({ errors: {}, unusual: false, entry: { systolic: 120, diastolic: 75, pulse: null } }));
  it.each([["systolic", ""], ["systolic", "12.5"], ["systolic", "1200"], ["systolic", "70"], ["diastolic", "abc"], ["pulse", "5"]])("rejects %s %s", (field, value) => {
    const { errors, entry: e } = checkReading(form({ [field]: value }), now);
    expect(errors[field]).toBeTruthy();
    expect(e).toBe(false);
  });
  it("asks about unusual numbers without blocking", () => {
    expect(checkReading(form({ systolic: "210", diastolic: "110" }), now)).toMatchObject({ unusual: true, entry: { systolic: 210 } });
  });
  it("rejects future times", () => expect(checkReading(form({ when: "earlier", date: "2026-03-21", time: "08:00" }), now).errors.when).toBeTruthy());
  it("checks the other kinds", () => {
    const symptom = { symptoms: [], other: " ", severity: "", duration: "", durationUnit: "hours", ...timing };
    expect(Object.keys(checkSymptom(symptom, now).errors)).toEqual(["symptoms", "severity"]);
    expect(checkSymptom({ ...symptom, other: "Ringing ears", severity: "2" }, now).entry.symptoms).toEqual(["Ringing ears"]);
    expect(checkMeal({ name: " ", ...timing }, now).errors.name).toBeTruthy();
    expect(checkActivity({ name: "Walk", minutes: "0", ...timing }, now).errors.minutes).toBeTruthy();
    expect(checkWeight({ weight: "180", ...timing }, "imperial", now).entry.kg).toBe(81.65);
    expect(checkWeight({ weight: "5", ...timing }, "metric", now).errors.weight).toBeTruthy();
    expect([showWeight(81.65, "imperial"), showHeight(165, "imperial")]).toEqual(["180 lb", "5 ft 5 in"]);
  });
  it("checks personal details", () => {
    const blank = { units: "metric", birthDate: "", sex: "", cm: "", pregnant: false, goalSystolic: "", goalDiastolic: "" };
    expect(checkProfile(blank, now).profile).toMatchObject({ goal: null, heightCm: null });
    expect(checkProfile({ ...blank, birthDate: "2010-01-01" }, now).errors.birthDate).toMatch(/adults/);
    expect(checkProfile({ ...blank, goalSystolic: "130" }, now).errors.goal).toBeTruthy();
    expect(checkProfile({ ...blank, sex: "male", pregnant: true }, now).profile.pregnant).toBe(false);
    expect([ageOn("2008-03-20", now), ageOn("2008-03-21", now)]).toEqual([18, 17]);
  });
});

describe("doctor summary", () => {
  it("covers the agreed sections and never shows a meal's pattern as a cause", () => {
    const text = reportText(buildReport(makeSample(now), 30, now), "Is my goal right?", true);
    for (const part of ["Average:", "Highest:", "Lowest:", "135/85 home reference level", "Goal from doctor: 130/80", "marked not taken", "Possible patterns", "doesn’t show a cause", "Is my goal right?", "All readings"]) {
      expect(text).toContain(part);
    }
    expect(text).not.toMatch(/hypertension|diagnos|caused/i);
  });
  it("works with nothing recorded", () => expect(reportText(buildReport(data([]), 7, now))).toContain("Average: no readings"));
  it("makes a safe spreadsheet", () => {
    const csv = toCsv(data([reading(now, 120, 80, { notes: '=HYPERLINK("x")' }), meal(now, "Rice, beans", { ingredients: [{ food: "02047", name: "Salt", amount: 1 }] })]));
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain('"Rice, beans"');
    expect(csv).toContain(",581,");
  });
});

describe("saving", () => {
  it("makes sample data that passes its own checks", () => {
    const s = makeSample(now);
    expect(s.entries.every(isEntry) && s.medicines.every(isMedicine) && s.meals.every(isMeal) && isProfile(s.profile)).toBe(true);
    expect(new Set(s.entries.map((e) => e.id)).size).toBe(s.entries.length);
    expect(s.entries.every((e) => new Date(e.at) < now)).toBe(true);
  });
  it("adds, edits, removes and survives a reload", async () => {
    const storage = fakeStorage();
    const store = createLocalStore(storage);
    await store.put(reading(now, 120, 80, { id: "a" }));
    await store.put([reading(now, 125, 80, { id: "a" }), reading(now, 130, 80, { id: "b" })]);
    await store.remove("b");
    expect((await createLocalStore(storage).load()).entries.map((e) => e.systolic)).toEqual([125]);
  });
  it("clears samples but keeps the person's own entries", async () => {
    const storage = fakeStorage();
    const make = () => createLocalStore(storage, { sample: () => makeSample(now) });
    await make().put(reading(now, 120, 80, { id: "mine" }));
    const left = await make().removeSamples();
    expect([left.entries.map((e) => e.id), left.meals, left.medicines, left.profile.goal]).toEqual([["mine"], [], [], null]);
    await make().clear();
    expect((await make().load()).entries).toEqual([]);
  });
  it("keeps a medicine's history when it is no longer tracked", async () => {
    const store = createLocalStore(fakeStorage());
    const med = { id: "m", name: "A", schedule: [{ from: "2026-03-10", dose: "", times: ["08:00"] }] };
    await store.putMedicine(med);
    await store.put(entry("medicine", on(19), { id: doseId("m", "2026-03-19", "08:00"), medicineId: "m", name: "A", due: "08:00", taken: true }));
    expect((await store.removeMedicine("m", now)).medicines[0].stoppedOn).toBe(dayKey(now));
  });
  it("brings entries over from the first draft", async () => {
    const old = { version: 1, questions: "Q", entries: [reading(now, 120, 80, { id: "r" }), entry("meal", now, { id: "f", name: "Soup", salt: "some" }), entry("medicine", now, { id: "p", name: "Pill", dose: "5 mg" }), { ...reading(now, 1, 1), sample: true }] };
    const got = await createLocalStore(fakeStorage({ "mybp.v1": JSON.stringify(old) })).load();
    expect(got.entries.map((e) => e.id)).toEqual(["r", "f", "p"]);
    expect(got.entries[1].salt).toBe("regular");
    expect(got.questions).toBe("Q");
  });
  it("keeps a copy of data it cannot read", async () => {
    const storage = fakeStorage({ [KEY]: "{broken" });
    const got = await createLocalStore(storage).load();
    expect([got.entries, Boolean(got.problem), storage.saved[`${KEY}.damaged`]]).toEqual([[], true, "{broken"]);
    expect(clean({ entries: [{ id: "x" }, null] })).toMatchObject({ skipped: 2, data: { entries: [] } });
  });
  it("still works when storage is blocked", async () => {
    const blocked = () => { throw new Error("blocked"); };
    const store = createLocalStore({ getItem: blocked, setItem: blocked });
    await store.put(reading(now, 120));
    const got = await store.load();
    expect([got.entries.length, Boolean(got.problem)]).toEqual([1, true]);
  });
});
