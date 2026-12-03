#!/usr/bin/env node
// Isometric engine test bench.
//   node bench/run.mjs [--out <dir>] [--engine <iso-map.js>] [--css <iso.css>]
//        [--looks outline,shaded,quiet] [--only id,id] [--compare <previous out dir>] [--jobs 3]
// With no --engine or --css it tests the skill's own assets/iso-map.js and assets/iso.css; --out defaults to bench/out/run.
// Renders every scenario in bench/scenes/*.js in every look at 1280 px (device scale 2) and 390 px,
// records page errors, console warnings, audit issues, frame size and render time, and writes:
//   <out>/report.json, <out>/index.html (gallery), <out>/contact-<look>.png (labelled contact sheet per look),
//   <out>/png/<id>__<look>__<width>.png, and with --compare also <out>/diff/*.png and diff-contact-<look>.png.
// Exit code 1 if any scenario throws a page error (or fails to render), 2 on bad usage.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, copyFileSync, rmSync } from 'node:fs';
import { dirname, resolve, join, basename, relative } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
const SKILL_SCRIPTS = join(here, '../scripts/'); // Playwright is installed there by `npm run setup`
const rel = (p) => relative(here, p); // paths in reports are relative to the bench folder
function loadPlaywright() {
  const tries = [process.env.ISO_PLAYWRIGHT_DIR && join(process.env.ISO_PLAYWRIGHT_DIR, 'package.json'), join(SKILL_SCRIPTS, 'package.json'), join(here, 'package.json'), join(process.cwd(), 'package.json')].filter(Boolean);
  for (const t of tries) { try { return createRequire(t)('playwright'); } catch {} }
  console.error('Playwright not found. Set ISO_PLAYWRIGHT_DIR to a folder with node_modules/playwright.'); process.exit(2);
}
const { chromium } = loadPlaywright();

// ---- args
const args = {};
{
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) { console.error('unexpected argument ' + a[i]); process.exit(2); }
    args[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : 'true';
  }
}
const USAGE = 'usage: node bench/run.mjs [--out <dir>] [--engine <iso-map.js>] [--css <iso.css>] [--looks outline,shaded,quiet] [--only id,id] [--compare <previous out dir>] [--jobs 3]';
if (args.help) { console.log(USAGE); process.exit(0); }
const engine = resolve(args.engine || join(here, '../assets/iso-map.js')), css = resolve(args.css || join(here, '../assets/iso.css')), out = resolve(args.out || join(here, 'out/run'));
for (const f of [engine, css]) if (!existsSync(f)) { console.error('no such file: ' + f); process.exit(2); }
const LOOKS = (args.looks || 'outline,shaded,quiet').split(',').map(s => s.trim()).filter(Boolean);
const ONLY = args.only ? args.only.split(',').map(s => s.trim()) : null;
const JOBS = Math.max(1, +(args.jobs || 3));
const WIDTHS = [1280, 390];
const prevDir = args.compare ? resolve(args.compare) : null;
if (prevDir && !existsSync(join(prevDir, 'report.json'))) { console.error('no report.json in ' + prevDir); process.exit(2); }

// ---- scenario files and harness
const sceneDir = join(here, 'scenes');
const sceneFiles = readdirSync(sceneDir).filter(f => f.endsWith('.js')).sort();
for (const d of ['png', 'diff', 'engine', 'scenes']) mkdirSync(join(out, d), { recursive: true });
for (const f of readdirSync(join(out, 'png'))) rmSync(join(out, 'png', f));
for (const f of readdirSync(join(out, 'diff'))) rmSync(join(out, 'diff', f));
copyFileSync(engine, join(out, 'engine', 'iso-map.js'));        // keep the exact engine that produced this run
copyFileSync(css, join(out, 'engine', 'iso.css'));
const propsFile = join(dirname(engine), 'props.js'), hasProps = existsSync(propsFile); // the props add-on, when it sits beside the engine
if (hasProps) copyFileSync(propsFile, join(out, 'engine', 'props.js'));
for (const f of sceneFiles) copyFileSync(join(sceneDir, f), join(out, 'scenes', f));
const sha = (p) => createHash('sha1').update(readFileSync(p)).digest('hex').slice(0, 10);

const harness = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Schibsted+Grotesk:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="engine/iso.css">
<style>:root{--font-sans:'Schibsted Grotesk',system-ui,sans-serif;--font-mono:'JetBrains Mono',ui-monospace,monospace;--ink:#18212A;--ink-2:#45525F;--ink-3:#637180;--paper:#fff;--accent:#D11F45}
body{margin:0;background:#fff;color:#18212A;font-family:var(--font-sans)} main{padding:0 16px}</style></head>
<body><main><div class="iso-stage" id="stage"><div class="iso-wrap" data-iso-wrap tabindex="0"><svg id="iso" role="img" aria-label="bench scenario"></svg><div class="iso-tip" id="iso-tip" hidden></div></div></div></main>
<script src="engine/iso-map.js"></script>${hasProps ? '\n<script src="engine/props.js"></script>' : ''}
${sceneFiles.map(f => `<script src="scenes/${f}"></script>`).join('\n')}
</body></html>`;
writeFileSync(join(out, '_harness.html'), harness);
const harnessUrl = pathToFileURL(join(out, '_harness.html')).href;

// ---- in-page render
async function renderOne(page, id, look) {
  return page.evaluate(async ({ id, look }) => {
    const res = { error: null, issues: [], stats: null, renderMs: null, fontsOk: null, frame: null };
    const entry = (window.BENCH || []).find(b => b.id === id);
    if (!entry) { res.error = 'no scenario ' + id; return res; }
    try {
      const faces = ['400 14px "Schibsted Grotesk"', '500 14px "Schibsted Grotesk"', '600 14px "Schibsted Grotesk"', '700 14px "Schibsted Grotesk"', '800 14px "Schibsted Grotesk"', '400 12px "JetBrains Mono"', '500 12px "JetBrains Mono"', '700 12px "JetBrains Mono"'];
      await Promise.race([Promise.all(faces.map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 6000))]);
      await document.fonts.ready;
      res.fontsOk = faces.every(f => document.fonts.check(f));
      const svg = document.getElementById('iso');
      const opts = Object.assign({}, entry.opts || {}, { look, tipEl: document.getElementById('iso-tip') });
      const t0 = performance.now();
      const api = await window.IsoMap.render(svg, entry.scene(), opts);
      res.renderMs = Math.round(performance.now() - t0);
      await new Promise(r => setTimeout(r, 250));
      const a = api.audit();
      res.issues = (a.issues || []).map(i => ({ kind: i.kind, msg: String(i.msg || '') }));
      res.stats = a.stats || null;
      const r = svg.getBoundingClientRect(), s = document.getElementById('stage').getBoundingClientRect();
      res.frame = { svgW: Math.round(r.width), svgH: Math.round(r.height), viewBox: svg.getAttribute('viewBox'), stageW: Math.round(s.width), stageH: Math.round(s.height), objects: svg.querySelectorAll('*').length };
    } catch (e) { res.error = String(e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e); }
    return res;
  }, { id, look });
}

const browser = await chromium.launch();
const ctxs = {};
for (const w of WIDTHS) ctxs[w] = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: w === 1280 ? 2 : 2 });

// scenario list (ids and metadata, read from a throwaway page)
const meta = await (async () => {
  const p = await ctxs[1280].newPage();
  await p.goto(harnessUrl, { waitUntil: 'domcontentloaded' });
  const m = await p.evaluate(() => (window.BENCH || []).map(b => ({ id: b.id, title: b.title, stresses: b.stresses })));
  await p.close();
  return m;
})();
const scenarios = ONLY ? meta.filter(m => ONLY.includes(m.id)) : meta;
if (ONLY) for (const o of ONLY) if (!meta.find(m => m.id === o)) console.error('warning: no scenario with id ' + o);
if (!scenarios.length) { console.error('no scenarios to run'); await browser.close(); process.exit(2); }

const tasks = [];
for (const s of scenarios) for (const look of LOOKS) for (const width of WIDTHS) tasks.push({ s, look, width });
const results = [];
let pageErrorCount = 0;

async function runTask({ s, look, width }) {
  const page = await ctxs[width].newPage();
  const errors = [], warnings = [];
  page.on('pageerror', e => errors.push(String(e).split('\n')[0]));
  page.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') warnings.push(m.type() + ': ' + m.text().slice(0, 200)); });
  await page.goto(harnessUrl, { waitUntil: 'domcontentloaded' });
  const r = await renderOne(page, s.id, look);
  if (r.error) errors.push('render: ' + r.error);
  const png = `png/${s.id}__${look}__${width}.png`;
  try { await (await page.$('#stage')).screenshot({ path: join(out, png) }); } catch (e) { errors.push('screenshot: ' + e.message.split('\n')[0]); }
  await page.close();
  const counts = {};
  for (const i of r.issues) counts[i.kind] = (counts[i.kind] || 0) + 1;
  // fonts that fail to load show up as console errors; keep them as warnings, they are not engine faults
  results.push({ id: s.id, title: s.title, stresses: s.stresses, look, width, png, errors, warnings, issues: r.issues, issueCounts: counts, issueTotal: r.issues.length,
    stats: r.stats, frame: r.frame, renderMs: r.renderMs, fontsOk: r.fontsOk });
  if (errors.length) pageErrorCount++;
}
{
  let next = 0;
  await Promise.all(Array.from({ length: JOBS }, async () => { while (next < tasks.length) await runTask(tasks[next++]); }));
}
const order = (a, b) => scenarios.findIndex(s => s.id === a.id) - scenarios.findIndex(s => s.id === b.id) || LOOKS.indexOf(a.look) - LOOKS.indexOf(b.look) || b.width - a.width;
results.sort(order);

// ---- compare
const cmpPage = await browser.newPage();
await cmpPage.goto('about:blank');
async function diffPng(bufA, bufB) {
  return cmpPage.evaluate(async ({ a, b }) => {
    const load = async (b64) => { const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); return createImageBitmap(new Blob([bin], { type: 'image/png' })); };
    const [A, B] = await Promise.all([load(a), load(b)]);
    const W = Math.max(A.width, B.width), H = Math.max(A.height, B.height);
    const draw = (img) => { const c = new OffscreenCanvas(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(img, 0, 0); return x.getImageData(0, 0, W, H); };
    const da = draw(A), db = draw(B), oc = new OffscreenCanvas(W, H), ox = oc.getContext('2d'), od = ox.createImageData(W, H);
    let n = 0;
    for (let i = 0; i < da.data.length; i += 4) {
      const d = Math.max(Math.abs(da.data[i] - db.data[i]), Math.abs(da.data[i + 1] - db.data[i + 1]), Math.abs(da.data[i + 2] - db.data[i + 2]));
      const g = 255 - Math.round((255 - (db.data[i] + db.data[i + 1] + db.data[i + 2]) / 3) * 0.22); // current frame as a faint ghost
      if (d > 12) { n++; od.data[i] = 220; od.data[i + 1] = 30; od.data[i + 2] = 60; od.data[i + 3] = 255; }
      else { od.data[i] = od.data[i + 1] = od.data[i + 2] = g; od.data[i + 3] = 255; }
    }
    ox.putImageData(od, 0, 0);
    const blob = await oc.convertToBlob({ type: 'image/png' });
    const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return { px: n, total: W * H, sizeChanged: A.width !== B.width || A.height !== B.height, png: btoa(s) };
  }, { a: bufA.toString('base64'), b: bufB.toString('base64') });
}
const compareRows = [];
if (prevDir) {
  const prev = JSON.parse(readFileSync(join(prevDir, 'report.json'), 'utf8'));
  const key = (r) => `${r.id}|${r.look}|${r.width}`;
  const pm = new Map(prev.results.map(r => [key(r), r]));
  for (const r of results) {
    const p = pm.get(key(r));
    if (!p) { r.diff = { isNew: true }; continue; }
    const prevPng = join(prevDir, p.png);
    const d = { prevIssues: p.issueTotal, issueDelta: r.issueTotal - p.issueTotal, kindDelta: {}, prevErrors: p.errors.length };
    const kinds = new Set([...Object.keys(p.issueCounts || {}), ...Object.keys(r.issueCounts)]);
    for (const k of kinds) { const dv = (r.issueCounts[k] || 0) - ((p.issueCounts || {})[k] || 0); if (dv) d.kindDelta[k] = dv; }
    if (existsSync(prevPng) && existsSync(join(out, r.png))) {
      const x = await diffPng(readFileSync(prevPng), readFileSync(join(out, r.png)));
      d.px = x.px; d.total = x.total; d.pct = +(100 * x.px / x.total).toFixed(3); d.sizeChanged = x.sizeChanged;
      if (x.px > 0) { d.png = `diff/${r.id}__${r.look}__${r.width}.png`; writeFileSync(join(out, d.png), Buffer.from(x.png, 'base64')); }
    }
    r.diff = d;
  }
  const seen = new Set(results.map(key));
  const gone = prev.results.filter(p => !seen.has(key(p)) && (!ONLY || ONLY.includes(p.id)) && LOOKS.includes(p.look)).map(p => p.id + '/' + p.look + '/' + p.width);
  if (gone.length) console.log('in previous run, missing now: ' + [...new Set(gone)].join(', '));
}

// ---- report.json
const report = { generated: new Date().toISOString(), engine: { path: rel(engine), sha1: sha(engine) }, css: { path: rel(css), sha1: sha(css) }, compare: prevDir && rel(prevDir), looks: LOOKS, widths: WIDTHS,
  fontsOk: results.every(r => r.fontsOk), pageErrors: pageErrorCount, results };
writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 1));

// ---- html helpers
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const kindsStr = (c) => Object.entries(c).map(([k, v]) => `${k}${v > 1 ? ' ×' + v : ''}`).join(', ');
const fmtPx = (n) => n.toLocaleString('en-US');
const css0 = `:root{--ink:#18212A;--mute:#637180;--line:#D9DEE4;--bad:#D11F45;--warn:#B7791F;--ok:#2E7D5B;--chg:#E8A11A}
*{box-sizing:border-box} body{margin:0;background:#fff;color:var(--ink);font:14px/1.45 'Schibsted Grotesk',system-ui,sans-serif}
.mono{font-family:'JetBrains Mono',ui-monospace,monospace}`;

// ---- contact sheets (one PNG per look; labels live in the tile, so the PNG stands alone)
const COLS = 3, TW = 560, TH = 360;
async function contact(look, mode) {
  const rs = results.filter(r => r.look === look && r.width === 1280 && (mode === 'diff' ? r.diff && r.diff.png : true));
  if (!rs.length) return null;
  const tiles = rs.map(r => {
    const src = mode === 'diff' ? r.diff.png : r.png;
    const bad = r.errors.length ? 'ERR' : r.issueTotal;
    const col = r.errors.length ? 'var(--bad)' : r.issueTotal ? 'var(--warn)' : 'var(--ok)';
    let extra = '';
    if (r.diff && !r.diff.isNew) {
      if (r.diff.px) extra += ` · <b style="color:var(--chg)">Δ ${fmtPx(r.diff.px)} px (${r.diff.pct}%)</b>`;
      else extra += ' · <span style="color:var(--mute)">unchanged</span>';
      if (r.diff.issueDelta) extra += ` · issues ${r.diff.issueDelta > 0 ? '+' : ''}${r.diff.issueDelta}`;
    } else if (r.diff && r.diff.isNew) extra += ' · new';
    const border = r.diff && r.diff.px ? 'var(--chg)' : 'var(--line)';
    return `<div class="t" style="border-color:${border}"><div class="im"><img src="${src}"></div><div class="cap"><b class="mono">${esc(r.id)}</b> <span style="color:${col}" class="mono">${bad} issue${bad === 1 ? '' : 's'}</span>${extra}</div></div>`;
  }).join('');
  const html = `<!doctype html><meta charset="utf-8"><style>${css0}
body{padding:14px;width:${COLS * (TW + 14) + 14}px} h1{font:600 15px 'JetBrains Mono',monospace;margin:0 0 10px}
.g{display:grid;grid-template-columns:repeat(${COLS},${TW}px);gap:14px}.t{border:2px solid var(--line)}
.im{height:${TH}px;display:flex;align-items:center;justify-content:center;background:#F5F7F9}.im img{max-width:100%;max-height:100%;display:block}
.cap{padding:6px 8px;font-size:13px;border-top:1px solid var(--line)}</style>
<h1>${esc(look)} · ${mode === 'diff' ? 'changed pixels vs ' + esc(basename(prevDir)) : 'engine ' + report.engine.sha1} · ${rs.length} scenarios</h1><div class="g">${tiles}</div>`;
  const f = join(out, `_contact-${look}-${mode}.html`);
  writeFileSync(f, html);
  const p = await ctxs[1280].newPage();
  await p.setViewportSize({ width: COLS * (TW + 14) + 14, height: 800 });
  await p.goto(pathToFileURL(f).href);
  await p.waitForLoadState('load');
  await p.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => {}))));
  const name = mode === 'diff' ? `diff-contact-${look}.png` : `contact-${look}.png`;
  await p.screenshot({ path: join(out, name), fullPage: true });
  await p.close();
  rmSync(f);
  return name;
}
const sheets = [];
for (const look of LOOKS) { const a = await contact(look, 'sheet'); if (a) sheets.push(a); if (prevDir) { const b = await contact(look, 'diff'); if (b) sheets.push(b); } }

// ---- index.html gallery
function issueList(r) {
  if (r.errors.length) return `<ul class="iss err">${r.errors.map(e => `<li>PAGE ERROR ${esc(e)}</li>`).join('')}</ul>`;
  if (!r.issues.length) return '<p class="ok mono">audit clean</p>';
  return `<ul class="iss">${r.issues.map(i => `<li><b class="mono">${esc(i.kind)}</b> ${esc(i.msg)}</li>`).join('')}</ul>`;
}
const body = scenarios.map(s => {
  const looksHtml = LOOKS.map(look => {
    const d = results.find(r => r.id === s.id && r.look === look && r.width === 1280), m = results.find(r => r.id === s.id && r.look === look && r.width === 390);
    if (!d) return '';
    const cd = d.diff && !d.diff.isNew ? `<p class="mono chg">${d.diff.px ? `Δ ${fmtPx(d.diff.px)} px at 1280 (${d.diff.pct}%)` : 'unchanged at 1280'}${m && m.diff && m.diff.px ? ` · Δ ${fmtPx(m.diff.px)} px at 390` : ''}${d.diff.issueDelta ? ` · issues ${d.diff.issueDelta > 0 ? '+' : ''}${d.diff.issueDelta} (${esc(kindsStr(Object.fromEntries(Object.entries(d.diff.kindDelta).map(([k, v]) => [k, v]))))})` : ''}</p>${d.diff.png ? `<details><summary>diff image</summary><img class="full" src="${d.diff.png}"></details>` : ''}` : '';
    return `<div class="look"><h3 class="mono">${esc(look)} <span class="${d.issueTotal || d.errors.length ? 'n bad' : 'n'}">${d.errors.length ? 'ERROR' : d.issueTotal + ' issues'}</span> <small>${d.renderMs} ms · frame ${d.frame ? d.frame.svgW + '×' + d.frame.svgH : '?'}${d.warnings.length ? ' · ' + d.warnings.length + ' console warnings' : ''}</small></h3>
      <div class="shots"><a href="${d.png}"><img class="desk" src="${d.png}" loading="lazy"></a>${m ? `<a href="${m.png}"><img class="phone" src="${m.png}" loading="lazy"></a>` : ''}</div>${cd}${issueList(d)}${m && m.issueTotal !== d.issueTotal ? `<p class="mono mute">at 390 px: ${m.issueTotal} issues (${esc(kindsStr(m.issueCounts))})</p>` : ''}
      ${d.warnings.length ? `<details><summary>console warnings</summary><pre>${esc([...new Set(d.warnings)].join('\n'))}</pre></details>` : ''}</div>`;
  }).join('');
  return `<section id="${esc(s.id)}"><h2><span class="mono">${esc(s.id)}</span> ${esc(s.title)}</h2><p class="mute">${esc(s.stresses)}</p>${looksHtml}</section>`;
}).join('\n');
const nav = scenarios.map(s => `<a class="mono" href="#${esc(s.id)}">${esc(s.id)}</a>`).join(' ');
writeFileSync(join(out, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Iso bench ${esc(basename(out))}</title>
<style>${css0}
main{max-width:1500px;margin:0 auto;padding:24px 16px 80px} h1{font-size:22px;margin:0 0 4px} h2{font-size:18px;margin:36px 0 2px;padding-top:14px;border-top:2px solid var(--ink)}
h3{font-size:13px;margin:18px 0 6px} h3 small{color:var(--mute);font-weight:400} .n{color:var(--ok)} .n.bad{color:var(--warn)} .mute{color:var(--mute)} .chg{color:#9A6400}
.shots{display:flex;gap:16px;align-items:flex-start} .desk{width:880px;max-width:100%;border:1px solid var(--line)} .phone{width:195px;border:1px solid var(--line)}
.full{max-width:100%;border:1px solid var(--line)} .iss{margin:6px 0;padding-left:18px;font-size:13px} .iss.err{color:var(--bad)} .ok{color:var(--ok);font-size:12px;margin:4px 0}
nav{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;margin:12px 0} nav a{color:var(--ink)} pre{font-size:12px;white-space:pre-wrap}
.sheets a{margin-right:14px}</style>
<main><h1>Iso engine bench</h1>
<p class="mono mute">engine ${esc(rel(engine))} (${report.engine.sha1}) · css ${report.css.sha1} · ${scenarios.length} scenarios × ${LOOKS.join(', ')} · ${report.generated}${prevDir ? ' · compared with ' + esc(rel(prevDir)) : ''}${report.fontsOk ? '' : ' · <b style="color:var(--bad)">web fonts did not load; label measurements may differ from other runs</b>'}</p>
<p class="sheets mono">contact sheets: ${sheets.map(s => `<a href="${s}">${s}</a>`).join('')}</p><nav>${nav}</nav>${body}</main></html>`);

// ---- console summary
console.log(`engine ${rel(engine)} (${report.engine.sha1})   out ${rel(out)}`);
console.log(`${scenarios.length} scenarios × ${LOOKS.length} looks × ${WIDTHS.length} widths = ${results.length} renders, ${pageErrorCount} with page errors${report.fontsOk ? '' : '   WARNING: web fonts did not load'}`);
const pad = (s, n) => String(s).padEnd(n);
console.log('\n' + pad('scenario', 20) + pad('look', 9) + pad('issues', 8) + pad('ms', 6) + 'kinds');
for (const r of results.filter(r => r.width === 1280)) console.log(pad(r.id, 20) + pad(r.look, 9) + pad(r.errors.length ? 'ERR' : r.issueTotal, 8) + pad(r.renderMs, 6) + (r.errors.length ? r.errors[0].slice(0, 100) : kindsStr(r.issueCounts)));
if (prevDir) {
  console.log('\nCOMPARE vs ' + prevDir + '   (Δpx = pixels differing from the previous run; threshold 12/255 per channel)');
  console.log(pad('scenario', 20) + pad('look', 9) + pad('Δpx 1280', 20) + pad('Δpx 390', 10) + pad('issues', 12) + 'kind changes');
  let changed = 0, same = 0;
  for (const r of results.filter(r => r.width === 1280)) {
    const m = results.find(x => x.id === r.id && x.look === r.look && x.width === 390), d = r.diff;
    if (!d || d.isNew) { console.log(pad(r.id, 20) + pad(r.look, 9) + 'new'); continue; }
    const dm = m && m.diff && !m.diff.isNew ? m.diff : null;
    const ch = d.px > 0 || (dm && dm.px > 0) || d.issueDelta;
    ch ? changed++ : same++;
    console.log(pad(r.id, 20) + pad(r.look, 9) + pad(d.px ? fmtPx(d.px) + ' (' + d.pct + '%)' : '0', 14) + pad(dm ? fmtPx(dm.px) : '-', 12) + pad(`${d.prevIssues} -> ${r.issueTotal}${d.issueDelta ? ' (' + (d.issueDelta > 0 ? '+' : '') + d.issueDelta + ')' : ''}`, 12) + Object.entries(d.kindDelta).map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v}`).join(', '));
  }
  console.log(`\n${changed} scenario/look pairs changed, ${same} identical`);
}
console.log('\nopen ' + join(out, 'index.html'));
if (sheets.length) console.log('contact sheets: ' + sheets.join(', '));
if (pageErrorCount) { console.log(`\nFAIL: ${pageErrorCount} render(s) with page errors`); for (const r of results.filter(r => r.errors.length)) console.log(`  ${r.id}/${r.look}/${r.width}: ${r.errors[0].slice(0, 160)}`); }
await browser.close();
process.exit(pageErrorCount ? 1 : 0);
