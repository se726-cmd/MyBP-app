# MyBP

A website for people with high blood pressure, and anyone tracking theirs. A short daily check-in records
readings, medicine, meals, symptoms and activity. MyBP shows trends, points out possible patterns, and
prepares a one-page summary for a doctor's visit.

**This is a test version. Use made-up data only.** Entries stay in the browser they were typed in.
MyBP does not diagnose or give treatment advice, and a pattern it shows is never proof of a cause.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm run dev
```

Open the address it prints. Run the checks with `npm test`.

## Publish it

1. In the repository on GitHub, open **Settings > Pages** and set **Source** to **GitHub Actions**.
2. Push to `main`. Each push runs the checks, then publishes the site.

## Where things are

| Path | What it holds |
|---|---|
| `src/lib/bp.js` | The 135/85 line, when to get help, and the lists of choices |
| `src/lib/medicines.js` | Medicine times and doses taken |
| `src/lib/meals.js` | Saved meals |
| `src/lib/foods.js`, `nutrition.js` | Food data, and rough sodium and potassium |
| `src/lib/patterns.js` | Possible patterns, with the method explained at the top |
| `src/lib/stats.js` | Averages and trends |
| `src/lib/validate.js` | Checks on what people type |
| `src/lib/report.js` | Doctor summary and spreadsheet |
| `src/lib/store.js` | Saving. The only file to replace when accounts are added |
| `src/views/` | One file for each page |
| `src/ui/` | The monitor, the chart and form pieces |

## Where the numbers come from

- The 135/85 home line: [International Society of Hypertension 2020 guidelines](https://www.aafp.org/pubs/afp/issues/2021/0615/p763.html).
  It is compared with averages, not single readings.
- When to get help quickly, including the lower limit in pregnancy:
  [American Heart Association](https://www.heart.org/en/health-topics/high-blood-pressure/the-facts-about-high-blood-pressure/high-bp-top-10).
- Sodium and potassium: US Department of Agriculture National Nutrient Database, Release 28. These are rough estimates.
