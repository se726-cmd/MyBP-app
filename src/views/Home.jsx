import Chart from "../ui/Chart.jsx";
import Monitor from "../ui/Monitor.jsx";
import Patterns from "../ui/Patterns.jsx";
import { Choices, PeriodPicker, VeryHigh } from "../ui/bits.jsx";
import { atOrAbove, isVeryHigh, REFERENCE } from "../lib/bp.js";
import { DAY, dayKey } from "../lib/dates.js";
import { dosesOn } from "../lib/medicines.js";
import { bp, count, periodName } from "../lib/report.js";
import { average, inPeriod, newestFirst, readingsOf, weekAgainstUsual } from "../lib/stats.js";

const EXTRAS = [["weight", "Weight"], ["medicine", "Medicine"], ["meal", "Meals"], ["symptom", "Symptoms"], ["activity", "Activity"]];

export default function Home({ data, actions, days, setDays, focus, setFocus, go }) {
  const { entries, profile, medicines } = data;
  const now = new Date();
  const readings = readingsOf(entries);
  const avg = average(inPeriod(readings, days));
  const latest = newestFirst(readings)[0];
  const usual = weekAgainstUsual(readings);
  const hasSample = Boolean(profile.sample) || [...entries, ...medicines, ...data.meals].some((x) => x.sample);
  const alarm = latest && now - new Date(latest.at) < DAY && isVeryHigh(latest, profile.pregnant);
  const done = new Set(entries.map((e) => e.id));
  const due = dosesOn(medicines, dayKey(now)).filter((d) => !done.has(d.id)).length;

  const startOwn = async () => {
    await actions.removeSamples();
    go("setup");
  };

  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <div>
            <h1>{latest ? "Your latest reading" : "Welcome to MyBP"}</h1>
            <p>
              {latest
                ? due
                  ? `${count(due, "dose")} of medicine left to record today.`
                  : "Record your reading, medicine and meals on one screen."
                : "Track your blood pressure, see what tends to go with it, and bring one clear page to your doctor."}
            </p>
            <div className="actions">
              <a className="button light" href="#check-in">Daily check-in</a>
              {!latest && <a className="button outline" href="#setup">Set up medicine and meals</a>}
            </div>
            <p className="also">Add just one thing</p>
            <div className="actions">
              {[["meal", "Meal"], ["activity", "Activity"], ["symptom", "Symptom"], ["weight", "Weight"]].map(([type, label]) => (
                <a key={type} className="button outline" href={`#add-${type}`}>{label}</a>
              ))}
            </div>
          </div>
          <Monitor reading={latest} average={average(inPeriod(readings, 30))} />
        </div>
      </section>

      {alarm && <div className="page tight"><VeryHigh pregnant={profile.pregnant} /></div>}
      {hasSample && (
        <div className="notice">
          <p>You’re looking at made-up sample entries, so you can see how the app works.</p>
          <button type="button" className="link" onClick={startOwn}>Clear them and start my own</button>
        </div>
      )}

      <section className="page" id="trend">
        <div className="page-head">
          <h2>Your trend</h2>
          <PeriodPicker days={days} setDays={setDays} />
        </div>
        {avg && (
          <div className="average">
            <p className="figure">{bp(avg)}</p>
            <p>
              <strong>Average, {periodName(days).toLowerCase()}</strong> ({count(avg.count, "reading")})
              <br />
              {avg.count < 5
                ? `A few more readings will make this average more useful.`
                : `${atOrAbove(avg) ? "At or above" : "Below"} the ${bp(REFERENCE)} home reference level${profile.goal ? `, and ${atOrAbove(avg, profile.goal) ? "at or above" : "below"} your doctor’s goal of ${bp(profile.goal)}` : ""}.`}
              {usual && (
                <>
                  <br />
                  {usual.direction === "same"
                    ? "This week is close to your usual."
                    : `This week is ${usual.direction} than your usual: ${bp(usual.week)}, against ${bp(usual.usual)}.`}
                </>
              )}
            </p>
          </div>
        )}
        <Choices many legend="Also show" name="extras" value={data.chart} onChange={actions.saveChart} options={EXTRAS} />
        <Chart data={data} days={days} extras={data.chart} focus={focus} setFocus={setFocus} />
      </section>

      <section className="page">
        <h2>Possible patterns</h2>
        <Patterns entries={entries} />
      </section>

      <section className="page">
        <h2>How to read your numbers</h2>
        <dl className="levels">
          <div><dt>{bp(REFERENCE)}</dt><dd>An <a href="https://www.aafp.org/pubs/afp/issues/2021/0615/p763.html">international reference level</a> for home readings. It applies to your average, not to one reading. Some countries use a lower number.</dd></div>
          <div><dt>{profile.goal ? bp(profile.goal) : "Your goal"}</dt><dd>{profile.goal ? "The goal you entered from your doctor. " : "If your doctor gave you a goal, "}<a href="#setup">{profile.goal ? "Change it in Setup" : "add it in Setup"}</a>.</dd></div>
          <div><dt>{profile.pregnant ? "160/110" : "180/120"}</dt><dd>{profile.pregnant ? "At or above this in pregnancy" : "Above this"}, <a href="https://www.heart.org/en/health-topics/high-blood-pressure/the-facts-about-high-blood-pressure/high-bp-top-10">published guidance</a> says to get medical help. The app shows you what to do.</dd></div>
        </dl>
      </section>
    </>
  );
}
