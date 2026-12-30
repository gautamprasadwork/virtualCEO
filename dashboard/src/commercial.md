---
title: Commercial
toc: false
---

```js
import {usd, usdShort, num, pct0, MONEY_MARGIN, moneyAxis} from "./components/util.js";
import {productLabel} from "./components/icons.js";
import {takeaways, nextPage, LINE_COLORS} from "./components/story.js";
const I = await FileAttachment("data/insights.json").json();
const lineNames = I.lines.map((l) => l.line);
const color = {domain: lineNames, range: LINE_COLORS.slice(0, lineNames.length)};
```

# Commercial

```js
display(takeaways(I.say.commercial));
```

```js
const period = view(Inputs.radio(["Last 30 days", "All time"], {value: "Last 30 days", label: "Period"}));
```

```js
const prods = d3.rollups(I.products.filter((p) => period === "All time" || p.recent), (v) => ({
  product_name: v[0].product_name, line: v[0].line, units: d3.sum(v, (d) => d.units),
  revenue: d3.sum(v, (d) => d.revenue), profit: d3.sum(v, (d) => d.profit)}), (d) => d.product_name)
  .map(([, d]) => ({...d, margin: d.revenue ? d.profit / d.revenue : 0})).filter((d) => d.revenue > 0)
  .sort((a, b) => b.profit - a.profit);
// the chart shows products that matter (≥ 0.5% of revenue); the selector below still lists every product
const shown = prods.filter((d) => d.revenue >= 0.005 * d3.sum(prods, (p) => p.revenue));
const pick = Mutable(null);
```

<div class="card">${resize((width) => {
  const fig = Plot.plot({
    title: "Every product: how much we sell vs. how much we keep", subtitle: "products with at least 0.5% of revenue · bubble size = profit · click a bubble for its buyers and sellers",
    width, height: 380, marginLeft: 52, marginBottom: 40,
    x: {type: "log", label: "Revenue →", tickFormat: (v) => usdShort(v), ticks: 5, grid: true},
    y: {label: "↑ Margin", tickFormat: ".0%", grid: true, nice: true}, r: {range: [4, 28]}, inset: 30, color: {...color, legend: true},
    marks: [
      Plot.ruleY([0]),
      Plot.dot(shown, {x: "revenue", y: "margin", r: (d) => Math.max(0, d.profit), fill: "line", fillOpacity: 0.7, stroke: "#fff", tip: true,
        channels: {Product: "product_name", Units: (d) => num(d.units), Revenue: (d) => usd(d.revenue), Profit: (d) => usd(d.profit)}}),
      Plot.text(shown.slice(0, 5), {x: "revenue", y: "margin", text: "product_name", dy: -22, textAnchor: "middle", fontWeight: 600, fill: "#1A202C", stroke: "white", strokeWidth: 3, paintOrder: "stroke"})
    ]});
  fig.classList.add("pickable");
  fig.addEventListener("click", () => { if (fig.value) pick.value = fig.value.product_name; });
  return fig;
})}</div>

<div class="grid grid-cols-2">
  <div class="card">${resize((width) => Plot.plot({
    title: "Revenue by business line, by week", width, height: 250, marginLeft: MONEY_MARGIN,
    x: {type: "band", label: null, tickFormat: "%b %-d"}, y: moneyAxis({zero: true}), color: {...color, legend: false},
    marks: [Plot.barY(I.lines_week.map((d) => ({...d, week: new Date(d.week)})), {x: "week", y: "revenue", fill: "line", tip: true,
      title: (d) => `${d.line}\n${usd(d.revenue)} revenue · ${usd(d.profit)} profit`}), Plot.ruleY([0])]}))}</div>
  <div class="card">${resize((width) => {
    const total = d3.sum(I.customers, (d) => d.revenue);
    let acc = 0;
    const curve = I.customers.map((c, i) => ({rank: i + 1, name: c.partner_name, share: (acc += c.revenue) / total}));
    return Plot.plot({
      title: "Customer concentration · last 30 days", subtitle: `${num(curve.length)} contract customers · top 5 take ${pct0(curve[4]?.share)}`,
      width, height: 250, marginLeft: 44, x: {label: "Customers, largest first →"}, y: {domain: [0, 1], tickFormat: ".0%", grid: true, label: null},
      marks: [Plot.areaY(curve, {x: "rank", y: "share", fill: "#2B6CB0", fillOpacity: 0.1}), Plot.lineY(curve, {x: "rank", y: "share", stroke: "#2B6CB0", tip: true,
        title: (d) => `#${d.rank} ${d.name}\ncumulative ${pct0(d.share)}`}), Plot.ruleX([5], {stroke: "#C05621", strokeDasharray: "3 3"})]});
  })}</div>
</div>

## Product detail

```js
const options = prods.map((d) => d.product_name);
const chosen = view(Inputs.select(options, {label: "Product", value: pick ?? options[0]}));
```

```js
const f = I.flows.filter((d) => d.product_name === chosen);
const side = (dir) => {
  const v = f.filter((d) => d.direction === dir);
  return {units: d3.sum(v, (d) => d.quantity), value: d3.sum(v, (d) => d.amount), avg: d3.sum(v, (d) => d.amount) / d3.sum(v, (d) => d.quantity) || null,
    partners: d3.rollups(v.filter((d) => d.partner_name), (g) => ({units: d3.sum(g, (d) => d.quantity), value: d3.sum(g, (d) => d.amount)}), (d) => d.partner_name)
      .sort((a, b) => b[1].value - a[1].value).slice(0, 5)};
};
const buy = side("buy"), sell = side("sell");
const sold = f.filter((d) => d.direction === "sell");
display(html`<div class="grid grid-cols-3 detail">
  <div class="card"><h2>${productLabel(chosen)} · last 30 days</h2>
    <table class="report"><tbody>
      <tr><td>Bought</td><td>${num(buy.units)} units</td><td>avg ${usd(buy.avg)}</td></tr>
      <tr><td>Sold</td><td>${num(sell.units)} units</td><td>avg ${usd(sell.avg)}</td></tr>
      <tr class="total"><td>Profit on sales</td><td colspan="2">${usd(d3.sum(sold, (d) => d.profit))}</td></tr></tbody></table></div>
  <div class="card"><h2>Bought from</h2><table class="report"><tbody>${buy.partners.length ? buy.partners.map(([n, s]) => html`<tr><td>${n}</td><td>${num(s.units)}</td><td>${usdShort(s.value)}</td></tr>`) : html`<tr><td class="hint">No purchases from named partners (made in-house or bought on the exchange).</td></tr>`}</tbody></table></div>
  <div class="card"><h2>Sold to</h2><table class="report"><tbody>${sell.partners.length ? sell.partners.map(([n, s]) => html`<tr><td>${n}</td><td>${num(s.units)}</td><td>${usdShort(s.value)}</td></tr>`) : html`<tr><td class="hint">Sold in our own stores, not to named partners.</td></tr>`}</tbody></table></div>
</div>`);
```

```js
display(nextPage(2));
```
