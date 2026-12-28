import { FOODS, FOOD_BY_ID } from "./foods.js";

// Rough on purpose: a small portion counts as half and a large one as one and a half.
export const PORTION_SIZE = { small: 0.5, usual: 1, large: 1.5 };

export function findFoods(query, limit = 6) {
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (!words.length) return [];
  const score = (food) => {
    const name = food.name.toLowerCase().split(/[^a-z0-9]+/);
    const all = [...name, ...food.words.split(" ")];
    if (!words.every((w) => all.some((part) => part.startsWith(w)))) return 0;
    return (name[0].startsWith(words[0]) ? 3 : 1) + (name.includes(words[0]) ? 1 : 0)
      + (food.words.split(" ").includes("plain") ? 0.5 : 0);
  };
  return FOODS.map((food) => [score(food), food])
    .filter(([s]) => s)
    .sort(([a], [b]) => b - a)
    .slice(0, limit)
    .map(([, food]) => food);
}

// ingredients: [{ food: "20445" or null, name, amount }]
// `unknown` lists ingredients with no food data, so a total is never shown as complete.
export function estimate(ingredients, portion = "usual") {
  const total = { sodium: 0, potassium: 0, known: 0, unknown: [] };
  for (const { food: id, name, amount } of ingredients ?? []) {
    const food = FOOD_BY_ID.get(id);
    if (!food) {
      total.unknown.push(name);
      continue;
    }
    const grams = food.grams * amount * (PORTION_SIZE[portion] ?? 1);
    total.sodium += (food.sodium * grams) / 100;
    total.potassium += (food.potassium * grams) / 100;
    total.known += 1;
  }
  return total.known ? total : null;
}

// Two meaningful digits. More would look more exact than it is.
export function roughly(mg) {
  if (mg < 10) return "under 10 mg";
  const step = 10 ** Math.max(1, Math.floor(Math.log10(mg)) - 1);
  return `${(Math.round(mg / step) * step).toLocaleString("en-US")} mg`;
}

export function estimateText(ingredients, portion) {
  const e = estimate(ingredients, portion);
  if (!e) return "";
  const missing = e.unknown.length ? `, not counting ${e.unknown.join(", ")}` : "";
  return `About ${roughly(e.sodium)} sodium and ${roughly(e.potassium)} potassium${missing}`;
}

// "High" doesn't say how much salt was added, so it never changes the number. It
// only means the number is probably too low, unless salt is already an ingredient.
const SALT_ID = "02047";
export const probablyMore = (ingredients, salt) =>
  salt === "high" && Boolean(estimate(ingredients)) && !ingredients.some((i) => i.food === SALT_ID);
