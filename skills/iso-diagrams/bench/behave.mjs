#!/usr/bin/env node
// Behaviour checks for the engine: things a picture of one frame cannot show.
// The render bench (run.mjs) compares pixels of the first frame. On 2026-11-18 a change passed it with the walk
// highlight dead on every line that changes level, and with every example's frame grown, because neither shows
// in a still of a map with no step lit. This file drives the example pages the way a reader does.
//
//   node bench/behave.mjs                      the skill's own examples and engine
//   node bench/behave.mjs --against <dir>      also compare each example's frame with another copy of the skill
//                                              (a checkout of the released version); a frame that grew or shrank fails
//
// Exit code 1 if any check fails. Needs Playwright (cd scripts && npm run setup, or ISO_PLAYWRIGHT_DIR).
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url)), skill = resolve(here, '..');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const against = arg('--against') ? resolve(arg('--against')) : null;
const pwDir = process.env.ISO_PLAYWRIGHT_DIR || join(skill, 'scripts');
let chromium;
try { ({ chromium } = createRequire(join(pwDir, 'x.js'))('playwright')); }
catch (e) { console.error('Playwright not found. Run: cd scripts && npm run setup (or set ISO_PLAYWRIGHT_DIR).'); process.exit(2); }

const results = [];
const check = (name, pass, detail = '') => results.push({ name, pass: !!pass, detail });
const browser = await chromium.launch();
async function open(file, width = 1280) {
  const page = await browser.newPage({ viewport: { width, height: 900 } }), errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(pathToFileURL(file).href);
  await page.waitForFunction(() => window.IsoMap && IsoMap.instances && IsoMap.instances.length > 0 && document.querySelector('svg[data-iso="ready"]'));
  return { page, errors };
}
const ex = (root, name) => join(root, 'examples', name + '.html');

// 1. Every line a walk step follows is lit on that step and marked visited on the next, in every example and the template.
//    And no name chip sits on its own line's arrowhead. Two are known and left: in data-freshness three lines crowd into
//    one store, and moving either chip off its arrowhead puts it on the plate's name.
const KNOWN_ON_TIP = { 'examples/data-freshness.html': ['pay>store', 'crm>store'] };
const pages = ['agent-guardrails', 'build-loop', 'data-freshness', 'funnel', 'incident', 'ownership', 'who-decides', 'platform-stack', 'supply-chain'].map(n => ex(skill, n)).concat(join(skill, 'templates', 'iso-page.html'));
for (const file of pages) {
  if (!existsSync(file)) continue;
  const { page, errors } = await open(file), name = file.split('/').slice(-2).join('/');
  const r = await page.evaluate(() => {
    const api = IsoMap.instances[0], bad = [], drawn = (key) => { const [f, t] = key.split('>'); return [...api.svg.querySelectorAll(`.arrow[data-from="${f}"][data-to="${t}"]`)].filter(e => e.querySelector('path, polyline')); };
    let followed = 0;
    api.scene.steps.forEach((s, i) => {
      api.go(i);
      for (const key of s.go || []) { followed++; const els = drawn(key); if (!els.length) bad.push(`step ${i + 1}: ${key} is not drawn`); else if (!els.every(e => e.classList.contains('hot') && Number(getComputedStyle(e).opacity) > 0.9)) bad.push(`step ${i + 1}: ${key} is not lit`); }
      if (i > 0) for (const key of api.scene.steps[i - 1].go || []) { if ((s.go || []).includes(key)) continue; const els = drawn(key); if (els.length && !els.every(e => e.classList.contains('visited'))) bad.push(`step ${i + 1}: ${key} is not marked visited`); }
    });
    api.reset();
    const onTip = []; // name chips that sit on their own line's arrowhead
    for (const chip of api.svg.querySelectorAll('.alab-bg[data-from]')) { const g = [...api.svg.querySelectorAll(`.arrow[data-from="${chip.dataset.from}"][data-to="${chip.dataset.to}"]`)].map(e => e.querySelector('polygon')).filter(Boolean).pop(); if (!g) continue;
      const tip = g.getAttribute('points').split(' ')[0].split(',').map(Number), b = chip.getBBox(); if (tip[0] > b.x - 2 && tip[0] < b.x + b.width + 2 && tip[1] > b.y - 2 && tip[1] < b.y + b.height + 2) onTip.push(chip.dataset.from + '>' + chip.dataset.to); }
    return { bad, followed, onTip, worlds: api.svg.querySelectorAll('g.world').length };
  });
  check(`${name}: the walk lights and then marks every line it follows (${r.followed})`, r.followed > 0 && r.bad.length === 0, r.followed ? r.bad.slice(0, 4).join('; ') : 'no step follows a line, so nothing was checked');
  const left = r.onTip.filter(k => !(KNOWN_ON_TIP[name] || []).includes(k));
  check(`${name}: no name chip sits on its own line's arrowhead`, left.length === 0, left.join(', '));
  check(`${name}: no page errors`, errors.length === 0, errors.join(' | '));
  await page.close();
}

// 2. A line drawn piece by piece: focus lights all of it, and the phone zoom frames the lit things only.
{
  const { page } = await open(ex(skill, 'platform-stack'));
  const r = await page.evaluate(() => { const api = IsoMap.instances[0]; api.focus(['app']); return [...api.svg.querySelectorAll('.seg[data-from="app"]')].map(e => e.classList.contains('hot')); });
  check('platform-stack: focus on an object lights every piece of its line', r.length > 1 && r.every(Boolean), JSON.stringify(r));
  await page.close();
  const phone = await open(ex(skill, 'platform-stack'), 390);
  const z = await phone.page.evaluate(async () => {
    const api = IsoMap.instances[0], si = api.scene.steps.findIndex(s => (s.go || []).length); api.go(si); await new Promise(r => setTimeout(r, 900));
    const vb = api.svg.getAttribute('viewBox').split(/\s+/).map(Number), boxes = [...api.svg.querySelectorAll('.obj.hot:not(.plate), .seg.hot, .olab.hot, .alab.hot')].map(e => e.getBBox());
    const x0 = Math.min(...boxes.map(b => b.x)), y0 = Math.min(...boxes.map(b => b.y)), x1 = Math.max(...boxes.map(b => b.x + b.width)), y1 = Math.max(...boxes.map(b => b.y + b.height));
    return { vb: vb.map(Math.round), lit: [x0, y0, x1 - x0, y1 - y0].map(Math.round) };
  });
  check('platform-stack at 390 px: the zoom frames the lit things', z.vb[2] < z.lit[2] + 120 && z.vb[3] < z.lit[3] + 160, JSON.stringify(z));
  await phone.page.close();
}

// 3. Look switches: one world group afterwards, the step kept, no findings; and a switch on a hidden map waits until it is shown.
{
  const { page, errors } = await open(ex(skill, 'platform-stack'));
  const r = await page.evaluate(async () => {
    let api = IsoMap.instances[0]; api.go(2);
    for (const k of ['outline', 'quiet', 'shaded', 'outline', 'shaded']) api.setLook(k);
    const a = { worlds: api.svg.querySelectorAll('g.world').length, look: api.look, step: api.step(), issues: api.audit().issues.map(i => i.kind) };
    api.reset();
    const wrap = api.svg.closest('.iso-wrap') || api.svg.parentNode, n0 = api.svg.querySelector('g.world').children.length;
    wrap.style.display = 'none'; api.setLook('outline'); api.setLook('quiet'); const whileHidden = api.look;
    wrap.style.display = ''; await new Promise(res => setTimeout(res, 800)); api = IsoMap.instances[0];
    return { a, hidden: { whileHidden, after: api.look, issues: api.audit().issues.map(i => i.kind), n0, n1: api.svg.querySelector('g.world').children.length } };
  });
  check('five look switches: one world group, the step kept, no findings', r.a.worlds === 1 && r.a.look === 'shaded' && r.a.step === 2 && r.a.issues.length === 0, JSON.stringify(r.a));
  check('a look switch on a hidden map waits, then draws in the right order', r.hidden.whileHidden === 'shaded' && r.hidden.after === 'quiet' && r.hidden.issues.length === 0 && r.hidden.n0 === r.hidden.n1, JSON.stringify(r.hidden));
  check('look switches: no page errors', errors.length === 0, errors.join(' | '));
  await page.close();
}

// 4. Small scenes drawn on a blank page: heights the engine chooses, lines kept on top, and what the check reports.
{
  const dir = mkdtempSync(join(tmpdir(), 'iso-behave-')), file = join(dir, 'blank.html');
  writeFileSync(file, `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="${pathToFileURL(join(skill, 'assets', 'iso.css')).href}"><div class="iso-wrap"><svg id="m"></svg></div><script src="${pathToFileURL(join(skill, 'assets', 'iso-map.js')).href}"></script>`);
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
  await page.goto(pathToFileURL(file).href); await page.waitForFunction(() => window.IsoMap);
  const r = await page.evaluate(async () => {
    const make = (z) => ({ plates: [{ id: 'a', x: 0, y: 0, z: 4, w: 10, d: 10, thick: 0.9, name: 'A' }], objs: [Object.assign({ id: 'o', zone: 'a', x: 3, y: 3, label: 'O' }, z == null ? {} : { z })], arrows: [], steps: [] });
    const s1 = make(null), a1 = await IsoMap.render(document.getElementById('m'), s1, { look: 'shaded' }), z1 = s1.objs[0].z, k1 = a1.audit().issues.map(i => i.kind); a1.destroy();
    const a2 = await IsoMap.render(document.getElementById('m'), make(4.3), { look: 'shaded' }), k2 = a2.audit().issues.map(i => i.kind);
    return { z1, k1, k2 };
  });
  check('typed x and y with a zone and no z stands on a thick raised slab', Math.abs(r.z1 - 4.9) < 1e-6 && !r.k1.includes('under-slab'), JSON.stringify(r));
  check('an object typed inside a slab is reported as under-slab', r.k2.includes('under-slab'), JSON.stringify(r.k2));
  const more = await page.evaluate(async () => {
    const svg = document.getElementById('m'), draw = async (scene, opts) => { IsoMap.instances.slice().forEach(a => a.destroy()); return IsoMap.render(svg, scene, Object.assign({ look: 'shaded' }, opts)); }, kinds = (api) => api.audit().issues.map(i => i.kind);
    // one thing stacked on another, on a raised thick slab, heights left to the engine
    const st = { plates: [{ id: 'P', x: 0, y: 0, z: 6, w: 10, d: 10, thick: 1, name: 'P' }], objs: [{ id: 'base', zone: 'P', x: 2, y: 2, h: 2, label: 'base' }, { id: 'top', zone: 'P', on: 'base', h: 1, label: 'top' }], arrows: [], steps: [] };
    const a1 = await draw(st), stack1 = [st.objs[0].z, st.objs[1].z, kinds(a1)]; a1.setLook('quiet'); const stack2 = [st.objs[0].z, st.objs[1].z];
    // one scene in two states: the plate is raised in one of them
    const two = { plates: [{ id: 'P', x: 0, y: 0, z: 0, w: 10, d: 10, name: 'P', states: { up: { z: 6 } } }], objs: [{ id: 'o', zone: 'P', x: 3, y: 3, label: 'o' }], arrows: [], steps: [] };
    await draw(two, { state: 'up' }); const zUp = two.objs[0].z; await draw(two, { state: 'down' }); const zDown = two.objs[0].z;
    // a hand-drawn diagonal is reported unless it is marked as the arc over a control
    const diag = (arc) => ({ plates: [{ id: 'P', x: 0, y: 0, w: 16, d: 12, name: 'P' }], objs: [{ id: 'a', zone: 'P', x: 1, y: 8, label: 'a' }, { id: 'b', zone: 'P', x: 11, y: 2, label: 'b' }], arrows: [Object.assign({ from: 'a', to: 'b', over: true, p: [[3, 9, 2.6], [8, 6, 6], [12, 4, 2.6]] }, arc ? { arc: true } : {})], steps: [] });
    const off = kinds(await draw(diag(false))), arc = kinds(await draw(diag(true)));
    // a line behind a tall thing is reported as hidden; the same line in front of it is not
    const tall = (y) => ({ plates: [{ id: 'L', name: 'L', x: 0, y: 0, w: 24, d: 14 }], objs: [{ id: 'u', zone: 'L', x: 1, y: y - 1, w: 1.5, d: 1.5, h: 1 }, { id: 'd', zone: 'L', x: 19, y: y - 1, w: 1.5, d: 1.5, h: 1 }, { id: 't', zone: 'L', x: 9, y: 5, w: 4, d: 4, h: 8 }], arrows: [{ from: 'u', to: 'd', p: [[2, y, 0.6], [19, y, 0.6]] }], steps: [] });
    const behind = kinds(await draw(tall(2))), front = kinds(await draw(tall(11)));
    // a count band that changes level is one shape, kept on top
    const band = { plates: [{ id: 'A', x: 0, y: 0, z: 6, w: 8, d: 8, name: 'A' }, { id: 'B', x: 0, y: 12, z: 0, w: 8, d: 8, name: 'B' }], objs: [{ id: 'a', zone: 'A', x: 3, y: 4, label: 'a' }, { id: 'b', zone: 'B', x: 3, y: 15, label: 'b' }], arrows: [{ from: 'a', to: 'b', w: 3, p: [[5, 8, 6.7], [5, 10, 6.7], [5, 10, 0.7], [5, 15, 0.7]] }], steps: [] };
    const ab = await draw(band), g = ab.svg.querySelector('.arrow[data-from="a"][data-to="b"]');
    return { stack1, stack2, zUp, zDown, off, arc, behind, front, band: { segs: ab.svg.querySelectorAll('.seg').length, inWorld: !!g.closest('.world'), hasBand: !!g.querySelector('.band'), hasHead: !!g.querySelector('polygon') } };
  });
  check('a thing stacked on another on a raised slab is at the right height on the first draw and after a look change', more.stack1[0] === 7 && more.stack1[1] === 9 && !more.stack1[2].includes('under-slab') && more.stack2[0] === 7 && more.stack2[1] === 9, JSON.stringify([more.stack1, more.stack2]));
  check('a height the engine chose follows the plate from one state to the next', Math.abs(more.zUp - 6.6) < 1e-6 && Math.abs(more.zDown - 0.6) < 1e-6, JSON.stringify([more.zUp, more.zDown]));
  check('a hand-drawn diagonal is reported, and is not when marked arc', more.off.includes('line-off-axis') && !more.arc.includes('line-off-axis'), JSON.stringify([more.off, more.arc]));
  check('a line behind a tall thing is reported hidden; in front of it, it is not', more.behind.includes('arrow-hidden') && !more.front.includes('arrow-hidden'), JSON.stringify([more.behind, more.front]));
  check('a count band that changes level is drawn whole and on top', more.band.segs === 0 && !more.band.inWorld && more.band.hasBand && more.band.hasHead, JSON.stringify(more.band));
  // version 7: a stack with no coordinates, routes between floors, sides, a line through a slab, notes that follow `enter`
  const v7 = await page.evaluate(async () => {
    const svg = document.getElementById('m'), draw = async (scene, opts) => { IsoMap.instances.slice().forEach(a => a.destroy()); return IsoMap.render(svg, scene, Object.assign({ look: 'shaded' }, opts)); }, kinds = (api) => api.audit().issues.map(i => i.kind);
    const onAxes = (p) => p.slice(1).every((q, i) => [0, 1, 2].filter(k => Math.abs(q[k] - p[i][k]) > 1e-6).length === 1);
    // a stack: three slabs, one user, a pin, blocks on the bottom slab; nothing has a coordinate
    const st = { plates: [{ id: 'top', edgeName: 'Top' }, { id: 'mid', under: 'top', edgeName: 'Mid', texture: { kind: 'dots', on: 0.2, pal: 'gate' } }, { id: 'low', under: 'mid', edgeName: 'Low', texture: { kind: 'grid' } }, { id: 'u1', float: true, above: 'top' }],
      objs: [{ id: 'who', kind: 'screen', zone: 'u1', w: 3.4, d: 0.9, h: 2.6, label: '' }, { id: 'svc', zone: 'top', col: 0, label: 'Service' }, { id: 'db', kind: 'cyl', zone: 'top', col: 1, label: 'Store' }, { id: 'key', kind: 'pin', zone: 'mid', pal: 'gate', label: 'key' }, { id: 'blocks', kind: 'units', zone: 'low', cols: 8, cell: 0.78, gap: 0.22, h: 0.7, n: 12, label: 'blocks' }],
      arrows: [{ from: 'who', to: 'svc', label: 'calls' }, { from: 'svc', to: 'db' }], index: [{ label: 'User', to: 'who' }], steps: [] };
    const a = await draw(st), P = Object.fromEntries(st.plates.map(p => [p.id, p])), O = Object.fromEntries(st.objs.map(o => [o.id, o])), line = st.arrows[0].p;
    const dot = [...a.svg.querySelectorAll('.texture circle')].find(c => Math.abs(+c.getAttribute('cx') - O.key.x) < 0.02 && Math.abs(+c.getAttribute('cy') - O.key.y) < 0.02);
    const up = P.u1.z + 0.6 - (P.top.z + P.top.thick), strip = P.mid.z - (P.low.z + P.low.thick);
    const stack = { zs: [P.low.z, P.mid.z, P.top.z], sameFoot: ['mid', 'low'].every(k => P[k].x === P.top.x && P[k].y === P.top.y && P[k].w === P.top.w && P[k].d === P.top.d), userBehind: P.u1.x + P.u1.w + up < P.top.x + 4.1 || P.u1.y + P.u1.d + up < P.top.y + 4.1,
      inStrip: O.blocks.y > P.low.y + P.low.d - strip, pinOnFilled: !!dot && !/^#fff/i.test(dot.getAttribute('fill')), plumb: line.length === 2 && Math.abs((line[0][0] - line[1][0]) - (line[0][1] - line[1][1])) < 1e-6, issues: kinds(a) };
    // two floors stepped toward the viewer: the line lands on the top of the thing right below the edge; with a count it keeps the straight line
    const fl = (extra) => ({ plates: [{ id: 'A', level: 1, x: 0, y: 0, w: 14, d: 8, name: 'A' }, { id: 'B', level: 0, x: 5, y: 5, w: 14, d: 9, name: 'B' }], objs: [{ id: 'a', zone: 'A', x: 6, y: 3, w: 3, d: 2, label: 'a' }, { id: 'b', zone: 'B', x: 6, y: 8, w: 4, d: 3.5, h: 2, label: 'b' }], arrows: [Object.assign({ from: 'a', to: 'b' }, extra)], steps: [] });
    const f1 = fl({}), fa = await draw(f1), fp = f1.arrows[0].p, f2 = fl({ n: 40 }); await draw(f2);
    const floors = { onAxes: onAxes(fp), endsOnTop: Math.abs(fp[fp.length - 1][2] - (f1.objs[1].z + 2)) < 1e-6, issues: kinds(fa), countKeepsStraight: f2.arrows[0].p.length === 2 };
    // sides: leave by y+, arrive by x-, one turn
    const sd = { plates: [{ id: 'P', x: 0, y: 0, w: 20, d: 16, name: 'P' }], objs: [{ id: 'a', zone: 'P', x: 2, y: 2, w: 3, d: 3, label: 'a' }, { id: 'b', zone: 'P', x: 12, y: 9, w: 3, d: 3, label: 'b' }], arrows: [{ from: 'a', to: 'b', fromSide: 'y+', toSide: 'x-' }], steps: [] };
    await draw(sd); const sp = sd.arrows[0].p, sides = { pts: sp.length, start: sp[0].slice(0, 2), end: sp[sp.length - 1].slice(0, 2), onAxes: onAxes(sp) };
    // a path the author wrote straight down through a slab: a ring where it passes, and nothing drawn inside the slab
    const th = { plates: [{ id: 'U', x: 0, y: 0, z: 6, w: 10, d: 10, thick: 0.9, name: 'U' }, { id: 'L', x: 0, y: 0, z: 0, w: 10, d: 10, thick: 0.9, name: 'L' }], objs: [{ id: 'a', zone: 'U', x: 2, y: 6, w: 2, d: 2, label: 'a' }, { id: 'b', zone: 'L', x: 7, y: 7.4, w: 2, d: 2, h: 1, label: 'b' }], arrows: [{ from: 'a', to: 'b', clip: false, p: [[4, 8.4, 7.1], [8, 8.4, 7.1], [8, 8.4, 1.9]] }], steps: [] };
    const ta = await draw(th), through = { rings: ta.svg.querySelectorAll('.seg.via').length, pieces: ta.svg.querySelectorAll('.seg:not(.via)').length, issues: kinds(ta) };
    // a pointing-row name waits with the thing it names
    const en = { plates: [{ id: 'P', x: 0, y: 0, w: 14, d: 10, name: 'P' }], objs: [{ id: 'a', zone: 'P', x: 2, y: 3, label: '' }, { id: 'b', zone: 'P', x: 9, y: 3, label: '', enter: 2 }], arrows: [{ from: 'a', to: 'b' }], index: [{ label: 'First', to: 'a' }, { label: 'Later', to: 'b' }], steps: [{ t: 'one', hot: ['a'] }, { t: 'two', hot: ['b'] }] };
    const ea = await draw(en); ea.go(0); const item = ea.svg.querySelector('.idx-item[data-for="b"]'), waits = item && item.classList.contains('pending'); ea.go(1); const shown = item && !item.classList.contains('pending');
    // three users of one thing: the first and last run in on the axes with no turn on the floor, the middle one drops straight; no two plates overlap
    const three = (n, small) => ({ plates: [{ id: 'top', edgeName: 'Top' }, { id: 'low', under: 'top', edgeName: 'Low' }].concat(Array.from({ length: n }, (_, i) => ({ id: 'u' + i, float: true, above: 'top' }))),
      objs: [{ id: 'svc', zone: 'top', col: 0, w: small ? 3 : 4.4, d: small ? 3 : 4.4, label: 'Service' }].concat(small ? [] : [{ id: 'db', kind: 'cyl', zone: 'top', col: 1, label: 'Store' }, { id: 'q', zone: 'top', row: 1, col: 1, label: 'Queue' }]).concat(Array.from({ length: n }, (_, i) => ({ id: 'w' + i, kind: 'screen', zone: 'u' + i, w: 3.4, d: 0.9, h: 2.6, label: '' }))),
      arrows: Array.from({ length: n }, (_, i) => ({ from: 'w' + i, to: 'svc' })), steps: [] });
    const t3 = three(3), a3 = await draw(t3), L3 = t3.arrows.map(x => x.p), floorTurns = (p) => { let n = 0; for (let i = 1; i < p.length - 1; i++) if (Math.abs(p[i - 1][2] - p[i][2]) < 1e-6 && Math.abs(p[i][2] - p[i + 1][2]) < 1e-6) n++; return n; };
    const users = { ends: [L3[0], L3[2]].map(p => onAxes(p) && floorTurns(p) === 0), middlePlumb: L3[1].length === 2 && Math.abs((L3[1][0][0] - L3[1][1][0]) - (L3[1][0][1] - L3[1][1][1])) < 1e-6, issues: kinds(a3) };
    const t6 = three(6, true), a6 = await draw(t6), many = { issues: kinds(a6).filter(k => k === 'plate-overlap' || k === 'object-hidden') };
    // a z typed on one slab moves the whole stack; an `under` that leads back to itself is ignored and the figure still draws
    const zs = (typedOn) => { const sc = three(1); sc.plates.splice(2, 0, { id: 'mid', under: 'top' }); sc.plates[1].under = 'mid'; sc.plates.find(p => p.id === typedOn).z = 10; return sc; };
    const zb = zs('low'); await draw(zb); const zt = zs('top'); await draw(zt);
    const moved = { fromBottom: ['low', 'mid', 'top'].map(k => +zb.plates.find(p => p.id === k).z.toFixed(2)), fromTop: ['low', 'mid', 'top'].map(k => +zt.plates.find(p => p.id === k).z.toFixed(2)) };
    const cyc = { plates: [{ id: 'a', under: 'b', name: 'A' }, { id: 'b', under: 'a', name: 'B' }], objs: [{ id: 'o', zone: 'a', label: 'o' }, { id: 'p', zone: 'b', label: 'p' }], arrows: [], steps: [] };
    const ac = await draw(cyc), cycle = { frame: ac.frame().every(Number.isFinite), issues: kinds(ac) };
    // a line that ends a hair above a slab it has just come up through still has its arrowhead
    const sh = { plates: [{ id: 'M', x: 0, y: 0, z: 6, w: 12, d: 12, thick: 0.9, name: 'M' }, { id: 'B', x: 0, y: 0, z: 0, w: 12, d: 12, thick: 0.9, name: 'B' }], objs: [{ id: 'b', zone: 'B', x: 7, y: 9, w: 2, d: 2, h: 1, label: 'b' }, { id: 'm', zone: 'M', x: 2, y: 2, w: 2, d: 2, label: 'm' }], arrows: [{ from: 'b', to: 'm', clip: false, p: [[8, 10.4, 1.9], [8, 10.4, 7.1]] }], steps: [] };
    const as = await draw(sh), shortEnd = { heads: as.svg.querySelectorAll('.seg polygon').length, rings: as.svg.querySelectorAll('.seg.via').length };
    // a user's thing that differs by state stays put from draw to draw
    const stt = () => { const sc = three(1); sc.objs.find(o => o.id === 'w0').states = { b: { pal: 'gate' } }; return sc; };
    const s1 = stt(), where = async (sc, st) => { const a = await draw(sc, { state: st }); const r = a.svg.querySelector('.obj[data-id="w0"]').getBBox(); return [Math.round(r.x), Math.round(r.y)]; };
    const seq = []; for (const st of ['b', 'a', 'b', 'a']) seq.push(await where(s1, st)); const fresh = await where(stt(), 'a');
    // a line that lands on a top face is drawn after the thing it lands on, and several lines into one thing under a slab land on different points
    const fl2 = fl({}), af = await draw(fl2), lastSeg = [...af.svg.querySelectorAll('.seg[data-from="a"]')].pop(), tg = af.svg.querySelector('.obj[data-id="b"]');
    const order = { headAfterTarget: !!(lastSeg && tg && (tg.compareDocumentPosition(lastSeg) & 4)) };
    const under = { plates: [{ id: 'top', edgeName: 'Top', w: 16, d: 14 }, { id: 'low', under: 'top', edgeName: 'Low' }], objs: [{ id: 'a', zone: 'top', col: 0, label: 'a' }, { id: 'b', zone: 'top', col: 1, label: 'b' }, { id: 'c', zone: 'top', col: 2, label: 'c' }, { id: 't', kind: 'units', zone: 'low', cols: 6, n: 12, label: 't' }], arrows: [{ from: 'a', to: 't' }, { from: 'b', to: 't' }, { from: 'c', to: 't' }], steps: [] };
    await draw(under); const ends = under.arrows.map(x => x.p[x.p.length - 1].slice(0, 2).map(v => v.toFixed(2)).join(','));
    // a card lights with its thing
    const cd = { plates: [{ id: 'P', x: 0, y: 0, w: 14, d: 10, name: 'P' }], objs: [{ id: 'a', zone: 'P', x: 3, y: 3, label: '', card: { title: 'A', rows: [['k', 'v']] } }, { id: 'b', zone: 'P', x: 9, y: 3, label: 'b' }], arrows: [], steps: [] };
    const acd = await draw(cd); acd.focus(['a']); const card = { hot: acd.svg.querySelector('.card').classList.contains('hot') }; acd.focus(['b']); card.dim = !acd.svg.querySelector('.card').classList.contains('hot') && Number(getComputedStyle(acd.svg.querySelector('.card')).opacity) < 0.5;
    // a line into a drum from its left ends at the drum's edge with its head showing, and a long name on a short line stays off that line's arrowhead
    const dr = { plates: [{ id: 'P', x: 0, y: 0, w: 22, d: 10, name: 'P' }], objs: [{ id: 'a', zone: 'P', x: 2, y: 3, w: 3, d: 3, label: 'a' }, { id: 'c', kind: 'cyl', zone: 'P', x: 9, y: 2.5, w: 4, d: 4, h: 3, label: 'c' }], arrows: [{ from: 'a', to: 'c', label: 'a rather long name for it' }], steps: [] };
    const ad = await draw(dr), ag = ad.svg.querySelector('.arrow[data-from="a"][data-to="c"]'), tipPt = ag.querySelector('polygon').getAttribute('points').split(' ')[0].split(',').map(Number), cb = ad.svg.querySelector('.obj[data-id="c"]').getBBox(), chip = ad.svg.querySelector('.alab-bg[data-from="a"][data-to="c"]').getBBox();
    const drum = { headAtEdge: tipPt[0] < cb.x + 5, chipOffTip: !(tipPt[0] > chip.x - 4 && tipPt[0] < chip.x + chip.width + 4 && tipPt[1] > chip.y - 4 && tipPt[1] < chip.y + chip.height + 4), tip: tipPt.map(Math.round), drumLeft: Math.round(cb.x), chip: [chip.x, chip.y, chip.width, chip.height].map(Math.round) };
    return { stack, floors, sides, through, enter: { waits, shown }, users, many, moved, cycle, shortEnd, redraw: { seq, fresh }, order, ends, card, drum };
  });
  check('a stack with no coordinates: slabs step down by one gap and share a footprint', v7.stack.zs[0] === 0 && Math.abs(v7.stack.zs[1] - 5.8) < 1e-6 && Math.abs(v7.stack.zs[2] - 11.6) < 1e-6 && v7.stack.sameFoot, JSON.stringify(v7.stack));
  check('a stack: the user sits above and behind, and what stands on the bottom slab is in the strip that shows', v7.stack.userBehind && v7.stack.inStrip && !v7.stack.issues.includes('under-slab'), JSON.stringify(v7.stack));
  check('a stack: the pin is on a dot that is filled', v7.stack.pinOnFilled, JSON.stringify(v7.stack));
  check('a stack: a lone user sits straight above the thing it calls, so its line is one straight drop, with no findings', v7.stack.plumb && v7.stack.issues.length === 0, JSON.stringify(v7.stack));
  check('between floors: the line runs on the axes and lands on the top of the thing below the edge', v7.floors.onAxes && v7.floors.endsOnTop && !v7.floors.issues.includes('line-off-axis') && !v7.floors.issues.includes('depth-cycle'), JSON.stringify(v7.floors));
  check('between floors: an arrow with a count keeps its straight line', v7.floors.countKeepsStraight, JSON.stringify(v7.floors));
  check('fromSide and toSide: the line leaves and arrives at the middles of those sides, with one turn', v7.sides.pts === 3 && v7.sides.onAxes && Math.abs(v7.sides.start[0] - 3.5) < 1e-6 && Math.abs(v7.sides.start[1] - 5) < 1e-6 && Math.abs(v7.sides.end[0] - 12) < 1e-6 && Math.abs(v7.sides.end[1] - 10.5) < 1e-6, JSON.stringify(v7.sides));
  check('a line through a slab: one ring where it passes, drawn in pieces, no depth cycle', v7.through.rings === 1 && v7.through.pieces >= 2 && !v7.through.issues.includes('depth-cycle'), JSON.stringify(v7.through));
  check('a pointing-row name waits with the thing it names and appears with it', v7.enter.waits === true && v7.enter.shown === true, JSON.stringify(v7.enter));
  check('three users of one thing: the end ones run in with no turn on the floor, the middle one drops straight, no findings', v7.users.ends.every(Boolean) && v7.users.middlePlumb && v7.users.issues.length === 0, JSON.stringify(v7.users));
  check('six users on a small slab do not overlap', v7.many.issues.length === 0, JSON.stringify(v7.many));
  check('a z typed on one slab moves the whole stack', JSON.stringify(v7.moved.fromBottom) === '[10,15.8,21.6]' && JSON.stringify(v7.moved.fromTop) === '[-1.6,4.2,10]', JSON.stringify(v7.moved));
  check('an `under` that leads back to itself is ignored and the figure still draws', v7.cycle.frame && !v7.cycle.issues.includes('bad-geometry'), JSON.stringify(v7.cycle));
  check('a line that ends just above a slab it came up through keeps its arrowhead', v7.shortEnd.heads === 1 && v7.shortEnd.rings === 1, JSON.stringify(v7.shortEnd));
  check('a user\'s thing with states stays in place from draw to draw', v7.redraw.seq.every(q => q[0] === v7.redraw.fresh[0] && q[1] === v7.redraw.fresh[1]), JSON.stringify(v7.redraw));
  check('a line that lands on a top face is drawn after the thing it lands on', v7.order.headAfterTarget, JSON.stringify(v7.order));
  check('three lines into one thing under a slab land on three different points', new Set(v7.ends).size === 3, JSON.stringify(v7.ends));
  check('a card lights with its thing and dims without it', v7.card.hot && v7.card.dim, JSON.stringify(v7.card));
  check('a line into a drum from its left is cut at the drum\'s edge, so its head shows', v7.drum.headAtEdge, JSON.stringify(v7.drum));
  check('a long name on a short line stays off that line\'s arrowhead', v7.drum.chipOffTip, JSON.stringify(v7.drum));
  await page.close(); rmSync(dir, { recursive: true, force: true });
}

// 4b. Hover with a real pointer. No <title> on the svg (the browser drew it as a plain tooltip over the whole map, on top of
//     the tip, 2026-11-22), and a thing's name and chip act like the thing: hover lights it and shows its tip.
for (const [n, look] of [['platform-stack', 'shaded'], ['agent-guardrails', 'outline'], ['who-decides', 'quiet']]) {
  const file = ex(skill, n); if (!existsSync(file)) continue;
  const { page } = await open(file);
  await page.evaluate((lk) => IsoMap.instances[0].setLook(lk), look);
  await page.waitForTimeout(150);
  const probe = await page.evaluate(() => { // a point on screen where the pointer lands on a name (not on its thing)
    const api = IsoMap.instances[0], svg = api.svg;
    const titles = svg.querySelectorAll('title').length;
    for (const t of svg.querySelectorAll('.labels .olab[data-for]')) {
      const id = t.dataset.for; if (!svg.querySelector(`.obj[data-id="${CSS.escape(id)}"]`)) continue;
      t.scrollIntoView({ block: 'center', inline: 'center' }); // elementFromPoint sees only what is on screen
      const r = t.getBoundingClientRect(); if (!r.width) continue;
      for (let fy = 0.3; fy <= 0.7; fy += 0.2) for (let fx = 0.1; fx <= 0.9; fx += 0.1) {
        const x = r.left + r.width * fx, y = r.top + r.height * fy, hit = document.elementFromPoint(x, y);
        if (hit && hit.closest('.labels') && hit.closest('[data-for]') && hit.closest('[data-for]').dataset.for === id) return { titles, id, x, y };
      }
    }
    return { titles, id: null };
  });
  check(`${n} (${look}): the svg has no <title>, so the browser draws no tooltip of its own`, probe.titles === 0, `${probe.titles} title elements`);
  if (!probe.id) { check(`${n} (${look}): a name can be hovered`, false, 'no name took the pointer'); await page.close(); continue; }
  await page.mouse.move(probe.x, probe.y);
  const on = await page.evaluate((id) => { const svg = IsoMap.instances[0].svg, tip = document.getElementById('iso-tip'); const o = IsoMap.instances[0].scene.objs.find(q => q.id === id), chip = svg.querySelector(`.labels .chip[data-for="${CSS.escape(id)}"]`); return { focusing: svg.classList.contains('focusing'), hot: svg.querySelector(`.obj[data-id="${CSS.escape(id)}"]`).classList.contains('hot'), tip: !!tip && !tip.hidden, wantTip: !!(o && o.tip), chipLit: !chip || getComputedStyle(chip).opacity === '1' }; }, probe.id);
  await page.mouse.move(2, 2);
  const off = await page.evaluate(() => ({ focusing: IsoMap.instances[0].svg.classList.contains('focusing'), tip: !document.getElementById('iso-tip').hidden }));
  await page.mouse.click(probe.x, probe.y); await page.mouse.move(2, 2);
  const pin = await page.evaluate(() => { const svg = IsoMap.instances[0].svg, tip = document.getElementById('iso-tip'); const held = !tip.hidden && svg.classList.contains('focusing'); IsoMap.instances[0].setLook(IsoMap.instances[0].look === 'outline' ? 'quiet' : 'outline'); return { held }; });
  await page.waitForTimeout(150);
  const after = await page.evaluate(() => ({ tip: !document.getElementById('iso-tip').hidden, focusing: IsoMap.instances[0].svg.classList.contains('focusing') }));
  check(`${n} (${look}): a pin from clicking a name holds, and a look switch drops it`, pin.held && !after.tip && !after.focusing, JSON.stringify({ pin, after }));
  check(`${n} (${look}): hovering a name lights its thing, its chip and its tip, and leaving clears them`, on.focusing && on.hot && on.tip === on.wantTip && on.chipLit && !off.focusing && !off.tip, JSON.stringify({ id: probe.id, on, off }));
  await page.close();
}

// 5. With --against: each example's frame is the size it is on the other copy (a frame that grows means something new is being measured).
if (against) for (const n of ['agent-guardrails', 'build-loop', 'data-freshness', 'funnel', 'incident', 'ownership', 'who-decides']) {
  if (!existsSync(ex(against, n))) continue;
  const frame = async (root) => { const { page } = await open(ex(root, n)); const f = await page.evaluate(() => IsoMap.instances[0].frame().map(Math.round)); await page.close(); return f; };
  const a = await frame(against), b = await frame(skill);
  check(`${n}: frame matches the other copy`, Math.abs(a[2] - b[2]) <= 1 && Math.abs(a[3] - b[3]) <= 1, `${a.join(',')} there, ${b.join(',')} here`);
}

// 6. Drag to pan and zoom.
{
  const plain = await open(ex(skill, 'agent-guardrails'));
  await plain.page.locator('svg[data-iso="ready"]').scrollIntoViewIfNeeded();
  const p = await plain.page.locator('svg[data-iso="ready"]').boundingBox();
  const px = p.x + p.width / 2, py = (Math.max(0, p.y) + Math.min(900, p.y + p.height)) / 2;
  await plain.page.mouse.move(px, py); await plain.page.mouse.down(); await plain.page.mouse.move(px + 40, py + 30); await plain.page.mouse.up();
  const untouched = await plain.page.evaluate(() => { const a = IsoMap.instances[0]; return { on: a.svg.closest('.iso-wrap').classList.contains('iso-zoom'), vb: a.svg.getAttribute('viewBox').split(/\s+/).map(Number), frame: a.frame() }; });
  check('without zoom: no class and a drag leaves the frame alone', !untouched.on && untouched.vb.every((v, i) => Math.abs(v - untouched.frame[i]) < 0.1), JSON.stringify(untouched));
  await plain.page.close();

  const { page, errors } = await open(ex(skill, 'platform-stack'));
  const svg = page.locator('svg[data-iso="ready"]'); await svg.scrollIntoViewIfNeeded();
  const r = await svg.boundingBox(), x = r.x + r.width * 0.5, y = (Math.max(0, r.y) + Math.min(900, r.y + r.height)) / 2;
  const view = () => page.evaluate(() => { const a = IsoMap.instances[0]; return { vb: a.svg.getAttribute('viewBox').split(/\s+/).map(Number), frame: a.frame() }; });
  const inside = ({ vb, frame }) => vb[0] >= frame[0] - 0.1 && vb[1] >= frame[1] - 0.1 && vb[0] + vb[2] <= frame[0] + frame[2] + 0.1 && vb[1] + vb[3] <= frame[1] + frame[3] + 0.1;
  const point = () => page.evaluate(([x, y]) => { const s = IsoMap.instances[0].svg, p = s.createSVGPoint(); p.x = x; p.y = y; const q = p.matrixTransform(s.getScreenCTM().inverse()); return [q.x, q.y]; }, [x, y]);
  await page.mouse.move(x, y); const beforePoint = await point(); await page.mouse.wheel(0, -300); await page.waitForTimeout(100); const afterPoint = await point(), zoomed = await view();
  check('wheel zoom keeps the point under the cursor fixed', zoomed.vb[2] < zoomed.frame[2] && Math.hypot(beforePoint[0] - afterPoint[0], beforePoint[1] - afterPoint[1]) < 1 && inside(zoomed), JSON.stringify({ beforePoint, afterPoint, zoomed }));
  await page.mouse.down(); await page.mouse.move(x + 40, y + 30, { steps: 5 }); await page.mouse.up(); const dragged = await view();
  check('a mouse drag pans inside the frame', inside(dragged) && dragged.vb.some((v, i) => i < 2 && Math.abs(v - zoomed.vb[i]) > 1), JSON.stringify({ zoomed, dragged }));
  await page.mouse.wheel(0, -10000); await page.waitForTimeout(100); const deepest = await view();
  await page.mouse.wheel(0, 10000); await page.waitForTimeout(100); const widest = await view();
  check('wheel zoom stays between one quarter of the frame and the whole frame', deepest.vb[2] >= deepest.frame[2] / 4 - 0.1 && deepest.vb[2] <= deepest.frame[2] / 4 + 0.1 && widest.vb[2] <= widest.frame[2] + 0.1 && Math.abs(widest.vb[2] - widest.frame[2]) < 0.1 && inside(deepest) && inside(widest), JSON.stringify({ deepest, widest }));
  await page.mouse.wheel(0, -300); await page.waitForTimeout(100); await page.mouse.dblclick(x, y); await page.waitForTimeout(600); const home = await view();
  check('double-click returns to the frame', home.vb.every((v, i) => Math.abs(v - home.frame[i]) < 0.1), JSON.stringify(home));

  const name = await page.evaluate(() => {
    const a = IsoMap.instances[0];
    for (const t of a.svg.querySelectorAll('.labels .olab[data-for]')) {
      if (!a.scene.objs.some(o => o.id === t.dataset.for && o.tip)) continue;
      t.scrollIntoView({ block: 'center', inline: 'center' });
      const r = t.getBoundingClientRect();
      for (let fy = 0.3; fy <= 0.7; fy += 0.2) for (let fx = 0.1; fx <= 0.9; fx += 0.1) { const x = r.left + r.width * fx, y = r.top + r.height * fy, hit = document.elementFromPoint(x, y); if (hit && hit.closest('[data-for]') === t) return { x, y }; }
    }
    return null;
  });
  if (name) {
    await page.mouse.move(name.x, name.y); await page.mouse.down(); await page.mouse.move(name.x + 1, name.y); await page.mouse.up(); await page.mouse.move(2, 2);
    const pinned = await page.evaluate(() => !document.getElementById('iso-tip').hidden);
    await page.mouse.click(2, 2); await page.mouse.move(name.x, name.y); await page.mouse.down(); await page.mouse.move(name.x + 20, name.y, { steps: 4 }); await page.mouse.up(); await page.mouse.move(2, 2);
    const dragPinned = await page.evaluate(() => !document.getElementById('iso-tip').hidden);
    check('a small click pins a name; a drag does not', pinned && !dragPinned, JSON.stringify({ pinned, dragPinned }));
  } else check('a small click pins a name; a drag does not', false, 'no name took the pointer');
  await svg.scrollIntoViewIfNeeded(); const rr = await svg.boundingBox(), wx = rr.x + rr.width / 2, wy = (Math.max(0, rr.y) + Math.min(900, rr.y + rr.height)) / 2;
  await page.mouse.move(wx, wy); await page.mouse.wheel(0, -300); await page.waitForTimeout(100); const beforeWalk = await view(); await page.evaluate(() => IsoMap.instances[0].go(1)); await page.waitForTimeout(600); const walked = await view();
  check('on a wide screen the next step returns to the frame', beforeWalk.vb[2] < beforeWalk.frame[2] && walked.vb.every((v, i) => Math.abs(v - walked.frame[i]) < 0.1), JSON.stringify({ beforeWalk, walked }));
  const options = await page.evaluate(async () => {
    const old = IsoMap.instances[0], s = old.svg, scene = old.scene; old.destroy();
    const custom = await IsoMap.render(s, scene, { zoom: { max: 2 } }), wrap = s.closest('.iso-wrap'), r = s.getBoundingClientRect();
    wrap.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -10000, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
    const width = +s.getAttribute('viewBox').split(/\s+/)[2], frame = custom.frame(); custom.destroy();
    const still = await IsoMap.render(s, scene, { zoom: true, static: true }), staticClass = wrap.classList.contains('iso-zoom'); still.destroy();
    return { width, frame, staticClass };
  });
  check('a custom maximum limits zoom and static ignores it', Math.abs(options.width - options.frame[2] / 2) < 0.1 && !options.staticClass, JSON.stringify(options));
  check('pan and zoom: no page errors', errors.length === 0, errors.join(' | '));
  await page.close();

  const phone = await browser.newPage({ viewport: { width: 390, height: 900 }, hasTouch: true }), phoneErrors = [];
  phone.on('pageerror', e => phoneErrors.push(String(e))); await phone.goto(pathToFileURL(ex(skill, 'platform-stack')).href);
  await phone.waitForFunction(() => window.IsoMap && IsoMap.instances.length && document.querySelector('svg[data-iso="ready"]'));
  const touch = await phone.evaluate(async () => {
    const a = IsoMap.instances[0], s = a.svg, wrap = s.closest('.iso-wrap'), r = s.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const send = (type, id, px, py) => (type === 'pointerdown' ? wrap : window).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: id, pointerType: 'touch', clientX: px, clientY: py, button: 0 }));
    const vb = () => s.getAttribute('viewBox').split(/\s+/).map(Number);
    send('pointerdown', 1, x - 30, y); send('pointerdown', 2, x + 30, y); send('pointermove', 2, x + 90, y); send('pointerup', 2, x + 90, y); send('pointerup', 1, x - 30, y); const pinch = vb();
    send('pointerdown', 3, x, y); send('pointermove', 3, x + 30, y + 20); send('pointerup', 3, x + 30, y + 20); const pan = vb();
    const si = a.scene.steps.findIndex(step => (step.go || []).length); a.go(si); await new Promise(resolve => setTimeout(resolve, 900));
    const lit = [...s.querySelectorAll('.obj.hot:not(.plate), .seg.hot, .olab.hot, .alab.hot')].map(e => e.getBBox()), x0 = Math.min(...lit.map(b => b.x)), y0 = Math.min(...lit.map(b => b.y)), x1 = Math.max(...lit.map(b => b.x + b.width)), y1 = Math.max(...lit.map(b => b.y + b.height));
    return { frame: a.frame(), pinch, pan, step: vb(), lit: [x0, y0, x1 - x0, y1 - y0] };
  });
  check('touch pinch zooms and one finger pans inside the frame', touch.pinch[2] < touch.frame[2] && touch.pan.some((v, i) => i < 2 && Math.abs(v - touch.pinch[i]) > 1) && inside({ vb: touch.pan, frame: touch.frame }), JSON.stringify(touch));
  check('after touch gestures the phone walk frames the lit things', touch.step[2] < touch.lit[2] + 120 && touch.step[3] < touch.lit[3] + 160, JSON.stringify(touch));
  check('touch pan and zoom: no page errors', phoneErrors.length === 0, phoneErrors.join(' | '));
  await phone.close();
}

await browser.close();
for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.pass || !r.detail ? '' : '\n      ' + r.detail}`);
const failed = results.filter(r => !r.pass).length;
console.log(`\n${results.length - failed} of ${results.length} behaviour checks pass`);
process.exit(failed ? 1 : 0);
