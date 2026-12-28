import { useState } from "react";
import { ActivityFields, EMPTY, MealFields, ReadingFields, SymptomFields } from "../ui/Fields.jsx";
import { Choices, Field, focusFirstError, newId, LowReading, Notes, VeryHigh, WhenField } from "../ui/bits.jsx";
import { isLow, isVeryHigh, SYMPTOMS, unanswered } from "../lib/bp.js";
import { dayKey, fromFields, timeKey } from "../lib/dates.js";
import { savedMeal } from "../lib/meals.js";
import { situationNow } from "../lib/stats.js";
import { checkActivity, checkMeal, checkReading, checkSymptom, checkWeight, LB } from "../lib/validate.js";
import { clearDraft, useDraft } from "../useDraft.js";

// Adds or edits one entry. Daily check-in is the usual way to add; this page is
// for changing something later, or adding just one thing.

const str = (v) => (v == null ? "" : String(v));
const checkNote = (form, now) => {
  const at = form.when === "now" ? now : fromFields(form.date, form.time);
  const errors = { ...(!form.notes.trim() && { notes: "Write a note first." }), ...(!(at <= now) && { when: "Choose a past date and time." }) };
  return { errors, entry: !Object.keys(errors).length && { type: "note", at: at.toISOString(), notes: form.notes.trim() } };
};
const checkDose = (form, now) => {
  const at = fromFields(form.date, form.time);
  const errors = !at || at > now ? { when: "Choose a past date and time." } : {};
  return { errors, entry: at && at <= now && { at: at.toISOString(), taken: form.taken, notes: form.notes.trim() } };
};

const KINDS = {
  reading: {
    noun: "reading", start: EMPTY.reading, check: checkReading,
    from: (e) => ({ systolic: str(e.systolic), diastolic: str(e.diastolic), pulse: str(e.pulse) }),
  },
  meal: {
    noun: "meal", start: EMPTY.meal, check: checkMeal,
    from: (e) => ({ name: e.name, salt: e.salt ?? "", portion: e.portion ?? "usual", ingredients: e.ingredients ?? [], keep: false }),
  },
  symptom: {
    noun: "symptom", start: EMPTY.symptom, check: checkSymptom,
    from: (e) => ({
      symptoms: e.symptoms.filter((s) => SYMPTOMS.includes(s)), other: e.symptoms.filter((s) => !SYMPTOMS.includes(s)).join(", "),
      severity: str(e.severity), duration: str(e.duration), durationUnit: e.durationUnit || "minutes",
    }),
  },
  activity: {
    noun: "activity", start: EMPTY.activity, check: checkActivity,
    from: (e) => ({ name: e.name, minutes: str(e.minutes), effort: e.effort ?? "" }),
  },
  weight: {
    noun: "weight", start: { weight: "" }, check: (form, now, units) => checkWeight(form, units, now),
    from: (e, units) => ({ weight: str(Math.round((units === "imperial" ? e.kg / LB : e.kg) * 10) / 10) }),
  },
  note: { noun: "note", start: {}, check: checkNote, from: () => ({}) },
  medicine: { noun: "medicine", start: { taken: true }, check: checkDose, from: (e) => ({ taken: e.taken }) },
};
export const FORM_TYPES = Object.keys(KINDS);

export default function EntryForm({ type, data, actions, editing, go, setToast }) {
  const kind = KINDS[type];
  const units = data.profile.units;
  const pregnant = data.profile.pregnant;
  const draftKey = `mybp.${type}${editing ? ".edit" : ""}`;
  const [form, setForm] = useDraft(draftKey, {
    ...EMPTY.time, notes: "", ...kind.start,
    ...(editing && { ...kind.from(editing, units), when: "earlier", date: dayKey(editing.at), time: timeKey(editing.at), notes: editing.notes ?? "" }),
  });
  const [errors, setErrors] = useState({});
  const [confirming, setConfirming] = useState(false);
  const set = (change) => {
    setForm((f) => ({ ...f, ...change }));
    setConfirming(false);
  };

  // Doses are added from the check-in, where the schedule is known.
  if (type === "medicine" && !editing) {
    return <section className="page narrow"><h1>Medicine</h1><p>Record doses in your <a href="#check-in">daily check-in</a>, or add a medicine in <a href="#setup">Setup</a>.</p></section>;
  }

  const numbers = { systolic: Number(form.systolic), diastolic: Number(form.diastolic) };
  const complete = type === "reading" && numbers.diastolic >= 20 && numbers.systolic >= 60 && numbers.systolic > numbers.diastolic;
  const veryHigh = complete && isVeryHigh(numbers, pregnant);
  const situation = situationNow(data);

  const submit = async (event) => {
    event.preventDefault();
    const { errors: missing, entry, unusual } = kind.check(form, new Date(), units);
    const found = { ...missing, ...(type === "symptom" && !editing && unanswered(form, situation)) };
    setErrors(found);
    if (Object.keys(found).length) return focusFirstError();
    if (unusual && !confirming) return setConfirming(true);
    // Keep the original seconds when the time was not changed. `sample` is
    // dropped on purpose: an edited sample is now the person's own entry.
    const { sample, ...original } = editing ?? {};
    const sameMinute = editing && dayKey(editing.at) === form.date && timeKey(editing.at) === form.time;
    await actions.put({ ...original, ...entry, id: editing?.id ?? newId(), ...(sameMinute && { at: editing.at }) });
    if (type === "meal" && form.keep && !savedMeal(data.meals, entry.name)) {
      await actions.putMeal({ id: newId(), name: entry.name, ingredients: entry.ingredients });
    }
    clearDraft(draftKey);
    setToast({ text: editing ? "Changes saved." : "Saved." });
    go("history");
  };

  const shared = { data, form, set, errors };
  return (
    <section className="page narrow">
      <h1>{editing ? "Edit" : "Add"} {kind.noun}</h1>
      <form onSubmit={submit} noValidate>
        {type === "reading" && <ReadingFields {...shared} />}
        {type === "meal" && <MealFields {...shared} withIngredients />}
        {type === "symptom" && <SymptomFields {...shared} situation={situation} />}
        {type === "activity" && <ActivityFields {...shared} />}
        {type === "weight" && (
          <Field id="weight" label={`Weight in ${units === "imperial" ? "pounds" : "kilograms"}`} inputMode="decimal" maxLength={6} className="big"
            value={form.weight} onChange={(e) => set({ weight: e.target.value })} error={errors.weight} />
        )}
        {type === "medicine" && (
          <>
            <p><strong>{[editing.name, editing.dose].filter(Boolean).join(" ")}</strong></p>
            <Choices legend="Did you take it?" name="taken" value={String(form.taken)} onChange={(v) => set({ taken: v === "true" })} options={[["true", "Taken"], ["false", "Not taken"]]} />
          </>
        )}
        {veryHigh && <VeryHigh pregnant={pregnant} />}
        {complete && !veryHigh && isLow(numbers) && <LowReading />}
        <WhenField form={form} set={set} error={errors.when} />
        <Notes label={type === "note" ? "Note" : undefined} value={form.notes} onChange={(notes) => set({ notes })} />
        {errors.notes && <p className="error">{errors.notes}</p>}
        {confirming && (
          <p className="notice" role="alert">
            <span><strong>These numbers are unusual.</strong> Check them against your monitor. If they are right, choose “Yes, save it”.</span>
          </p>
        )}
        <div className="actions">
          <button type="submit">{confirming ? "Yes, save it" : editing ? "Save changes" : "Save"}</button>
          <a className="button quiet" href={editing ? "#history" : "#home"}>Cancel</a>
        </div>
      </form>
    </section>
  );
}
