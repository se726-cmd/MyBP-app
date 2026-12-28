// Published guidance used by the app. Nothing here is a diagnosis.
//
// Home reference level: International Society of Hypertension, 2020 guidelines.
//   https://www.aafp.org/pubs/afp/issues/2021/0615/p763.html
// Very high readings, symptoms and pregnancy limits: American Heart Association.
//   https://www.heart.org/en/health-topics/high-blood-pressure/the-facts-about-high-blood-pressure/high-bp-top-10
// Stroke signs (face, balance, confusion, sudden severe headache), and calling even if
// they go away: American Stroke Association and CDC.
//   https://www.stroke.org/en/about-stroke/stroke-symptoms
//   https://www.cdc.gov/stroke/signs-symptoms/index.html
// Low readings with symptoms: American Heart Association and MedlinePlus.
//   https://www.heart.org/en/health-topics/high-blood-pressure/the-facts-about-high-blood-pressure/low-blood-pressure-when-blood-pressure-is-too-low
//   https://medlineplus.gov/ency/article/007278.htm

// Applies to an average of several home readings, never to one reading.
export const REFERENCE = { systolic: 135, diastolic: 85 };

export const atOrAbove = (r, line = REFERENCE) =>
  r.systolic >= line.systolic || r.diastolic >= line.diastolic;

// Everyone gets the same limit, apart from the lower one in pregnancy.
// A doctor's goal or a high personal average must never change this.
export function isVeryHigh({ systolic, diastolic }, pregnant = false) {
  return pregnant ? systolic >= 160 || diastolic >= 110 : systolic > 180 || diastolic > 120;
}

// Below 90/60, by either number. Many people feel well at this level, so on its own it
// gets a calm message, not an alarm.
export const isLow = ({ systolic, diastolic }) => systolic < 90 || diastolic < 60;

export const SYMPTOMS = [
  "Headache", "Dizziness", "Lightheadedness", "Fatigue", "Nausea", "Chest pain",
  "Shortness of breath", "Back pain", "Abdominal pain", "Numbness", "Weakness", "Swelling",
  "Change in vision", "Difficulty speaking", "Confusion", "Loss of balance", "Face drooping", "Fainting",
];

// Which symptoms are listed comes from the guidance above. When each one shows a notice
// is this app's own choice, and a clinician should review it.
const ALWAYS = ["Chest pain", "Shortness of breath", "Change in vision", "Difficulty speaking", "Confusion", "Face drooping"];
const IF_SUDDEN = ["Numbness", "Weakness", "Loss of balance"];
const WITH_VERY_HIGH = [...ALWAYS, ...IF_SUDDEN, "Back pain"];
const IN_PREGNANCY = [...WITH_VERY_HIGH, "Headache", "Abdominal pain", "Swelling"];
const WITH_LOW = ["Dizziness", "Lightheadedness", "Nausea"];

// The symptoms to ask "Is this new or sudden?" about.
export const suddenOnes = (symptoms, { pregnant = false, veryHigh = false } = {}) =>
  pregnant || veryHigh ? [] : IF_SUDDEN.filter((s) => symptoms.includes(s));
export const asksHeadache = (symptoms, { pregnant = false } = {}) => !pregnant && symptoms.includes("Headache");

export const unanswered = (symptom, situation) => ({
  ...(suddenOnes(symptom.symptoms, situation).length > 0 && !symptom.sudden && { sudden: "Choose Yes or No." }),
  ...(asksHeadache(symptom.symptoms, situation) && !symptom.suddenHeadache && { suddenHeadache: "Choose Yes or No." }),
});

// The notices to show for a symptom entry:
//   "now"    call now
//   "check"  call if new, sudden or severe
//   "low"    unwell with a low reading: call the doctor
//   "faint"  fainted: call the doctor
// `sudden` and `suddenHeadache` are "yes", "no", or "" when not answered.
export function notices({ symptoms, sudden = "", suddenHeadache = "" }, { pregnant = false, veryHigh = false, low = false } = {}) {
  const any = (list) => symptoms.some((s) => list.includes(s));
  const fainted = symptoms.includes("Fainting");
  if (
    (veryHigh && any(pregnant ? IN_PREGNANCY : WITH_VERY_HIGH)) ||
    (sudden === "yes" && any(IF_SUDDEN)) ||
    (suddenHeadache === "yes" && symptoms.includes("Headache")) ||
    (low && fainted)
  ) return ["now"];
  return [
    any(pregnant ? IN_PREGNANCY : ALWAYS) && "check",
    low && any(WITH_LOW) ? "low" : fainted && "faint",
  ].filter(Boolean);
}

export const SEVERITY = ["", "Very mild", "Mild", "Moderate", "Strong", "Severe"];
export const SALT = [["low", "Low"], ["regular", "Regular"], ["high", "High"], ["", "Not sure"]];
export const PORTION = [["small", "Small"], ["usual", "Usual"], ["large", "Large"]];
export const EFFORT = [["", "Not noted"], ["light", "Light"], ["moderate", "Moderate"], ["hard", "Hard"]];
export const labelOf = (options, id) => options.find(([key]) => key === id)?.[1] ?? "";
