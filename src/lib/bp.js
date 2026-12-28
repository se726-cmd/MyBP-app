// Published guidance used by the app. Nothing here is a diagnosis.
//
// Home reference level: International Society of Hypertension, 2020 guidelines.
//   https://www.aafp.org/pubs/afp/issues/2021/0615/p763.html
// Very high readings, symptoms and pregnancy limits: American Heart Association.
//   https://www.heart.org/en/health-topics/high-blood-pressure/the-facts-about-high-blood-pressure/high-bp-top-10

// Applies to an average of several home readings, never to one reading.
export const REFERENCE = { systolic: 135, diastolic: 85 };

export const atOrAbove = (r, line = REFERENCE) =>
  r.systolic >= line.systolic || r.diastolic >= line.diastolic;

// Everyone gets the same limit, apart from the lower one in pregnancy.
// A doctor's goal or a high personal average must never change this.
export function isVeryHigh({ systolic, diastolic }, pregnant = false) {
  return pregnant ? systolic >= 160 || diastolic >= 110 : systolic > 180 || diastolic > 120;
}

export const SYMPTOMS = [
  "Headache", "Dizziness", "Lightheadedness", "Fatigue", "Nausea", "Chest pain",
  "Shortness of breath", "Back pain", "Abdominal pain", "Numbness", "Weakness", "Swelling",
  "Change in vision", "Difficulty speaking",
];

// The American Heart Association lists all of these as reasons to call 911 when blood
// pressure is also very high, and adds the pregnancy ones when pregnant. When to show a
// notice without a very high reading is this app's own choice. A clinician should review
// it before real patients use the app.
const ALWAYS = ["Chest pain", "Shortness of breath", "Change in vision", "Difficulty speaking"];
const IF_SUDDEN = ["Numbness", "Weakness"];
const WITH_VERY_HIGH = [...ALWAYS, ...IF_SUDDEN, "Back pain"];
const IN_PREGNANCY = [...WITH_VERY_HIGH, "Headache", "Abdominal pain", "Swelling"];

export const asksIfSudden = (symptoms, { pregnant = false, veryHigh = false } = {}) =>
  !pregnant && !veryHigh && symptoms.some((s) => IF_SUDDEN.includes(s));

export const needsSudden = (symptom, situation) =>
  asksIfSudden(symptom.symptoms, situation) && !symptom.sudden && { sudden: "Choose Yes or No." };

// Which notice to show: "now" (call now), "check" (call if new, sudden or severe), or null.
// `sudden` is the answer to "Is this new or sudden?": "yes", "no", or "" when not answered.
export function urgentNotice({ symptoms, sudden = "" }, { pregnant = false, veryHigh = false } = {}) {
  const any = (list) => symptoms.some((s) => list.includes(s));
  if (veryHigh && any(pregnant ? IN_PREGNANCY : WITH_VERY_HIGH)) return "now";
  if (sudden === "yes" && any(IF_SUDDEN)) return "now";
  return any(pregnant ? IN_PREGNANCY : ALWAYS) ? "check" : null;
}

export const SEVERITY = ["", "Very mild", "Mild", "Moderate", "Strong", "Severe"];
export const SALT = [["low", "Low"], ["regular", "Regular"], ["high", "High"], ["", "Not sure"]];
export const PORTION = [["small", "Small"], ["usual", "Usual"], ["large", "Large"]];
export const EFFORT = [["", "Not noted"], ["light", "Light"], ["moderate", "Moderate"], ["hard", "Hard"]];
export const labelOf = (options, id) => options.find(([key]) => key === id)?.[1] ?? "";
