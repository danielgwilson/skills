#!/usr/bin/env node
// iso-check.mjs: render every iso map on a page, run each map's audit(), and save screenshots to look at.
// Usage: node scripts/iso-check.mjs path/to/page.html [outDir] [--look outline|shaded|quiet]
// --look draws every map on the page in that look, whatever the page asked for, so one page can be checked in each.
// Prints label overlaps, covered plate names, hidden arrows and heads, long arrows, and per-map stats,
// then writes desktop (1440) and phone (390) shots of each map plus phone shots of three walk steps.
// It also loads the page once in a hidden frame and shows it, and reports badges that landed on label text.
// Report-only: it exits 0 whatever it finds. The findings are prompts for a look, not a pass/fail gate.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, resolve, join, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
function loadPlaywright() {
  // this skill's own install first (npm run setup in scripts/), then the page's folder, then anything on the path
  const tries = [join(here, 'package.json'), join(process.cwd(), 'package.json'), process.env.ISO_PLAYWRIGHT_DIR && join(process.env.ISO_PLAYWRIGHT_DIR, 'package.json')].filter(Boolean);
  for (const t of tries) { try { return createRequire(t)('playwright'); } catch {} }
  try { return createRequire(import.meta.url)('playwright'); } catch {}
  console.error('Playwright is not installed for this skill. One-time setup (about a minute):\n  cd ' + here + ' && npm run setup');
  process.exit(2);
}
const { chromium } = loadPlaywright();

const argv = process.argv.slice(2), li = argv.indexOf('--look'), lookArg = li >= 0 ? argv[li + 1] : '';
if (li >= 0) argv.splice(li, 2);
const [input, outArg] = argv;
const LOOKS = ['outline', 'shaded', 'quiet', 'lit', 'lit-dark', 'ink'];
if (li >= 0 && !LOOKS.includes(lookArg)) { console.error(`--look needs one of: ${LOOKS.join(', ')} (got ${lookArg ? '"' + lookArg + '"' : 'nothing'})`); process.exit(2); }
if (!input || input.startsWith('-') || (outArg && outArg.startsWith('-'))) { console.error('usage: node iso-check.mjs page.html [outDir] [--look outline|shaded|quiet]\n  writes shots and report.txt to outDir (default: iso-check-<page> beside the page); report-only, exits 0'); process.exit(input ? 0 : 1); }
const file = resolve(input);
if (!existsSync(file)) { console.error('no such file: ' + file); process.exit(1); }
const out = resolve(outArg || join(dirname(file), 'iso-check-' + basename(file, '.html')));
mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) if (/^map\d+-.*\.png$/.test(f)) rmSync(join(out, f)); // no stale shots from an earlier run
const url = pathToFileURL(file).href;

const lines = [];
const log = (s = '') => { lines.push(s); console.log(s); };

async function open(browser, viewport, dsf) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dsf });
  if (lookArg) await ctx.addInitScript((l) => { window.ISO_LOOK_OVERRIDE = l; }, lookArg);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  await page.waitForFunction(() => {
    const svgs = [...document.querySelectorAll('.iso-wrap svg, svg[data-iso]')];
    return window.IsoMap && svgs.length > 0 && svgs.every(s => s.dataset.iso === 'ready') && window.IsoMap.instances.length >= svgs.length;
  }, null, { timeout: 15000 }).catch(() => errors.push('timed out waiting for every iso map to draw (svg[data-iso="ready"])'));
  await page.waitForTimeout(400);
  return { ctx, page, errors };
}

const shotOf = (page, i) => page.evaluateHandle((i) => {
  const svg = window.IsoMap.instances[i].svg;
  return svg.closest('.iso-stage') || svg.closest('figure') || svg.closest('[data-iso-wrap]') || svg;
}, i);

const browser = await chromium.launch();
try {
  const d = await open(browser, { width: 1440, height: 1000 }, 2);
  const n = await d.page.evaluate(() => window.IsoMap ? window.IsoMap.instances.length : 0);
  log(`iso-check ${file}${lookArg ? '  (look: ' + lookArg + ')' : ''}`);
  log(`maps: ${n}   shots: ${out}`);
  if (d.errors.length) log('page errors:\n  ' + d.errors.join('\n  '));
  let total = 0;
  for (let i = 0; i < n; i++) {
    const r = await d.page.evaluate((i) => {
      const api = window.IsoMap.instances[i];
      const sec = api.svg.closest('section');
      const h = sec && sec.querySelector('h2, h3');
      return { id: api.svg.id || '(no id)', heading: h ? h.textContent.trim().slice(0, 80) : '', ...api.audit() };
    }, i);
    total += r.issues.length;
    log('');
    log(`map ${i + 1}: #${r.id}  ${r.heading}`);
    const s = r.stats;
    log(`  ${s.plates} plates, ${s.objects} objects (${s.objectsWithTip} with tooltips), ${s.arrows} arrows, ${s.steps} steps, ${s.labelChars} label characters, ${s.widthUnits}x${s.heightUnits} px`);
    if (s.kinds) log(`  look ${s.look}; kinds used: ${s.kinds}; arrow crossings: ${s.crossings}; lines through labels: ${s.through}; labels placed automatically: ${s.labelsMoved} of ${s.labels}`);
    if (s.boundaryCrossings) log(`  trust boundary crossings: ${s.boundaryCrossings} (${s.openCrossings} with no gate)`);
    if (s.inferred) log(`  tooltips marked INFERRED: ${s.inferred} (say so in the page too)`);
    if (s.noTip && s.noTip.length) log(`  objects with no tooltip: ${s.noTip.join(', ')}`);
    if (!r.issues.length) log('  no measured problems; still look at the shots');
    const byKind = {};
    for (const it of r.issues) (byKind[it.kind] = byKind[it.kind] || []).push(it.msg);
    for (const k in byKind) { log(`  ${k} (${byKind[k].length})`); byKind[k].forEach(m => log('    - ' + m)); }
    // the walk panel and legend float over the map's corners at 1000px and wider: report what they cover
    const covered = await d.page.evaluate((i) => {
      const api = window.IsoMap.instances[i], stage = api.svg.closest('.iso-stage'); if (!stage) return [];
      const panels = [...stage.querySelectorAll('.walk, .iso-legend')].filter(p => getComputedStyle(p).position === 'absolute').map(p => [p.className, p.getBoundingClientRect()]);
      const hits = [];
      api.svg.querySelectorAll('.objs > .obj:not(.plate), .olab').forEach(o => { const r = o.getBoundingClientRect(); for (const [name, P] of panels) { const ox = Math.max(0, Math.min(r.right, P.right) - Math.max(r.left, P.left)), oy = Math.max(0, Math.min(r.bottom, P.bottom) - Math.max(r.top, P.top)); if (ox * oy > 0.15 * r.width * r.height && ox * oy > 150) hits.push(`${name.split(' ')[0]} panel covers ${o.dataset.id || o.dataset.for || 'a label'}`); } });
      return [...new Set(hits)];
    }, i);
    if (covered.length) { total += covered.length; log(`  panel-covers-map (${covered.length})`); covered.forEach(m => log('    - ' + m + ' (leave that corner of the scene empty, or move the scene)')); }
    const h = await shotOf(d.page, i);
    await h.asElement().screenshot({ path: join(out, `map${i + 1}-desktop.png`) });
  }
  await d.ctx.close();

  // A page is not always drawn in view. An artifact viewer can load a new version in a hidden frame and show it
  // afterwards, and a tab panel or <details> hides its maps until opened. Text measured with no layout is zero
  // wide, so badges and status marks land on the label text. Load the page hidden, show it, and count those.
  if (n) {
    const wrapFile = join(out, 'hidden-load.html');
    writeFileSync(wrapFile, `<!doctype html><meta charset="utf-8"><body style="margin:0"><iframe id="f" src="${url}" style="width:1440px;height:1000px;border:0;display:none"></iframe></body>`);
    const hctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
    if (lookArg) await hctx.addInitScript((l) => { window.ISO_LOOK_OVERRIDE = l; }, lookArg);
    const hp = await hctx.newPage();
    await hp.goto(pathToFileURL(wrapFile).href, { waitUntil: 'load' });
    await hp.waitForTimeout(1500); // long enough for a page that draws without waiting for layout to do so
    const frame = hp.frames().find(f => f !== hp.mainFrame());
    await hp.evaluate(() => { document.getElementById('f').style.display = 'block'; });
    const drew = frame && await frame.waitForFunction(() => {
      const svgs = [...document.querySelectorAll('.iso-wrap svg, svg[data-iso]')];
      return svgs.length > 0 && svgs.every(s => s.dataset.iso === 'ready');
    }, null, { timeout: 15000 }).then(() => true, () => false);
    log('');
    if (!drew) { total++; log('hidden load: the maps did not draw after the page was shown (the page was loaded in a hidden frame, then shown)'); }
    else {
      await hp.waitForTimeout(500);
      const res = await frame.evaluate(() => {
        let labels = 0, bad = 0; const names = [];
        document.querySelectorAll('svg[data-iso="ready"]').forEach(svg => svg.querySelectorAll('.labels .badge').forEach(b => {
          const id = b.dataset.for; if (!id) return;
          const t = svg.querySelector(`.labels text.olab[data-for="${CSS.escape(id)}"]:not(.sub)`); if (!t || !t.textContent.trim()) return;
          labels++;
          const tb = t.getBoundingClientRect(), bb = b.getBoundingClientRect(), cx = bb.left + bb.width / 2;
          if (cx > tb.left + 2 && cx < tb.right - 2 && bb.bottom > tb.top + 2 && bb.top < tb.bottom - 2) { bad++; if (names.length < 4 && !names.includes(t.textContent)) names.push(t.textContent); }
        }));
        return { labels, bad, names };
      });
      if (!res.labels) log('hidden load: drew after the page was shown; no step badges or status marks to measure');
      else if (!res.bad) log(`hidden load: clean. Loaded in a hidden frame and then shown, all ${res.labels} badges and status marks sit beside their labels`);
      else {
        total += 1;
        log(`hidden load: ${res.bad} of ${res.labels} badges and status marks sit ON their label text when the page is loaded hidden and then shown (${res.names.map(s => `"${s}"`).join(', ')}...)`);
        log('  The page drew before it had layout, so every label measured zero wide. Readers hit this when a viewer swaps in a new version of an open page.');
        log('  Fix: copy the current assets/iso-map.js from the skill beside the page; it waits for layout before drawing. Shot: map0-hidden-load.png');
        await hp.screenshot({ path: join(out, 'map0-hidden-load.png') });
      }
    }
    await hctx.close();
    rmSync(wrapFile, { force: true });
  }

  const m = await open(browser, { width: 390, height: 844 }, 3);
  const overflow = await m.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  log('');
  log(`phone 390: page overflow ${overflow > 1 ? overflow + 'px (the page scrolls sideways)' : 'none'}`);
  for (let i = 0; i < n; i++) {
    const info = await m.page.evaluate((i) => {
      const api = window.IsoMap.instances[i], w = api.svg.closest('[data-iso-wrap]') || api.svg.parentElement;
      return { fit: w.classList.contains('iso-fit'), w: Math.round(api.svg.getBoundingClientRect().width), steps: (api.scene.steps || []).length, isStatic: !w.classList.contains('iso-fit') && w.scrollWidth <= w.clientWidth };
    }, i);
    log(`  map ${i + 1}: ${info.fit ? 'fits the width and zooms per step' : `drawn ${info.w}px wide in a sideways scroller`}`);
    const h = await shotOf(m.page, i);
    await h.asElement().screenshot({ path: join(out, `map${i + 1}-phone.png`) });
    if (info.steps) {
      const picks = [...new Set([0, Math.floor(info.steps / 2), info.steps - 1])];
      for (const k of picks) {
        await m.page.evaluate(([i, k]) => window.IsoMap.instances[i].go(k), [i, k]);
        await m.page.waitForTimeout(1300);
        const h2 = await shotOf(m.page, i);
        await h2.asElement().screenshot({ path: join(out, `map${i + 1}-phone-step${k + 1}.png`) });
      }
      await m.page.evaluate((i) => window.IsoMap.instances[i].reset(), i);
    }
  }
  if (m.errors.length) log('phone page errors:\n  ' + m.errors.join('\n  '));
  await m.ctx.close();
  log('');
  log(`${total} measured issue(s). ${total ? 'Fix what is real, then run again.' : 'Clean.'} Either way, open these and look before calling the map done:`);
  for (const f of readdirSync(out).filter(f => /\.png$/.test(f)).sort()) log('  ' + join(out, f));
  log('If the same problems survive three rounds of fixes, simplify the scene (fewer objects, shorter labels, split it in two) instead of nudging.');
  writeFileSync(join(out, 'report.txt'), lines.join('\n') + '\n');
} finally {
  await browser.close();
}
