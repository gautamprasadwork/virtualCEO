---
title: Operations
toc: false
---

```js
import {usd, usdShort, num, pct0, dateAxis, moneyAxis, MONEY_MARGIN} from "./components/util.js";
import {buildingsMap} from "./components/company.js";
import {takeaways, nextPage} from "./components/story.js";
const C = await FileAttachment("data/company.json").json();
const I = await FileAttachment("data/insights.json").json();
const ROLE = {COO: "Operations", CFO: "Finance", CMO: "Marketing", CTO: "Technology"};
const util = I.util.map((d) => ({...d, day: new Date(d.day), share: d.busy / d.buildings}));
const xp = I.xp.map((d) => ({...d, day: new Date(d.day)}));
const lastXp = I.xp.at(-1);
const projection = I.xp_rate && lastXp ? [
  {day: new Date(lastXp.day), xp: lastXp.xp},
  {day: new Date(+new Date(lastXp.day) + ((lastXp.xp_to_next_level - lastXp.xp) / I.xp_rate) * 864e5), xp: lastXp.xp_to_next_level}] : [];
const costs = I.costs.map((d) => ({...d, week: new Date(d.week)}));
```

# Operations

```js
display(takeaways(I.say.operations));
```

## Buildings today

```js
display(buildingsMap(C.buildings));
```

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => Plot.plot({
    title: "Share of buildings working", subtitle: "per game day", width, height: 220, marginLeft: 44,
    x: dateAxis(width), y: {domain: [0, 1], tickFormat: ".0%", grid: true, label: null},
    marks: [Plot.areaY(util, {x: "day", y: "share", fill: "#2F855A", fillOpacity: 0.12}),
            Plot.lineY(util, {x: "day", y: "share", stroke: "#2F855A", tip: true, title: (d) => `${d.busy} of ${d.buildings} working`})]}))}</div>
  <div class="card">${resize((width) => Plot.plot({
    title: `Progress to level ${(lastXp?.level ?? 0) + 1}`, subtitle: "XP collected · dashed = recent pace", width, height: 220, marginLeft: 56,
    x: {...dateAxis(width)}, y: {grid: true, label: null, tickFormat: "~s", domain: [0, lastXp?.xp_to_next_level ?? 1]},
    marks: [Plot.ruleY([lastXp?.xp_to_next_level], {stroke: "#B7791F", strokeDasharray: "4 3"}),
            Plot.lineY(xp, {x: "day", y: "xp", stroke: "#16424C", marker: true, tip: true}),
            Plot.lineY(projection, {x: "day", y: "xp", stroke: "#16424C", strokeDasharray: "4 4"})]}))}</div>
</div>

<div class="card">${resize((width) => Plot.plot({
  title: "Running costs by week", subtitle: "everything except buying goods", width, height: 230, marginLeft: MONEY_MARGIN,
  x: {type: "band", label: null, tickFormat: "%b %-d"}, y: moneyAxis({zero: true}), color: {legend: true, scheme: "tableau10"},
  marks: [Plot.barY(costs, {x: "week", y: "amount", fill: "cost", tip: true, title: (d) => `${d.cost}: ${usd(d.amount)}`}), Plot.ruleY([0])]
}))}</div>

## Leadership

<div class="chips">${C.leaders.map((e) => html`<div class="chip"><b>${e.employee_name}</b><span>${ROLE[e.role] ? `${e.role} · ${ROLE[e.role]}` : e.role}</span><small>${e.role in ROLE ? `skill ${e["skill_" + e.role.toLowerCase()]} · ` : ""}${usdShort(e.daily_salary)}/day</small></div>`)}</div>

```js
display(nextPage(3));
```
