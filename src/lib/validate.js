import { fromFields } from "./dates.js";

const whole = (text) => (/^\d+$/.test(String(text).trim()) ? Number(text) : null);

function readTime(form, now, errors) {
  if (form.when === "now") return now;
  const at = fromFields(form.date, form.time);
  if (!at) errors.when = "Choose a date and time.";
  else if (at > now) errors.when = "This date and time is in the future.";
  return at;
}

const inRange = (n, low, high) => n !== null && n >= low && n <= high;
const systolicOk = (n) => inRange(n, 40, 300);
const diastolicOk = (n) => inRange(n, 20, 200);

// Is this a reading that could be saved? Messages shown while typing use this, so
// half-typed numbers are ignored but no reading that can be saved is missed.
export const isWholeReading = (r) => {
  const systolic = whole(r.systolic);
  const diastolic = whole(r.diastolic);
  return systolicOk(systolic) && diastolicOk(diastolic) && systolic > diastolic;
};

// Returns errors that block saving, and `unusual` when the numbers are possible
// but odd enough that the person should confirm them first.
export function checkReading(form, now = new Date()) {
  const errors = {};
  const systolic = whole(form.systolic);
  const diastolic = whole(form.diastolic);
  const hasPulse = String(form.pulse).trim() !== "";
  const pulse = hasPulse ? whole(form.pulse) : null;

  if (!systolicOk(systolic)) {
    errors.systolic = "Enter a whole number from 40 to 300.";
  }
  if (!diastolicOk(diastolic)) {
    errors.diastolic = "Enter a whole number from 20 to 200.";
  }
  if (!errors.systolic && !errors.diastolic && systolic <= diastolic) {
    errors.systolic = "The top number should be higher than the bottom number.";
  }
  if (hasPulse && (pulse === null || pulse < 20 || pulse > 250)) {
    errors.pulse = "Enter a whole number from 20 to 250, or leave it blank.";
  }
  const at = readTime(form, now, errors);
  const ok = Object.keys(errors).length === 0;
  const unusual =
    ok &&
    (systolic < 80 || systolic > 200 || diastolic < 40 || diastolic > 130 ||
      systolic - diastolic < 15 || (pulse !== null && (pulse < 40 || pulse > 150)));

  return {
    errors,
    unusual,
    entry: ok && {
      type: "reading",
      at: at.toISOString(),
      systolic,
      diastolic,
      pulse,
      notes: form.notes.trim(),
    },
  };
}

export function checkSymptom(form, now = new Date()) {
  const errors = {};
  const other = form.other.trim();
  const symptoms = [...form.symptoms, ...(other ? [other] : [])];
  if (!symptoms.length) errors.symptoms = "Choose at least one symptom, or describe it.";
  if (!form.severity) errors.severity = "Choose how strong it was.";
  const hasDuration = String(form.duration).trim() !== "";
  const duration = hasDuration ? whole(form.duration) : null;
  if (hasDuration && !duration) errors.duration = "Enter a whole number above 0, or leave it blank.";
  const at = readTime(form, now, errors);

  return {
    errors,
    entry: Object.keys(errors).length === 0 && {
      type: "symptom",
      at: at.toISOString(),
      symptoms,
      severity: Number(form.severity),
      duration,
      durationUnit: form.durationUnit,
      notes: form.notes.trim(),
    },
  };
}

export function checkMeal(form, now = new Date()) {
  const errors = {};
  const name = form.name.trim();
  if (!name) errors.name = "Choose a meal, or type what you had.";
  const at = readTime(form, now, errors);
  return {
    errors,
    entry: Object.keys(errors).length === 0 && {
      type: "meal", at: at.toISOString(), name, salt: form.salt, portion: form.portion,
      ingredients: form.ingredients ?? [], notes: form.notes?.trim() ?? "",
    },
  };
}

export function checkActivity(form, now = new Date()) {
  const errors = {};
  const name = form.name.trim();
  if (!name) errors.name = "Enter what you did.";
  const hasMinutes = String(form.minutes).trim() !== "";
  const minutes = hasMinutes ? whole(form.minutes) : null;
  if (hasMinutes && (!minutes || minutes > 1440)) errors.minutes = "Enter minutes from 1 to 1440, or leave it blank.";
  const at = readTime(form, now, errors);
  return {
    errors,
    entry: Object.keys(errors).length === 0 && {
      type: "activity", at: at.toISOString(), name, minutes, effort: form.effort, notes: form.notes?.trim() ?? "",
    },
  };
}

const decimal = (text) => {
  const clean = String(text).trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : null;
};

export const LB = 0.45359237;
export const INCH = 2.54;

export function checkWeight(form, units, now = new Date()) {
  const errors = {};
  const typed = decimal(form.weight);
  const kg = typed === null ? null : units === "imperial" ? typed * LB : typed;
  if (kg === null || kg < 20 || kg > 400) {
    errors.weight = units === "imperial" ? "Enter a weight from 45 to 880 lb." : "Enter a weight from 20 to 400 kg.";
  }
  const at = readTime(form, now, errors);
  return {
    errors,
    entry: Object.keys(errors).length === 0 && {
      type: "weight", at: at.toISOString(), kg: Math.round(kg * 100) / 100, notes: form.notes?.trim() ?? "",
    },
  };
}

export const showWeight = (kg, units) =>
  units === "imperial" ? `${Math.round((kg / LB) * 10) / 10} lb` : `${Math.round(kg * 10) / 10} kg`;
export function showHeight(cm, units) {
  if (units !== "imperial") return `${Math.round(cm)} cm`;
  const inches = Math.round(cm / INCH);
  return `${Math.floor(inches / 12)} ft ${inches % 12} in`;
}

export function ageOn(birthDate, now = new Date()) {
  const [y, m, d] = birthDate.split("-").map(Number);
  const before = now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d);
  return now.getFullYear() - y - (before ? 1 : 0);
}

export function checkProfile(form, now = new Date()) {
  const errors = {};
  if (form.birthDate) {
    const age = /^\d{4}-\d\d-\d\d$/.test(form.birthDate) ? ageOn(form.birthDate, now) : -1;
    if (age < 0 || age > 120) errors.birthDate = "Check this date.";
    else if (age < 18) errors.birthDate = "MyBP is for adults. Blood pressure is judged differently in children, so ask their doctor how to track it.";
  }
  let heightCm = null;
  if (form.units === "imperial") {
    if (form.feet || form.inches) {
      heightCm = ((decimal(form.feet || "0") ?? NaN) * 12 + (decimal(form.inches || "0") ?? NaN)) * INCH;
    }
  } else if (form.cm) heightCm = decimal(form.cm) ?? NaN;
  if (heightCm !== null && !(heightCm >= 90 && heightCm <= 250)) errors.height = "Check this height, or leave it blank.";

  let goal = null;
  if (form.goalSystolic || form.goalDiastolic) {
    goal = { systolic: whole(form.goalSystolic), diastolic: whole(form.goalDiastolic) };
    if (!(goal.systolic >= 90 && goal.systolic <= 180 && goal.diastolic >= 50 && goal.diastolic <= 110 && goal.systolic > goal.diastolic)) {
      errors.goal = "Enter both numbers of the goal your doctor gave you, such as 130 and 80.";
    }
  }
  return {
    errors,
    profile: Object.keys(errors).length === 0 && {
      units: form.units, birthDate: form.birthDate, sex: form.sex, heightCm,
      pregnant: form.sex !== "male" && form.pregnant, goal,
    },
  };
}

// The checks below are for loading saved data or a backup file, so one damaged
// item cannot break the whole app.
const text = (v) => v == null || typeof v === "string";
const number = (v) => v == null || Number.isFinite(v);
const isIngredient = (i) => i && typeof i.name === "string" && text(i.food) && Number.isFinite(i.amount);
const DAY_KEY = /^\d{4}-\d\d-\d\d$/;

const ENTRY = {
  reading: (e) => Number.isFinite(e.systolic) && Number.isFinite(e.diastolic) && number(e.pulse) && text(e.context),
  medicine: (e) => typeof e.name === "string" && typeof e.taken === "boolean" && text(e.dose) && text(e.due) && text(e.medicineId),
  meal: (e) => typeof e.name === "string" && text(e.salt) && text(e.portion) && (e.ingredients == null || (Array.isArray(e.ingredients) && e.ingredients.every(isIngredient))),
  activity: (e) => typeof e.name === "string" && number(e.minutes) && text(e.effort),
  weight: (e) => Number.isFinite(e.kg),
  note: (e) => typeof e.notes === "string" && e.notes !== "",
  symptom: (e) => Array.isArray(e.symptoms) && e.symptoms.length > 0 && e.symptoms.every((s) => typeof s === "string") &&
    Number.isFinite(e.severity) && number(e.duration) && text(e.durationUnit),
};

export const isEntry = (e) =>
  Boolean(e) && typeof e.id === "string" && !Number.isNaN(Date.parse(e.at)) && text(e.notes) &&
  Object.hasOwn(ENTRY, e.type) && ENTRY[e.type](e);

export const isMedicine = (m) =>
  Boolean(m) && typeof m.id === "string" && typeof m.name === "string" && text(m.stoppedOn) &&
  Array.isArray(m.schedule) && m.schedule.length > 0 &&
  m.schedule.every((s) => DAY_KEY.test(s?.from) && typeof s.dose === "string" && Array.isArray(s.times) && s.times.every((t) => /^\d\d:\d\d$/.test(t)));

export const isMeal = (m) =>
  Boolean(m) && typeof m.id === "string" && typeof m.name === "string" && Array.isArray(m.ingredients) && m.ingredients.every(isIngredient);

export const isProfile = (p) =>
  Boolean(p) && ["metric", "imperial"].includes(p.units) && (p.birthDate === "" || DAY_KEY.test(p.birthDate)) && text(p.sex) &&
  number(p.heightCm) && typeof p.pregnant === "boolean" &&
  (p.goal === null || (Number.isFinite(p.goal?.systolic) && Number.isFinite(p.goal?.diastolic)));
