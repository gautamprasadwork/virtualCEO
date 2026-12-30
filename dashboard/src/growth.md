---
title: Growth & profitability
toc: false
---

```js
import {usd, usdShort, num, pct0, dateAxis, moneyAxis, MONEY_MARGIN} from "./components/util.js";
import {takeaways, nextPage} from "./components/story.js";
const I = await FileAttachment("data/insights.json").json();
// waterfall: start at 0, each step floats from the running total, end bar = today's value
let run = 0;
const steps = I.bridge.map((s) => { const from = run; run += s.value; return {...s, from, to: run}; });
const bars = [...steps, {step: "Company value today", from: 0, to: I.bridge_total, value: I.bridge_total, total: true}];
const weekly = I.weekly.map((w) => ({...w, week: new Date(w.week)}));
const balance = I.balance.flatMap((d) => [
  {day: new Date(d.day), part: "Cash", v: d.cash}, {day: new Date(d.day), part: "Stock at cost", v: d.stock_at_cost}]);
```

# Growth & profitability

```js
display(takeaways(I.say.growth));
```

<div class="card">${resize((width) => Plot.plot({
  title: "How the company value was built", subtitle: `from zero to ${usdShort(I.bridge_total)} · ${I.days} game days`,
  width, height: 300, marginLeft: MONEY_MARGIN, marginBottom: 40,
  x: {domain: bars.map((d) => d.step), label: null, tickSize: 0}, y: moneyAxis({zero: true}),
  color: {domain: ["up", "down", "total"], range: ["#2F855A", "#C53030", "#16424C"]},
  marks: [
    Plot.barY(bars, {x: "step", y1: "from", y2: "to", fill: (d) => (d.total ? "total" : d.value >= 0 ? "up" : "down"), insetLeft: 28, insetRight: 28, tip: {format: {y1: false, y2: false}},
      channels: {Amount: (d) => usd(d.value)}}),
    Plot.ruleY(steps.slice(0, -1).map((d, i) => ({...d, next: bars[i + 1].step})), {y: "to", stroke: "#A0AEC0", strokeDasharray: "2 3"}),
    Plot.text(bars, {x: "step", y: (d) => Math.max(d.from, d.to), text: (d) => (d.value >= 0 ? "" : "−") + usdShort(Math.abs(d.value)), dy: -8, fontWeight: 700}),
    Plot.ruleY([0])
  ]}))}</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => Plot.plot({
    title: "Sales and net profit by week", width, height: 250, marginLeft: MONEY_MARGIN,
    x: {type: "band", label: null, tickFormat: "%b %-d"}, y: moneyAxis({zero: true}),
    color: {legend: true, domain: ["Sales", "Net profit"], range: ["#CBD5E0", "#2F855A"]},
    marks: [
      Plot.barY(weekly, {x: "week", y: "sales", fill: () => "Sales", tip: true, title: (d) => `Week of ${d3.utcFormat("%b %-d")(d.week)}\nSales ${usd(d.sales)}\nNet profit ${usd(d.net)}`}),
      Plot.barY(weekly, {x: "week", y: "net", fill: () => "Net profit", inset: 6}),
      Plot.ruleY([0])
    ]}))}</div>
  <div class="card">${resize((width) => Plot.plot({
    title: "Margins by week", subtitle: "gross = after cost of goods · net = after all costs", width, height: 250, marginLeft: 48,
    x: {type: "utc", label: null, tickFormat: "%b %-d"}, y: {grid: true, label: null, tickFormat: ".0%", zero: true},
    color: {legend: true, domain: ["Gross margin", "Net margin"], range: ["#2B6CB0", "#2F855A"]},
    marks: [
      Plot.lineY(weekly, {x: "week", y: "gross_margin", stroke: () => "Gross margin", marker: true, tip: {format: {y: ".1%"}}}),
      Plot.lineY(weekly, {x: "week", y: "net_margin", stroke: () => "Net margin", marker: true}),
      Plot.ruleY([0])
    ]}))}</div>
</div>

<div class="card">${resize((width) => Plot.plot({
  title: "What the company holds", subtitle: "cash vs. stock (at cost) at each day's close", width, height: 230, marginLeft: MONEY_MARGIN,
  x: dateAxis(width), y: moneyAxis({zero: true}),
  color: {legend: true, domain: ["Cash", "Stock at cost"], range: ["#16424C", "#F4B942"]},
  marks: [Plot.areaY(balance, {x: "day", y: "v", fill: "part", tip: true, title: (d) => `${d.part}: ${usd(d.v)}`}), Plot.ruleY([0])]
}))}</div>

```js
display(nextPage(2));
```
