// Sales & trading cockpit: tabs (Overview · Profit breakdown · Customers · Deals) over ONE shared filter state.
// Every visual reads the filters and every visual writes to them.
// Click = select only that item, Ctrl/Cmd/Shift-click = add to the selection, click again = clear, Esc = clear all.
// Each visual is drawn from the rows that pass every filter EXCEPT its own, so its own selection is
// highlighted while the other items stay visible (dimmed) – the Power BI cross-filter pattern.
import * as d3 from "npm:d3";
import {sankey, sankeyLinkHorizontal} from "npm:d3-sankey";
import {iconSvg, SECTOR_COLOR} from "./icons.js";

// ---------- palette (light background)
export const C = {
  ink: "#1E3A5F", profit: "#2A9D8F", accent: "#E9A23B", loss: "#E76F51", slate: "#64748B",
  faint: "#CBD5E1", grid: "#EEF2F7", text: "#1F2937", muted: "#6B7280"
};
const CATS = ["#1E3A5F", "#2A9D8F", "#E9A23B", "#5B8DEF", "#8E6CC8", "#84A98C", "#3FB1CE", "#C9A227"];
const REST = "#A7B4C6";   // products outside the top 8
const CHANNEL = {Store: "#5B8DEF", Contract: "#1E3A5F", Exchange: "#E9A23B"};
const DOW = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const STORE = "Store customers";

const money = (v) => (v == null || Number.isNaN(v) ? "–" : (v < 0 ? "−$" : "$") + d3.format(".3~s")(Math.abs(v)).replace("G", "B"));
const money0 = (v) => (v == null ? "–" : (v < 0 ? "−" : "") + d3.format("$,.0f")(Math.abs(v)));
const price = (v) => (v == null || !isFinite(v) ? "–" : d3.format(v < 100 ? "$,.2f" : "$,.0f")(v));
const pct = (v) => (v == null || !isFinite(v) ? "–" : d3.format(".1%")(v));
const units = (v) => (v == null ? "–" : d3.format(v < 10 ? ",.2~f" : ",.0f")(v));
const int = d3.format(",");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]);
const shortDay = (s) => d3.utcFormat("%b %-d")(new Date(s + "T00:00:00Z"));
const addDays = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const span = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
const hh = (h) => String(h).padStart(2, "0") + ":00";

/** Columnar, dictionary-coded JSON (data/deals.json) -> array of row objects. */
export function decodeDeals(D) {
  const Cc = D.cols, K = D.dict, out = new Array(D.n);
  for (let i = 0; i < D.n; i++) {
    const r = out[i] = {
      id: Cc.id[i], day: K.day[Cc.day[i]], hour: Cc.hour[i], dow: Cc.dow[i], side: K.side[Cc.side[i]],
      channel: K.channel[Cc.channel[i]], line: K.line[Cc.line[i]], product: K.product[Cc.product[i]],
      sector: K.sector[Cc.sector[i]], partner: K.partner[Cc.partner[i]], quality: Cc.quality[i],
      qty: Cc.qty[i] ?? 0, amount: Cc.amount[i] ?? 0, profit: Cc.profit[i], open: Cc.open_day[i] === 1
    };
    r.slot = r.dow * 100 + r.hour;
  }
  return out;
}

export function cockpit(D) {
  const rows = decodeDeals(D);
  const allDays = [...new Set(rows.map((r) => r.day))].sort();
  const firstDay = allDays[0], lastDay = allDays.at(-1);
  const lastClosed = D.last_closed_day ?? lastDay;
  const lines = [...new Set(rows.filter((r) => r.side === "sell").map((r) => r.line))].sort();
  const lineColor = d3.scaleOrdinal(lines, CATS);
  const sectorColor = (s) => SECTOR_COLOR[s] ?? "#94A3B8";
  const productSector = new Map(rows.map((r) => [r.product, r.sector]));
  const productLine = new Map(d3.rollups(rows.filter((r) => r.side === "sell"),
    (v) => d3.greatest(d3.rollups(v, (w) => d3.sum(w, (r) => r.amount), (r) => r.line), (d) => d[1])[0], (r) => r.product));
  const productColor = (p) => (S.side === "sell" ? lineColor(productLine.get(p) ?? "Other") : sectorColor(productSector.get(p)));
  const icon = (p, s = 16) => iconSvg(p, productSector.get(p), s);
  let PAL = new Map();     // product -> colour, same in every visual of one render (top 8 by value get their own colour)
  const pcol = (k) => PAL.get(k) ?? REST;

  const DIMS = {
    line: {label: "Business line", get: (r) => r.line},
    sector: {label: "Sector", get: (r) => r.sector},
    channel: {label: "Channel", get: (r) => r.channel},
    product: {label: "Product", get: (r) => r.product},
    partner: {label: () => (S.side === "sell" ? "Customer" : "Supplier"), get: (r) => r.partner},
    quality: {label: "Quality", get: (r) => r.quality ?? -1, fmt: (q) => (q < 0 ? "no quality" : "Q" + q)},
    slot: {label: "Time slot", get: (r) => r.slot, fmt: (k) => `${DOW[Math.floor(k / 100)]} ${hh(k % 100)}`}
  };
  const dimLabel = (k) => (typeof DIMS[k].label === "function" ? DIMS[k].label() : DIMS[k].label);
  const fmtKey = (k, v) => (DIMS[k].fmt ? DIMS[k].fmt(v) : v);

  const PRESETS = [["7d", "7 days", 7], ["30d", "30 days", 30], ["90d", "90 days", 90], ["all", "All time", 0]];
  const TABS = [["overview", "Overview"], ["profit", "Profit breakdown"], ["customers", "Customers"], ["deals", "Deals"]];
  const S = {
    side: "sell", preset: "custom", from: lastDay > firstDay ? addDays(lastDay, -1) : lastDay, to: lastDay, tab: "overview", minDays: 3,
    sel: Object.fromEntries(Object.keys(DIMS).map((k) => [k, new Set()])), tableSort: ["amount", -1]
  };
  function applyPreset(p) {
    S.preset = p;
    const n = PRESETS.find((d) => d[0] === p)?.[2] ?? 0;
    if (!n) [S.from, S.to] = [firstDay, lastDay];
    else { S.to = lastClosed; S.from = addDays(lastClosed, 1 - n) < firstDay ? firstDay : addDays(lastClosed, 1 - n); }
  }
  const setRange = (a, b) => { S.preset = "custom"; [S.from, S.to] = a <= b ? [a, b] : [b, a]; };

  // ---------- state in the URL hash, so any view can be shared as a link
  function saveHash() {
    const s = {s: S.side, p: S.preset, f: S.from, t: S.to, tab: S.tab, m: S.minDays,
      x: Object.fromEntries(Object.entries(S.sel).filter(([, v]) => v.size).map(([k, v]) => [k, [...v]]))};
    history.replaceState(null, "", "#" + encodeURIComponent(JSON.stringify(s)));
  }
  try {
    const s = JSON.parse(decodeURIComponent(location.hash.slice(1)));
    if (s && s.s) {
      S.side = s.s === "buy" ? "buy" : "sell"; S.preset = s.p ?? "custom";
      if (s.f >= firstDay && s.f <= lastDay) S.from = s.f;
      if (s.t >= firstDay && s.t <= lastDay) S.to = s.t;
      if (TABS.some((t) => t[0] === s.tab)) S.tab = s.tab;
      if (s.m >= 2 && s.m <= 20) S.minDays = s.m;
      for (const [k, v] of Object.entries(s.x ?? {})) if (S.sel[k]) S.sel[k] = new Set(v);
    }
  } catch { /* no saved view */ }

  // ---------- filtering & aggregation
  const inRange = (r, from = S.from, to = S.to) => r.day >= from && r.day <= to;
  function pass(r, except) {
    if (r.side !== S.side) return false;
    for (const k in DIMS) {
      if (k === except) continue;
      const set = S.sel[k];
      if (set.size && !set.has(DIMS[k].get(r))) return false;
    }
    return true;
  }
  const subset = (except) => rows.filter((r) => pass(r, except) && (except === "date" || inRange(r)));
  function agg(rs) {
    let amount = 0, profit = 0, qty = 0;
    const partners = new Set();
    for (const r of rs) { amount += r.amount; profit += r.profit ?? 0; qty += r.qty; if (r.partner !== STORE) partners.add(r.partner); }
    return {amount, profit, qty, deals: rs.length, margin: amount ? profit / amount : null, avg: rs.length ? amount / rs.length : null, partners: partners.size};
  }
  const group = (rs, key) => d3.rollups(rs, (v) => ({...agg(v), key: key(v[0])}), key).map(([, a]) => a).sort((a, b) => b.amount - a.amount);
  const measure = (a) => (S.side === "sell" ? a.profit : a.amount);      // what the breakdown tab splits
  const measureName = () => (S.side === "sell" ? "Gross profit" : "Spend");

  // ---------- selection helpers
  function toggle(dim, value, additive) {
    const set = S.sel[dim];
    if (additive) set.has(value) ? set.delete(value) : set.add(value);
    else if (set.size === 1 && set.has(value)) set.clear();
    else { set.clear(); set.add(value); }
    render();
  }
  const isAdd = (e) => e.ctrlKey || e.metaKey || e.shiftKey;
  function clickable(node, dim, value, label) {
    node.setAttribute("tabindex", "0"); node.setAttribute("role", "button");
    node.setAttribute("aria-pressed", S.sel[dim].has(value) ? "true" : "false");
    if (label) node.setAttribute("aria-label", label);
    node.addEventListener("click", (e) => { e.stopPropagation(); toggle(dim, value, isAdd(e)); });
    node.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(dim, value, isAdd(e)); } });
  }
  const st = (dim, value) => (S.sel[dim].size === 0 ? "" : S.sel[dim].has(value) ? " on" : " off");

  // ---------- DOM skeleton
  const card = (key, w, title = "") => `<section class="ck-card ck-w${w}" data-panel="${key}"><header><h3>${title}</h3><span class="ck-hint"></span></header><div class="ck-body"></div></section>`;
  const root = document.createElement("div");
  root.className = "ck";
  root.innerHTML = `
    <div class="ck-bar-top">
      <div class="ck-seg" data-role="side"></div>
      <div class="ck-seg" data-role="period"></div>
      <div class="ck-dates"><label>From <input type="date" data-role="from"></label><label>To <input type="date" data-role="to"></label><span class="ck-range"></span></div>
      <div class="ck-slicers"></div>
    </div>
    <div class="ck-chips" aria-live="polite"></div>
    <div class="ck-kpis"></div>
    <p class="ck-story" aria-live="polite"></p>
    <nav class="ck-tabs" role="tablist">${TABS.map(([k, t]) => `<button role="tab" data-tab="${k}">${t}</button>`).join("")}</nav>
    <div class="ck-grid" data-tabpanel="overview">
      ${card("trend", 8)}${card("lines", 4)}${card("calendar", 5)}${card("bubble", 7)}${card("channel", 4, "Channel")}${card("quality", 4, "Quality mix")}${card("slot", 4, "When deals happen")}
    </div>
    <div class="ck-grid" data-tabpanel="profit">
      ${card("treemap", 7)}${card("waterfall", 5)}${card("daily", 12)}${card("league", 12)}
    </div>
    <div class="ck-grid" data-tabpanel="customers">
      ${card("regulars", 12)}${card("strips", 7)}${card("slot2", 5, "When they buy")}${card("flow", 12)}
    </div>
    <div class="ck-grid" data-tabpanel="deals">${card("table", 12)}</div>
    <div class="ck-tip" role="tooltip"></div>`;
  const $ = (s) => root.querySelector(s);
  const panel = (k) => root.querySelector(`[data-panel="${k}"]`);
  const tip = $(".ck-tip");
  function showTip(e, htmlText) {
    tip.innerHTML = htmlText; tip.style.display = "block";
    const b = root.getBoundingClientRect(), w = tip.offsetWidth;
    let x = e.clientX - b.left + 14; if (x + w > b.width) x = e.clientX - b.left - w - 14;
    tip.style.left = Math.max(0, x) + "px"; tip.style.top = (e.clientY - b.top + 14) + "px";
  }
  const hideTip = () => (tip.style.display = "none");
  const withTip = (node, fn) => { node.addEventListener("mousemove", (e) => showTip(e, fn())); node.addEventListener("mouseleave", hideTip); };
  function head(k, title, dim, hint) {
    const p = panel(k);
    p.querySelector("h3").textContent = title;
    const h = p.querySelector(".ck-hint"); h.innerHTML = "";
    const n = dim ? S.sel[dim].size : 0;
    if (n) {
      const b = document.createElement("button"); b.className = "ck-clear"; b.textContent = `${n} selected · clear`;
      b.onclick = () => { S.sel[dim].clear(); render(); }; h.append(b);
    } else h.textContent = hint ?? "click to filter";
    p.classList.toggle("ck-active", n > 0);
    return p.querySelector(".ck-body");
  }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const empty = (body, msg = "No deals match these filters.") => body.replaceChildren(el("p", "ck-empty", msg));
  const width = (body, min = 320) => Math.max(min, body.clientWidth || 600);
  function legend(body, items) {
    const lg = el("div", "ck-legend");
    lg.innerHTML = items.map(([c, t, cls]) => `<span><i class="sw ${cls ?? ""}" style="${c ? `background:${c}` : ""}"></i>${esc(t)}</span>`).join("");
    body.append(lg);
  }

  // ---------- top bar
  function renderTop() {
    const side = $('[data-role="side"]'); side.innerHTML = "";
    for (const [v, t] of [["sell", "Sales"], ["buy", "Purchases"]]) {
      const b = el("button", "", t); b.setAttribute("aria-pressed", S.side === v);
      b.onclick = () => { if (S.side === v) return; S.side = v; for (const k in S.sel) S.sel[k].clear(); render(); };
      side.append(b);
    }
    const per = $('[data-role="period"]'); per.innerHTML = "";
    for (const [v, t] of PRESETS) {
      const b = el("button", "", t); b.setAttribute("aria-pressed", S.preset === v);
      b.onclick = () => { applyPreset(v); render(); };
      per.append(b);
    }
    for (const key of ["from", "to"]) {
      const inp = $(`[data-role="${key}"]`);
      inp.min = firstDay; inp.max = lastDay; inp.value = S[key];
      inp.classList.toggle("on", S.preset === "custom");
      inp.onchange = () => {
        if (!inp.value) return;
        const v = inp.value < firstDay ? firstDay : inp.value > lastDay ? lastDay : inp.value;
        key === "from" ? setRange(v, S.to) : setRange(S.from, v); render();
      };
    }
    const n = span(S.from, S.to);
    $(".ck-range").textContent = `${n} game day${n > 1 ? "s" : ""} · data to ${shortDay(lastDay)}${lastDay !== lastClosed ? " (still open)" : ""}`;

    const sl = $(".ck-slicers"); sl.innerHTML = "";
    const dims = S.side === "sell" ? ["line", "channel", "product", "partner", "quality"] : ["sector", "channel", "product", "partner", "quality"];
    for (const k of dims) {
      const values = group(subset(k), DIMS[k].get).map((d) => d.key);
      for (const v of S.sel[k]) if (!values.includes(v)) values.push(v);
      if (k === "quality") values.sort((a, b) => a - b);
      const sel = el("select"); sel.setAttribute("aria-label", dimLabel(k));
      const cur = S.sel[k];
      sel.innerHTML = `<option value="">${esc(dimLabel(k))}: all</option>` +
        (cur.size > 1 ? `<option value="__multi" selected>${esc(dimLabel(k))}: ${cur.size} selected</option>` : "") +
        values.map((v, i) => `<option value="${i}" ${cur.size === 1 && cur.has(v) ? "selected" : ""}>${esc(fmtKey(k, v))}</option>`).join("");
      sel.onchange = () => { if (sel.value === "__multi") return; S.sel[k].clear(); if (sel.value !== "") S.sel[k].add(values[+sel.value]); render(); };
      sel.classList.toggle("on", cur.size > 0);
      sl.append(sel);
    }
    const tabName = {overview: "Overview", profit: S.side === "sell" ? "Profit breakdown" : "Spend breakdown", customers: S.side === "sell" ? "Customers" : "Suppliers", deals: "Deals"};
    root.querySelectorAll(".ck-tabs button").forEach((b) => {
      const on = b.dataset.tab === S.tab;
      b.setAttribute("aria-selected", on); b.textContent = tabName[b.dataset.tab];
      b.onclick = () => { S.tab = b.dataset.tab; render(); };
    });
    root.querySelectorAll("[data-tabpanel]").forEach((g) => (g.hidden = g.dataset.tabpanel !== S.tab));
  }

  function renderChips() {
    const c = $(".ck-chips"); c.innerHTML = "";
    let any = false;
    for (const k in DIMS) {
      const set = S.sel[k]; if (!set.size) continue; any = true;
      const vals = [...set].map((v) => fmtKey(k, v));
      const b = el("button", "ck-chip");
      b.innerHTML = `<b>${esc(dimLabel(k))}</b> ${esc(vals.slice(0, 3).join(", "))}${vals.length > 3 ? ` +${vals.length - 3}` : ""} <span aria-hidden="true">×</span>`;
      b.setAttribute("aria-label", `Remove filter ${dimLabel(k)}`);
      b.onclick = () => { set.clear(); render(); };
      c.append(b);
    }
    if (any) {
      const b = el("button", "ck-chip ck-clearall", "Clear all filters");
      b.onclick = () => { for (const k in S.sel) S.sel[k].clear(); render(); };
      c.append(b);
    } else c.innerHTML = `<span class="ck-none">No filters. Click any tile, bar, slice, cell or day to filter every tab.</span>`;
  }

  // ---------- KPIs
  function spark(vals, color = C.ink) {
    if (vals.length < 2) return "";
    const w = 120, h = 26, x = d3.scaleLinear([0, vals.length - 1], [1, w - 1]), y = d3.scaleLinear(d3.extent(vals.concat(0)), [h - 2, 2]);
    return `<svg class="ck-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d3.area((v, i) => x(i), y(0), y)(vals)}" fill="${color}" fill-opacity=".12" stroke="none"/><path d="${d3.line((v, i) => x(i), y)(vals)}" stroke="${color}" fill="none"/></svg>`;
  }
  function renderKpis(cur, rs) {
    const n = span(S.from, S.to), pFrom = addDays(S.from, -n), pTo = addDays(S.from, -1);
    const hasPrev = pFrom >= firstDay;
    const prev = hasPrev ? agg(rows.filter((r) => pass(r) && inRange(r, pFrom, pTo))) : null;
    const days = allDays.filter((d) => d >= S.from && d <= S.to);
    const byDay = d3.rollup(rs, agg, (r) => r.day);
    const defs = S.side === "sell" ? [
      ["Revenue", cur.amount, prev?.amount, money, (a) => a.amount, "", C.ink],
      ["Gross profit", cur.profit, prev?.profit, money, (a) => a.profit, "", C.profit],
      ["Gross margin", cur.margin, prev?.margin, pct, (a) => a.margin, "pt", C.profit],
      ["Deals", cur.deals, prev?.deals, int, (a) => a.deals, "", C.ink],
      ["Avg deal", cur.avg, prev?.avg, money, (a) => a.avg, "", C.ink],
      ["Named customers", cur.partners, prev?.partners, int, (a) => a.partners, "", C.accent]
    ] : [
      ["Spend", cur.amount, prev?.amount, money, (a) => a.amount, "inv", C.ink],
      ["Deals", cur.deals, prev?.deals, int, (a) => a.deals, "", C.ink],
      ["Avg deal", cur.avg, prev?.avg, money, (a) => a.avg, "inv", C.ink],
      ["Units bought", cur.qty, prev?.qty, (v) => d3.format(".3~s")(v), (a) => a.qty, "", C.profit],
      ["Suppliers", cur.partners, prev?.partners, int, (a) => a.partners, "", C.accent]
    ];
    const box = $(".ck-kpis"); box.innerHTML = ""; box.style.setProperty("--n", defs.length);
    for (const [label, v, p, f, acc, mode, color] of defs) {
      let delta = "", cls = "";
      if (p != null && v != null) {
        if (mode === "pt") { const d = (v - p) * 100; delta = `${d >= 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(1)} pt`; cls = d >= 0 ? "up" : "down"; }
        else if (p) { const d = (v - p) / Math.abs(p); delta = `${d >= 0 ? "▲" : "▼"} ${Math.abs(d * 100).toFixed(0)}%`; cls = (d >= 0) !== (mode === "inv") ? "up" : "down"; }
      }
      const vals = days.map((d) => { const a = byDay.get(d); return a ? acc(a) ?? 0 : 0; });
      const div = el("div", "ck-kpi"); div.style.setProperty("--c", color);
      if (!hasPrev) div.title = `Data starts ${shortDay(firstDay)}, so there is no full ${n}-day period before this one to compare with.`;
      div.innerHTML = `<span>${label}</span><b>${f(v)}</b><small class="${cls}">${delta || (hasPrev ? "no prior data" : "no full prior period")}${delta ? ` <i>vs prior ${n}d</i>` : ""}</small>${spark(vals, color)}`;
      box.append(div);
    }
  }
  function renderStory(cur, rs) {
    const e = $(".ck-story");
    if (!rs.length) { e.textContent = "No deals match these filters."; return; }
    const prods = group(rs, (r) => r.product), named = group(rs.filter((r) => r.partner !== STORE), (r) => r.partner);
    const sh = (a) => pct(a.amount / cur.amount);
    if (S.side === "sell") {
      const top = [...prods].sort((a, b) => b.profit - a.profit)[0];
      e.textContent = `${money(cur.amount)} revenue and ${money(cur.profit)} gross profit (${pct(cur.margin)} margin) from ${int(cur.deals)} deals. ` +
        `${top.key} brought the most profit (${money(top.profit)}, ${pct(cur.profit ? top.profit / cur.profit : null)} of the total)` +
        (named[0] ? `; ${named[0].key} is the largest named customer (${sh(named[0])} of revenue).` : ".");
    } else {
      e.textContent = `${money(cur.amount)} spent on ${int(cur.deals)} purchases from ${cur.partners} suppliers. Biggest item: ${prods[0].key} (${sh(prods[0])} of spend)` +
        (named[0] ? `; top supplier: ${named[0].key} (${sh(named[0])}).` : ".");
    }
  }

  // ======================= OVERVIEW =======================
  function renderTrend() {
    const sell = S.side === "sell";
    const body = head("trend", sell ? "Revenue and gross profit by day" : "Spend by day", null, "drag to pick dates · click a day");
    const by = d3.rollup(subset("date"), agg, (r) => r.day);
    const data = allDays.map((d) => ({day: d, ...(by.get(d) ?? agg([]))}));
    const W = width(body), H = 240, m = {t: 10, r: 10, b: 24, l: 52};
    const x = d3.scaleBand(allDays, [m.l, W - m.r]).paddingInner(0.2);
    const y = d3.scaleLinear([Math.min(0, d3.min(data, (d) => (sell ? d.profit : 0))), d3.max(data, (d) => d.amount) || 1], [H - m.b, m.t]).nice();
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", W).attr("height", H).attr("role", "img")
      .attr("aria-label", `${sell ? "Revenue" : "Spend"} by day`);
    svg.append("g").attr("class", "ck-axis").attr("transform", `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(5).tickFormat(money).tickSize(-(W - m.l - m.r))).call((g) => g.select(".domain").remove());
    const every = Math.ceil(allDays.length / Math.max(2, Math.floor(W / 70)));
    svg.append("g").attr("class", "ck-axis").attr("transform", `translate(0,${H - m.b})`)
      .call(d3.axisBottom(x).tickValues(allDays.filter((d, i) => i % every === 0)).tickFormat(shortDay).tickSize(0).tickPadding(6)).call((g) => g.select(".domain").remove());
    svg.append("g").selectAll("rect").data(data).join("rect")
      .attr("x", (d) => x(d.day)).attr("width", x.bandwidth()).attr("rx", 2)
      .attr("y", (d) => y(d.amount)).attr("height", (d) => Math.max(0, y(0) - y(d.amount)))
      .attr("class", (d) => "ck-col" + (d.day >= S.from && d.day <= S.to ? "" : " off") + (d.day === lastDay && lastDay !== lastClosed ? " open" : ""));
    if (sell) {
      svg.append("path").attr("class", "ck-profit").attr("d", d3.line((d) => x(d.day) + x.bandwidth() / 2, (d) => y(d.profit)).curve(d3.curveMonotoneX)(data));
      svg.append("line").attr("class", "ck-zero").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(0)).attr("y2", y(0));
    }
    const brush = d3.brushX().extent([[m.l, m.t], [W - m.r, H - m.b]]);
    const g = svg.append("g").attr("class", "ck-brush");
    const dayAt = (px) => allDays[Math.max(0, Math.min(allDays.length - 1, Math.floor((px - m.l) / x.step())))];
    let startX = null;
    brush.on("start", (e) => { startX = e.sourceEvent ? d3.pointer(e.sourceEvent, svg.node())[0] : null; });
    brush.on("end", (e) => {
      if (!e.sourceEvent) return;
      const [px] = d3.pointer(e.sourceEvent, svg.node());
      if (!e.selection || (startX != null && Math.abs(px - startX) < 3)) {
        const d = dayAt(px);
        if (S.from === d && S.to === d) applyPreset("all"); else setRange(d, d);
      } else { const [a, b] = e.selection; setRange(dayAt(a + 1), dayAt(Math.max(a + 1, b - 1))); }
      render();
    });
    g.call(brush);
    if (!(S.from === firstDay && S.to === lastDay)) g.call(brush.move, [x(S.from), x(S.to) + x.bandwidth()]);
    svg.on("mousemove", (e) => {
      const day = dayAt(d3.pointer(e)[0]), d = by.get(day);
      showTip(e, `<b>${shortDay(day)}${day === lastDay && lastDay !== lastClosed ? " (open)" : ""}</b><br>${sell ? "Revenue" : "Spend"} ${money0(d?.amount ?? 0)}` +
        (sell ? `<br>Gross profit ${money0(d?.profit ?? 0)} · ${pct(d?.margin)}` : "") + `<br>${d?.deals ?? 0} deals`);
    }).on("mouseleave", hideTip);
    body.replaceChildren(svg.node());
    legend(body, [[C.ink, sell ? "Revenue" : "Spend"], ...(sell ? [[C.profit, "Gross profit", "line"]] : []), [C.faint, "outside the selected dates"]]);
  }

  function donut(body, items, dim, color, total, centerLabel) {
    const W = width(body, 300), size = Math.min(190, W * 0.5), R = size / 2, r0 = R * 0.62;
    const wrap = el("div", "ck-donut");
    const svg = d3.create("svg").attr("viewBox", `${-R} ${-R} ${size} ${size}`).attr("width", size).attr("height", size).attr("role", "group").attr("aria-label", dimLabel(dim));
    const pos = items.filter((d) => d.v > 0);
    const arcs = d3.pie().value((d) => d.v).sort(null).padAngle(0.012)(pos);
    const arc = d3.arc().innerRadius(r0).outerRadius(R - 4).cornerRadius(3), arcOn = d3.arc().innerRadius(r0).outerRadius(R);
    for (const a of arcs) {
      const g = svg.append("g").attr("class", "ck-arc" + st(dim, a.data.key));
      g.append("path").attr("d", (S.sel[dim].has(a.data.key) ? arcOn : arc)(a)).attr("fill", color(a.data.key));
      clickable(g.node(), dim, a.data.key, `${fmtKey(dim, a.data.key)} ${pct(a.data.v / total)}`);
      withTip(g.node(), () => `<b>${esc(fmtKey(dim, a.data.key))}</b><br>${money0(a.data.v)} (${pct(a.data.v / total)})`);
    }
    svg.append("text").attr("class", "ck-dc1").attr("text-anchor", "middle").attr("y", 2).text(money(total));
    svg.append("text").attr("class", "ck-dc2").attr("text-anchor", "middle").attr("y", 20).text(centerLabel);
    const list = el("div", "ck-dlist");
    for (const d of items) {
      const row = el("div", "ck-drow" + st(dim, d.key));
      row.innerHTML = `<i style="background:${color(d.key)}"></i><span>${esc(fmtKey(dim, d.key))}</span><b class="${d.v < 0 ? "neg" : ""}">${money(d.v)}</b><small>${pct(d.v / total)}</small>`;
      clickable(row, dim, d.key); list.append(row);
    }
    wrap.append(svg.node(), list);
    body.replaceChildren(wrap);
  }
  function renderLines() {
    const sell = S.side === "sell", dim = sell ? "line" : "sector";
    const body = head("lines", sell ? "Business lines · share of profit" : "Spend by sector", dim);
    const items = group(subset(dim), DIMS[dim].get).map((d) => ({...d, v: sell ? d.profit : d.amount})).sort((a, b) => b.v - a.v);
    if (!items.length) return empty(body);
    const tot = d3.sum(items, (d) => Math.max(0, d.v));
    donut(body, items, dim, sell ? lineColor : sectorColor, tot, sell ? "gross profit" : "spend");
    if (sell && tot) {
      const rev = d3.sum(items, (d) => d.amount);
      const top = d3.greatest(items, (d) => d.v / tot - d.amount / rev);
      if (top && top.v / tot - top.amount / rev > 0.05) body.append(el("p", "ck-foot", `${top.key}: ${pct(top.amount / rev)} of revenue but ${pct(top.v / tot)} of profit.`));
    }
  }

  function renderCalendar() {
    const sell = S.side === "sell";
    const body = head("calendar", sell ? "Daily gross profit calendar" : "Daily spend calendar", null, "click a day · Shift-click to extend");
    const by = d3.rollup(subset("date"), agg, (r) => r.day);
    const val = (d) => { const a = by.get(d); return a ? (sell ? a.profit : a.amount) : null; };
    const start = d3.utcMonday.floor(new Date(firstDay + "T00:00:00Z")), end = new Date(lastDay + "T00:00:00Z");
    const weeks = d3.utcMonday.count(start, end) + 1;
    const W = width(body), gap = 3, cell = Math.max(14, Math.min(48, Math.floor((W - 40) / weeks) - gap));
    const SW = 40 + weeks * (cell + gap), H = 7 * (cell + gap) + 22;
    const vals = allDays.map(val).filter((v) => v != null);
    const maxAbs = d3.max(vals, Math.abs) || 1;
    const color = sell ? d3.scaleDivergingSqrt([-maxAbs, 0, maxAbs], d3.interpolateRgbBasis([C.loss, "#FDF6EC", "#BFE3DC", C.profit]))
      : d3.scaleSequentialSqrt([0, maxAbs], d3.interpolateRgb("#EEF2FF", C.ink));
    const svg = d3.create("svg").attr("viewBox", `0 0 ${SW} ${H}`).attr("width", SW).attr("height", H).attr("role", "group").attr("aria-label", "Calendar of daily values");
    for (let d = 1; d <= 7; d += 2) svg.append("text").attr("class", "ck-axlab").attr("x", 0).attr("y", 18 + (d - 1) * (cell + gap) + cell * 0.7).text(DOW[d]);
    let lastMonth = "";
    for (let t = new Date(start); t <= end; t = d3.utcDay.offset(t, 1)) {
      const day = t.toISOString().slice(0, 10), wk = d3.utcMonday.count(start, t), dow = (t.getUTCDay() + 6) % 7;
      const xx = 40 + wk * (cell + gap), yy = 18 + dow * (cell + gap), mo = d3.utcFormat("%b")(t);
      if (dow === 0 && mo !== lastMonth) { svg.append("text").attr("class", "ck-axlab").attr("x", xx).attr("y", 10).text(mo); lastMonth = mo; }
      if (day < firstDay) continue;
      const v = val(day), inSel = day >= S.from && day <= S.to;
      const g = svg.append("g").attr("class", "ck-day" + (inSel ? " in" : ""));
      g.append("rect").attr("x", xx).attr("y", yy).attr("width", cell).attr("height", cell).attr("rx", 4).attr("fill", v == null ? "#F1F5F9" : color(v));
      if (cell >= 24) g.append("text").attr("x", xx + 4).attr("y", yy + 12).attr("class", "ck-dnum").text(t.getUTCDate());
      g.attr("tabindex", 0).attr("role", "button").attr("aria-label", `${shortDay(day)}: ${money(v ?? 0)}`);
      const pick = (e) => {
        if (e.shiftKey) setRange(day < S.from ? day : S.from, day > S.to ? day : S.to);
        else if (S.from === day && S.to === day) applyPreset("all");
        else setRange(day, day);
        render();
      };
      g.on("click", pick).on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(e); } });
      withTip(g.node(), () => { const a = by.get(day); return `<b>${d3.utcFormat("%a %b %-d")(t)}</b><br>${sell ? "Gross profit" : "Spend"} ${money0(v ?? 0)}` + (a ? `<br>Revenue ${money0(a.amount)} · ${a.deals} deals` : "<br>no deals"); });
    }
    body.replaceChildren(svg.node());
    legend(body, sell ? [[C.loss, "loss"], [C.profit, "profit"], [null, "selected dates outlined", "outl"]] : [[C.ink, "more spend"], [null, "selected dates outlined", "outl"]]);
  }

  function barList(body, dim, items, {color, iconFn, limit = 10, note, total}) {
    if (!items.length) return empty(body);
    const list = el("div", "ck-list");
    const shown = items.slice(0, limit), max = d3.max(shown, (d) => Math.abs(d.amount)) || 1, sell = S.side === "sell";
    for (const d of shown) {
      const row = el("div", "ck-row" + st(dim, d.key));
      row.innerHTML = `<span class="ck-lab">${iconFn ? iconFn(d.key) : ""}<span>${esc(fmtKey(dim, d.key))}</span></span>
        <span class="ck-track"><span class="ck-fill" style="width:${(Math.abs(d.amount) / max) * 100}%;background:${color(d.key)}"></span></span>
        <span class="ck-val">${money(d.amount)}<small>${sell ? pct(d.margin) : pct(d.amount / total)}</small></span>`;
      clickable(row, dim, d.key, `${dimLabel(dim)} ${fmtKey(dim, d.key)}, ${money(d.amount)}`);
      withTip(row, () => `<b>${esc(fmtKey(dim, d.key))}</b><br>${sell ? "Revenue" : "Spend"} ${money0(d.amount)} (${pct(d.amount / total)})` +
        (sell ? `<br>Gross profit ${money0(d.profit)} · margin ${pct(d.margin)}` : "") + `<br>${int(d.deals)} deals · ${units(d.qty)} units`);
      list.append(row);
    }
    body.replaceChildren(list);
    body.append(el("p", "ck-foot", [items.length > limit ? `Top ${limit} of ${items.length}.` : "", note ?? "", sell ? "Small figure: gross margin." : "Small figure: share of spend."].filter(Boolean).join(" ")));
  }
  function renderChannel() {
    const body = head("channel", "Channel", "channel");
    const items = group(subset("channel"), (r) => r.channel);
    barList(body, "channel", items, {color: (k) => CHANNEL[k], total: d3.sum(items, (d) => d.amount), limit: 3});
  }

  function renderBubble() {
    const sell = S.side === "sell";
    const body = head("bubble", sell ? "Products: revenue vs margin" : "Products bought", "product", sell ? "bubble size = gross profit · click to filter" : undefined);
    const items = group(subset("product"), (r) => r.product), total = d3.sum(items, (d) => d.amount);
    if (!sell) return barList(body, "product", items, {color: productColor, iconFn: (k) => icon(k), total, limit: 10});
    const data = items.filter((d) => d.amount > 0);
    if (!data.length) return empty(body);
    const W = width(body), H = 290, m = {t: 14, r: 18, b: 34, l: 48};
    const lo = d3.min(data, (d) => d.amount), hi = d3.max(data, (d) => d.amount);
    const x = d3.scaleLog([lo * 0.6, hi * (lo === hi ? 2 : 1.5)], [m.l, W - m.r]);
    const ys = d3.extent(data, (d) => d.margin);
    const r = d3.scaleSqrt([0, d3.max(data, (d) => Math.abs(d.profit)) || 1], [4, 24]);
    const y = d3.scaleLinear([Math.min(0, ys[0]), Math.max(0.05, ys[1])], [H - m.b - 6, m.t + 26]).nice();
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", W).attr("height", H).attr("role", "group").attr("aria-label", "Products by revenue and gross margin");
    svg.append("g").attr("class", "ck-axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")).tickSize(-(W - m.l - m.r))).call((g) => g.select(".domain").remove());
    svg.append("g").attr("class", "ck-axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(W / 110)), money).tickSize(0).tickPadding(6)).call((g) => g.select(".domain").remove());
    svg.append("text").attr("class", "ck-axlab").attr("x", W - m.r).attr("y", H - 4).attr("text-anchor", "end").text("revenue (log scale) →");
    svg.append("line").attr("class", "ck-zero").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(0)).attr("y2", y(0));
    for (const d of [...data].sort((a, b) => Math.abs(b.profit) - Math.abs(a.profit))) {
      const g = svg.append("g").attr("class", "ck-bub" + st("product", d.key));
      g.append("circle").attr("cx", x(d.amount)).attr("cy", y(d.margin)).attr("r", r(Math.abs(d.profit))).attr("fill", productColor(d.key)).attr("stroke", d.profit < 0 ? C.loss : "#fff");
      clickable(g.node(), "product", d.key, `${d.key}: revenue ${money(d.amount)}, margin ${pct(d.margin)}`);
      withTip(g.node(), () => `<b>${esc(d.key)}</b><br>Revenue ${money0(d.amount)} (${pct(d.amount / total)})<br>Gross profit ${money0(d.profit)} · margin ${pct(d.margin)}<br>${int(d.deals)} deals · ${units(d.qty)} units`);
    }
    const boxes = [], labelled = new Set([...data].sort((a, b) => b.amount - a.amount).slice(0, 7).map((d) => d.key).concat([...S.sel.product]));
    for (const d of data.filter((d) => labelled.has(d.key)).sort((a, b) => b.amount - a.amount)) {
      const cx = x(d.amount), cy = y(d.margin), rr = r(Math.abs(d.profit)), w = d.key.length * 6.2, h = 12;
      for (const [tx, ty, anchor] of [[cx + rr + 4, cy + 4, "start"], [cx - rr - 4, cy + 4, "end"], [cx, cy - rr - 4, "middle"], [cx, cy + rr + 12, "middle"]]) {
        const x0 = anchor === "start" ? tx : anchor === "end" ? tx - w : tx - w / 2, b = [x0, ty - h + 2, x0 + w, ty + 2];
        if (b[0] < m.l || b[2] > W - 2 || b[1] < 0 || b[3] > H - m.b) continue;
        if (boxes.some((o) => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]))) continue;
        boxes.push(b); svg.append("text").attr("class", "ck-blab").attr("x", tx).attr("y", ty).attr("text-anchor", anchor).text(d.key); break;
      }
    }
    body.replaceChildren(svg.node());
    legend(body, [...new Set(data.map((d) => productLine.get(d.key)))].map((l) => [lineColor(l), l]).concat([[null, "loss-making", "neg"]]));
  }

  function renderQuality() {
    const body = head("quality", "Quality mix", "quality", "click a bar");
    const items = group(subset("quality"), (r) => r.quality ?? -1).sort((a, b) => a.key - b.key);
    if (!items.length) return empty(body);
    const max = d3.max(items, (d) => d.amount) || 1, total = d3.sum(items, (d) => d.amount), one = S.sel.product.size === 1;
    const box = el("div", "ck-cols");
    for (const d of items) {
      const c = el("div", "ck-colw" + st("quality", d.key));
      c.innerHTML = `<span class="ck-cv">${d.amount / total >= 0.03 ? d3.format(".0%")(d.amount / total) : ""}</span><span class="ck-cb" style="height:${Math.max(2, (d.amount / max) * 120)}px"></span><span class="ck-cl">${d.key < 0 ? "–" : "Q" + d.key}</span>`;
      clickable(c, "quality", d.key, `${fmtKey("quality", d.key)}: ${money(d.amount)}`);
      withTip(c, () => `<b>${fmtKey("quality", d.key)}</b><br>${S.side === "sell" ? "Revenue" : "Spend"} ${money0(d.amount)} (${pct(d.amount / total)})<br>${int(d.deals)} deals · ${units(d.qty)} units` + (one && d.qty ? `<br>Average unit price ${price(d.amount / d.qty)}` : ""));
      box.append(c);
    }
    body.replaceChildren(box);
    body.append(el("p", "ck-foot", one ? "Hover a bar for the average unit price at that quality." : "Pick one product to see its average price per quality."));
  }

  function renderSlots(key, title, hint) {
    const body = head(key, title, "slot", hint ?? "Warsaw time · click a cell");
    const by = d3.rollup(subset("slot"), agg, (r) => r.slot);
    if (!by.size) return empty(body);
    const max = d3.max(by.values(), (d) => d.deals) || 1;
    const col = d3.scaleSequential([0, max], d3.interpolateRgb("#E3F2EF", "#1F6F68"));
    const grid = el("div", "ck-heat");
    grid.append(el("span", "ck-hl"));
    for (let h = 0; h < 24; h++) grid.append(el("span", "ck-hh", h % 6 === 0 ? hh(h).slice(0, 2) : ""));
    for (let d = 1; d <= 7; d++) {
      grid.append(el("span", "ck-hl", DOW[d]));
      for (let h = 0; h < 24; h++) {
        const k = d * 100 + h, a = by.get(k), c = el("span", "ck-cell" + st("slot", k));
        c.style.background = a ? col(a.deals) : "transparent";
        if (a) {
          clickable(c, "slot", k, `${fmtKey("slot", k)}: ${a.deals} deals`);
          withTip(c, () => `<b>${fmtKey("slot", k)}</b><br>${a.deals} deals · ${money0(a.amount)}` + (S.side === "sell" ? `<br>Gross profit ${money0(a.profit)}` : ""));
        }
        grid.append(c);
      }
    }
    body.replaceChildren(grid);
    body.append(el("p", "ck-foot", "Darker = more deals. Empty = no deals in that hour."));
  }

  // ======================= PROFIT BREAKDOWN =======================
  const productItems = (except = "product") => group(subset(except), (r) => r.product).map((d) => ({...d, v: measure(d)})).sort((a, b) => b.v - a.v);

  function renderTreemap() {
    const sell = S.side === "sell";
    const body = head("treemap", sell ? "Where the profit came from" : "Where the money went", "product", "tile size = " + (sell ? "gross profit" : "spend") + " · click a tile");
    const items = productItems(), pos = items.filter((d) => d.v > 0), neg = items.filter((d) => d.v < 0);
    if (!pos.length) return empty(body, sell ? "No profit in this selection." : undefined);
    const total = d3.sum(items, (d) => d.v);
    const W = width(body), H = 330;
    const rootH = d3.hierarchy({children: pos}).sum((d) => d.v ?? 0).sort((a, b) => b.value - a.value);
    d3.treemap().size([W, H]).paddingInner(3).round(true)(rootH);
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", W).attr("height", H).attr("role", "group").attr("aria-label", "Treemap of products");
    rootH.leaves().forEach((n, i) => {
      const d = n.data, w = n.x1 - n.x0, h = n.y1 - n.y0;
      const g = svg.append("g").attr("class", "ck-tile" + st("product", d.key)).attr("transform", `translate(${n.x0},${n.y0})`);
      g.append("rect").attr("width", w).attr("height", h).attr("rx", 6).attr("fill", pcol(d.key));
      const clip = `ckclip${i}`;
      g.append("clipPath").attr("id", clip).append("rect").attr("width", Math.max(0, w - 6)).attr("height", h);
      const t = g.append("g").attr("clip-path", `url(#${clip})`);
      if (w > 60 && h > 38) {
        t.append("text").attr("x", 8).attr("y", 18).attr("class", "ck-tt1").text(d.key);
        t.append("text").attr("x", 8).attr("y", 35).attr("class", "ck-tt2").text(`${money(d.v)} · ${pct(d.v / total)}`);
        if (h > 58 && sell) t.append("text").attr("x", 8).attr("y", 51).attr("class", "ck-tt3").text(`${pct(d.margin)} margin · ${int(d.deals)} deals`);
      } else if (w > 34 && h > 16) t.append("text").attr("x", 5).attr("y", 13).attr("class", "ck-tt3").text(d.key);
      clickable(g.node(), "product", d.key, `${d.key}: ${money(d.v)}, ${pct(d.v / total)}`);
      withTip(g.node(), () => `<b>${esc(d.key)}</b><br>${measureName()} ${money0(d.v)} (${pct(d.v / total)} of total)` + (sell ? `<br>Revenue ${money0(d.amount)} · margin ${pct(d.margin)}` : "") + `<br>${int(d.deals)} deals · ${units(d.qty)} units`);
    });
    body.replaceChildren(svg.node());
    if (neg.length) {
      const f = el("div", "ck-negs"); f.append(el("span", "", "Loss-making: "));
      for (const d of neg) { const b = el("span", "ck-negchip" + st("product", d.key), `${d.key} ${money(d.v)}`); clickable(b, "product", d.key); f.append(b); }
      body.append(f);
    }
  }

  function renderWaterfall() {
    const sell = S.side === "sell";
    const body = head("waterfall", sell ? "From products to total profit" : "From products to total spend", "product");
    const items = productItems();
    if (!items.length) return empty(body);
    const pos = items.filter((d) => d.v > 0), neg = items.filter((d) => d.v < 0);
    const topN = 7, steps = pos.slice(0, topN).map((d) => ({key: d.key, v: d.v}));
    const grand = Math.abs(d3.sum(items, (d) => d.v)) || 1;
    const bigNeg = neg.filter((d) => Math.abs(d.v) / grand >= 0.005), smallNeg = neg.filter((d) => Math.abs(d.v) / grand < 0.005);
    const restItems = pos.slice(topN).concat(smallNeg), rest = d3.sum(restItems, (d) => d.v);
    if (restItems.length) steps.push({key: `Other (${restItems.length})`, v: rest, other: true});
    for (const d of bigNeg) steps.push({key: d.key, v: d.v});
    let run = 0; for (const s of steps) { s.y0 = run; run += s.v; s.y1 = run; }
    steps.push({key: "Total", v: run, y0: 0, y1: run, total: true});
    const W = width(body, 300), H = 330, m = {t: 18, r: 8, b: 80, l: 50};
    const x = d3.scaleBand(steps.map((s) => s.key), [m.l, W - m.r]).padding(0.22);
    const y = d3.scaleLinear([Math.min(0, d3.min(steps, (s) => Math.min(s.y0, s.y1))), d3.max(steps, (s) => Math.max(s.y0, s.y1))], [H - m.b, m.t]).nice();
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", W).attr("height", H).attr("role", "group").attr("aria-label", "Waterfall of products");
    svg.append("g").attr("class", "ck-axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(money).tickSize(-(W - m.l - m.r))).call((g) => g.select(".domain").remove());
    svg.append("g").attr("class", "ck-axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickSize(0).tickPadding(4).tickFormat((k) => (k.length > 14 ? k.slice(0, 13) + "…" : k)))
      .call((g) => g.select(".domain").remove()).selectAll("text").attr("transform", "rotate(-40)").attr("text-anchor", "end").attr("dx", "-.3em").attr("dy", ".2em");
    steps.forEach((s, i) => {
      const g = svg.append("g").attr("class", "ck-wf" + (s.total || s.other ? "" : st("product", s.key)));
      g.append("rect").attr("x", x(s.key)).attr("width", x.bandwidth()).attr("y", y(Math.max(s.y0, s.y1))).attr("height", Math.max(1, Math.abs(y(s.y0) - y(s.y1)))).attr("rx", 2)
        .attr("fill", s.total ? C.ink : s.v < 0 ? C.loss : s.other ? C.faint : pcol(s.key));
      if (x.bandwidth() > 24 && !s.other && (s.total || Math.abs(s.v) / grand >= 0.04)) g.append("text").attr("class", "ck-wfl").attr("x", x(s.key) + x.bandwidth() / 2).attr("y", y(Math.max(s.y0, s.y1)) - 4).attr("text-anchor", "middle").text(money(s.v));
      if (i < steps.length - 1) svg.append("line").attr("class", "ck-wfc").attr("x1", x(s.key) + x.bandwidth()).attr("x2", x(steps[i + 1].key)).attr("y1", y(s.y1)).attr("y2", y(s.y1));
      if (!s.total && !s.other) clickable(g.node(), "product", s.key, `${s.key}: ${money(s.v)}`);
      withTip(g.node(), () => `<b>${esc(s.key)}</b><br>${measureName()} ${money0(s.v)}` + (s.total ? "" : ` (${pct(s.v / run)} of total)`));
    });
    body.replaceChildren(svg.node());
  }

  function renderDaily() {
    const sell = S.side === "sell";
    const body = head("daily", sell ? "Gross profit by day, split by product" : "Spend by day, split by product", "product", "each bar = one day · click a segment");
    const rs = subset("product");
    if (!rs.length) return empty(body);
    const tops = productItems().filter((d) => d.v > 0).slice(0, 8).map((d) => d.key), topSet = new Set(tops);
    const keys = [...tops, "Other"];
    const days = allDays.filter((d) => d >= S.from && d <= S.to);
    const by = d3.rollup(rs, (v) => d3.sum(v, (r) => (sell ? r.profit ?? 0 : r.amount)), (r) => r.day, (r) => (topSet.has(r.product) ? r.product : "Other"));
    const data = days.map((d) => Object.assign({day: d}, Object.fromEntries(keys.map((k) => [k, by.get(d)?.get(k) ?? 0]))));
    const series = d3.stack().keys(keys).offset(d3.stackOffsetDiverging)(data);
    const W = width(body), H = 280, m = {t: 18, r: 12, b: 26, l: 56};
    const x = d3.scaleBand(days, [m.l, W - m.r]).padding(days.length > 40 ? 0.15 : 0.3);
    const y = d3.scaleLinear([Math.min(0, d3.min(series, (s) => d3.min(s, (d) => d[0]))), d3.max(series, (s) => d3.max(s, (d) => d[1])) || 1], [H - m.b, m.t]).nice();
    const col = (k) => (k === "Other" ? C.faint : pcol(k));
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", W).attr("height", H).attr("role", "group").attr("aria-label", "Stacked daily values by product");
    svg.append("g").attr("class", "ck-axis").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(money).tickSize(-(W - m.l - m.r))).call((g) => g.select(".domain").remove());
    const every = Math.ceil(days.length / Math.max(2, Math.floor(W / 70)));
    svg.append("g").attr("class", "ck-axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(days.filter((d, i) => i % every === 0)).tickFormat(shortDay).tickSize(0).tickPadding(6)).call((g) => g.select(".domain").remove());
    const dayTot = new Map(data.map((d) => [d.day, d3.sum(keys, (k) => d[k])]));
    for (const s of series) {
      for (const d of s) {
        const v = d.data[s.key]; if (!v) continue;
        const g = svg.append("g").attr("class", "ck-seg3" + (s.key === "Other" ? "" : st("product", s.key)));
        g.append("rect").attr("x", x(d.data.day)).attr("width", x.bandwidth()).attr("y", y(d[1])).attr("height", Math.max(0.5, y(d[0]) - y(d[1]))).attr("fill", col(s.key));
        if (s.key !== "Other") clickable(g.node(), "product", s.key, `${s.key} on ${shortDay(d.data.day)}: ${money(v)}`);
        withTip(g.node(), () => `<b>${esc(s.key)}</b> · ${shortDay(d.data.day)}<br>${measureName()} ${money0(v)}<br>${pct(dayTot.get(d.data.day) ? v / dayTot.get(d.data.day) : null)} of that day's ${money(dayTot.get(d.data.day))}`);
      }
    }
    if (days.length <= 14) for (const d of data) svg.append("text").attr("class", "ck-wfl").attr("x", x(d.day) + x.bandwidth() / 2).attr("y", y(d3.sum(keys, (k) => Math.max(0, d[k]))) - 5).attr("text-anchor", "middle").text(money(dayTot.get(d.day)));
    body.replaceChildren(svg.node());
    legend(body, keys.map((k) => [col(k), k]));
  }

  function renderLeague() {
    const sell = S.side === "sell";
    const one = S.sel.product.size === 1 ? [...S.sel.product][0] : null;
    const body = head("league", one ? `${one}: every ${sell ? "sale" : "purchase"} in the period` : "Products league table", "product", one ? "totals for the period, then every trade" : "click a row to see all its trades");
    if (one) return productCard(body, one);
    const items = productItems(), total = d3.sum(items, (d) => d.v);
    if (!items.length) return empty(body);
    const days = allDays.filter((d) => d >= S.from && d <= S.to);
    const byPD = d3.rollup(subset("product"), (v) => d3.sum(v, (r) => (sell ? r.profit ?? 0 : r.amount)), (r) => r.product, (r) => r.day);
    const maxV = d3.max(items, (d) => Math.abs(d.v)) || 1;
    const t = el("table", "ck-table ck-league");
    t.innerHTML = `<thead><tr><th>Product</th><th class="num">Deals</th><th class="num">Units</th><th class="num">${sell ? "Revenue" : "Spend"}</th>${sell ? `<th class="num">Gross profit</th><th class="num">Margin</th>` : ""}<th>Share of ${sell ? "profit" : "spend"}</th><th>Daily trend</th></tr></thead>`;
    const tb = el("tbody");
    for (const d of items) {
      const tr = el("tr", "ck-lrow" + st("product", d.key));
      const sp = days.length > 1 ? spark(days.map((day) => byPD.get(d.key)?.get(day) ?? 0), d.v < 0 ? C.loss : sell ? C.profit : C.ink) : "";
      tr.innerHTML = `<td><span class="ck-prod">${icon(d.key, 14)}${esc(d.key)}</span></td><td class="num">${int(d.deals)}</td><td class="num">${units(d.qty)}</td><td class="num">${money0(d.amount)}</td>` +
        (sell ? `<td class="num ${d.profit < 0 ? "neg" : ""}">${money0(d.profit)}</td><td class="num">${pct(d.margin)}</td>` : "") +
        `<td><span class="ck-share1"><span style="width:${(Math.abs(d.v) / maxV) * 100}%;background:${d.v < 0 ? C.loss : pcol(d.key)}"></span></span><small>${pct(total ? d.v / total : null)}</small></td><td class="ck-sp">${sp}</td>`;
      clickable(tr, "product", d.key, `${d.key}: ${money(d.v)}`);
      tb.append(tr);
    }
    t.append(tb);
    const wrap = el("div", "ck-tablewrap"); wrap.append(t);
    body.replaceChildren(wrap);
  }
  function productCard(body, p) {
    const sell = S.side === "sell";
    const rs = subset(null), a = agg(rs);
    const stat = (l, v, cls = "") => `<div><span>${l}</span><b class="${cls}">${v}</b></div>`;
    const cardEl = el("div", "ck-pcard");
    cardEl.innerHTML = `<div class="ck-pname">${icon(p, 34)}<div><b>${esc(p)}</b><small>${shortDay(S.from)} – ${shortDay(S.to)} · ${span(S.from, S.to)} game day${span(S.from, S.to) > 1 ? "s" : ""}</small></div></div>
      <div class="ck-pstats">${sell ? stat("Gross profit", money0(a.profit), a.profit < 0 ? "neg" : "pos") + stat("Revenue", money0(a.amount)) + stat("Margin", pct(a.margin)) : stat("Spend", money0(a.amount))}
      ${stat("Units", units(a.qty))}${stat("Avg unit price", price(a.qty ? a.amount / a.qty : null))}${stat("Deals", int(a.deals))}${stat(sell ? "Named customers" : "Suppliers", int(a.partners))}</div>`;
    body.replaceChildren(cardEl);
    const tbox = el("div"); body.append(tbox);
    dealTable(tbox, rs, 50);
  }

  // ======================= CUSTOMERS =======================
  // "Regular" is judged on ALL history (so a customer doesn't drop out because the chosen period is short):
  // a partner is regular for a product when they traded that product with you on at least S.minDays different days.
  function regularPairs() {
    const m = new Map();
    for (const r of rows) {
      if (r.side !== S.side || r.partner === STORE) continue;
      let pm = m.get(r.partner); if (!pm) m.set(r.partner, pm = new Map());
      let s = pm.get(r.product); if (!s) pm.set(r.product, s = new Set());
      s.add(r.day);
    }
    const pairs = new Map(), partnerDays = new Map();
    for (const [partner, pm] of m) {
      const all = new Set();
      for (const [product, s] of pm) { for (const d of s) all.add(d); if (s.size >= S.minDays) pairs.set(partner + "\u0001" + product, s.size); }
      partnerDays.set(partner, all.size);
    }
    return {pairs, partnerDays};
  }
  function usualHours(rs) {
    if (!rs.length) return "–";
    const c = new Array(24).fill(0); for (const r of rs) c[r.hour]++;
    let best = 0, bi = 0;
    for (let h = 0; h < 24; h++) { const s = c[h] + c[(h + 1) % 24] + c[(h + 2) % 24]; if (s > best) { best = s; bi = h; } }
    return `${hh(bi)}–${hh((bi + 3) % 24)} <small>${d3.format(".0%")(best / rs.length)}</small>`;
  }
  const usualDays = (rs) => d3.rollups(rs, (v) => v.length, (r) => r.dow).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([d]) => DOW[d]).join(", ") || "–";
  function minDaysControl(body) {
    const ctl = el("div", "ck-ctl");
    ctl.innerHTML = `<label>Regular = traded the same product on at least <input type="number" min="2" max="20" step="1" value="${S.minDays}" aria-label="Minimum number of different days"> different days <small>(counted over all history)</small></label>`;
    const inp = ctl.querySelector("input");
    inp.onchange = () => { const v = Math.round(+inp.value); if (v >= 2 && v <= 20) { S.minDays = v; render(); } else inp.value = S.minDays; };
    body.prepend(ctl);
  }
  function renderRegulars() {
    const sell = S.side === "sell", who = sell ? "customers" : "suppliers";
    const body = head("regulars", `Regular ${who}`, "partner", "click a row to filter every tab");
    const {pairs, partnerDays} = regularPairs();
    const rs = subset("partner").filter((r) => pairs.has(r.partner + "\u0001" + r.product));
    if (!rs.length) { empty(body, `No regular ${who} traded in this period. Try a longer period (30 days or All time) or a lower threshold.`); minDaysControl(body); return; }
    const byP = d3.groups(rs, (r) => r.partner).map(([partner, v]) => ({partner, v, ...agg(v)})).sort((a, b) => b.amount - a.amount);
    const days = allDays.filter((d) => d >= S.from && d <= S.to);
    const t = el("table", "ck-table ck-league");
    t.innerHTML = `<thead><tr><th>${sell ? "Customer" : "Supplier"}</th><th>Regular for</th><th class="num">Days active</th><th class="num">Deals</th><th class="num">${sell ? "Revenue" : "Spend"}</th>${sell ? `<th class="num">Gross profit</th>` : ""}<th>Usual time</th><th>Usual days</th><th>Last deal</th><th>Deals per day</th></tr></thead>`;
    const tb = el("tbody");
    for (const d of byP.slice(0, 25)) {
      const prods = group(d.v, (r) => r.product).slice(0, 3);
      const tr = el("tr", "ck-lrow" + st("partner", d.partner));
      const perDay = d3.rollup(d.v, (v) => v.length, (r) => r.day);
      tr.innerHTML = `<td><b>${esc(d.partner)}</b></td><td>${prods.map((p) => `<span class="ck-prod">${icon(p.key, 14)}${esc(p.key)}</span>`).join(" ")}</td>
        <td class="num">${partnerDays.get(d.partner)}</td><td class="num">${int(d.deals)}</td><td class="num">${money0(d.amount)}</td>${sell ? `<td class="num">${money0(d.profit)}</td>` : ""}
        <td>${usualHours(d.v)}</td><td>${usualDays(d.v)}</td><td>${shortDay(d3.max(d.v, (r) => r.day))}</td><td class="ck-sp">${days.length > 1 ? spark(days.map((x) => perDay.get(x) ?? 0), C.accent) : ""}</td>`;
      clickable(tr, "partner", d.partner, d.partner);
      tb.append(tr);
    }
    t.append(tb);
    const wrap = el("div", "ck-tablewrap"); wrap.append(t);
    body.replaceChildren(wrap);
    minDaysControl(body);
    body.append(el("p", "ck-foot", `${byP.length} regular ${who} traded in this period${byP.length > 25 ? " (top 25 by " + (sell ? "revenue" : "spend") + " shown)" : ""}. Days active = different days they traded with you, all history. Usual time = the 3-hour window with most of their deals in this period (Warsaw time).`));
  }

  function renderStrips() {
    const sell = S.side === "sell";
    const body = head("strips", sell ? "What regular customers buy, and when" : "What regular suppliers sell you, and when", "product", "dot size = deals in that hour · click a name");
    const {pairs} = regularPairs();
    const rs = subset("product").filter((r) => pairs.has(r.partner + "\u0001" + r.product));
    if (!rs.length) return empty(body, "No regular partners in this period. Try a longer period or a lower threshold.");
    const prods = group(rs, (r) => r.product).slice(0, 8);
    const W = width(body), labW = Math.min(320, W * 0.42), x = d3.scaleLinear([0, 24], [labW + 8, W - 10]);
    const out = [];
    for (const p of prods) {
      const buyers = d3.groups(rs.filter((r) => r.product === p.key), (r) => r.partner).map(([k, v]) => ({k, v})).sort((a, b) => b.v.length - a.v.length).slice(0, 4);
      buyers.forEach((b, i) => out.push({p: p.key, first: i === 0, b}));
    }
    const rowH = 24, H = out.length * rowH + 30;
    const maxC = d3.max(out, (o) => d3.max(d3.rollup(o.b.v, (v) => v.length, (r) => r.hour).values())) || 1;
    const rad = d3.scaleSqrt([0, maxC], [0, 9]);
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", W).attr("height", H).attr("role", "group").attr("aria-label", "Buying times of regular partners per product");
    for (let h = 0; h <= 24; h += 3) {
      svg.append("line").attr("class", "ck-gridv").attr("x1", x(h)).attr("x2", x(h)).attr("y1", 18).attr("y2", H);
      svg.append("text").attr("class", "ck-axlab").attr("x", x(h)).attr("y", 12).attr("text-anchor", "middle").text(hh(h % 24).slice(0, 2));
    }
    out.forEach((o, i) => {
      const yy = 30 + i * rowH;
      if (o.first && i) svg.append("line").attr("class", "ck-sep").attr("x1", 0).attr("x2", W).attr("y1", yy - rowH / 2).attr("y2", yy - rowH / 2);
      if (o.first) {
        const g = svg.append("g").attr("class", "ck-slab" + st("product", o.p));
        g.append("rect").attr("x", 0).attr("y", yy - 6).attr("width", 4).attr("height", 12).attr("rx", 1).attr("fill", pcol(o.p));
        const pm = Math.max(6, Math.floor((labW * 0.46 - 16) / 7.4));
        g.append("text").attr("x", 9).attr("y", yy + 4).attr("class", "ck-sp1").text(o.p.length > pm ? o.p.slice(0, pm - 1) + "…" : o.p);
        clickable(g.node(), "product", o.p, o.p);
      }
      const g2 = svg.append("g").attr("class", "ck-slab" + st("partner", o.b.k));
      const bm = Math.max(6, Math.floor((labW * 0.52) / 6.8));
      g2.append("text").attr("x", labW * 0.48).attr("y", yy + 4).attr("class", "ck-sp2").text(o.b.k.length > bm ? o.b.k.slice(0, bm - 1) + "…" : o.b.k);
      clickable(g2.node(), "partner", o.b.k, o.b.k);
      svg.append("line").attr("class", "ck-strip").attr("x1", x(0)).attr("x2", x(24)).attr("y1", yy).attr("y2", yy);
      for (const [h, n] of d3.rollup(o.b.v, (v) => v.length, (r) => r.hour)) {
        const c = svg.append("circle").attr("cx", x(h + 0.5)).attr("cy", yy).attr("r", Math.max(2.5, rad(n))).attr("fill", pcol(o.p)).attr("fill-opacity", 0.85).attr("stroke", "#fff");
        withTip(c.node(), () => `<b>${esc(o.b.k)}</b> · ${esc(o.p)}<br>${n} deal${n > 1 ? "s" : ""} at ${hh(h)}–${hh((h + 1) % 24)}`);
      }
    });
    body.replaceChildren(svg.node());
    body.append(el("p", "ck-foot", "Top 8 products by revenue in this period, up to 4 regular buyers each (Warsaw time)."));
  }

  function renderFlow() {
    const sell = S.side === "sell";
    const body = head("flow", sell ? "Regular customers → products" : "Regular suppliers → products", null, "band width = " + (sell ? "revenue" : "spend") + " · click a name");
    const {pairs} = regularPairs();
    const rs = subset(null).filter((r) => pairs.has(r.partner + "\u0001" + r.product));
    if (!rs.length) return empty(body, "No regular partners in this period.");
    const topPartners = group(rs, (r) => r.partner).slice(0, 10).map((d) => d.key), tp = new Set(topPartners);
    const links0 = d3.rollups(rs.filter((r) => tp.has(r.partner)), (v) => d3.sum(v, (r) => r.amount), (r) => r.partner, (r) => r.product)
      .flatMap(([a, ps]) => ps.map(([b, v]) => ({a, b, v}))).filter((l) => l.v > 0);
    if (!links0.length) return empty(body, "No regular partners in this period.");
    const prodNames = [...new Set(links0.map((l) => l.b))];
    const nodes = [...topPartners.map((n) => ({id: "c:" + n, name: n, kind: "partner"})), ...prodNames.map((n) => ({id: "p:" + n, name: n, kind: "product"}))];
    const W = width(body), H = Math.max(240, Math.min(520, Math.max(topPartners.length, prodNames.length) * 34));
    const graph = sankey().nodeId((d) => d.id).nodeWidth(12).nodePadding(10).extent([[190, 8], [W - 190, H - 8]])(
      {nodes: nodes.map((d) => ({...d})), links: links0.map((l) => ({source: "c:" + l.a, target: "p:" + l.b, value: l.v}))});
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", W).attr("height", H).attr("role", "group").attr("aria-label", "Flow from partners to products");
    const selOn = (n) => (n.kind === "partner" ? S.sel.partner : S.sel.product).has(n.name);
    const anySel = S.sel.partner.size || S.sel.product.size;
    svg.append("g").attr("fill", "none").selectAll("path").data(graph.links).join("path")
      .attr("d", sankeyLinkHorizontal()).attr("stroke", (l) => pcol(l.target.name)).attr("stroke-width", (l) => Math.max(1, l.width))
      .attr("stroke-opacity", (l) => (!anySel || selOn(l.source) || selOn(l.target) ? 0.4 : 0.07))
      .each(function (l) { withTip(this, () => `<b>${esc(l.source.name)}</b> → ${esc(l.target.name)}<br>${money0(l.value)}`); });
    for (const n of graph.nodes) {
      const g = svg.append("g").attr("class", "ck-snode" + st(n.kind, n.name));
      g.append("rect").attr("x", n.x0).attr("y", n.y0).attr("width", n.x1 - n.x0).attr("height", Math.max(1, n.y1 - n.y0)).attr("rx", 2).attr("fill", n.kind === "partner" ? C.slate : pcol(n.name));
      g.append("text").attr("class", "ck-sntxt").attr("x", n.kind === "partner" ? n.x0 - 6 : n.x1 + 6).attr("y", (n.y0 + n.y1) / 2 + 4)
        .attr("text-anchor", n.kind === "partner" ? "end" : "start").text(`${n.name.length > 22 ? n.name.slice(0, 21) + "…" : n.name}  ${money(n.value)}`);
      clickable(g.node(), n.kind, n.name, `${n.name}: ${money(n.value)}`);
    }
    body.replaceChildren(svg.node());
    body.append(el("p", "ck-foot", `Top 10 regular ${sell ? "customers" : "suppliers"} by ${sell ? "revenue" : "spend"} in this period, and the products they trade with you.`));
  }

  // ======================= DEALS =======================
  function dealTable(body, rs, pageSize = 25) {
    const sell = S.side === "sell";
    if (!rs.length) return empty(body);
    const cols = [
      ["day", "Day", (r) => shortDay(r.day)], ["hour", "Time", (r) => hh(r.hour)],
      ["channel", "Channel", (r) => r.channel], ["product", "Product", (r) => `<span class="ck-prod">${icon(r.product, 14)}${esc(r.product)}${r.quality != null ? ` <small>Q${r.quality}</small>` : ""}</span>`],
      ["partner", sell ? "Customer" : "Supplier", (r) => esc(r.partner)], ["qty", "Units", (r) => units(r.qty), 1],
      ["price", "Unit price", (r) => price(r.qty ? r.amount / r.qty : null), 1], ["amount", sell ? "Revenue" : "Cost", (r) => money0(r.amount), 1]
    ].concat(sell ? [["profit", "Gross profit", (r) => `<span class="${(r.profit ?? 0) < 0 ? "neg" : ""}">${money0(r.profit)}</span>`, 1], ["margin", "Margin", (r) => pct(r.amount ? r.profit / r.amount : null), 1]] : []);
    const key = {price: (r) => (r.qty ? r.amount / r.qty : 0), margin: (r) => (r.amount ? (r.profit ?? 0) / r.amount : 0), day: (r) => r.day + String(r.hour).padStart(2, "0") + String(r.id)};
    let n = pageSize;
    const tot = agg(rs);
    const draw = () => {
      const [sk, sd] = S.tableSort, get = key[sk] ?? ((r) => r[sk]);
      const sorted = [...rs].sort((a, b) => sd * d3.ascending(get(a), get(b)));
      const t = el("table", "ck-table");
      t.innerHTML = `<thead><tr>${cols.map(([k, tt, , num]) => `<th class="${num ? "num" : ""}" aria-sort="${k === sk ? (sd > 0 ? "ascending" : "descending") : "none"}"><button data-k="${k}">${tt}${k === sk ? (sd > 0 ? " ▲" : " ▼") : ""}</button></th>`).join("")}</tr></thead>
        <tbody>${sorted.slice(0, n).map((r) => `<tr>${cols.map(([, , f, num]) => `<td class="${num ? "num" : ""}">${f(r)}</td>`).join("")}</tr>`).join("")}</tbody>
        <tfoot><tr><td colspan="5">Total · ${int(rs.length)} deals</td><td class="num">${units(tot.qty)}</td><td></td><td class="num">${money0(tot.amount)}</td>${sell ? `<td class="num">${money0(tot.profit)}</td><td class="num">${pct(tot.margin)}</td>` : ""}</tr></tfoot>`;
      t.querySelectorAll("th button").forEach((b) => (b.onclick = () => { const k = b.dataset.k; S.tableSort = [k, S.tableSort[0] === k ? -S.tableSort[1] : (["product", "partner", "channel"].includes(k) ? 1 : -1)]; draw(); }));
      const wrap = el("div", "ck-tablewrap"); wrap.append(t);
      const foot = el("div", "ck-tfoot");
      foot.append(el("span", "", `Showing ${Math.min(n, rs.length)} of ${int(rs.length)}`));
      if (rs.length > n) { const more = el("button", "", "Show 50 more"); more.onclick = () => { n += 50; draw(); }; foot.append(more); }
      const csv = el("button", "ck-csv", "Download CSV");
      csv.onclick = () => {
        const out = d3.csvFormat(sorted.map((r) => ({day: r.day, hour: r.hour, side: r.side, channel: r.channel, line: r.line, product: r.product, quality: r.quality, partner: r.partner, units: r.qty, amount: r.amount, gross_profit: r.profit})));
        const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([out], {type: "text/csv"})); a.download = `virtualceo-deals-${S.side}-${S.from}-${S.to}.csv`; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      };
      foot.append(csv);
      body.replaceChildren(wrap, foot);
    };
    draw();
  }
  function renderDeals(rs) {
    const body = head("table", `Deals (${int(rs.length)})`, null, "every deal matching all filters · click a column to sort");
    dealTable(body, rs, 25);
  }

  // ---------- render
  const TAB_RENDER = {
    overview: () => { renderTrend(); renderLines(); renderCalendar(); renderBubble(); renderChannel(); renderQuality(); renderSlots("slot", "When deals happen"); },
    profit: () => { renderTreemap(); renderWaterfall(); renderDaily(); renderLeague(); },
    customers: () => { renderRegulars(); renderStrips(); renderSlots("slot2", "When they buy", "Warsaw time · pick a customer to see theirs"); renderFlow(); },
    deals: (rs) => renderDeals(rs)
  };
  function render() {
    hideTip();
    renderTop();
    const rs = subset(null), cur = agg(rs);
    PAL = new Map(group(subset("product"), (r) => r.product).slice(0, 8).map((d, i) => [d.key, CATS[i]]));
    renderChips(); renderKpis(cur, rs); renderStory(cur, rs);
    TAB_RENDER[S.tab](rs);
    saveHash();
  }
  let lastW = 0;
  new ResizeObserver(() => { const w = root.clientWidth; if (Math.abs(w - lastW) > 30) { lastW = w; render(); } }).observe(root);
  requestAnimationFrame(render);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !root.isConnected || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    if (Object.values(S.sel).some((v) => v.size)) { for (const k in S.sel) S.sel[k].clear(); render(); }
  });
  return root;
}
