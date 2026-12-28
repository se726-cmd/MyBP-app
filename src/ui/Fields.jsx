import { Choices, Field, SymptomNotices } from "./bits.jsx";
import Ingredients from "./Ingredients.jsx";
import NumberBox from "./NumberBox.jsx";
import { asksHeadache, EFFORT, notices, PORTION, SALT, SEVERITY, suddenOnes, SYMPTOMS } from "../lib/bp.js";
import { loggedBefore, mealChoices, nameKey, savedMeal } from "../lib/meals.js";
import { estimateText, probablyMore } from "../lib/nutrition.js";
import { newestFirst, ofType } from "../lib/stats.js";

// The questions for each kind of entry. Daily check-in and the edit pages share them.

export const EMPTY = {
  time: { when: "now", date: "", time: "" },
  reading: { systolic: "", diastolic: "", pulse: "" },
  meal: { name: "", salt: "", portion: "usual", ingredients: [], keep: false },
  symptom: { symptoms: [], other: "", severity: "", duration: "", durationUnit: "minutes", sudden: "", suddenHeadache: "" },
  activity: { name: "", minutes: "", effort: "" },
};

// Where the up and down buttons begin in an empty box, and the limits for saving.
const NUMBERS = [
  ["systolic", "Top", "Systolic", { start: 120, min: 40, max: 300 }],
  ["diastolic", "Bottom", "Diastolic", { start: 80, min: 20, max: 200 }],
  ["pulse", "Pulse", "Optional", { start: 70, min: 20, max: 250 }],
];

export function ReadingFields({ prefix = "", form, set, errors }) {
  return (
    <div className="row three">
      {NUMBERS.map(([name, label, hint, limits]) => {
        const id = `${prefix}${name}`;
        return (
          <Field key={name} id={id} label={label} hint={hint} error={errors[name]}>
            <NumberBox id={id} name={label} limits={limits} value={form[name]} onChange={(value) => set({ [name]: value })}
              invalid={Boolean(errors[name])} describedBy={errors[name] ? `${id}-hint ${id}-error` : `${id}-hint`} />
          </Field>
        );
      })}
    </div>
  );
}

export function MealFields({ data, form, set, errors, withIngredients }) {
  const typed = nameKey(form.name);
  const saved = savedMeal(data.meals, form.name);
  const choices = mealChoices(data.meals, data.entries)
    .filter((m) => !typed || saved || nameKey(m.name).includes(typed))
    .slice(0, 8);
  const again = typed && !saved && loggedBefore(data.entries, form.name);
  const ingredients = saved && !withIngredients ? saved.ingredients : form.ingredients;
  const estimate = estimateText(ingredients, form.portion);
  return (
    <>
      <div>
        <Field id="meal-name" label="What did you have?" placeholder="Type a new meal, or pick one below" maxLength={100}
          value={form.name} onChange={(e) => set({ name: e.target.value })} error={errors.name} />
        {choices.length > 0 && (
          <div className="picks">
            {choices.map((m) => (
              <button type="button" key={m.id} className={saved?.id === m.id ? "" : "quiet"} aria-pressed={saved?.id === m.id}
                onClick={() => set({ name: m.name, ingredients: m.ingredients, keep: false })}>{m.name}</button>
            ))}
          </div>
        )}
      </div>
      {typed && !saved && (
        <label className={again ? "check offer" : "check"}>
          <input id="meal-keep" type="checkbox" checked={form.keep} onChange={(e) => set({ keep: e.target.checked })} />
          <span>{again ? "You’ve had this before. Add it to My Meals, so next time is one tap?" : "Add to My Meals"}</span>
        </label>
      )}
      <Choices legend="How salty was it this time?" name="salt" value={form.salt} onChange={(salt) => set({ salt })} options={SALT} />
      <Choices legend="Portion" name="portion" value={form.portion} onChange={(portion) => set({ portion })} options={PORTION} />
      {withIngredients && <Ingredients value={form.ingredients} onChange={(list) => set({ ingredients: list })} />}
      {typed && estimate && (
        <p className="estimate">
          {probablyMore(ingredients, form.salt)
            ? <>{estimate} from the ingredients. <strong>You marked this meal High, so the real sodium is probably higher.</strong> If you know how much salt went in, add it as an ingredient.</>
            : <>{estimate}. This is a rough estimate from its ingredients. Salt added while cooking counts only if it’s on the ingredient list.</>}
        </p>
      )}
    </>
  );
}

const listed = (names) => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;

export function SymptomFields({ form, set, errors, situation }) {
  const asked = suddenOnes(form.symptoms, situation).map((s) => s.toLowerCase());
  return (
    <>
      <Choices many legend="What did you feel?" name="symptom" value={form.symptoms} onChange={(symptoms) => set({ symptoms })}
        options={SYMPTOMS.map((s) => [s, s])} error={errors.symptoms} />
      {asked.length > 0 && (
        <Choices legend={`Is the ${listed(asked)} new or sudden?`} name="sudden" value={form.sudden} onChange={(sudden) => set({ sudden })} error={!form.sudden && errors.sudden}
          options={[["yes", "Yes"], ["no", "No"]]} />
      )}
      {asksHeadache(form.symptoms, situation) && (
        <Choices legend="Is the headache sudden and severe?" name="sudden-headache" value={form.suddenHeadache} onChange={(suddenHeadache) => set({ suddenHeadache })}
          error={!form.suddenHeadache && errors.suddenHeadache} options={[["yes", "Yes"], ["no", "No"]]} />
      )}
      <SymptomNotices list={notices(form, situation)} />
      <Field id="other" label="Something else (optional)" maxLength={100} value={form.other} onChange={(e) => set({ other: e.target.value })} />
      <Choices legend="How strong was it?" name="severity" value={form.severity} onChange={(severity) => set({ severity })}
        options={SEVERITY.slice(1).map((label, i) => [String(i + 1), label])} error={errors.severity} />
      <div className="row">
        <Field id="duration" label="How long did it last? (optional)" inputMode="numeric" maxLength={4}
          value={form.duration} onChange={(e) => set({ duration: e.target.value })} error={errors.duration} />
        <Field id="durationUnit" label="Unit">
          <select id="durationUnit" value={form.durationUnit} onChange={(e) => set({ durationUnit: e.target.value })}>
            <option value="minutes">Minutes</option>
            <option value="hours">Hours</option>
            <option value="days">Days</option>
          </select>
        </Field>
      </div>
    </>
  );
}

const COMMON_ACTIVITY = ["Walking", "Running", "Cycling", "Housework", "Gym"];

export function ActivityFields({ data, form, set, errors }) {
  const recent = newestFirst(ofType(data.entries, "activity")).map((e) => e.name);
  const picks = [...new Map([...recent, ...COMMON_ACTIVITY].map((name) => [nameKey(name), name])).values()].slice(0, 6);
  return (
    <>
      <div>
        <Field id="activity-name" label="What did you do?" maxLength={100} value={form.name}
          onChange={(e) => set({ name: e.target.value })} error={errors.name} />
        <div className="picks">
          {picks.map((name) => (
            <button type="button" key={name} className={nameKey(name) === nameKey(form.name) ? "" : "quiet"} onClick={() => set({ name })}>{name}</button>
          ))}
        </div>
      </div>
      <Field id="minutes" label="Minutes (optional)" inputMode="numeric" maxLength={4} value={form.minutes}
        onChange={(e) => set({ minutes: e.target.value })} error={errors.minutes} />
      <Choices legend="Effort" name="effort" value={form.effort} onChange={(effort) => set({ effort })} options={EFFORT} />
    </>
  );
}
