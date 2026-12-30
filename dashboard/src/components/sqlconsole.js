// In-browser SQL console: DuckDB-WASM over the Parquet copy of every published table.
import * as Inputs from "npm:@observablehq/inputs";
import {html} from "npm:htl";
import {downloadCsv} from "./util.js";

const LIVE = "https://gautamprasadwork.github.io/virtualCEO/download/tables/";

/** Find the table files: next to this site first, then the live site (for local previews). */
export async function loadManifest() {
  for (const base of [new URL("download/tables/", location.href).href, LIVE]) {
    try {
      const res = await fetch(base + "tables.json");
      if (res.ok) return {base, ...(await res.json())};
    } catch {}
  }
  throw new Error("Could not find the table files (download/tables/tables.json).");
}

/** Download every table once and expose it as schema.table views. */
export async function openDatabase(DuckDBClient, manifest, onProgress = () => {}) {
  const db = await DuckDBClient.of();
  const schemas = [...new Set(manifest.tables.map((t) => t.schema))];
  for (const s of schemas) await db.query(`create schema if not exists "${s}"`);
  let done = 0;
  await Promise.all(manifest.tables.map(async (t) => {
    const buf = await (await fetch(manifest.base + t.file)).arrayBuffer();
    await db._db.registerFileBuffer(t.file, new Uint8Array(buf));
    await db.query(`create or replace view "${t.schema}"."${t.table}" as select * from read_parquet('${t.file}')`);
    // simple name too: `trade` works as well as `game.trade`
    await db.query(`create or replace view "${t.table}" as select * from read_parquet('${t.file}')`);
    onProgress(++done, manifest.tables.length);
  }));
  return db;
}

/** Arrow decimal value (BigInt, number or Uint32 words) → JS number. */
function decimalToNumber(raw, scale) {
  let big;
  if (typeof raw === "bigint") big = raw;
  else if (typeof raw === "number") return raw / 10 ** scale;
  else if (raw && raw.length >= 2) {           // little-endian 32-bit words, two's complement
    big = 0n;
    for (let k = raw.length - 1; k >= 0; k--) big = (big << 32n) | BigInt(raw[k] >>> 0);
    if (raw[raw.length - 1] & 0x80000000) big -= 1n << BigInt(32 * raw.length);
  } else big = BigInt(String(raw));
  const d = 10n ** BigInt(scale);
  return Number(big / d) + Number(big % d) / Number(d);
}

/** Arrow result → plain rows (BigInt → Number, dates → ISO text). */
export function toRows(table) {
  const out = table.toArray().map((r) => {
    const o = r.toJSON();
    for (const k in o) {
      const v = o[k];
      if (typeof v === "bigint") o[k] = Number(v);
      else if (v instanceof Date) o[k] = v.toISOString().replace("T", " ").replace(/:00\.000Z$|\.000Z$/, "").replace(/ 00:00$/, "");
    }
    return o;
  });
  // DECIMAL columns arrive as scaled integers (90302.00 -> 9030200): divide by 10^scale.
  for (const f of table.schema.fields) {
    const scale = f.type?.scale;
    if (/^Decimal/i.test(String(f.type)) && scale) {
      const div = 10 ** scale;
      for (let i = 0; i < out.length; i++) {
        const raw = table.getChildAt(table.schema.fields.indexOf(f))?.get(i);
        if (raw == null) { out[i][f.name] = null; continue; }
        out[i][f.name] = decimalToNumber(raw, scale);
      }
    }
  }
  // Dates and timestamps arrive as epoch numbers: show them as text (timestamps in UTC).
  for (const f of table.schema.fields) {
    const t = String(f.type);
    // DuckDB-WASM sends DATE as Date32 and TIMESTAMP as Date64/Timestamp (milliseconds, UTC).
    const isDate = /^Date32/i.test(t);
    const isTs = !isDate && (/^Date64/i.test(t) || /^Timestamp/i.test(t));
    if (isDate || isTs) {
      for (const o of out) if (typeof o[f.name] === "number") {
        const iso = new Date(o[f.name]).toISOString();
        o[f.name] = isDate || iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso.slice(0, 16).replace("T", " ");
      }
    }
  }
  return {rows: out, columns: table.schema.fields.map((f) => f.name)};
}

/**
 * Query editor. Value = the SQL text, updated when the reader presses Run (or Ctrl/⌘+Enter)
 * or picks an example.
 */
export function editor(examples, initial = examples[0]?.sql ?? "") {
  const none = {title: "Choose an example query…", sql: null};
  const pick = Inputs.select([none, ...examples], {format: (d) => d.title});
  const area = html`<textarea class="sql-editor" spellcheck="false" rows="10">${initial}</textarea>`;
  const run = html`<button type="button" class="run-button">▶ Run</button>`;
  const root = html`<div class="sql-console">
    <div class="sql-toolbar">${pick}<span class="hint">Ctrl / ⌘ + Enter runs the query</span>${run}</div>${area}</div>`;
  root.value = initial;
  const fire = () => { root.value = area.value; root.dispatchEvent(new Event("input", {bubbles: true})); };
  run.onclick = fire;
  area.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); fire(); }
    if (e.key === "Tab") { e.preventDefault(); area.setRangeText("  ", area.selectionStart, area.selectionEnd, "end"); }
  });
  pick.addEventListener("input", (e) => {
    e.stopPropagation();
    if (pick.value?.sql) { area.value = pick.value.sql; fire(); }
  });
  root.setQuery = (sql) => { pick.value = none; area.value = sql; fire(); area.scrollIntoView({behavior: "smooth", block: "center"}); };
  return root;
}

/** Result block: status line, CSV button and a table of the first 1,000 rows. */
export function resultView({rows, columns, ms}) {
  const csv = html`<button type="button" class="csv-button">Download CSV</button>`;
  csv.onclick = () => downloadCsv(rows, columns, "query-result");
  const shown = rows.slice(0, 1000);
  return html`<div class="data-table">
    <div class="table-tools"><span>${rows.length.toLocaleString()} rows · ${ms} ms${rows.length > 1000 ? " · showing first 1,000 (CSV has all)" : ""}</span>${csv}</div>
    ${rows.length ? Inputs.table(shown, {columns, layout: "auto", rows: 15}) : html`<p class="hint">The query ran and returned no rows.</p>`}
  </div>`;
}

/** Table list: one card per table with what one row is, every column, and 3 sample rows.
 *  Clicking a table name loads a preview query. Engine-room schemas sit under "Advanced". */
export function schemaBrowser(manifest, ed) {
  const bySchema = new Map();
  for (const t of manifest.tables) (bySchema.get(t.schema) ?? bySchema.set(t.schema, []).get(t.schema)).push(t);
  const card = (t) => {
    const name = `${t.schema}.${t.table}`;
    const link = html`<a href="#" title="Preview this table">${name}</a>`;
    link.onclick = (e) => { e.preventDefault(); ed.setQuery(`select *\nfrom ${name}\nlimit 100;`); };
    const desc = new Map(t.columns.map((c) => [c.name, c.description]));
    return html`<details><summary>${link} <small>${t.rows.toLocaleString()} rows</small>${t.description ? html`<span class="desc"> — ${t.description}</span>` : ""}</summary>
      <table class="cols"><tbody>${t.columns.map((c) => html`<tr><td><code>${c.name}</code></td><td class="type">${c.type.toLowerCase()}</td><td>${desc.get(c.name) ?? ""}</td></tr>`)}</tbody></table>
      ${t.sample?.length ? html`<div class="sample"><b>Sample rows</b><div class="sample-scroll"><table><thead><tr>${t.columns.map((c) => html`<th>${c.name}</th>`)}</tr></thead>
        <tbody>${t.sample.map((r) => html`<tr>${r.map((v) => html`<td>${v == null ? "" : String(v).slice(0, 40)}</td>`)}</tr>`)}</tbody></table></div></div>` : ""}
    </details>`;
  };
  const section = ([schema, tables]) => html`<h3>${schema} <small>${tables.length} tables</small></h3>${tables.map(card)}`;
  const main = [...bySchema].filter(([, ts]) => !ts[0].advanced);
  const adv = [...bySchema].filter(([, ts]) => ts[0].advanced);
  return html`<div class="schema-browser">${main.map(section)}
    ${adv.length ? html`<details class="advanced"><summary><b>Advanced:</b> the engine-room layers (${adv.map(([s]) => s).join(", ")})</summary>${adv.map(section)}</details>` : ""}</div>`;
}

/** Every published table as a card: what one row is, its columns, and 3 sample rows.
 *  Open by default; "Collapse all / Expand all" folds them. Clicking a name puts a preview query in the editor. */
export function tableCards(manifest, ed) {
  const groups = [["game", "Data tables", "one row = one thing; join on columns with the same name"],
                  ["reporting", "Reports", "ready-made answers built on the data tables"]];
  const card = (t) => {
    const link = html`<a href="#sql" title="Put a preview query in the editor">${t.table}</a>`;
    link.onclick = () => ed.setQuery(`select *\nfrom ${t.table}\nlimit 100;`);
    const desc = new Map(t.columns.map((c) => [c.name, c.description]));
    return html`<details class="tcard" open><summary>${link} <small>${t.rows.toLocaleString()} rows · ${t.columns.length} columns</small>${t.description ? html`<div class="desc">${t.description}</div>` : ""}</summary>
      <div class="tcols">${t.columns.map((c) => html`<div title="${desc.get(c.name) ?? ""}"><code>${c.name}</code> <span class="type">${c.type.toLowerCase().replace(/\(.*\)/, "")}</span>${desc.get(c.name) ? html`<span class="cdesc">${desc.get(c.name)}</span>` : ""}</div>`)}</div>
      ${t.sample?.length ? html`<div class="sample"><div class="sample-scroll"><table><thead><tr>${t.columns.map((c) => html`<th>${c.name}</th>`)}</tr></thead>
        <tbody>${t.sample.map((r) => html`<tr>${r.map((v) => html`<td>${v == null ? "" : String(v).slice(0, 40)}</td>`)}</tr>`)}</tbody></table></div></div>` : ""}
    </details>`;
  };
  const toggle = html`<button class="csv-button">Collapse all</button>`;
  const root = html`<div class="schema-browser">${toggle}${groups.map(([schema, title, note]) => {
    const ts = manifest.tables.filter((t) => t.schema === schema);
    return ts.length ? html`<h3>${title} <small>${ts.length} · ${note}</small></h3>${ts.map(card)}` : "";
  })}</div>`;
  toggle.onclick = () => {
    const open = toggle.textContent === "Expand all";
    root.querySelectorAll("details.tcard").forEach((d) => (d.open = open));
    toggle.textContent = open ? "Collapse all" : "Expand all";
  };
  return root;
}
