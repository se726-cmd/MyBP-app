import { dayKey } from "./dates.js";
import { nameKey } from "./meals.js";

// What the meals and symptoms lines under the trend chart show for each day.

const SALTIEST = ["", "low", "regular", "high"];

// With no name, each day carries the salt level of its saltiest meal ("" when
// the person was never sure). With a name, only the days that meal was eaten.
export function mealDays(meals, name = null) {
  const days = new Map();
  for (const m of meals) {
    if (name && nameKey(m.name) !== nameKey(name)) continue;
    const day = dayKey(m.at);
    const salt = days.get(day) ?? "";
    days.set(day, SALTIEST.indexOf(m.salt) > SALTIEST.indexOf(salt) ? m.salt : salt);
  }
  return [...days].map(([day, salt]) => ({ day, salt }));
}

export const symptomsShown = (entry, name = null) => entry.symptoms.filter((s) => !name || s === name);

export function symptomDays(entries, name = null) {
  const days = new Map();
  for (const e of entries) {
    const found = symptomsShown(e, name).length;
    if (found) days.set(dayKey(e.at), (days.get(dayKey(e.at)) ?? 0) + found);
  }
  return [...days].map(([day, count]) => ({ day, count }));
}

// Names from most to least logged. `also` adds names that were never logged.
export function mostLogged(names, also = []) {
  const counts = new Map();
  for (const name of names) {
    const seen = counts.get(nameKey(name));
    counts.set(nameKey(name), { name: seen?.name ?? name, count: (seen?.count ?? 0) + 1 });
  }
  for (const name of also) if (!counts.has(nameKey(name))) counts.set(nameKey(name), { name, count: 0 });
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).map((c) => c.name);
}
