---
title: Executive summary
toc: false
---

```js
import {usd, usdShort, num, pct0, shortDate, dateAxis, moneyAxis, MONEY_MARGIN} from "./components/util.js";
import {milestoneTrack} from "./components/company.js";
import {takeaways, nextPage, LINE_COLORS} from "./components/story.js";
const P = await FileAttachment("profile.json").json();
const C = await FileAttachment("data/company.json").json();
const I = await FileAttachment("data/insights.json").json();
const photo = await FileAttachment("ceo.jpg").url();
const first = C.first, last = C.last, now = C.latest;
const lines = I.lines.map((l, i) => ({...l, color: LINE_COLORS[i % LINE_COLORS.length]}));
const rev30 = d3.sum(lines, (d) => d.revenue), prof30 = d3.sum(lines, (d) => d.profit);
const daily = I.daily.map((d) => ({...d, day: new Date(d.day)}));
const xpPct = now.xp && now.xp_to_next_level ? Math.min(1, now.xp / now.xp_to_next_level) : null;
const spark = (key, color = "#16424C", reverse = false) => Plot.plot({
  width: 150, height: 34, margin: 2, axis: null, y: {reverse},
  marks: [Plot.lineY(daily, {x: "day", y: key, stroke: color, strokeWidth: 1.6}), Plot.dot(daily.slice(-1), {x: "day", y: key, fill: color, r: 2.2})]});
```

<div class="dash-top">
  <div class="identity">
    ${html`<img class="ceo" src=${photo} alt=${P.ceo_name}>`}
    <div>
      <h1>${P.company}</h1>
      <p class="tagline">${P.tagline}</p>
      <p class="who"><b>${P.ceo_name}</b> · ${P.ceo_title}</p>
      <p class="facts">${P.realm} · founded ${P.founded} · data to ${shortDate(last.day)}</p>
    </div>
  </div>
  <div class="kpis">
    <div class="kpi"><span>Company value</span><b>${usdShort(last.company_value)}</b><small>×${num(last.company_value / first.company_value)} in ${I.days} days</small>${spark("company_value")}</div>
    <div class="kpi"><span>Leaderboard rank</span><b>#${num(last.rank)}</b><small>▲ ${num(first.rank - last.rank)} places</small>${spark("rank", "#16424C", true)}</div>
    <div class="kpi"><span>Profit · last 30 days</span><b>${usdShort(prof30)}</b><small>${pct0(prof30 / rev30)} margin on ${usdShort(rev30)}</small>${spark("net_income", "#2F855A")}</div>
    <div class="kpi"><span>Level ${now.level ?? "–"} → ${(now.level ?? 0) + 1}</span><b>${xpPct == null ? "–" : pct0(xpPct)}</b><small>${now.level_name ?? ""} · rating ${now.credit_rating ?? "–"}</small>
      ${html`<div class="bar"><div style=${{width: `${100 * (xpPct ?? 0)}%`}}></div></div>`}</div>
  </div>
</div>

```js
display(takeaways(I.say.summary));
```

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => Plot.plot({
    title: "Company value", subtitle: "every closed game day", width, height: 250, marginLeft: MONEY_MARGIN, marginRight: 60,
    x: dateAxis(width), y: moneyAxis({zero: true}),
    marks: [
      Plot.areaY(daily, {x: "day", y: "company_value", fill: "#16424C", fillOpacity: 0.08}),
      Plot.lineY(daily, {x: "day", y: "company_value", stroke: "#16424C", strokeWidth: 2, channels: {Rank: (d) => `#${num(d.rank)}`}, tip: true}),
      Plot.dot(daily.slice(-1), {x: "day", y: "company_value", fill: "#16424C", r: 3.5}),
      Plot.text(daily.slice(-1), {x: "day", y: "company_value", text: (d) => usdShort(d.company_value), dx: 6, textAnchor: "start", fontWeight: 700})
    ]}))}</div>
  <div class="card">
    <h2>Where revenue comes from · last 30 days</h2>
    ${html`<div class="mix">${lines.map((l) => html`<div style=${{flex: l.revenue, background: l.color}} title=${`${l.line}: ${pct0(l.revenue / rev30)}`}></div>`)}</div>`}
    <table class="report mixtable"><thead><tr><th>Business line</th><th>Revenue</th><th>Share</th><th>Margin</th></tr></thead><tbody>
      ${lines.map((l) => html`<tr><td><span class="dot" style=${{background: l.color}}></span>${l.line}</td><td>${usdShort(l.revenue)}</td><td>${pct0(l.revenue / rev30)}</td><td>${pct0(l.profit / l.revenue)}</td></tr>`)}
    </tbody></table>
  </div>
</div>

## Milestones

```js
display(milestoneTrack(C.story));
```

<details class="full-report"><summary><b>Letter from the CEO</b></summary>
<blockquote class="letter">${P.letter.split(/\n\s*\n/).map((p) => html`<p>${p}</p>`)}<footer>— ${P.ceo_name}, ${P.ceo_title}</footer></blockquote>
</details>

```js
display(nextPage(0));
```
