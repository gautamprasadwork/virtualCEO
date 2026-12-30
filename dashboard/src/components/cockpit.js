// Sales & trading cockpit: one shared filter state, every visual reads it and every visual writes to it.
// Click = select only that item, Ctrl/Cmd/Shift-click = add to the selection, click again = clear.
// Each visual is drawn from the rows that pass every filter EXCEPT its own, so its own selection is
// shown highlighted while the other items stay visible (dimmed) – the Power BI cross-filter pattern.
import * as d3 from "npm:d3";
import {iconSvg, SECTOR_COLOR} from "./icons.js";
import {LINE_COLORS} from "./story.js";

const DOW = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const STORE = "Store customers";
const money = (v) => (v == null || Number.isNaN(v) ? "–" : (v < 0 ? "−$" : "$") + d3.format(".3~s")(Math.abs(v)).replace("G", "B"));
const money0 = (v) => (v == null ? "–" : d3.format("$,.0f")(v));
const price = (v) => (v == null ? "–" : d3.format(v < 100 ? "$,.2f" : "$,.0f")(v));
const pct = (v) => (v == null || !isFinite(v) ? "–" : d3.format(".1%")(v));
const units = (v) => (v == null ? "–" : d3.format(v < 10 ? ",.2~f" : ",.0f")(v));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]);
const shortDay = (s) => d3.utcFormat("%b %-d")(new Date(s + "T00:00:00Z"));
const addDays = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const span = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;

/** Columnar, dictionary-coded JSON (data/deals.json) -> array of row objects. */
export function decodeDeals(D) {
  const C = D.cols, K = D.dict, out = new Array(D.n);
  for (let i = 0; i < D.n; i++) {
    out[i] = {
      id: C.id[i], day: K.day[C.day[i]], hour: C.hour[i], dow: C.dow[i], side: K.side[C.side[i]],
      channel: K.channel[C.channel[i]], line: K.line[C.line[i]], product: K.product[C.product[i]],
      sector: K.sector[C.sector[i]], partner: K.partner[C.partner[i]], quality: C.quality[i],
      qty: C.qty[i] ?? 0, amount: C.amount[i] ?? 0, profit: C.profit[i], open: C.open_day[i] === 1
    };
    out[i].slot = out[i].dow * 100 + out[i].hour;
  }
  return out;
}

export function cockpit(D) {
  const rows = decodeDeals(D);
  const allDays = [...new Set(rows.map((r) => r.day))].sort();
  const lastClosed = D.last_closed_day ?? allDays.at(-1);
  const firstDay = allDays[0], lastDay = allDays.at(-1);
  const lines = [...new Set(rows.filter((r) => r.side === "sell").map((r) => r.line))].sort();
  const lineColor = d3.scaleOrdinal(lines, LINE_COLORS.concat(d3.schemeTableau10));
  const sectorColor = (s) => SECTOR_COLOR[s] ?? "#718096";
  const productSector = new Map(rows.map((r) => [r.product, r.sector]));
  const productLine = new Map(d3.rollups(rows.filter((r) => r.side === "sell"), (v) => d3.greatest(d3.rollups(v, (w) => d3.sum(w, (r) => r.amount), (r) => r.line), (d) => d[1])[0], (r) => r.product));

  const DIMS = {
    line: {label: "Business line", get: (r) => r.line, sides: ["sell"]},
    sector: {label: "Sector", get: (r) => r.sector, sides: ["buy"]},
    channel: {label: "Channel", get: (r) => r.channel},
    product: {label: "Product", get: (r) => r.product},
    partner: {label: () => (S.side === "sell" ? "Customer" : "Supplier"), get: (r) => r.partner},
    quality: {label: "Quality", get: (r) => r.quality ?? -1, fmt: (q) => (q < 0 ? "no quality" : "Q" + q)},
    slot: {label: "Time slot", get: (r) => r.slot, fmt: (k) => `${DOW[Math.floor(k / 100)]} ${String(k % 100).padStart(2, "0")}:00`}
  };
  const dimLabel = (k) => (typeof DIMS[k].label === "function" ? DIMS[k].label() : DIMS[k].label);
  const fmtKey = (k, v) => (DIMS[k].fmt ? DIMS[k].fmt(v) : v);

  const PRESETS = [["7d", "7 days", 7], ["30d", "30 days", 30], ["90d", "90 days", 90], ["all", "All time", 0]];
  const S = {side: "sell", preset: "30d", from: null, to: null, sel: Object.fromEntries(Object.keys(DIMS).map((k) => [k, new Set()])), tableSort: ["amount", -1], tableN: 12};
  function applyPreset(p) {
    S.preset = p;
    const n = PRESETS.find((d) => d[0] === p)?.[2] ?? 0;
    if (!n) [S.from, S.to] = [firstDay, lastDay];
    else [S.from, S.to] = [addDays(lastClosed, 1 - n) < firstDay ? firstDay : addDays(lastClosed, 1 - n), lastClosed];
  }
  applyPreset("30d");

  // ---------- state in the URL hash, so any view can be shared as a link
  function saveHash() {
    const s = {s: S.side, p: S.preset, f: S.from, t: S.to, x: Object.fromEntries(Object.entries(S.sel).filter(([, v]) => v.size).map(([k, v]) => [k, [...v]]))};
    history.replaceState(null, "", "#" + encodeURIComponent(JSON.stringify(s)));
  }
  try {
    const s = JSON.parse(decodeURIComponent(location.hash.slice(1)));
    if (s && s.s) {
      S.side = s.s === "buy" ? "buy" : "sell"; S.preset = s.p ?? "custom";
      S.from = allDays.includes(s.f) ? s.f : S.from; S.to = allDays.includes(s.t) ? s.t : S.to;
      for (const [k, v] of Object.entries(s.x ?? {})) if (S.sel[k]) S.sel[k] = new Set(v);
    }
  } catch { /* no saved view */ }

  // ---------- filtering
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
  const subset = (except, {range = true} = {}) => rows.filter((r) => pass(r, except) && (!range || except === "date" || inRange(r)));
  function agg(rs) {
    let amount = 0, profit = 0, qty = 0;
    const partners = new Set();
    for (const r of rs) { amount += r.amount; profit += r.profit ?? 0; qty += r.qty; if (r.partner !== STORE) partners.add(r.partner); }
    return {amount, profit, qty, deals: rs.length, margin: amount ? profit / amount : null, avg: rs.length ? amount / rs.length : null, partners: partners.size};
  }
  function group(rs, key) {
    return d3.rollups(rs, (v) => ({...agg(v), key: key(v[0])}), key).map(([, a]) => a).sort((a, b) => b.amount - a.amount);
  }

  // ---------- selection
  function toggle(dim, value, additive) {
    const set = S.sel[dim];
    if (additive) set.has(value) ? set.delete(value) : set.add(value);
    else if (set.size === 1 && set.has(value)) set.clear();
    else { set.clear(); set.add(value); }
    S.tableN = 12; render();
  }
  const isAdd = (e) => e.ctrlKey || e.metaKey || e.shiftKey;
  function clickable(el, dim, value, title) {
    el.setAttribute("tabindex", "0"); el.setAttribute("role", "button");
    el.setAttribute("aria-pressed", S.sel[dim].has(value) ? "true" : "false");
    if (title) el.setAttribute("aria-label", title);
    el.addEventListener("click", (e) => toggle(dim, value, isAdd(e)));
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(dim, value, isAdd(e)); } });
  }
  const state = (dim, value) => (S.sel[dim].size === 0 ? "" : S.sel[dim].has(value) ? " on" : " off");

  // ---------- DOM skeleton
  const root = document.createElement("div");
  root.className = "ck";
  root.innerHTML = `
    <div class="ck-bar-top">
      <div class="ck-seg" data-role="side"></div>
      <div class="ck-seg" data-role="period"></div>
      <span class="ck-range"></span>
      <div class="ck-slicers"></div>
    </div>
    <div class="ck-chips" aria-live="polite"></div>
    <div class="ck-kpis"></div>
    <p class="ck-story" aria-live="polite"></p>
    <div class="ck-grid">
      <section class="ck-card ck-w7" data-panel="trend"><header><h3></h3><span class="ck-hint">drag to pick dates · click a day</span></header><div class="ck-body"></div></section>
      <section class="ck-card ck-w5" data-panel="mix"><header><h3></h3><span class="ck-hint"></span></header><div class="ck-body"></div></section>
      <section class="ck-card ck-w7" data-panel="products"><header><h3></h3><span class="ck-hint"></span></header><div class="ck-body"></div></section>
      <section class="ck-card ck-w5" data-panel="partners"><header><h3></h3><span class="ck-hint"></span></header><div class="ck-body"></div></section>
      <section class="ck-card ck-w4" data-panel="channel"><header><h3>Channel</h3><span class="ck-hint">click to filter</span></header><div class="ck-body"></div></section>
      <section class="ck-card ck-w4" data-panel="quality"><header><h3>Quality mix</h3><span class="ck-hint">click a bar</span></header><div class="ck-body"></div></section>
      <section class="ck-card ck-w4" data-panel="slot"><header><h3>When deals happen</h3><span class="ck-hint">Warsaw time · click a cell</span></header><div class="ck-body"></div></section>
      <section class="ck-card ck-w12" data-panel="table"><header><h3>Deals</h3><span class="ck-hint"></span></header><div class="ck-body"></div></section>
    </div>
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
  function withTip(el, fn) {
    el.addEventListener("mousemove", (e) => showTip(e, fn()));
    el.addEventListener("mouseleave", hideTip);
  }
  function panelHeader(k, title, dim, hint) {
    const p = panel(k);
    p.querySelector("h3").textContent = title;
    const h = p.querySelector(".ck-hint");
    h.innerHTML = "";
    const n = dim ? S.sel[dim].size : 0;
    if (n) {
      const b = document.createElement("button"); b.className = "ck-clear"; b.textContent = `${n} selected · clear`;
      b.onclick = () => { S.sel[dim].clear(); render(); }; h.append(b);
    } else h.textContent = hint ?? "click to filter · Ctrl-click to add";
    p.classList.toggle("ck-active", n > 0);
    return p.querySelector(".ck-body");
  }

  // ---------- top bar: side, period, slicers
  function renderTop() {
    const side = $('[data-role="side"]'); side.innerHTML = "";
    for (const [v, t] of [["sell", "Sales"], ["buy", "Purchases"]]) {
      const b = document.createElement("button"); b.textContent = t; b.setAttribute("aria-pressed", S.side === v);
      b.onclick = () => { if (S.side === v) return; S.side = v; for (const k in S.sel) S.sel[k].clear(); S.tableN = 12; render(); };
      side.append(b);
    }
    const per = $('[data-role="period"]'); per.innerHTML = "";
    for (const [v, t] of PRESETS) {
      const b = document.createElement("button"); b.textContent = t; b.setAttribute("aria-pressed", S.preset === v);
      b.onclick = () => { applyPreset(v); render(); };
      per.append(b);
    }
    const n = span(S.from, S.to);
    $(".ck-range").textContent = `${shortDay(S.from)} – ${shortDay(S.to)} · ${n} day${n > 1 ? "s" : ""}${S.to === lastDay && lastDay !== lastClosed ? " (today still open)" : ""}`;

    const sl = $(".ck-slicers"); sl.innerHTML = "";
    const dims = S.side === "sell" ? ["line", "channel", "product", "partner", "quality"] : ["sector", "channel", "product", "partner", "quality"];
    for (const k of dims) {
      const values = group(subset(k), DIMS[k].get).map((d) => d.key);
      for (const v of S.sel[k]) if (!values.includes(v)) values.push(v);
      if (k === "quality") values.sort((a, b) => a - b);
      const sel = document.createElement("select");
      sel.setAttribute("aria-label", dimLabel(k));
      const cur = S.sel[k];
      sel.innerHTML = `<option value="">${esc(dimLabel(k))}: all</option>` +
        (cur.size > 1 ? `<option value="__multi" selected>${esc(dimLabel(k))}: ${cur.size} selected</option>` : "") +
        values.map((v, i) => `<option value="${i}" ${cur.size === 1 && cur.has(v) ? "selected" : ""}>${esc(fmtKey(k, v))}</option>`).join("");
      sel.onchange = () => {
        if (sel.value === "__multi") return;
        S.sel[k].clear(); if (sel.value !== "") S.sel[k].add(values[+sel.value]);
        S.tableN = 12; render();
      };
      sel.classList.toggle("on", cur.size > 0);
      sl.append(sel);
    }
  }

  function renderChips() {
    const c = $(".ck-chips"); c.innerHTML = "";
    let any = false;
    for (const k in DIMS) {
      const set = S.sel[k]; if (!set.size) continue; any = true;
      const vals = [...set].map((v) => fmtKey(k, v));
      const b = document.createElement("button"); b.className = "ck-chip";
      b.innerHTML = `<b>${esc(dimLabel(k))}</b> ${esc(vals.slice(0, 3).join(", "))}${vals.length > 3 ? ` +${vals.length - 3}` : ""} <span aria-hidden="true">×</span>`;
      b.setAttribute("aria-label", `Remove filter ${dimLabel(k)}`);
      b.onclick = () => { set.clear(); render(); };
      c.append(b);
    }
    if (any) {
      const b = document.createElement("button"); b.className = "ck-chip ck-clearall"; b.textContent = "Clear all filters";
      b.onclick = () => { for (const k in S.sel) S.sel[k].clear(); render(); };
      c.append(b);
    } else c.innerHTML = `<span class="ck-none">No filters. Click any bar, bubble, cell or day to filter the whole page.</span>`;
  }

  // ---------- KPIs with change vs the previous period of the same length, and a daily sparkline
  function renderKpis(cur, rs) {
    const n = span(S.from, S.to);
    const pFrom = addDays(S.from, -n), pTo = addDays(S.from, -1);
    const hasPrev = pFrom >= firstDay;   // compare only when the whole prior period has data
    const prev = hasPrev ? agg(rows.filter((r) => pass(r) && inRange(r, pFrom, pTo))) : null;
    const days = allDays.filter((d) => d >= S.from && d <= S.to);
    const byDay = d3.rollup(rs, (v) => agg(v), (r) => r.day);
    const sell = S.side === "sell";
    const defs = sell ? [
      ["Revenue", cur.amount, prev?.amount, money, (a) => a.amount],
      ["Gross profit", cur.profit, prev?.profit, money, (a) => a.profit],
      ["Gross margin", cur.margin, prev?.margin, pct, (a) => a.margin, "pt"],
      ["Deals", cur.deals, prev?.deals, d3.format(","), (a) => a.deals],
      ["Avg deal", cur.avg, prev?.avg, money, (a) => a.avg],
      ["Named customers", cur.partners, prev?.partners, d3.format(","), (a) => a.partners]
    ] : [
      ["Spend", cur.amount, prev?.amount, money, (a) => a.amount, "inv"],
      ["Deals", cur.deals, prev?.deals, d3.format(","), (a) => a.deals],
      ["Avg deal", cur.avg, prev?.avg, money, (a) => a.avg, "inv"],
      ["Units bought", cur.qty, prev?.qty, (v) => d3.format(".3~s")(v), (a) => a.qty],
      ["Suppliers", cur.partners, prev?.partners, d3.format(","), (a) => a.partners]
    ];
    const box = $(".ck-kpis"); box.innerHTML = "";
    box.style.setProperty("--n", defs.length);
    for (const [label, v, p, f, acc, mode] of defs) {
      let delta = "", cls = "";
      if (p != null && v != null) {
        if (mode === "pt") { const d = (v - p) * 100; delta = `${d >= 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(1)} pt`; cls = d >= 0 ? "up" : "down"; }
        else if (p) { const d = (v - p) / Math.abs(p); delta = `${d >= 0 ? "▲" : "▼"} ${Math.abs(d * 100).toFixed(0)}%`; cls = (d >= 0) !== (mode === "inv") ? "up" : "down"; }
      }
      const vals = days.map((d) => { const a = byDay.get(d); return a ? acc(a) ?? 0 : 0; });
      const div = document.createElement("div"); div.className = "ck-kpi";
      if (!hasPrev) div.title = `Data starts ${shortDay(firstDay)}, so there is no full ${n}-day period before this one to compare with.`;
      div.innerHTML = `<span>${label}</span><b>${f(v)}</b><small class="${cls}">${delta || (hasPrev ? "no prior data" : "no full prior period")}${delta ? ` <i>vs prior ${n}d</i>` : ""}</small>${spark(vals)}`;
      box.append(div);
    }
  }
  function spark(vals) {
    if (vals.length < 2) return "";
    const w = 120, h = 26, x = d3.scaleLinear([0, vals.length - 1], [1, w - 1]), y = d3.scaleLinear(d3.extent(vals.concat(0)), [h - 2, 2]);
    return `<svg class="ck-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d3.line((v, i) => x(i), y)(vals)}"/></svg>`;
  }

  function renderStory(cur, rs) {
    const el = $(".ck-story");
    if (!rs.length) { el.textContent = "No deals match these filters."; return; }
    const prods = group(rs, (r) => r.product), named = group(rs.filter((r) => r.partner !== STORE), (r) => r.partner);
    const p0 = prods[0], c0 = named[0];
    const sh = (a) => pct(a.amount / cur.amount);
    el.textContent = S.side === "sell"
      ? `${money(cur.amount)} revenue from ${d3.format(",")(cur.deals)} deals at a ${pct(cur.margin)} gross margin. ${p0.key} is the largest product (${sh(p0)} of revenue)` +
        (c0 ? `; ${c0.key} is the largest named customer (${sh(c0)}).` : ".") +
        (prods.length > 1 ? ` Best margin among products over 1% of revenue: ${(d3.greatest(prods.filter((p) => p.amount / cur.amount >= 0.01), (p) => p.margin) ?? p0).key}.` : "")
      : `${money(cur.amount)} spent on ${d3.format(",")(cur.deals)} purchases from ${cur.partners} suppliers. Biggest item: ${p0.key} (${sh(p0)} of spend)` +
        (c0 ? `; top supplier: ${c0.key} (${sh(c0)}).` : ".");
  }

  // ---------- trend: daily bars (+ profit line), brush to choose dates
  function renderTrend() {
    const sell = S.side === "sell";
    const body = panelHeader("trend", sell ? "Revenue and gross profit by day" : "Spend by day", null, "drag to pick dates · click a day");
    const rs = subset("date");
    const by = d3.rollup(rs, agg, (r) => r.day);
    const data = allDays.map((d) => ({day: d, ...(by.get(d) ?? agg([]))}));
    const W = Math.max(320, body.clientWidth || 600), H = 230, m = {t: 10, r: 10, b: 24, l: 52};
    const x = d3.scaleBand(allDays, [m.l, W - m.r]).paddingInner(0.18);
    const lo = Math.min(0, d3.min(data, (d) => (sell ? d.profit : 0))), hi = d3.max(data, (d) => d.amount) || 1;
    const y = d3.scaleLinear([lo, hi], [H - m.b, m.t]).nice();
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", W).attr("height", H).attr("role", "img")
      .attr("aria-label", `${sell ? "Revenue" : "Spend"} by day from ${shortDay(allDays[0])} to ${shortDay(allDays.at(-1))}`);
    svg.append("g").attr("class", "ck-axis").attr("transform", `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(5).tickFormat(money).tickSize(-(W - m.l - m.r))).call((g) => g.select(".domain").remove());
    const every = Math.ceil(allDays.length / Math.max(2, Math.floor(W / 70)));
    svg.append("g").attr("class", "ck-axis").attr("transform", `translate(0,${H - m.b})`)
      .call(d3.axisBottom(x).tickValues(allDays.filter((d, i) => i % every === 0)).tickFormat(shortDay).tickSize(0).tickPadding(6))
      .call((g) => g.select(".domain").remove());
    const inSel = (d) => d.day >= S.from && d.day <= S.to;
    svg.append("g").selectAll("rect").data(data).join("rect")
      .attr("x", (d) => x(d.day)).attr("width", x.bandwidth())
      .attr("y", (d) => y(d.amount)).attr("height", (d) => Math.max(0, y(0) - y(d.amount)))
      .attr("class", (d) => "ck-col" + (inSel(d) ? "" : " off") + (d.day === lastDay && lastDay !== lastClosed ? " open" : ""));
    if (sell) {
      svg.append("path").attr("class", "ck-profit").attr("d", d3.line((d) => x(d.day) + x.bandwidth() / 2, (d) => y(d.profit))(data));
      svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(0)).attr("y2", y(0)).attr("class", "ck-zero");
    }
    // brush
    const brush = d3.brushX().extent([[m.l, m.t], [W - m.r, H - m.b]]);
    const g = svg.append("g").attr("class", "ck-brush");
    const dayAt = (px) => allDays[Math.max(0, Math.min(allDays.length - 1, Math.floor((px - m.l) / x.step())))];
    let startX = null;
    brush.on("start", (e) => { startX = e.sourceEvent ? d3.pointer(e.sourceEvent, svg.node())[0] : null; });
    brush.on("end", (e) => {
      if (!e.sourceEvent) return;
      const [px] = d3.pointer(e.sourceEvent, svg.node());
      if (!e.selection || (startX != null && Math.abs(px - startX) < 3)) {   // a click, not a drag
        const d = dayAt(px);
        if (S.from === d && S.to === d) applyPreset("all"); else { S.preset = "custom"; S.from = S.to = d; }
      } else {
        const [a, b] = e.selection; S.preset = "custom"; S.from = dayAt(a + 1); S.to = dayAt(b - 1);
        if (S.to < S.from) S.to = S.from;
      }
      render();
    });
    g.call(brush);
    if (!(S.from === allDays[0] && S.to === allDays.at(-1))) g.call(brush.move, [x(S.from), x(S.to) + x.bandwidth()]);
    svg.on("mousemove", (e) => {
      const [px] = d3.pointer(e), d = by.get(dayAt(px)), day = dayAt(px);
      showTip(e, `<b>${shortDay(day)}${day === lastDay && lastDay !== lastClosed ? " (open)" : ""}</b><br>${sell ? "Revenue" : "Spend"} ${money0(d?.amount ?? 0)}` +
        (sell ? `<br>Gross profit ${money0(d?.profit ?? 0)} · ${pct(d?.margin)}` : "") + `<br>${d?.deals ?? 0} deals`);
    }).on("mouseleave", hideTip);
    body.replaceChildren(svg.node());
    const lg = document.createElement("div"); lg.className = "ck-legend";
    lg.innerHTML = `<span><i class="sw col"></i>${sell ? "Revenue" : "Spend"}</span>` + (sell ? `<span><i class="sw line"></i>Gross profit</span>` : "") + `<span><i class="sw off"></i>outside the selected dates</span>`;
    body.append(lg);
  }

  // ---------- generic horizontal bar list (HTML rows, keyboard-accessible)
  function barList(body, dim, items, {color, icon, limit = 10, note, total}) {
    const list = document.createElement("div"); list.className = "ck-list";
    const shown = items.slice(0, limit), max = d3.max(shown, (d) => Math.abs(d.amount)) || 1;
    const sell = S.side === "sell";
    for (const d of shown) {
      const row = document.createElement("div"); row.className = "ck-row" + state(dim, d.key);
      const w = (Math.abs(d.amount) / max) * 100;
      row.innerHTML = `<span class="ck-lab">${icon ? icon(d.key) : ""}<span>${esc(fmtKey(dim, d.key))}</span></span>
        <span class="ck-track"><span class="ck-fill" style="width:${w}%;background:${color(d.key)}"></span></span>
        <span class="ck-val">${money(d.amount)}${sell ? `<small>${pct(d.margin)}</small>` : `<small>${pct(d.amount / total)}</small>`}</span>`;
      clickable(row, dim, d.key, `${dimLabel(dim)} ${fmtKey(dim, d.key)}, ${money(d.amount)}`);
      withTip(row, () => `<b>${esc(fmtKey(dim, d.key))}</b><br>${sell ? "Revenue" : "Spend"} ${money0(d.amount)} (${pct(d.amount / total)})` +
        (sell ? `<br>Gross profit ${money0(d.profit)} · margin ${pct(d.margin)}` : "") + `<br>${d3.format(",")(d.deals)} deals · ${units(d.qty)} units`);
      list.append(row);
    }
    if (!shown.length) list.innerHTML = `<p class="ck-empty">No deals match.</p>`;
    body.replaceChildren(list);
    const foot = document.createElement("p"); foot.className = "ck-foot";
    foot.textContent = [items.length > limit ? `Top ${limit} of ${items.length}.` : "", note ?? "", sell ? "Small figure: gross margin." : "Small figure: share of spend."].filter(Boolean).join(" ");
    body.append(foot);
  }

  // Two 100% bars: where the revenue comes from vs where the profit comes from.
  function shareCompare(body, items, color, dim) {
    if (S.side !== "sell" || items.length < 2) return;
    const pos = items.filter((d) => d.amount > 0);
    const rev = d3.sum(pos, (d) => d.amount), prof = d3.sum(pos, (d) => Math.max(0, d.profit));
    if (!rev || !prof) return;
    const box = document.createElement("div"); box.className = "ck-share";
    for (const [label, val, tot] of [["Share of revenue", (d) => d.amount, rev], ["Share of gross profit", (d) => Math.max(0, d.profit), prof]]) {
      const row = document.createElement("div"); row.className = "ck-sharerow";
      row.innerHTML = `<span>${label}</span><span class="ck-stack"></span>`;
      const st = row.querySelector(".ck-stack");
      for (const d of pos) {
        const w = val(d) / tot; if (w <= 0) continue;
        const seg = document.createElement("span"); seg.className = "ck-seg2" + state(dim, d.key);
        seg.style.width = w * 100 + "%"; seg.style.background = color(d.key);
        if (w > 0.09) seg.textContent = pct(w).replace(".0%", "%");
        clickable(seg, dim, d.key, `${fmtKey(dim, d.key)}: ${label.toLowerCase()} ${pct(w)}`);
        withTip(seg, () => `<b>${esc(fmtKey(dim, d.key))}</b><br>${label}: ${pct(w)}`);
        st.append(seg);
      }
      box.append(row);
    }
    body.append(box);
  }

  function renderMix() {
    const sell = S.side === "sell", dim = sell ? "line" : "sector";
    const body = panelHeader("mix", sell ? "Business lines" : "Spend by sector", dim);
    const rs = subset(dim), items = group(rs, DIMS[dim].get);
    barList(body, dim, items, {color: sell ? lineColor : sectorColor, total: d3.sum(items, (d) => d.amount), limit: 8});
    shareCompare(body, items, sell ? lineColor : sectorColor, dim);
  }
  function renderChannel() {
    const body = panelHeader("channel", "Channel", "channel");
    const items = group(subset("channel"), (r) => r.channel);
    const c = {Store: "#2B6CB0", Contract: "#16424C", Exchange: "#C05621"};
    barList(body, "channel", items, {color: (k) => c[k], total: d3.sum(items, (d) => d.amount), limit: 3});
    shareCompare(body, items, (k) => c[k], "channel");
  }
  function renderPartners() {
    const sell = S.side === "sell";
    const body = panelHeader("partners", sell ? "Top customers" : "Top suppliers", "partner");
    const rs = subset("partner"), all = group(rs, (r) => r.partner);
    const named = all.filter((d) => d.key !== STORE), store = all.find((d) => d.key === STORE);
    const total = d3.sum(all, (d) => d.amount);
    barList(body, "partner", named, {color: () => "#16424C", total, limit: 10,
      note: store ? `Store sales (${money(store.amount)}, ${pct(store.amount / total)}) have no named customer and are left out.` : ""});
  }

  // ---------- products: bubble map for sales, ranked bars for purchases
  function renderProducts() {
    const sell = S.side === "sell";
    const body = panelHeader("products", sell ? "Products: revenue vs margin" : "Products bought", "product",
      sell ? "bubble size = gross profit · click to filter" : undefined);
    const rs = subset("product"), items = group(rs, (r) => r.product);
    const total = d3.sum(items, (d) => d.amount);
    if (!sell) {
      barList(body, "product", items, {color: (k) => sectorColor(productSector.get(k)), icon: (k) => iconSvg(k, productSector.get(k), 16), total, limit: 12});
      return;
    }
    const data = items.filter((d) => d.amount > 0);
    if (!data.length) { body.innerHTML = `<p class="ck-empty">No deals match.</p>`; return; }
    const W = Math.max(320, body.clientWidth || 600), H = 300, m = {t: 14, r: 18, b: 34, l: 52};
    const x = d3.scaleLog([d3.min(data, (d) => d.amount) * 0.7, d3.max(data, (d) => d.amount) * 1.4], [m.l, W - m.r]);
    const ys = d3.extent(data, (d) => d.margin);
    const r = d3.scaleSqrt([0, d3.max(data, (d) => Math.abs(d.profit)) || 1], [3, 24]);
    const y = d3.scaleLinear([Math.min(0, ys[0]), Math.max(0.05, ys[1])], [H - m.b - 6, m.t + 26]).nice();
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("width", W).attr("height", H)
      .attr("role", "group").attr("aria-label", "Products by revenue and gross margin");
    svg.append("g").attr("class", "ck-axis").attr("transform", `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")).tickSize(-(W - m.l - m.r))).call((g) => g.select(".domain").remove());
    svg.append("g").attr("class", "ck-axis").attr("transform", `translate(0,${H - m.b})`)
      .call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(W / 110)), money).tickSize(0).tickPadding(6)).call((g) => g.select(".domain").remove());
    svg.append("text").attr("class", "ck-axlab").attr("x", W - m.r).attr("y", H - 4).attr("text-anchor", "end").text("revenue (log scale) →");
    svg.append("line").attr("class", "ck-zero").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(0)).attr("y2", y(0));
    const sorted = [...data].sort((a, b) => Math.abs(b.profit) - Math.abs(a.profit));
    for (const d of sorted) {
      const g = svg.append("g").attr("class", "ck-bub" + state("product", d.key));
      g.append("circle").attr("cx", x(d.amount)).attr("cy", y(d.margin)).attr("r", r(Math.abs(d.profit)))
        .attr("fill", lineColor(productLine.get(d.key))).attr("stroke", d.profit < 0 ? "#C53030" : "#fff");
      clickable(g.node(), "product", d.key, `${d.key}: revenue ${money(d.amount)}, margin ${pct(d.margin)}`);
      withTip(g.node(), () => `<b>${esc(d.key)}</b><br>Revenue ${money0(d.amount)} (${pct(d.amount / total)})<br>Gross profit ${money0(d.profit)} · margin ${pct(d.margin)}<br>${d3.format(",")(d.deals)} deals · ${units(d.qty)} units`);
    }
    const labelled = new Set([...data].sort((a, b) => b.amount - a.amount).slice(0, 6).map((d) => d.key).concat([...S.sel.product]));
    const boxes = [];   // greedy placement: try right, left, above, below; skip if it would overlap
    for (const d of [...data].filter((d) => labelled.has(d.key)).sort((a, b) => b.amount - a.amount)) {
      const cx = x(d.amount), cy = y(d.margin), rr = r(Math.abs(d.profit)), w = d.key.length * 6.2, h = 12;
      const tries = [[cx + rr + 4, cy + 4, "start"], [cx - rr - 4, cy + 4, "end"], [cx, cy - rr - 4, "middle"], [cx, cy + rr + 12, "middle"]];
      for (const [tx, ty, anchor] of tries) {
        const x0 = anchor === "start" ? tx : anchor === "end" ? tx - w : tx - w / 2, b = [x0, ty - h + 2, x0 + w, ty + 2];
        if (b[0] < m.l || b[2] > W - 2 || b[1] < 0 || b[3] > H - m.b) continue;
        if (boxes.some((o) => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]))) continue;
        boxes.push(b);
        svg.append("text").attr("class", "ck-blab").attr("x", tx).attr("y", ty).attr("text-anchor", anchor).text(d.key);
        break;
      }
    }
    body.replaceChildren(svg.node());
    const lg = document.createElement("div"); lg.className = "ck-legend";
    const used = [...new Set(data.map((d) => productLine.get(d.key)))];
    lg.innerHTML = used.map((l) => `<span><i class="sw" style="background:${lineColor(l)}"></i>${esc(l)}</span>`).join("") + `<span><i class="sw neg"></i>loss-making</span>`;
    body.append(lg);
  }

  // ---------- quality columns
  function renderQuality() {
    const body = panelHeader("quality", "Quality mix", "quality", "click a bar");
    const items = group(subset("quality"), (r) => r.quality ?? -1).sort((a, b) => a.key - b.key);
    const max = d3.max(items, (d) => d.amount) || 1, total = d3.sum(items, (d) => d.amount);
    const one = S.sel.product.size === 1;
    const box = document.createElement("div"); box.className = "ck-cols";
    for (const d of items) {
      const c = document.createElement("div"); c.className = "ck-colw" + state("quality", d.key);
      c.innerHTML = `<span class="ck-cv">${d.amount / total >= 0.03 ? d3.format(".0%")(d.amount / total) : ""}</span><span class="ck-cb" style="height:${Math.max(2, (d.amount / max) * 120)}px"></span><span class="ck-cl">${d.key < 0 ? "–" : "Q" + d.key}</span>`;
      clickable(c, "quality", d.key, `${fmtKey("quality", d.key)}: ${money(d.amount)}`);
      withTip(c, () => `<b>${fmtKey("quality", d.key)}</b><br>${S.side === "sell" ? "Revenue" : "Spend"} ${money0(d.amount)} (${pct(d.amount / total)})<br>${d3.format(",")(d.deals)} deals · ${units(d.qty)} units` +
        (one && d.qty ? `<br>Average unit price ${price(d.amount / d.qty)}` : ""));
      box.append(c);
    }
    if (!items.length) box.innerHTML = `<p class="ck-empty">No deals match.</p>`;
    body.replaceChildren(box);
    const f = document.createElement("p"); f.className = "ck-foot";
    f.textContent = one ? "Hover a bar for the average unit price at that quality." : "Pick one product to see its average price per quality.";
    body.append(f);
  }

  // ---------- weekday x hour heatmap
  function renderSlots() {
    const body = panelHeader("slot", "When deals happen", "slot", "Warsaw time · click a cell");
    const by = d3.rollup(subset("slot"), agg, (r) => r.slot);
    const max = d3.max(by.values(), (d) => d.amount) || 1;
    const col = d3.scaleSequential([0, max], d3.interpolateRgb("#E6EEF0", "#16424C"));
    const grid = document.createElement("div"); grid.className = "ck-heat";
    grid.append(Object.assign(document.createElement("span"), {className: "ck-hl"}));
    for (let h = 0; h < 24; h++) grid.append(Object.assign(document.createElement("span"), {className: "ck-hh", textContent: h % 6 === 0 ? String(h).padStart(2, "0") : ""}));
    for (let d = 1; d <= 7; d++) {
      grid.append(Object.assign(document.createElement("span"), {className: "ck-hl", textContent: DOW[d]}));
      for (let h = 0; h < 24; h++) {
        const k = d * 100 + h, a = by.get(k);
        const c = document.createElement("span"); c.className = "ck-cell" + state("slot", k);
        c.style.background = a ? col(a.amount) : "transparent";
        if (a) {
          clickable(c, "slot", k, `${fmtKey("slot", k)}: ${money(a.amount)}`);
          withTip(c, () => `<b>${fmtKey("slot", k)}</b><br>${S.side === "sell" ? "Revenue" : "Spend"} ${money0(a.amount)}<br>${a.deals} deals`);
        }
        grid.append(c);
      }
    }
    body.replaceChildren(grid);
    const f = document.createElement("p"); f.className = "ck-foot"; f.textContent = "Darker = more money. Empty = no deals in that hour.";
    body.append(f);
  }

  // ---------- detail table
  function renderTable(rs) {
    const sell = S.side === "sell";
    const body = panelHeader("table", `Deals (${d3.format(",")(rs.length)})`, null, "every deal matching all filters · click a column to sort");
    const cols = [
      ["day", "Day", (r) => shortDay(r.day)], ["hour", "Time", (r) => String(r.hour).padStart(2, "0") + ":00"],
      ["channel", "Channel", (r) => r.channel], ["product", "Product", (r) => `<span class="ck-prod">${iconSvg(r.product, r.sector, 14)}${esc(r.product)}${r.quality != null ? ` <small>Q${r.quality}</small>` : ""}</span>`],
      ["partner", sell ? "Customer" : "Supplier", (r) => esc(r.partner)], ["qty", "Units", (r) => units(r.qty), 1],
      ["price", "Unit price", (r) => price(r.qty ? r.amount / r.qty : null), 1], ["amount", sell ? "Revenue" : "Cost", (r) => money0(r.amount), 1]
    ].concat(sell ? [["profit", "Gross profit", (r) => `<span class="${(r.profit ?? 0) < 0 ? "neg" : ""}">${money0(r.profit)}</span>`, 1], ["margin", "Margin", (r) => pct(r.amount ? r.profit / r.amount : null), 1]] : []);
    const key = {price: (r) => (r.qty ? r.amount / r.qty : 0), margin: (r) => (r.amount ? (r.profit ?? 0) / r.amount : 0), day: (r) => r.day + String(r.hour).padStart(2, "0") + String(r.id)};
    const [sk, sd] = S.tableSort;
    const get = key[sk] ?? ((r) => r[sk]);
    const sorted = [...rs].sort((a, b) => sd * d3.ascending(get(a), get(b)));
    const table = document.createElement("table"); table.className = "ck-table";
    table.innerHTML = `<thead><tr>${cols.map(([k, t, , num]) => `<th class="${num ? "num" : ""}" aria-sort="${k === sk ? (sd > 0 ? "ascending" : "descending") : "none"}"><button data-k="${k}">${t}${k === sk ? (sd > 0 ? " ▲" : " ▼") : ""}</button></th>`).join("")}</tr></thead>
      <tbody>${sorted.slice(0, S.tableN).map((r) => `<tr>${cols.map(([, , f, num]) => `<td class="${num ? "num" : ""}">${f(r)}</td>`).join("")}</tr>`).join("")}</tbody>`;
    table.querySelectorAll("th button").forEach((b) => (b.onclick = () => {
      const k = b.dataset.k; S.tableSort = [k, S.tableSort[0] === k ? -S.tableSort[1] : (["product", "partner", "channel"].includes(k) ? 1 : -1)]; renderTable(rs);
    }));
    const wrap = document.createElement("div"); wrap.className = "ck-tablewrap"; wrap.append(table);
    const foot = document.createElement("div"); foot.className = "ck-tfoot";
    const info = document.createElement("span"); info.textContent = `Showing ${Math.min(S.tableN, rs.length)} of ${d3.format(",")(rs.length)}`;
    foot.append(info);
    if (rs.length > S.tableN) {
      const more = document.createElement("button"); more.textContent = "Show 25 more";
      more.onclick = () => { S.tableN += 25; renderTable(rs); }; foot.append(more);
    }
    const csv = document.createElement("button"); csv.textContent = "Download CSV";
    csv.onclick = () => {
      const out = d3.csvFormat(sorted.map((r) => ({day: r.day, hour: r.hour, side: r.side, channel: r.channel, line: r.line, product: r.product, quality: r.quality, partner: r.partner, units: r.qty, amount: r.amount, gross_profit: r.profit})));
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([out], {type: "text/csv"})); a.download = `virtualceo-deals-${S.side}-${S.from}-${S.to}.csv`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    foot.append(csv);
    body.replaceChildren(wrap, foot);
  }

  // ---------- render everything
  function render() {
    hideTip();
    const rs = subset(null);
    const cur = agg(rs);
    renderTop(); renderChips(); renderKpis(cur, rs); renderStory(cur, rs);
    renderTrend(); renderMix(); renderProducts(); renderPartners(); renderChannel(); renderQuality(); renderSlots(); renderTable(rs);
    saveHash();
  }
  let lastW = 0;
  const ro = new ResizeObserver(() => { const w = root.clientWidth; if (Math.abs(w - lastW) > 30) { lastW = w; render(); } });
  ro.observe(root);
  requestAnimationFrame(render);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !root.isConnected || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    if (Object.values(S.sel).some((v) => v.size)) { for (const k in S.sel) S.sel[k].clear(); render(); }
  });
  return root;
}
