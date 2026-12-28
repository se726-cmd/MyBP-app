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

export const URGENT_SYMPTOMS = [
  "Chest pain", "Shortness of breath", "Back pain", "Numbness", "Weakness",
  "Change in vision", "Difficulty speaking",
];
export const URGENT_IN_PREGNANCY = [...URGENT_SYMPTOMS, "Headache", "Abdominal pain", "Swelling"];

export const SEVERITY = ["", "Very mild", "Mild", "Moderate", "Strong", "Severe"];
export const SALT = [["low", "Low"], ["regular", "Regular"], ["high", "High"], ["", "Not sure"]];
export const PORTION = [["small", "Small"], ["usual", "Usual"], ["large", "Large"]];
export const EFFORT = [["", "Not noted"], ["light", "Light"], ["moderate", "Moderate"], ["hard", "Hard"]];
export const labelOf = (options, id) => options.find(([key]) => key === id)?.[1] ?? "";
