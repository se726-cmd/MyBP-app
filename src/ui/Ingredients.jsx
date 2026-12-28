import { useState } from "react";
import { FOOD_BY_ID } from "../lib/foods.js";
import { estimateText, findFoods } from "../lib/nutrition.js";

const AMOUNTS = [0.25, 0.5, 1, 1.5, 2, 3, 4];
const amountName = (n) => ({ 0.25: "¼", 0.5: "½", 1.5: "1½" })[n] ?? String(n);

// People pick foods and rough amounts. The app works out sodium and potassium.
export default function Ingredients({ value, onChange }) {
  const [query, setQuery] = useState("");
  const found = findFoods(query);
  const typed = query.trim();
  const add = (ingredient) => {
    onChange([...value, { amount: 1, ...ingredient }]);
    setQuery("");
    document.getElementById("ingredient")?.focus();
  };
  const change = (i, amount) => onChange(value.map((x, j) => (j === i ? { ...x, amount } : x)));

  return (
    <div className="ingredients">
      <label htmlFor="ingredient">Ingredients (optional)</label>
      <p className="hint">Add the main ones, including salt, stock cubes and sauces. Rough amounts are fine.</p>
      <input id="ingredient" autoComplete="off" placeholder="Search, such as rice or stock cube" value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          if (found[0]) add({ food: found[0].id, name: found[0].name });
          else if (typed) add({ food: null, name: typed });
        }} />
      {typed && (
        <div className="picks">
          {found.map((f) => (
            <button type="button" className="quiet" key={f.id} onClick={() => add({ food: f.id, name: f.name })}>{f.name}</button>
          ))}
          <button type="button" className="quiet" onClick={() => add({ food: null, name: typed })}>Add “{typed}” without food data</button>
        </div>
      )}
      {value.length > 0 && (
        <ul>
          {value.map((x, i) => {
            const food = FOOD_BY_ID.get(x.food);
            return (
              <li key={`${x.name}-${i}`}>
                <span>{x.name}{!food && <small>No food data, so not counted</small>}</span>
                {food && (
                  <select aria-label={`Amount of ${x.name}`} value={x.amount} onChange={(e) => change(i, Number(e.target.value))}>
                    {AMOUNTS.map((n) => <option key={n} value={n}>{amountName(n)} × {food.serving}</option>)}
                  </select>
                )}
                <button type="button" className="link" aria-label={`Remove ${x.name}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>Remove</button>
              </li>
            );
          })}
        </ul>
      )}
      {estimateText(value) && <p className="estimate">{estimateText(value)} for a usual portion.</p>}
    </div>
  );
}
