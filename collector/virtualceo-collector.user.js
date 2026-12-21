// ==UserScript==
// @name         virtualCEO collector
// @namespace    https://github.com/gautamprasadwork/virtualCEO
// @version      0.3.0
// @updateURL    https://raw.githubusercontent.com/gautamprasadwork/virtualCEO/main/collector/virtualceo-collector.user.js
// @downloadURL  https://raw.githubusercontent.com/gautamprasadwork/virtualCEO/main/collector/virtualceo-collector.user.js
// @description  Once a day (after the game's daily close), exports your company's books from Sim Companies and commits them to your GitHub repo.
// @match        https://www.simcompanies.com/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @connect      api.github.com
// @run-at       document-start
// ==/UserScript==

/*
 * What it does
 *   1. Reads your own exports from the game (same files as the csv links in HQ):
 *      ledger, income statement, balance sheet, cash flow, warehouse,
 *      rank/company value history, executives, admin overhead,
 *      plus level / XP / economy phase (from the company info it already reads).
 *      Your building list is NOT requested: the game loads it anyway when you open it,
 *      and the collector keeps a copy of that answer (0 extra requests).
 *   2. Commits them as ONE commit to data/raw/<date>/ in your repo (GitHub Git Data API).
 *
 * Safety
 *   - Read-only towards the game; ~9 GET requests once a day, spaced 1.5-3 s apart.
 *     The building list adds no request: it is a copy of what the game already loaded.
 *   - The GitHub token lives in Tampermonkey storage (not the page), only sent to api.github.com.
 *   - Ledger: first run uploads the full history, later runs only the last 3 days
 *     (the pipeline de-duplicates on transaction id).
 */
(function () {
  'use strict';
  const VERSION = '0.3.0';
  const TZ = 'Europe/Warsaw';
  const READY_HOUR = 5;                       // game closes the day ~02:10 Warsaw; 05:00 is safely after
  const cfg = {
    owner: GM_getValue('owner', 'gautamprasadwork'),
    repo: GM_getValue('repo', 'virtualCEO'),
    branch: GM_getValue('branch', 'main'),
    token: GM_getValue('token', ''),
  };

  // ---------- helpers ----------
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const jitter = () => sleep(1500 + Math.random() * 1500);
  const warsawDate = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
  const warsawHour = () => +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(new Date());

  async function game(path, as = 'text') {
    const r = await fetch(path, { credentials: 'include' });
    if (!r.ok) throw new Error(`${path} -> HTTP ${r.status}`);
    return as === 'json' ? r.json() : r.text();
  }

  function gh(method, path, body) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method,
        url: `https://api.github.com/repos/${cfg.owner}/${cfg.repo}${path}`,
        headers: {
          Authorization: `Bearer ${cfg.token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'Content-Type': 'application/json',
        },
        data: body ? JSON.stringify(body) : undefined,
        onload: (r) => (r.status >= 200 && r.status < 300)
          ? resolve(JSON.parse(r.responseText || '{}'))
          : reject(new Error(`GitHub ${method} ${path} -> ${r.status} ${r.responseText.slice(0, 200)}`)),
        onerror: () => reject(new Error(`GitHub ${method} ${path} network error`)),
      });
    });
  }

  // ---------- passive copy of the game's own building list (no request of ours) ----------
  const W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const isBuildings = (u) => /\/api\/v2\/companies\/me\/buildings\/?(\?|$)/.test(String(u));
  function keepBuildings(list) {
    if (!Array.isArray(list)) return;
    GM_setValue('buildings', { t: Date.now(), list: list.map((b) => ({
      id: b.id, name: b.name, kind: b.kind, category: b.category, size: b.size,
      busy_category: b.busy?.category ?? null, busy_started: b.busy?.started ?? null,
      busy_seconds: b.busy?.duration ?? null, sell_resource: b.busy?.sales_order?.kind ?? null,
      sell_amount: b.busy?.sales_order?.amount ?? null, sell_price: b.busy?.sales_order?.price ?? null,
    })) });
  }
  try {
    const oFetch = W.fetch;
    W.fetch = async function (i) {
      const r = await oFetch.apply(this, arguments);
      try { const u = typeof i === 'string' ? i : i.url; if (r.ok && isBuildings(u)) r.clone().json().then(keepBuildings).catch(() => {}); } catch (e) {}
      return r;
    };
    const oOpen = W.XMLHttpRequest.prototype.open;
    W.XMLHttpRequest.prototype.open = function (m, u) {
      this.addEventListener('load', () => { try { if (this.status === 200 && isBuildings(u)) keepBuildings(JSON.parse(this.responseText)); } catch (e) {} });
      return oOpen.apply(this, arguments);
    };
  } catch (e) { console.log('[virtualCEO] building capture unavailable', e); }

  // ---------- collect ----------
  async function collect(trigger) {
    if (!cfg.token) { status('⚠ set GitHub token (Tampermonkey menu)'); return; }
    status('collecting…');
    const day = warsawDate();
    const files = {};

    const auth = await game('/api/v3/companies/auth-data/', 'json');
    const id = auth.authCompany?.companyId ?? auth.companyId;
    const company = auth.authCompany?.company ?? auth.company;
    const realm = auth.authCompany?.realmId ?? auth.realmId ?? 0;
    if (!id) throw new Error('not logged in');
    await jitter();

    // ledger: full on first run, otherwise the last 3 days (overlap is de-duplicated downstream)
    const ledger = await game(`/csv/account-history/${id}/`);
    const lastTs = GM_getValue('lastLedgerTs', '');
    const lines = ledger.split(/\r?\n/).filter(Boolean);
    const header = lines.shift();
    const since = lastTs ? new Date(Date.parse(lastTs) - 3 * 864e5).toISOString() : '';
    const keep = since ? lines.filter((l) => (l.split(',')[1] || '') >= since) : lines;
    // unique name per run, so a second run on the same day never overwrites the first
    const runId = new Date().toISOString().slice(11, 19).replace(/:/g, '');
    files[`account_history_${runId}.csv`] = [header, ...keep].join('\r\n') + '\r\n';
    const maxTs = lines.map((l) => l.split(',')[1]).sort().pop() || lastTs;
    await jitter();

    for (const [name, path] of [
      ['income_statement.csv', '/csv/income-statement/'],
      ['balance_sheet.csv', '/csv/balance-sheet/'],
      ['cashflow_statement.csv', '/csv/cashflow-statement/'],
      ['warehouse.csv', '/csv/warehouse/'],
    ]) { files[name] = await game(path); await jitter(); }

    files['past_finances.json'] = JSON.stringify(await game('/api/v3/companies/me/past-finances/', 'json'));
    await jitter();

    const ex = await game(`/api/v3/companies/${id}/executives/`, 'json');
    files['executives.json'] = JSON.stringify((ex.executives || []).map((e) => ({
      id: e.id, name: e.name, age: e.age, salary: e.salary, skills: e.skills,
      position: e.currentWorkHistory?.position ?? null,
      start: e.currentWorkHistory?.start?.slice(0, 19) ?? null,
    })));
    await jitter();

    const ao = +(await game('/api/v2/companies/me/administration-overhead/'));
    files['company.json'] = JSON.stringify({
      company_id: id, company, realm_id: realm, collected_at: new Date().toISOString(),
      admin_overhead_base: ao, sales_modifier: auth.authCompany?.salesModifier ?? null,
      production_modifier: auth.authCompany?.productionModifier ?? null,
      eva_rank: auth.authCompany?.evaRank ?? null, level: auth.authCompany?.level ?? null,
      level_name: auth.levelInfo?.levelName ?? null, xp: auth.levelInfo?.experience ?? null,
      xp_to_next_level: auth.levelInfo?.experienceToNextLevel ?? null,
      rank: auth.authCompany?.rank ?? null, rating_code: auth.levelInfo?.ratingCode ?? null,
      economy_state: auth.temporals?.economyState ?? null, max_buildings: auth.levelInfo?.maxBuildings ?? null,
      cash_now: auth.authCompany?.money ?? null, trigger, collector_version: VERSION,
    });

    // building list: the copy the game loaded in this browser, if it is less than 36 h old
    const bl = GM_getValue('buildings', null);
    if (bl && Date.now() - bl.t < 36 * 3600e3) files['buildings.json'] = JSON.stringify(bl.list);

    status('uploading…');
    const sha = await commit(day, files, `data: ${day} (${keep.length} ledger rows, ${trigger})`);
    GM_setValue('lastRunDate', day);
    GM_setValue('lastLedgerTs', maxTs);
    status(`✓ ${day} · ${sha.slice(0, 7)}`);
  }

  // one commit with all files: ref -> base tree -> new tree -> commit -> move ref
  async function commit(day, files, message) {
    const ref = await gh('GET', `/git/ref/heads/${cfg.branch}`);
    const parent = await gh('GET', `/git/commits/${ref.object.sha}`);
    const tree = await gh('POST', '/git/trees', {
      base_tree: parent.tree.sha,
      tree: Object.entries(files).map(([name, content]) => ({
        path: `data/raw/${day}/${name}`, mode: '100644', type: 'blob', content,
      })),
    });
    const c = await gh('POST', '/git/commits', { message, tree: tree.sha, parents: [ref.object.sha] });
    await gh('PATCH', `/git/refs/heads/${cfg.branch}`, { sha: c.sha });
    return c.sha;
  }

  // ---------- UI ----------
  let badge;
  function status(t) { if (badge) badge.textContent = `virtualCEO ${t}`; console.log('[virtualCEO]', t); }
  function ui() {
    badge = document.createElement('button');
    badge.style.cssText = 'position:fixed;left:8px;bottom:64px;z-index:99999;font:12px system-ui;' +
      'padding:4px 8px;border-radius:6px;border:1px solid #9bb;background:#f4fbfb;color:#164;cursor:pointer;opacity:.85';
    badge.title = 'Click to collect now';
    badge.onclick = () => run('manual');
    document.body.appendChild(badge);
    status(`last: ${GM_getValue('lastRunDate', 'never')}`);
  }

  let busy = false;
  async function run(trigger) {
    if (busy) return;
    if (trigger === 'auto' && GM_getValue('lastRunDate', '') === warsawDate()) return; // already done today
    busy = true;
    try { await collect(trigger); } catch (e) { status('✗ ' + e.message); } finally { busy = false; }
  }

  GM_registerMenuCommand('Set GitHub token', () => {
    const t = prompt('Fine-grained token (Contents: read & write on virtualCEO only):', '');
    if (t) { GM_setValue('token', t.trim()); cfg.token = t.trim(); status('token saved'); }
  });
  GM_registerMenuCommand('Collect now', () => run('manual'));
  GM_registerMenuCommand('Reset (next run uploads full ledger)', () => {
    GM_setValue('lastLedgerTs', ''); GM_setValue('lastRunDate', ''); status('reset');
  });

  if (document.body) ui(); else document.addEventListener('DOMContentLoaded', ui);
  // automatic daily run: after 05:00 Warsaw, once per day, short random delay after page load
  if (warsawHour() >= READY_HOUR && GM_getValue('lastRunDate', '') !== warsawDate()) {
    setTimeout(() => run('auto'), 20000 + Math.random() * 40000);
  }
})();
