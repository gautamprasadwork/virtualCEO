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
    onProgress(++done, manifest.tables.length);
  }));
  return db;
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

/** Table list with column names, types and descriptions. Clicking a table name loads a preview query. */
export function schemaBrowser(manifest, ed) {
  const bySchema = new Map();
  for (const t of manifest.tables) (bySchema.get(t.schema) ?? bySchema.set(t.schema, []).get(t.schema)).push(t);
  return html`<div class="schema-browser">${[...bySchema].map(([schema, tables]) => html`
    <h3>${schema} <small>${tables.length} tables</small></h3>
    ${tables.map((t) => {
      const name = `${t.schema}.${t.table}`;
      const link = html`<a href="#" title="Preview this table">${name}</a>`;
      link.onclick = (e) => { e.preventDefault(); ed.setQuery(`select *\nfrom ${name}\nlimit 100;`); };
      return html`<details><summary>${link} <small>${t.rows.toLocaleString()} rows</small>${t.description ? html`<span class="desc"> — ${t.description}</span>` : ""}</summary>
        <table class="cols"><tbody>${t.columns.map((c) => html`<tr><td><code>${c.name}</code></td><td class="type">${c.type.toLowerCase()}</td><td>${c.description}</td></tr>`)}</tbody></table>
      </details>`;
    })}`)}</div>`;
}
