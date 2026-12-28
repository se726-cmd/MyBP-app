import { newestFirst, ofType } from "./stats.js";

export const nameKey = (name) => name.trim().toLowerCase().replace(/\s+/g, " ");

export const savedMeal = (meals, name) => meals.find((m) => nameKey(m.name) === nameKey(name));

export const loggedBefore = (entries, name) =>
  ofType(entries, "meal").some((e) => nameKey(e.name) === nameKey(name));

// Most recently eaten first, then the rest by name.
export function mealChoices(meals, entries) {
  const last = new Map();
  for (const e of newestFirst(ofType(entries, "meal"))) {
    if (!last.has(nameKey(e.name))) last.set(nameKey(e.name), e.at);
  }
  const when = (m) => last.get(nameKey(m.name)) ?? "";
  return [...meals].sort((a, b) => when(b).localeCompare(when(a)) || a.name.localeCompare(b.name));
}

// The ingredients eaten then. If none were known at the time, use the ones
// added to My Meals since.
export const ingredientsOf = (entry, meals) =>
  entry.ingredients?.length ? entry.ingredients : savedMeal(meals, entry.name)?.ingredients ?? [];
