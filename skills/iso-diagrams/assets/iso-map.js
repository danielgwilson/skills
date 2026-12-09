/* iso-map.js v6: isometric map of a system, drawn from data into one inline SVG.
   IsoMap.render(svgEl, scene, opts) -> Promise<api>
   api = { go(i), clear(), reset(), focus(ids, text), audit(), frame(), bounds(), setFrame(v), setLook(name), look, step(), state(), resume(), destroy(), svg, scene }
   v6: draw order is worked out from boxes in space (no layers to pick); a line whose path changes level is drawn piece by
   piece along the axes; plates take thick, sharp, edgeName, texture; objects take card; scene.index is a row of pointing
   names; kind pin is a point a note hangs from. references/language.md has the rules, references/engine.md the fields.
   v7: a stack needs no coordinates (a plate names the slab it sits `under`; a floating plate whose `above` names a plate
   is one of its users); lines between floors are routed along the axes; `fromSide` / `toSide` name the sides a line
   leaves and arrives by; a line through a slab is drawn in pieces with a ring where it passes.
   IsoMap.renderSet([{ svg, scene, opts }, ...]) renders several (e.g. before and after) into one shared frame.
   IsoMap.defineKind(name, { h, d, draw(k, g, o, p, fx) -> { top, foot, fp? } }) adds a kind for one page.

   World axes: x runs with the flow (screen down-right), y is depth (screen down-left), z is up.
   scene = {
     plates: [{ id, x, y, z, w, d, pal, name, nameAt?: 'front'|'back', ticks?: [{ at, label }], now?, logo?, tip, in?, states? }],
     objs:   [{ id, kind, zone, x, y, z, w, d, h, pal, label, sub?, below?, lab?: [dx, dy], icon?, strong?, tip,
                faded?, hatch?, fill?, mark?, signal?: { text, code?, tone?, h? }, in?, states?, ...kind fields }],
     arrows: [{ from, to, p: [[x,y,z], ...], label?, lat?, dx?, dy?, anchor?, red?, dash?, tone?, w?, tether?, over?, clip?, in?, states? }],
     steps:  [{ hot: [ids], go: ['from>to', ...], t: 'caption' }]
   }
   Kinds: box (default), grid, pen, gate, queue, tower, switch, people, cyl, screen, docs (a loose pile of records),
          doc, sheet, msg, stream, dial, globe, terminal, rack, step (one transform), decision (the flow branches),
          units (one block = one thing), bars (one bar = one value), discs (stacked layers), chip (an AI model or agent).
   Modifiers on any object: faded (planned), hatch (partial, shadow, flag off), fill 0..1 (progress, box and cyl),
          mark: 'ok'|'bad'|'warn'|'wait' (status glyph after the label), signal (a thin pillar with a mono chip).
   States: give objects, arrows or plates `in: ['before']` or `states: { after: {...} }`, then render with opts.state.
   opts = { tipEl, walk: { play, prev, next, reset, n, t, dots, idleText, interval, onStep(i, step) },
            look: 'outline' (default; 'ink' still works) | 'shaded' | 'quiet' | 'lit' | 'lit-dark', lookSwitch (an element holding
            buttons with data-look), state, logos, logoFills, palettes, plateStyles, scale,
            static (no listeners: slides and screenshots), hot: [ids], fit: 'auto'|false, zoom: true|{ max: 4 }, badges: false (no step badges), panels: false (don't grow the frame to clear the floating walk and legend) }

   Behavior: draws after document.fonts.ready (label widths); hover dims everything not connected; click or tap
   pins a tooltip; Escape or outside click unpins; the walk moves a dot along each step's arrows and leaves the
   arrows it has walked tinted; arrow keys step when the map has focus; reduced motion skips animation. Narrow
   screens fit the map and zoom to each step; opt-in zoom lets the reader pan and zoom the view. When drawn, the svg gets data-iso="ready" and the api is pushed to
   IsoMap.instances. api.audit() measures label overlaps, covered plate names, hidden objects, arrows and heads,
   and returns { issues, stats } for scripts/iso-check.mjs.

   Looks: `outline` is thin tinted outlines on flat faces. `shaded` lights the faces, rounds the corners, grounds every
   object in a soft shadow, puts names in chips on stems and eases the lines. `quiet` is shaded with paper-white bodies:
   the hue moves to a hairline edge and only the one control keeps full colour. api.setLook(name) redraws the same scene
   in place, keeps the walk on its step (still playing if it was), keeps a focus lit, and in a renderSet works the shared
   frame out again. api.destroy() removes every listener, observer and timer the map added. */
(function (root) {
  const NS = 'http://www.w3.org/2000/svg';
  const ICON = {
    key: 'M7 14a5 5 0 1 1 4.58-7H22v4h-2v3h-3v-3h-5.42A5 5 0 0 1 7 14Zm0-3a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
    lock: 'M6 10V7a6 6 0 1 1 12 0v3h1a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1h1Zm3 0h6V7a3 3 0 1 0-6 0v3Z',
  };
  const ICON_FILL = { key: '#B4501F', lock: '#4B32C3' };
  const PAL = {
    fresh:  { t: '#F3F0FF', l: '#DCD3FF', r: '#C2B5FA', s: '#4B32C3' },
    exist:  { t: '#F6F8FA', l: '#DFE4E9', r: '#C7CFD7', s: '#637180' },
    gate:   { t: '#FFE2E8', l: '#FF9BAE', r: '#F84866', s: '#B5153A' },
    key:    { t: '#FFF1EA', l: '#FFD2BD', r: '#F6A47E', s: '#B4501F' },
    main:   { t: '#45525F', l: '#2A343E', r: '#18212A', s: '#0B1016' },
    off:    { t: '#E6F8EE', l: '#BDEBD3', r: '#8FD9B3', s: '#0E8A52' },
    vendor: { t: '#EAF8FD', l: '#C4EBF7', r: '#9DDCF0', s: '#0E7A99' },
    stale:  { t: '#FFF6DB', l: '#FBE3A0', r: '#F2C94C', s: '#9A6B00' },
    paper:  { t: '#FFFFFF', l: '#EEF1F4', r: '#E2E7EC', s: '#8C99A6' },
    loss:   { t: '#F8EEF0', l: '#EBD3D8', r: '#DBB4BC', s: '#9C4A5A' }, // people or things lost: muted, so it never reads as the control
    blue:   { t: '#EAF1FF', l: '#C3D5FB', r: '#9DB8F5', s: '#2F5FD0' },
    teal:   { t: '#E2F7F3', l: '#B4E6DD', r: '#86D2C6', s: '#0F8577' },
    plum:   { t: '#FBEAF6', l: '#F0C5E3', r: '#E09DCD', s: '#A6327F' },
    slate:  { t: '#EDF1F5', l: '#C9D2DC', r: '#A5B1BE', s: '#4B5866' },
  };
  // the dark lit look: light solids on a slate room, like the codebase dashboards
  const PAL_DARK = {
    fresh:  { t: '#DCD6FF', l: '#AFA2F4', r: '#8775E2', s: '#5A47C8' },
    exist:  { t: '#E9EDF1', l: '#B9C2CC', r: '#909CA9', s: '#5B6774' },
    gate:   { t: '#FF9DB0', l: '#F2506B', r: '#C8213F', s: '#8E1027' },
    key:    { t: '#FFD0B8', l: '#F29A6C', r: '#CF6E3D', s: '#8F4419' },
    main:   { t: '#66727E', l: '#46515C', r: '#313A43', s: '#1A2027' },
    off:    { t: '#BDF2D6', l: '#66D19C', r: '#35A974', s: '#1C7A4E' },
    vendor: { t: '#C6EEFB', l: '#80CFE9', r: '#52B1D2', s: '#2D7F9C' },
    stale:  { t: '#FFE9A8', l: '#F2C94C', r: '#CFA22A', s: '#8F6A00' },
    paper:  { t: '#C4CCD4', l: '#97A2AE', r: '#77838F', s: '#56616D' },
    loss:   { t: '#D9B8BF', l: '#B58C95', r: '#93707A', s: '#6E4A55' },
    blue:   { t: '#C9DAFF', l: '#86A7F0', r: '#5C82DA', s: '#3256A8' },
    teal:   { t: '#BFEFE6', l: '#6FC9BB', r: '#44A596', s: '#1F6F64' },
    plum:   { t: '#F4C6E6', l: '#D98BC3', r: '#B5629E', s: '#7C2C62' },
    slate:  { t: '#C9D2DC', l: '#8F9DAC', r: '#6B7989', s: '#3F4B58' },
  };
  const PAL_SHADED = {
    fresh:  { t: '#F1EEFF', l: '#C9BFFA', r: '#9F8FEE', s: '#4B32C3' },
    exist:  { t: '#FFFFFF', l: '#E4E9EF', r: '#C8D0DA', s: '#637180' },
    gate:   { t: '#FFD3DC', l: '#FF7790', r: '#E5375A', s: '#B5153A' },
    key:    { t: '#FFEDE2', l: '#F9C3A6', r: '#EA9368', s: '#B4501F' },
    main:   { t: '#4A5866', l: '#2C3742', r: '#1A232C', s: '#0B1016' },
    off:    { t: '#E2F7EC', l: '#A9E4C6', r: '#75CFA3', s: '#0E8A52' },
    vendor: { t: '#E6F6FC', l: '#B3E3F3', r: '#84CFE8', s: '#0E7A99' },
    stale:  { t: '#FFF4D2', l: '#F7DA85', r: '#E8BC3C', s: '#9A6B00' },
    paper:  { t: '#FFFFFF', l: '#EDF0F4', r: '#DCE2E9', s: '#8C99A6' },
    loss:   { t: '#F6ECEF', l: '#E6CBD2', r: '#D2A8B2', s: '#9C4A5A' },
    blue:   { t: '#E8F0FF', l: '#B5CBFA', r: '#86A7F0', s: '#2F5FD0' },
    teal:   { t: '#DFF6F1', l: '#A3E0D5', r: '#6FC9BB', s: '#0F8577' },
    plum:   { t: '#FBE7F5', l: '#EDB8DC', r: '#D98BC3', s: '#A6327F' },
    slate:  { t: '#EAEFF4', l: '#B9C4D0', r: '#8F9DAC', s: '#4B5866' },
  };
  const PAL_QUIET = (() => { // every body is paper; the hue lives in the hairline edge. Only "ours" keeps a tint and only the control keeps full colour
    const body = (s, t = '#FFFFFF') => ({ t, l: '#EEF1F5', r: '#DCE2E9', s });
    return { fresh: { t: '#F8F6FF', l: '#E3DCFB', r: '#CDC3F4', s: '#5B45CF' }, exist: body('#8794A3'), gate: PAL_SHADED.gate, key: body('#C8662F', '#FFFAF6'), main: PAL_SHADED.main,
      off: body('#149B5E', '#F8FDFA'), vendor: body('#1B8FB0', '#F7FCFE'), stale: body('#B58300', '#FFFCF2'), paper: body('#9AA6B2'), loss: body('#B0596B', '#FDF8F9'),
      blue: body('#2F5FD0', '#F6F9FF'), teal: body('#0F8577', '#F5FCFA'), plum: body('#A6327F', '#FEF7FC'), slate: body('#4B5866', '#F7F9FB') };
  })();
  const PLATE_QUIET = {
    ours:   { t: '#FDFCFF', l: '#EAE5FD', r: '#DAD2F8', s: '#8B78E6', dash: '' },
    gh:     { t: '#FDFDFE', l: '#ECEFF3', r: '#DDE2E8', s: '#A6B1BC', dash: '' },
    vendor: { t: '#FFFFFF', l: '#F1F4F7', r: '#E6EBF0', s: '#A6B1BC', dash: '5 4' },
    prod:   { t: '#FDFDFE', l: '#ECEFF3', r: '#DDE2E8', s: '#A6B1BC', dash: '' },
    secret: { t: '#FFFFFF', l: '#F3F0FF', r: '#E8E2FF', s: '#8B78E6', dash: '5 4' },
  };
  const PLATE_SHADED = {
    ours:   { t: '#FBFAFF', l: '#E6E0FF', r: '#D2C8FA', s: '#7B66E0', dash: '' },
    gh:     { t: '#FCFDFE', l: '#E7EBF0', r: '#D5DCE4', s: '#9AA6B2', dash: '' },
    vendor: { t: '#FFFFFF', l: '#F1F4F7', r: '#E6EBF0', s: '#9AA6B2', dash: '5 4' },
    prod:   { t: '#FCFDFE', l: '#E7EBF0', r: '#D5DCE4', s: '#9AA6B2', dash: '' },
    secret: { t: '#FFFFFF', l: '#F3F0FF', r: '#E8E2FF', s: '#7B66E0', dash: '5 4' },
  };
  const PLATE = {
    ours:   { t: '#F8F6FF', l: '#E4DDFF', r: '#D3C8FB', s: '#7B66E0', dash: '' },
    gh:     { t: '#F7F8FA', l: '#E3E8ED', r: '#D3DAE1', s: '#8C99A6', dash: '' },
    vendor: { t: '#FFFFFF', l: '#EEF3F6', r: '#E3EAEF', s: '#8C99A6', dash: '5 4' },
    prod:   { t: '#F7F8FA', l: '#E3E8ED', r: '#D3DAE1', s: '#8C99A6', dash: '' },
    secret: { t: '#FFFFFF', l: '#F1EEFF', r: '#E6E0FF', s: '#7B66E0', dash: '5 4' },
  };
  const PLATE_DARK = {
    ours:   { t: '#181A2B', l: '#121423', r: '#0E101B', s: '#6A60C8', dash: '' },
    gh:     { t: '#151B22', l: '#10151B', r: '#0C1015', s: '#56616D', dash: '' },
    vendor: { t: '#0F1419', l: '#0C1015', r: '#0A0D11', s: '#56616D', dash: '5 4' },
    prod:   { t: '#151B22', l: '#10151B', r: '#0C1015', s: '#56616D', dash: '' },
    secret: { t: '#12121F', l: '#0E0E19', r: '#0B0B14', s: '#6A60C8', dash: '5 4' },
  };
  // line colors by tone; the light one fills a volume band under the line
  const TONE = {
    ink:    ['#18212A', '#C7CFD7'], red: ['#D11F45', '#FF9BAE'], fresh: ['#4B32C3', '#C2B5FA'], off: ['#0E8A52', '#8FD9B3'],
    stale:  ['#9A6B00', '#F2C94C'], vendor: ['#0E7A99', '#9DDCF0'], key: ['#B4501F', '#F6A47E'], mute: ['#8C99A6', '#E2E7EC'],
  };
  const MARK = { // status glyphs: a small square after the label, shape and color both carry the meaning
    ok:   { fill: '#0E8A52', d: 'M3.5 7.2 6 9.6 10.6 4.4' },
    bad:  { fill: '#D11F45', d: 'M4 4l6 6M10 4l-6 6' },
    warn: { fill: '#B48A00', d: 'M7 3.2v4.6M7 10.2v.4' },
    wait: { fill: '#637180', d: 'M7 3.6V7l2.4 1.6' },
  };
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const shade = (hex, f) => { // f < 0 darkens toward black, f > 0 lightens toward white
    const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
    return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  };
  // context: things that are there for orientation, not the story. A quiet neutral instead of opacity, so overlaps
  // stay clean (group opacity double-blends where shapes overlap).
  const CTX = { t: '#FBFCFD', l: '#EEF1F4', r: '#E3E7EB', s: '#AEB8C2' }, CTX_DARK = { t: '#2A323B', l: '#20272F', r: '#192027', s: '#3E4853' };
  const OWN_OFF = new Set(['units', 'bars', 'grid', 'pen', 'docs', 'people', 'sheet', 'stream']); // kinds whose label should not sit on the marks
  const LOOK_ALIAS = { ink: 'outline' }; // the outline look's name before the shaded looks existed
  const LOOKS = ['outline', 'shaded', 'quiet', 'lit', 'lit-dark'];
  const instances = [];
  const KINDS = {};
  function defineKind(name, spec) { KINDS[name] = spec; }
  // the cells of a plate's dot pattern, and which of them are filled. The drawing and the layout both use this, so a
  // note pinned by the layout sits on a dot that is really filled
  function dotCells(p) {
    const tx = p.texture || {}, st = tx.step || 1.05, m = 0.9, cells = [];
    for (let x = p.x + m; x <= p.x + p.w - m + 1e-6; x += st) for (let y = p.y + m; y <= p.y + p.d - (p.name || p.edgeName ? 2.0 : m) + 1e-6; y += st) cells.push([x, y, ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 + 1) % 1]);
    const nOn = tx.on != null ? Math.round(cells.length * tx.on) : 0;
    return { cells, on: new Set([...cells].sort((a, b) => a[2] - b[2]).slice(0, nOn)) };
  }
  const STACKZ = new WeakSet(); // plates whose height the stack layout chose
  const USERP = new WeakSet();  // floating plates the stack layout placed as users: placed again on every draw, like a member of a grid
  // the lower slabs of each stack, mapped to their top slab. An `under` that names a missing plate, itself, or leads
  // round in a circle is ignored (with a warning), so a typing slip draws a normal plate instead of an empty figure
  function stackTops(plates) {
    const pid = Object.fromEntries(plates.map(p => [p.id, p])), top = new Map();
    for (const p of plates) { if (!(p.under && pid[p.under])) continue;
      let t = p, ok = true; const seen = new Set([p]); while (t.under && pid[t.under]) { t = pid[t.under]; if (seen.has(t)) { ok = false; break; } seen.add(t); }
      if (ok) top.set(p, t); else if (root.console) root.console.warn(`IsoMap: plate "${p.id}" is under a plate that leads back to itself; its "under" is ignored`); }
    return top;
  }
  const AUTOZ = new WeakSet(); // scene objects whose height the engine chose: it is worked out again on every draw, so a look change or another state cannot leave it stale

  // A map drawn while its page has no layout (a hidden frame, a closed tab panel or <details>) measures every
  // label as zero wide, so step badges, status marks and signal chips land on top of the text. So drawing waits
  // until the svg is laid out, then for the fonts that layout asked for, and only then measures anything.
  const laidOut = (svg) => typeof svg.getClientRects !== 'function' || svg.getClientRects().length > 0;
  function whenLaidOut(svg, gone) {
    if (laidOut(svg)) return Promise.resolve();
    return new Promise(resolve => {
      let done = false, ro = null, timer = null;
      const check = () => { if (done) return; if (gone && gone()) { done = true; if (ro) ro.disconnect(); clearInterval(timer); return; } if (!laidOut(svg)) return; done = true; if (ro) ro.disconnect(); clearInterval(timer); resolve(); };
      if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(check); ro.observe(svg); }
      timer = setInterval(check, 250); // backstop: a frame that was hidden may not report a resize when it is shown
    });
  }
  const fontsReady = () => (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve());

  function render(svg, scene, opts = {}) {
    return fontsReady().then(() => whenLaidOut(svg)).then(fontsReady).then(() => {
      const api = {}; let own = null, shared = null, gone = false, wantLook = null; // own: the current draw; shared: a frame handed in from outside, kept across look changes
      const sw = opts.lookSwitch, btns = sw ? [...sw.querySelectorAll('[data-look]')] : []; // the look switch: plain buttons, pressed state kept in aria-pressed
      const swAc = typeof AbortController === 'function' ? new AbortController() : null;
      const markLook = () => btns.forEach(b => b.setAttribute('aria-pressed', String((LOOK_ALIAS[b.dataset.look] || b.dataset.look) === api.look)));
      const mount = () => {
        own = draw(svg, scene, opts);
        Object.assign(api, own, {
          setLook,
          setFrame: (v) => { shared = v.slice(); own.setFrame(v); },
          destroy: () => { // everything this map added: listeners, observers, timers, the switch, its place in IsoMap.instances
            gone = true; own.destroy(); if (swAc) swAc.abort();
            const i = instances.indexOf(api); if (i >= 0) instances.splice(i, 1);
            delete svg.dataset.iso;
          },
        });
        if (shared && !api.onLook) own.setFrame(shared);
        markLook();
      };
      // same scene, same positions, drawn another way. The walk stays on its step (and keeps playing), a focus stays lit,
      // and a frame shared with other maps is kept or, in a renderSet, worked out again
      const setLook = (name) => {
        const want = LOOK_ALIAS[name] || name;
        if (!LOOKS.includes(want)) { if (root.console) root.console.warn(`IsoMap setLook: unknown look "${name}". Looks: ${LOOKS.join(', ')}`); return api; }
        if (!laidOut(svg)) { // a hidden map cannot be measured, so nothing would sit or sort right: redraw when it is shown
          const first = wantLook == null; wantLook = want; btns.forEach(b => b.setAttribute('aria-pressed', String((LOOK_ALIAS[b.dataset.look] || b.dataset.look) === want)));
          if (first) whenLaidOut(svg, () => gone).then(() => { const w = wantLook; wantLook = null; if (!gone && w) setLook(w); });
          return api;
        }
        if (want === api.look) return api;
        const was = own.state();
        own.destroy();
        opts = Object.assign({}, opts, { look: want, lookChosen: true });
        mount();
        if (was.step >= 0) { api.go(was.step); if (was.playing) api.resume(); }
        else if (was.focus) api.focus(was.focus[0], was.focus[1]);
        if (api.onLook) api.onLook(api);
        return api;
      };
      mount();
      btns.forEach(b => b.addEventListener('click', () => api.setLook(b.dataset.look), swAc ? { signal: swAc.signal } : undefined));
      instances.push(api);
      svg.dataset.iso = 'ready';
      return api;
    });
  }

  // ---------- built-in kinds: each returns the label anchors (top, foot) and optionally a floor footprint fp ----------
  defineKind('box', { h: 2, draw(k, g, o, p, fx) {
    if (o.stack > 1) { // n variants of one thing: the height is split into n slabs, so height still means weight
      const n = Math.round(o.stack), gap = 0.14, hs = (o.h - gap * (n - 1)) / n;
      for (let i = 0; i < n; i++) k.box(g, o.x, o.y, o.z + i * (hs + gap), o.w, o.d, hs, p, fx);
    } else if (o.fill != null) k.filled(g, o, p, fx, (z, h, pp, e) => k.box(g, o.x, o.y, z, o.w, o.d, h, pp, e));
    else k.box(g, o.x, o.y, o.z, o.w, o.d, o.h, p, fx);
    if (o.icon) k.icon(g, o.icon, o.x + o.w / 2, o.y + o.d / 2, o.z + o.h, Math.min(o.w, o.d) * 0.55);
    return { top: [o.x + o.w / 2, o.y + o.d / 2, o.z + o.h], foot: [o.x + o.w, o.y + o.d, o.z] };
  } });
  defineKind('grid', { h: 1.2, draw(k, g, o, p, fx) {
    const cells = [];
    for (let r = 0; r < o.rows; r++) for (let c = 0; c < o.cols; c++) cells.push([c, r]);
    cells.sort((a, b) => a[0] + a[1] - b[0] - b[1]).forEach(([c, r]) => k.box(g, o.x + c * (o.cell + o.gap), o.y + r * (o.cell + o.gap), o.z, o.cell, o.cell, o.h, p, fx));
    const W = o.cols * o.cell + (o.cols - 1) * o.gap, D = o.rows * o.cell + (o.rows - 1) * o.gap;
    return { top: [o.x + W / 2, o.y + D / 2, o.z + o.h], foot: [o.x + W, o.y + D, o.z], fp: [o.x, o.y, W, D] };
  } });
  defineKind('pen', { h: 1.6, draw(k, g, o, p) {
    const t = 0.35, wall = { t: '#EDE8FF', l: '#D9D0FF', r: '#C9BDFB', s: '#7B66E0' };
    k.box(g, o.x, o.y, o.z, o.w, t, o.h, wall);
    k.box(g, o.x, o.y, o.z, t, o.d, o.h, wall);
    const vm = { t: '#FFFFFF', l: '#E9E4FF', r: '#D6CCFF', s: '#4B32C3' }, idle = { t: '#F7F5FF', l: '#EEEAFF', r: '#E3DCFF', s: '#A99CEB' };
    const cols = Math.max(1, Math.floor((o.w - 1.2) / 3.2)), rowsFit = Math.max(1, Math.floor((o.d - 1.4) / 3)), cells = Math.min(o.cells || cols * 2, cols * rowsFit); // never spill past the walls
    for (let i = 0; i < cells; i++) {
      const dx = 1.2 + (i % cols) * 3.2, dy = 1.4 + Math.floor(i / cols) * 3, live = i < cols;
      k.box(g, o.x + dx, o.y + dy, o.z, 2.2, 2.2, live ? 2.2 : 1.2, live ? vm : idle, { dash: live ? '' : '3 3' });
    }
    k.box(g, o.x, o.y + o.d - t, o.z, o.w, t, o.h, wall);
    k.box(g, o.x + o.w - t, o.y, o.z, t, o.d, o.h, wall);
    return { top: [o.x + o.w / 2, o.y + 2.5, o.z + 2.2], foot: [o.x + o.w, o.y + o.d, o.z] };
  } });
  defineKind('gate', { h: 5, draw(k, g, o, p, fx) {
    const pw = Math.min(1.5, o.d / 3), e = { sw: 1.4, dash: fx.dash };
    k.box(g, o.x, o.y, o.z, o.w, pw, o.h, p, e);
    k.box(g, o.x, o.y + o.d - pw, o.z, o.w, pw, o.h, p, e);
    k.box(g, o.x - 0.2, o.y - 0.3, o.z + o.h, o.w + 0.4, o.d + 0.6, 1.3, p, e);
    k.icon(g, 'lock', o.x + o.w / 2, o.y + o.d / 2, o.z + o.h + 1.3, 1.3);
    return { top: [o.x + o.w / 2, o.y + o.d / 2, o.z + o.h + 1.3], foot: [o.x + o.w, o.y + o.d, o.z] };
  } });
  defineKind('queue', { h: 1.4, draw(k, g, o, p, fx) {
    k.box(g, o.x, o.y, o.z, o.w, o.d, o.h, p, fx);
    for (let dx = 0.6; dx + 0.9 < o.w; dx += 1.7) k.box(g, o.x + dx, o.y + 0.35, o.z + o.h, 0.9, 0.9, 0.5, k.pal.paper);
    return { top: [o.x + o.w / 2, o.y + o.d / 2, o.z + o.h + 0.5], foot: [o.x + o.w, o.y + o.d, o.z] };
  } });
  defineKind('tower', { h: 5, draw(k, g, o, p, fx) {
    k.box(g, o.x, o.y, o.z, o.w, o.d, o.h, p, fx);
    const [bx, by] = k.P(o.x + o.w / 2, o.y + o.d / 2, o.z + o.h);
    k.el('circle', { cx: bx, cy: by - 6, r: 6, fill: '#F84866', stroke: '#B5153A' }, g);
    k.el('circle', { cx: bx, cy: by - 6, r: 12, fill: 'none', stroke: '#F84866', opacity: 0.35, class: 'pulse' }, g);
    k.grow(bx, by - 18);
    return { top: [o.x + o.w / 2, o.y + o.d / 2, o.z + o.h + 1.2], foot: [o.x + o.w, o.y + o.d, o.z] };
  } });
  defineKind('switch', { h: 1.2, draw(k, g, o, p, fx) {
    k.box(g, o.x, o.y, o.z, o.w, o.d, o.h, p, { sw: 1.4, dash: fx.dash });
    const [a, b] = k.P(o.x + o.w / 2, o.y + o.d / 2, o.z + o.h), [c, d] = k.P(o.x + o.w / 2 - 0.9, o.y + o.d / 2 + 0.9, o.z + o.h + 1.6);
    k.el('line', { x1: a, y1: b, x2: c, y2: d, stroke: p.s, 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
    k.el('circle', { cx: c, cy: d, r: 4, fill: p.s }, g);
    k.grow(c, d, 6);
    return { top: [o.x + o.w / 2, o.y + o.d / 2, o.z + o.h + 1.4], foot: [o.x + o.w, o.y + o.d, o.z] };
  } });
  defineKind('people', { draw(k, g, o, p) {
    const sz = o.size || 1;
    if (!o.at) { const n = o.n || 3; o.at = Array.from({ length: n }, (_, i) => [o.x + ((i % 3) * 1.6 + Math.floor(i / 3) * 0.8) * sz, o.y + (Math.floor(i / 3) * 1.7 + (i % 3) * 0.35) * sz]); }
    const pp = o.faded ? k.pal.paper : (o.pal && k.pal[o.pal] ? k.pal[o.pal] : k.shaded && !k.dark ? { t: '#AEB9C6', l: '#8997A8', r: '#5E6C7E', s: '#3C4856' } : k.dark ? { t: '#F2F5F8', l: '#C3CBD3', r: '#9AA5B1', s: '#E9EDF1' } : { t: '#FFFFFF', l: '#E3E8ED', r: '#C7CFD7', s: '#18212A' });
    const order = o.at.map((q, i) => [q, (o.img || [])[i]]).sort((a, b) => (a[0][0] + a[0][1]) - (b[0][0] + b[0][1]));
    order.forEach(([[cx, cy], img]) => k.person(g, cx, cy, o.z, pp, o.faded, img, sz));
    const mx = o.at.reduce((s, q) => s + q[0], 0) / o.at.length, my = o.at.reduce((s, q) => s + q[1], 0) / o.at.length;
    return { top: [mx, my, o.z + (o.img ? 3.4 : 2.3) * sz], foot: [mx + 0.6 * sz, my + 0.6 * sz, o.z], fp: null };
  } });
  defineKind('cyl', { h: 3, draw(k, g, o, p, fx) {
    if (o.fill != null) k.filled(g, o, p, fx, (z, h, pp, e) => k.cyl(g, o.x, o.y, z, o.w, o.d, h, pp, e));
    else k.cyl(g, o.x, o.y, o.z, o.w, o.d, o.h, p, fx);
    const r = Math.min(o.w, o.d) / 2;
    if (o.icon) k.icon(g, o.icon, o.x + o.w / 2, o.y + o.d / 2, o.z + o.h, r * 0.95);
    return { top: [o.x + o.w / 2, o.y + o.d / 2, o.z + o.h + r * 0.45], foot: [o.x + o.w / 2 + r, o.y + o.d / 2 + r, o.z] };
  } });
  defineKind('screen', { h: 3, d: 1, draw(k, g, o, p, fx) {
    const t = Math.min(0.5, o.d), y0 = o.y + o.d - t;
    k.box(g, o.x, y0, o.z, o.w, t, o.h, p, fx);
    const i = 0.28, sx0 = o.x + i, sx1 = o.x + o.w - i, sz0 = o.z + i, sz1 = o.z + o.h - i, yy = o.y + o.d;
    k.el('polygon', { points: k.pts([[sx0, yy, sz0], [sx1, yy, sz0], [sx1, yy, sz1], [sx0, yy, sz1]]), fill: k.dark ? '#0F1419' : '#FFFFFF', stroke: p.s, 'stroke-width': 0.8 }, g);
    const bar = Math.min(0.5, (sz1 - sz0) * 0.18);
    k.el('polygon', { points: k.pts([[sx0, yy, sz1 - bar], [sx1, yy, sz1 - bar], [sx1, yy, sz1], [sx0, yy, sz1]]), fill: p.l, stroke: p.s, 'stroke-width': 0.8 }, g);
    const rows = Math.max(1, Math.floor((sz1 - bar - sz0) / 0.55) - 1);
    for (let r = 0; r < rows; r++) {
      const zz = sz1 - bar - 0.45 - r * 0.55, len = (sx1 - sx0 - 0.5) * (r % 3 === 2 ? 0.45 : r % 2 ? 0.7 : 0.9);
      const [a, b] = k.P(sx0 + 0.25, yy, zz), [c, d2] = k.P(sx0 + 0.25 + len, yy, zz);
      k.el('line', { x1: a, y1: b, x2: c, y2: d2, stroke: p.r, 'stroke-width': 2.2, 'stroke-linecap': 'round' }, g);
    }
    return { top: [o.x + o.w / 2, o.y + o.d - 0.25, o.z + o.h], foot: [o.x + o.w, o.y + o.d, o.z], fp: [o.x, y0, o.w, t] };
  } });
  // a loose pile of records (tickets, files, claims): a few separate sheets, each a hair off the one below, top sheet
  // dog-eared with lines of text. It never draws more than six sheets: a pile is a kind of thing, not a gauge. When the
  // count matters, print it in the label or use `units` (one block per record).
  defineKind('docs', { h: 0, draw(k, g, o, p, fx) {
    const n = Math.max(1, Math.min(6, o.n || 4)), th = 0.13, gap = 0.09, sh = o.pal ? p : k.pal.paper;
    const J = [[0, 0], [0.16, -0.1], [-0.08, 0.12], [0.12, 0.07], [-0.12, -0.06], [0.05, 0.03]]; // small, mixed-sign offsets: hand-stacked, never a lean
    let x0 = o.x, y0 = o.y, zt = o.z;
    for (let i = 0; i < n; i++) {
      x0 = o.x + J[i][0]; y0 = o.y + J[i][1];
      k.box(g, x0, y0, o.z + i * (th + gap), o.w, o.d, th, sh, { ...fx, r: 0.12, rim: i === n - 1 });
      zt = o.z + i * (th + gap) + th;
    }
    const f = Math.min(o.w, o.d) * 0.22;
    k.el('polygon', { points: k.pts([[x0 + o.w - f, y0, zt], [x0 + o.w, y0 + f, zt], [x0 + o.w - f, y0 + f, zt]]), fill: sh.l, stroke: sh.s, 'stroke-width': 0.7, 'stroke-opacity': 0.8 }, g);
    for (let j = 1; j <= 3; j++) { const yy = y0 + (o.d * j) / 4.2, [a, b] = k.P(x0 + 0.4, yy, zt), [c, d] = k.P(x0 + o.w * (j === 3 ? 0.5 : 0.78), yy, zt); k.el('line', { x1: a, y1: b, x2: c, y2: d, stroke: sh.s, 'stroke-width': 1.3, 'stroke-linecap': 'round', opacity: 0.6 }, g); }
    return { top: [o.x + o.w / 2, o.y + o.d / 2, zt], foot: [o.x + o.w, o.y + o.d, o.z] };
  } });
  defineKind('pin', { h: 0.02, draw(k, g, o, p) { const [cx, cy] = k.P(o.x, o.y, o.z); k.el('circle', { cx, cy, r: 2.6, fill: p.s }, g); return { top: [o.x, o.y, o.z], foot: [o.x, o.y, o.z], fp: null }; } });
  // a decision: the flow branches here (yes / no, pass / fail). A flowchart diamond does not survive the projection (every
  // square already looks like one), so the junction is a six-sided block, which nothing else in the set is
  defineKind('decision', { h: 1.6, draw(k, g, o, p, fx) {
    const cx = o.x + o.w / 2, cy = o.y + o.d / 2, ring = [];
    for (let i = 0; i < 6; i++) { const a = (-90 + i * 60) * Math.PI / 180; ring.push([cx + (o.w / 2) * Math.cos(a), cy + (o.d / 2) * Math.sin(a)]); }
    k.prism(g, ring, o.z, o.h, p, fx);
    if (o.icon) k.icon(g, o.icon, cx, cy, o.z + o.h, Math.min(o.w, o.d) * 0.42);
    return { top: [cx, cy, o.z + o.h], foot: [o.x + o.w, cy, o.z] };
  } });
  // a step: one transform in a pipeline. A block with a point on the side the work leaves from
  defineKind('step', { h: 1.4, draw(k, g, o, p, fx) {
    const nose = Math.min(o.w * 0.3, o.d * 0.5);
    k.prism(g, [[o.x, o.y], [o.x + o.w - nose, o.y], [o.x + o.w, o.y + o.d / 2], [o.x + o.w - nose, o.y + o.d], [o.x, o.y + o.d]], o.z, o.h, p, fx);
    if (o.icon) k.icon(g, o.icon, o.x + (o.w - nose) / 2, o.y + o.d / 2, o.z + o.h, Math.min(o.w - nose, o.d) * 0.5);
    return { top: [o.x + (o.w - nose * 0.5) / 2, o.y + o.d / 2, o.z + o.h], foot: [o.x + o.w, o.y + o.d, o.z] };
  } });
  // one document standing up (a policy, contract, spec, runbook): a page with a folded corner and text lines
  defineKind('doc', { h: 3, d: 0.6, draw(k, g, o, p, fx) {
    const sh = o.pal ? p : k.pal.paper, t = Math.min(0.3, o.d), y0 = o.y + o.d - t, yy = o.y + o.d, f = Math.min(o.w, o.h) * 0.28;
    k.box(g, o.x, y0, o.z, o.w, t, o.h, sh, fx);
    k.el('polygon', { points: k.pts([[o.x + o.w - f, yy, o.z + o.h], [o.x + o.w, yy, o.z + o.h - f], [o.x + o.w - f, yy, o.z + o.h - f]]), fill: sh.r, stroke: sh.s, 'stroke-width': 0.8 }, g);
    for (let r = 0; r < 6; r++) { const zz = o.z + o.h - 0.6 - r * 0.48; if (zz < o.z + 0.35) break; const len = (o.w - 0.8) * (r === 0 ? 0.45 : r % 3 === 2 ? 0.55 : 0.82); const [a, b] = k.P(o.x + 0.35, yy, zz), [c, d] = k.P(o.x + 0.35 + len, yy, zz); k.el('line', { x1: a, y1: b, x2: c, y2: d, stroke: sh.s, 'stroke-width': r === 0 ? 2 : 1.3, 'stroke-linecap': 'round', opacity: 0.55 }, g); }
    return { top: [o.x + o.w / 2, o.y + o.d - 0.15, o.z + o.h], foot: [o.x + o.w, o.y + o.d, o.z], fp: [o.x, y0, o.w, t] };
  } });
  // a spreadsheet or table people work from: a flat slab ruled into rows and columns, a tinted header, flagged rows
  defineKind('sheet', { h: 0.3, draw(k, g, o, p, fx) {
    const sh = o.pal ? p : k.pal.paper, zt = o.z + o.h, R = o.rows || 5, Cc = o.cols || 4, hr = o.d / (R + 1);
    k.box(g, o.x, o.y, o.z, o.w, o.d, o.h, sh, fx);
    const quad = (y0, y1, fill) => k.el('polygon', { points: [[o.x, y0], [o.x + o.w, y0], [o.x + o.w, y1], [o.x, y1]].map(([x, y]) => k.P(x, y, zt).map(v => v.toFixed(1)).join(',')).join(' '), fill, stroke: 'none' }, g);
    quad(o.y, o.y + hr, (k.pal[o.headPal] || k.pal.fresh).l);
    for (const r of o.flag || []) quad(o.y + (r + 1) * hr, o.y + (r + 2) * hr, (k.pal[o.flagPal] || k.pal.gate).l);
    const seg = (a, b) => { const [x1, y1] = k.P(...a), [x2, y2] = k.P(...b); k.el('line', { x1, y1, x2, y2, stroke: sh.s, 'stroke-width': 0.7, opacity: 0.55 }, g); };
    for (let r = 1; r <= R; r++) seg([o.x, o.y + r * hr, zt], [o.x + o.w, o.y + r * hr, zt]);
    for (let c = 1; c < Cc; c++) seg([o.x + (c * o.w) / Cc, o.y, zt], [o.x + (c * o.w) / Cc, o.y + o.d, zt]);
    return { top: [o.x + o.w / 2, o.y + o.d / 2, zt], foot: [o.x + o.w, o.y + o.d, o.z] };
  } });
  // a message (email, chat, notification, ticket arriving): a flat card with an envelope flap; n stacks several
  defineKind('msg', { h: 0.22, draw(k, g, o, p, fx) {
    const n = o.n || 1, th = o.h, sh = o.pal ? p : k.pal.paper;
    for (let i = 0; i < n; i++) k.box(g, o.x, o.y, o.z + i * (th + 0.08), o.w, o.d, th, sh, fx);
    const zt = o.z + n * (th + 0.08) - 0.08, a = k.P(o.x, o.y, zt), b = k.P(o.x + o.w * 0.5, o.y + o.d * 0.58, zt), c = k.P(o.x + o.w, o.y, zt);
    k.el('polyline', { points: `${a} ${b} ${c}`, fill: 'none', stroke: sh.s, 'stroke-width': 1.2, 'stroke-linejoin': 'round' }, g);
    return { top: [o.x + o.w / 2, o.y + o.d / 2, zt], foot: [o.x + o.w, o.y + o.d, o.z] };
  } });
  // an event stream, topic or bus: a low track along x with direction chevrons and n messages riding it
  defineKind('stream', { h: 0.35, d: 1.6, draw(k, g, o, p, fx) {
    k.box(g, o.x, o.y, o.z, o.w, o.d, o.h, p, fx);
    const zt = o.z + o.h, c = Math.min(0.8, o.d * 0.5), n = o.n != null ? o.n : Math.max(2, Math.floor(o.w / 2));
    for (let x0 = o.x + 0.7; x0 + 0.7 < o.x + o.w; x0 += 1.9) k.el('polyline', { points: `${k.P(x0, o.y + o.d * 0.22, zt)} ${k.P(x0 + 0.55, o.y + o.d / 2, zt)} ${k.P(x0, o.y + o.d * 0.78, zt)}`, fill: 'none', stroke: p.s, 'stroke-width': 1, opacity: 0.4 }, g);
    const sp = (o.w - 0.6) / Math.max(1, n);
    for (let i = 0; i < n; i++) k.box(g, o.x + 0.3 + i * sp + (sp - c) / 2, o.y + (o.d - c) / 2, zt, c, c, c * 0.7, k.pal[o.itemPal] || k.pal.paper, { sw: 0.8, dash: fx.dash });
    return { top: [o.x + o.w / 2, o.y + o.d / 2, zt + c * 0.7], foot: [o.x + o.w, o.y + o.d, o.z] };
  } });
  // a share made visible: a disc with a wedge for value 0..1 (utilization, SLA used, share of budget); print the number too
  defineKind('dial', { h: 0.4, draw(k, g, o, p, fx) {
    k.cyl(g, o.x, o.y, o.z, o.w, o.d, o.h, k.pal.paper, { ...fx, bands: false });
    const v = Math.max(0, Math.min(1, o.value != null ? o.value : 0.5)), r = (Math.min(o.w, o.d) / 2) * 0.8, cx = o.x + o.w / 2, cy = o.y + o.d / 2, wp = k.pal[o.valuePal] || p;
    const wrap = k.el('g', { transform: k.floor(o.z + o.h) }, g), a0 = -0.75 * Math.PI, a1 = a0 + v * 2 * Math.PI;
    k.el('circle', { cx, cy, r, fill: 'none', stroke: wp.s, 'stroke-width': 0.8, 'vector-effect': 'non-scaling-stroke', opacity: 0.5 }, wrap);
    if (v >= 0.999) k.el('circle', { cx, cy, r, fill: wp.r, stroke: wp.s, 'vector-effect': 'non-scaling-stroke' }, wrap);
    else if (v > 0) k.el('path', { d: `M${cx},${cy} L${cx + r * Math.cos(a0)},${cy + r * Math.sin(a0)} A${r},${r} 0 ${v > 0.5 ? 1 : 0} 1 ${cx + r * Math.cos(a1)},${cy + r * Math.sin(a1)} Z`, fill: wp.r, stroke: wp.s, 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' }, wrap);
    const rr = Math.min(o.w, o.d) / 2;
    return { top: [cx, cy, o.z + o.h + rr * 0.45], foot: [cx + rr, cy + rr, o.z] };
  } });
  // the outside world (the public internet, customers at large, other companies): a sphere with meridians
  // the outside world (internet, public, third parties at large): a sphere resting on the plate, its latitude and
  // meridian circles drawn as real circles in the iso view (front solid, back faint), lit from the top left
  defineKind('globe', { h: 0, draw(k, g, o, p, fx) {
    const r = Math.min(o.w, o.d) / 2, cx = o.x + o.w / 2, cy = o.y + o.d / 2, cz = o.z + r, pp = o.pal ? p : k.pal.vendor;
    const [sx, sy] = k.P(cx, cy, cz), R = r * k.S * 1.2247; // a sphere projects to a circle of radius sqrt(1.5)·r·S
    const [fx0, fy0] = k.P(cx, cy, o.z);
    k.el('ellipse', { cx: fx0, cy: fy0, rx: R * 0.78, ry: R * 0.45, fill: pp.s, opacity: k.dark ? 0.35 : 0.12 }, g); // contact shadow
    k.addPoly(Array.from({ length: 20 }, (_, i) => [sx + R * Math.cos((i / 20) * 2 * Math.PI), sy + R * Math.sin((i / 20) * 2 * Math.PI)]));
    k.grow(sx - R, sy - R); k.grow(sx + R, sy + R);
    const id = `${k.uid}gl${k.uidN()}`, rg = k.el('radialGradient', { id, cx: '36%', cy: '30%', r: '75%' }, k.defs);
    k.el('stop', { offset: '0%', 'stop-color': pp.t }, rg); k.el('stop', { offset: '55%', 'stop-color': pp.l }, rg); k.el('stop', { offset: '100%', 'stop-color': pp.r }, rg);
    k.el('circle', { cx: sx, cy: sy, r: R, fill: `url(#${id})`, stroke: pp.s, 'stroke-width': k.lit ? 0.6 : fx.sw || 1.2, 'stroke-dasharray': fx.dash || '', class: 'f' }, g);
    // a circle on the sphere, sampled in world space; points facing the viewer (+x+y+z) are solid, the rest faint
    const ring = (fn) => {
      const N = 72, segs = [[], []];
      let cur = null, run = [];
      for (let i = 0; i <= N; i++) {
        const [dx, dy, dz] = fn((i / N) * 2 * Math.PI), front = dx + dy + dz >= 0, pt = k.P(cx + dx, cy + dy, cz + dz);
        if (cur !== null && front !== cur) { run.push(pt); segs[cur ? 0 : 1].push(run); run = [pt]; } else run.push(pt);
        cur = front;
      }
      segs[cur ? 0 : 1].push(run);
      segs[1].forEach((sg) => sg.length > 1 && k.el('polyline', { points: sg.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' '), fill: 'none', stroke: pp.s, 'stroke-width': 0.6, opacity: 0.16 }, g));
      segs[0].forEach((sg) => sg.length > 1 && k.el('polyline', { points: sg.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' '), fill: 'none', stroke: pp.s, 'stroke-width': 0.8, opacity: 0.55 }, g));
    };
    for (const lat of [-0.5, 0, 0.5]) { const rr = r * Math.cos(lat), zz = r * Math.sin(lat); ring((t) => [rr * Math.cos(t), rr * Math.sin(t), zz]); }
    for (const lon of [0, Math.PI / 2]) ring((t) => [r * Math.cos(t) * Math.cos(lon), r * Math.cos(t) * Math.sin(lon), r * Math.sin(t)]);
    return { top: [cx, cy, o.z + 2 * r], foot: [o.x + o.w, o.y + o.d, o.z] };
  } });
  // a command line or an agent's terminal: a standing panel with a dark face, a prompt and short output lines
  defineKind('terminal', { h: 2.8, d: 1, draw(k, g, o, p, fx) {
    const t = Math.min(0.5, o.d), y0 = o.y + o.d - t, yy = o.y + o.d, i = 0.25;
    k.box(g, o.x, y0, o.z, o.w, t, o.h, p, fx);
    k.el('polygon', { points: k.pts([[o.x + i, yy, o.z + i], [o.x + o.w - i, yy, o.z + i], [o.x + o.w - i, yy, o.z + o.h - i], [o.x + i, yy, o.z + o.h - i]]), fill: '#121820', stroke: p.s, 'stroke-width': 0.8 }, g);
    const rows = Math.max(1, Math.floor((o.h - 2 * i - 0.3) / 0.5));
    for (let r = 0; r < rows; r++) {
      const zz = o.z + o.h - i - 0.4 - r * 0.5, last = r === rows - 1, x0 = o.x + i + 0.3;
      if (last) { const [a, b] = k.P(x0, yy, zz), [c, d] = k.P(x0 + 0.3, yy, zz - 0.12), [e, f2] = k.P(x0, yy, zz - 0.24); k.el('polyline', { points: `${a},${b} ${c},${d} ${e},${f2}`, fill: 'none', stroke: '#6EE7A8', 'stroke-width': 1.6, 'stroke-linecap': 'round' }, g); const [m, n2] = k.P(x0 + 0.55, yy, zz - 0.24), [q, w] = k.P(x0 + 0.9, yy, zz - 0.24); k.el('line', { x1: m, y1: n2, x2: q, y2: w, stroke: '#6EE7A8', 'stroke-width': 2, class: 'pulse' }, g); }
      else { const len = (o.w - 2 * i - 0.6) * (r % 3 === 1 ? 0.45 : r % 2 ? 0.7 : 0.88); const [a, b] = k.P(x0, yy, zz), [c, d] = k.P(x0 + len, yy, zz); k.el('line', { x1: a, y1: b, x2: c, y2: d, stroke: r === 0 ? '#6EE7A8' : '#8C99A6', 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0.85 }, g); }
    }
    return { top: [o.x + o.w / 2, o.y + o.d - 0.25, o.z + o.h], foot: [o.x + o.w, o.y + o.d, o.z], fp: [o.x, y0, o.w, t] };
  } });
  // a server, host or cluster: a tall block ruled into slots, one status light per slot (down: [i] lights red)
  defineKind('rack', { h: 4, draw(k, g, o, p, fx) {
    k.box(g, o.x, o.y, o.z, o.w, o.d, o.h, p, fx);
    const n = o.slots || Math.max(2, Math.floor(o.h / 0.7)), sh = (o.h - 0.3) / n, yy = o.y + o.d, down = new Set(o.down || []);
    for (let i = 0; i < n; i++) {
      const z = o.z + 0.15 + i * sh, [a, b] = k.P(o.x + 0.2, yy, z), [c, d] = k.P(o.x + o.w - 0.2, yy, z);
      if (i) k.el('line', { x1: a, y1: b, x2: c, y2: d, stroke: p.s, 'stroke-width': 0.7, opacity: 0.55 }, g);
      const [lx, ly] = k.P(o.x + o.w - 0.45, yy, z + sh / 2); k.el('circle', { cx: lx, cy: ly, r: 2.2, fill: down.has(i) ? '#D11F45' : '#0E8A52' }, g);
    }
    return { top: [o.x + o.w / 2, o.y + o.d / 2, o.z + o.h], foot: [o.x + o.w, o.y + o.d, o.z] };
  } });
  // one block = one thing (a patient, a file, a request). counts: [{ n, pal, faded? }] in order; cols per row.
  defineKind('units', { h: 0.5, draw(k, g, o, p, fx) {
    const cell = o.cell || 0.9, gap = o.gap != null ? o.gap : 0.25, cols = o.cols || 10;
    const groups = o.counts || [{ n: o.n || 10 }];
    const cells = []; let i = 0;
    for (const c of groups) for (let j = 0; j < c.n; j++, i++) cells.push({ col: i % cols, row: Math.floor(i / cols), c });
    const rows = Math.max(1, Math.ceil(i / cols));
    cells.sort((a, b) => a.col + a.row - b.col - b.row).forEach(({ col, row, c }) =>
      k.box(g, o.x + col * (cell + gap), o.y + row * (cell + gap), o.z, cell, cell, c.h || o.h, k.pal[c.pal] || p, { sw: 0.8, dash: c.faded ? '2 2' : fx.dash }));
    const W = Math.min(i, cols) * cell + (Math.min(i, cols) - 1) * gap, D = rows * cell + (rows - 1) * gap;
    return { top: [o.x + W / 2, o.y + D / 2, o.z + o.h], foot: [o.x + W, o.y + D, o.z], fp: [o.x, o.y, W, D] };
  } });
  // one bar = one value, in a row along x. values, vmax?, scale: 'linear'|'sqrt', hot: [indexes], hotPal
  defineKind('bars', { h: 4, draw(k, g, o, p, fx) {
    const vals = o.values || [], cell = o.cell || 0.8, gap = o.gap != null ? o.gap : 0.2, d = o.d || cell;
    const f = o.scale === 'sqrt' ? Math.sqrt : (v) => v, max = f(o.vmax || Math.max(1, ...vals));
    vals.forEach((v, i) => {
      const hh = Math.max(0.06, (o.h * f(v)) / max), hot = (o.hot || []).includes(i);
      const bx = o.x + i * (cell + gap);
      k.box(g, bx, o.y, o.z, cell, d, hh, hot ? k.pal[o.hotPal || 'gate'] : p, { sw: 0.8, dash: fx.dash });
      // optional per-bar value on top and name under the front edge, so the number is printed, not guessed from height
      const txt = (cls, str, at, dy) => k.later(() => { const [tx, ty] = k.P(...at); const t = k.el('text', { x: tx, y: ty + dy, 'font-size': 10.5, fill: hot ? '#B5153A' : '#45525F', 'text-anchor': 'middle', class: 'olab sub mono-sm ' + cls, 'data-for': o.id }, k.L3); t.textContent = str; k.grow(tx, ty + dy, 14); });
      if (o.showValues) txt('bar-v', String(v), [bx + cell / 2, o.y + d / 2, o.z + hh], -6);
      if (o.labels && o.labels[i] != null) txt('bar-n', String(o.labels[i]), [bx + cell, o.y + d, o.z], 15);
    });
    const W = vals.length * cell + (vals.length - 1) * gap;
    return { top: [o.x + W / 2, o.y + d / 2, o.z + o.h], foot: [o.x + W, o.y + d, o.z], fp: [o.x, o.y, W, d] };
  } });
  // stacked layers of one store (raw, merged, views). layers: [{ pal?, label? }] bottom first
  defineKind('discs', { h: 0.6, draw(k, g, o, p, fx) {
    const L = o.layers || [{}, {}, {}], th = o.h, gp = o.gap != null ? o.gap : 0.4;
    L.forEach((l, i) => {
      const z = o.z + i * (th + gp);
      k.cyl(g, o.x, o.y, z, o.w, o.d, th, k.pal[l.pal] || p, { ...fx, bands: false, dash: l.faded ? '3 3' : fx.dash });
      if (l.label) { const [lx, ly] = k.P(o.x + o.w, o.y + o.d / 2, z + th / 2); k.later(() => { const t = k.el('text', { x: lx + 10, y: ly + 4, 'font-size': 11, fill: '#45525F', class: 'olab sub mono-sm', 'data-for': o.id }, k.L3); t.textContent = l.label; k.grow(lx + 10 + l.label.length * 7, ly); }); }
    });
    const zt = o.z + L.length * (th + gp) - gp, r = Math.min(o.w, o.d) / 2;
    return { top: [o.x + o.w / 2, o.y + o.d / 2, zt + r * 0.45], foot: [o.x + o.w / 2 + r, o.y + o.d / 2 + r, o.z] };
  } });
  // an AI model or agent: a slab with a die on top and pins on its edges
  defineKind('chip', { h: 0.7, draw(k, g, o, p, fx) {
    const n = o.pins || 3, pin = 0.32, pz = o.z + o.h * 0.25, ph = 0.16, pc = { t: p.s, l: p.s, r: p.s, s: p.s };
    const along = (len) => Array.from({ length: n }, (_, i) => (len * (i + 1)) / (n + 1) - 0.12);
    along(o.w).forEach(a => k.box(g, o.x + a, o.y - pin, pz, 0.24, pin, ph, pc, { sw: 0.5 }));
    along(o.d).forEach(a => k.box(g, o.x - pin, o.y + a, pz, pin, 0.24, ph, pc, { sw: 0.5 }));
    k.box(g, o.x, o.y, o.z, o.w, o.d, o.h, p, fx);
    const m = Math.min(o.w, o.d) * 0.24;
    k.box(g, o.x + m, o.y + m, o.z + o.h, o.w - 2 * m, o.d - 2 * m, 0.3, { t: p.l, l: p.r, r: p.s, s: p.s }, { sw: 0.8 });
    along(o.w).forEach(a => k.box(g, o.x + a, o.y + o.d, pz, 0.24, pin, ph, pc, { sw: 0.5 }));
    along(o.d).forEach(a => k.box(g, o.x + o.w, o.y + a, pz, pin, 0.24, ph, pc, { sw: 0.5 }));
    return { top: [o.x + o.w / 2, o.y + o.d / 2, o.z + o.h + 0.3], foot: [o.x + o.w + pin, o.y + o.d + pin, o.z] };
  } });

  // ---------- layout helpers: anything without coordinates gets placed, anything without a path gets routed ----------
  // Floor footprint [x, y, w, d] of an object, from its kind's own fields where size is data (units, bars, people...).
  function footprint(o) {
    const k = o.kind || 'box';
    if (k === 'people') {
      const sz = o.size || 1;
      if (o.at && o.at.length) { const xs = o.at.map(q => q[0]), ys = o.at.map(q => q[1]); return [Math.min(...xs) - 0.5 * sz, Math.min(...ys) - 0.5 * sz, Math.max(...xs) - Math.min(...xs) + sz, Math.max(...ys) - Math.min(...ys) + sz]; }
      const n = o.n || 3; return [o.x - 0.5 * sz, o.y - 0.5 * sz, (Math.min(n, 3) - 1) * 1.6 * sz + Math.floor((n - 1) / 3) * 0.8 * sz + sz, ((Math.ceil(n / 3) - 1) * 1.7 + 0.7) * sz + sz];
    }
    if (k === 'units') { const n = (o.counts || [{ n: o.n || 10 }]).reduce((s, c) => s + c.n, 0), cols = o.cols || 10, cell = o.cell || 0.9, gap = o.gap != null ? o.gap : 0.25, c = Math.min(n, cols), r = Math.ceil(n / cols); return [o.x, o.y, c * cell + (c - 1) * gap, r * cell + (r - 1) * gap]; }
    if (k === 'bars') { const n = (o.values || []).length, cell = o.cell || 0.8, gap = o.gap != null ? o.gap : 0.2; return [o.x, o.y, n * cell + (n - 1) * gap, o.d || cell]; }
    if (k === 'grid') return [o.x, o.y, o.cols * o.cell + (o.cols - 1) * o.gap, o.rows * o.cell + (o.rows - 1) * o.gap];
    return [o.x, o.y, o.w, o.d];
  }
  // Grid layout. Objects with a zone but no x/y sit on their plate in columns (`col`, default: the order they are
  // listed) and rows (`row`, default 0): a row reads as a flow along x, extra rows stack toward the front.
  // `on: id` stacks an object on top of another. Plates without x/y line up along x in the order listed;
  // `lane: n` starts a new line in front, `float: true` lifts a plate to z 6, above `above: id` or behind the others.
  function layoutScene(plates, objs, L, arrows = []) {
    const gx = L.gap != null ? L.gap : 3.5, gy = L.rowGap != null ? L.rowGap : gx + 1.5, padB = 1.6, padF = 2.8, padS = 1.6, pgap = L.plateGap != null ? L.plateGap : 3;
    const byId = Object.fromEntries(objs.map(o => [o.id, o]));
    const rel = {};
    const plateById = Object.fromEntries(plates.map(p => [p.id, p]));
    const tops = stackTops(plates), lower = (p) => tops.has(p);                                    // a slab that sits under another one in a stack
    const userOf = (p) => (p.float && p.above && plateById[p.above] && (p.x == null || p.y == null || USERP.has(p)) ? plateById[p.above] : null); // a small plate floating above a slab: one of its users
    for (const p of plates) {
      const mem = objs.filter(o => o.zone === p.id && (o.x == null || o.y == null) && !o.on);
      if (!mem.length || lower(p)) continue; // what stands on a lower slab goes in the strip that shows, further down
      if (userOf(p)) { // a user's plate is just big enough for what stands on it, square, with the thing in the middle
        const fps = mem.map(o => { const f = footprint({ ...o, x: 0, y: 0, at: null }); return [o, f[2], f[3]]; }), tw = fps.reduce((s, f) => s + f[1], 0) + (fps.length - 1) * 1.2, td = Math.max(...fps.map(f => f[2])), side = Math.max(4.6, tw + 2, td + 2);
        if (p.w == null) p.w = side; if (p.d == null) p.d = side;
        let x0 = (p.w - tw) / 2; rel[p.id] = fps.map(([o, w, d]) => { const r = [o, x0, (p.d - d) / 2]; x0 += w + 1.2; return r; });
        continue;
      }
      mem.forEach((o, i) => { if (o.row == null) o.row = 0; if (o.col == null) o.col = mem.filter((m, j) => j < i && (m.row || 0) === o.row).length; });
      const cols = Math.max(...mem.map(o => o.col)) + 1, rows = Math.max(...mem.map(o => o.row)) + 1;
      const fp = (o) => { const f = footprint({ ...o, x: 0, y: 0, at: null }); return [f[2], f[3]]; };
      const colW = Array(cols).fill(0), rowD = Array(rows).fill(0);
      mem.forEach(o => { const [w, d] = fp(o); colW[o.col] = Math.max(colW[o.col], w); rowD[o.row] = Math.max(rowD[o.row], d); });
      const cx = colW.map((_, c) => padS + colW.slice(0, c).reduce((a, b) => a + b, 0) + c * gx), ry = rowD.map((_, r) => padB + rowD.slice(0, r).reduce((a, b) => a + b, 0) + r * gy);
      rel[p.id] = mem.map(o => { const [w, d] = fp(o); return [o, cx[o.col] + (colW[o.col] - w) / 2, ry[o.row] + (rowD[o.row] - d) / 2]; });
      if (p.w == null) p.w = Math.max(6, cx[cols - 1] + colW[cols - 1] + padS, p.name ? p.name.length * 0.78 + 2 : 0); // wide enough for its name
      if (p.d == null) p.d = Math.max(6, ry[rows - 1] + rowD[rows - 1] + padF);
    }
    // plates: lanes along y, each lane a line along x
    const free = plates.filter(p => (p.x == null || p.y == null) && !lower(p));
    if (free.length) {
      const lanes = {}; free.forEach(p => { const ln = p.float ? -1 : (p.lane || 0); (lanes[ln] = lanes[ln] || []).push(p); });
      const keys = Object.keys(lanes).map(Number).filter(k => k >= 0).sort((a, b) => a - b);
      let y = 0;
      for (const ln of keys) { let x = 0; const ps = lanes[ln]; for (const p of ps) { if (p.w == null) p.w = 8; if (p.d == null) p.d = 8; const al = p.alignTo && plates.find(q => q.id === p.alignTo); if (al && al.x != null) x = al.x; p.x = x; p.y = y; x += p.w + pgap; } y += Math.max(...ps.map(p => p.d)) + pgap + 1; }
    }
    const placeMembers = (p) => { for (const [o, rx, ry] of rel[p.id] || []) {
      const f = footprint({ ...o, x: 0, y: 0, at: null });
      o.x = p.x + rx - f[0]; o.y = p.y + ry - f[1];
      if (o.z === 0.6 && !AUTOZ.has(o)) o.z = (p.z || 0) + (p.thick || 0.6);
    } };
    plates.filter(p => !(p.float && (p.x == null || p.y == null)) && !lower(p)).forEach(placeMembers);
    // A stack. Every slab under another takes the top slab's footprint. Only a strip of a lower slab shows, along its
    // two front edges and as wide as the gap to the slab above, so what stands on it goes in that strip: one row
    // along the front-left edge, behind the slab's name. A pin goes on a filled dot of the slab's pattern.
    const topOf = (p) => tops.get(p);
    for (const p of plates.filter(lower)) {
      const T = topOf(p), up = plateById[p.under];
      if (p.x == null) p.x = T.x; if (p.y == null) p.y = T.y; if (p.w == null) p.w = T.w; if (p.d == null) p.d = T.d;
      const top = (p.z || 0) + (p.thick || 0.6), strip = Math.max(1, (up.z || 0) - top), nameD = p.edgeName || p.name ? 2.0 : 0.9;
      const mem = objs.filter(o => o.zone === p.id && (o.x == null || o.y == null) && !o.on);
      let x = p.x + 1.0, back = 0; // back: how far behind the first row the current row sits
      for (const o of mem) {
        if (o.kind === 'pin') { // the key for the slab's pattern: on a filled dot in the part that shows, toward the front-right
          const shows = ([cx, cy]) => cx > p.x + p.w - strip + 0.3 || cy > p.y + p.d - strip + 0.3;
          const pool = p.texture && p.texture.kind === 'dots' ? [...dotCells(p).on].filter(shows) : [];
          const want = [p.x + p.w - 1.1, p.y + p.d * 0.4], best = pool.sort((a, b) => Math.hypot(a[0] - want[0], (a[1] - want[1]) * 0.5) - Math.hypot(b[0] - want[0], (b[1] - want[1]) * 0.5))[0];
          o.x = best ? +best[0].toFixed(3) : want[0]; o.y = best ? +best[1].toFixed(3) : want[1];
          if (o.lab == null) o.lab = [150, 44]; // its note hangs out to the right of the stack, clear of the slab above
          continue;
        }
        const f = footprint({ ...o, x: 0, y: 0, at: null });
        if (x > p.x + 1.01 && x + f[2] > p.x + p.w - 0.6) { x = p.x + 1.0; back += f[3] + 0.6; } // the row is full: start another one behind it, still as far forward as it can be
        let ox = x, oy = p.y + p.d - nameD - f[3] - 0.2 - back;
        if (p.texture && p.texture.kind === 'grid' && o.kind === 'units' && Math.abs((o.cell || 0.9) + (o.gap != null ? o.gap : 0.25) - (p.texture.step || 1)) < 0.02) { const st = p.texture.step || 1, g0 = 0.9 + 0.11; ox = p.x + g0 + Math.ceil((x - p.x - g0) / st - 1e-6) * st; oy = p.y + g0 + Math.floor((oy - p.y - g0) / st + 1e-6) * st; } // blocks sit in the cells of a ruled floor
        o.x = ox - f[0]; o.y = oy - f[1]; x = ox + f[2] + 1.2;
      }
    }
    // floating plates sit directly above what they change (same screen column, so the drop line is vertical):
    // `above: id` names that object; `lift` (default 10) is how far back along x and y the plate moves.
    // Users of a slab: floating plates whose `above` names a plate. They sit above and behind it, each where the line
    // to the thing it calls needs no turn on the floor: the first level with its target along x, the last along y, and
    // any other straight above it on the page. When that would crowd them, they are spread evenly in one level row.
    for (const T of plates) {
      const us = plates.filter(p => userOf(p) === T); if (!us.length) continue;
      us.forEach(p => { if (p.w == null) p.w = 5.4; if (p.d == null) p.d = 5.4; });
      const wmax = Math.max(...us.map(p => Math.max(p.w, p.d))), up = Math.max(...us.map(p => (p.z || 0) + 0.6)) - ((T.z || 0) + (T.thick || 0.6));
      const sum = T.x + T.y - wmax - 2 * up + 4, u0 = T.x - (T.y + T.d) + wmax * 0.3, u1 = T.x + T.w - T.y - wmax * 0.3, near = 6; // sum: x + y of a centre (how far back); u: x - y (where across the page); near: the end users sit this much nearer
      const target = (p) => { const mine = new Set(objs.filter(o => o.zone === p.id).map(o => o.id)); // the first thing on the slab that a line joins to something on this user's plate
        for (const a of arrows) { const o = byId[mine.has(a.from) ? a.to : mine.has(a.to) ? a.from : '']; if (o && o.zone === T.id && o.x != null && o.y != null) { const f = footprint(o); return [f[0] + f[2] / 2, f[1] + f[3] / 2]; } } return null; };
      let slots = us.map((p, i) => { const t = target(p); if (!t) return null;
        if (us.length > 1 && i === 0) return { u: sum + near - 2 * t[1], s: sum + near };
        if (us.length > 1 && i === us.length - 1) return { u: 2 * t[0] - (sum + near), s: sum + near };
        return { u: t[0] - t[1], s: sum }; });
      if (!slots.every(Boolean) || !slots.every((sl, i) => i === 0 || sl.u - slots[i - 1].u >= 2 * wmax + 0.8)) { // spread evenly; on a small slab the row runs wider than the slab rather than let two users overlap
        const step = us.length > 1 ? Math.max((u1 - u0) / (us.length - 1), 2 * wmax + 0.8) : 0, mid = (u0 + u1) / 2;
        slots = us.map((p, i) => ({ u: mid + (i - (us.length - 1) / 2) * step, s: sum })); }
      us.forEach((p, i) => { const { u, s } = slots[i]; p.x = (s + u) / 2 - p.w / 2; p.y = (s - u) / 2 - p.d / 2; USERP.add(p); placeMembers(p); });
    }
    let fx = 2;
    for (const p of plates.filter(p => p.float && (p.x == null || p.y == null))) {
      if (p.w == null) p.w = 8; if (p.d == null) p.d = 6;
      const t = p.above && byId[p.above], first = (rel[p.id] || [])[0];
      if (t && first) {
        const [tx, ty, tw, td] = footprint(t), k = p.lift != null ? p.lift : 6, [mw, md] = (() => { const f = footprint({ ...first[0], x: 0, y: 0, at: null }); return [f[2], f[3]]; })();
        p.x = tx + tw / 2 - k - (first[1] + mw / 2); p.y = ty + td / 2 - k - (first[2] + md / 2);
      } else { p.x = fx; p.y = -p.d - 4; fx += p.w + pgap; }
      placeMembers(p);
    }
    for (const o of objs) if (o.on && byId[o.on]) { const b = byId[o.on]; if (o.x == null) o.x = b.x; if (o.y == null) o.y = b.y; if (o.w === 4) o.w = b.w; if (o.d === 4) o.d = b.d; o.z = (b.z != null ? b.z : 0.6) + (b.h || 0); }
    for (const o of objs) { if (o.x == null) o.x = 0; if (o.y == null) o.y = 0; }
  }
  // Floor routing for arrows without `p`: leave the face that looks at the target, run along the floor in at most
  // three straight legs, arrive on the facing side. Several arrows on one face spread out along it.
  // `n` on an arrow (a count) sets the band width like a Sankey, and becomes the label when there is none.
  function routeArrows(arrows, objs, L, plates = []) {
    const by = Object.fromEntries(objs.map(o => [o.id, o]));
    const ends = [], floors = [];
    for (const a of arrows) {
      if (a.p || !by[a.from] || !by[a.to]) continue;
      if (a.hop && by[a.hop]) { // a skip drawn over the control: along the floor, straight up, across above the arch, straight down, on to the target
        const s0 = by[a.from], t0 = by[a.to], g = by[a.hop], [sx, sy, sw, sd] = footprint(s0), [tx, ty, tw, td] = footprint(t0), [gx, gy, gw, gd] = footprint(g);
        const z0 = (s0.z != null ? s0.z : 0.6) + 0.2, peak = (g.z || 0.6) + (g.h || 5) + 2.2, cl = 2;
        const scy = sy + sd / 2, tcy = ty + td / 2, ltr = sx + sw <= gx + 0.01 && tx >= gx + gw - 0.01, rtl = tx + tw <= gx + 0.01 && sx >= gx + gw - 0.01;
        if (ltr) a.p = [[sx + sw, scy, z0], [gx - cl, scy, z0], [gx - cl, scy, peak], [gx + gw + cl, tcy, peak], [gx + gw + cl, tcy, z0], [tx, tcy, z0]];
        else if (rtl) a.p = [[sx, scy, z0], [gx + gw + cl, scy, z0], [gx + gw + cl, scy, peak], [gx - cl, tcy, peak], [gx - cl, tcy, z0], [tx + tw, tcy, z0]];
        else a.p = [[sx + sw / 2, sy + sd / 2, z0 + (s0.h || 1)], [gx + gw / 2, gy + gd / 2, peak], [tx + tw / 2, ty + td / 2, (t0.z || 0.6) + (t0.kind === 'people' ? 2 : t0.h || 1)]];
        if (a.over == null) a.over = true; if (a.red == null) a.red = true; if (a.lat == null) a.lat = 0.5; a.hopPeak = true; a.auto = true; continue;
      }
      const s = by[a.from], t = by[a.to], [sx, sy, sw, sd] = footprint(s), [tx, ty, tw, td] = footprint(t);
      const zs = (s.z != null ? s.z : 0.6) + 0.2, zt = (t.z != null ? t.z : 0.6) + 0.2, z = a.z != null ? a.z : Math.min(zs, zt);
      if (Math.abs(zs - zt) > 1.5) { // between floors: drop straight down (or up) from the middle of one to the other
        const hi = zs > zt ? s : t, lo = hi === s ? t : s, [hx, hy, hw, hd] = footprint(hi), [lx, ly, lw, ld] = footprint(lo);
        const top = [lx + lw / 2, ly + ld / 2, (lo.z || 0.6) + (lo.kind === 'people' ? 2 : lo.h || 0)], bot = [hx + hw / 2, hy + hd / 2, hi.z || 0.6];
        a._diag = hi === s ? [bot, top] : [top, bot]; floors.push(a); continue; // routed below, once the floor lines are known
      }
      if (a.fromSide || a.toSide) { // the author names the sides: a line leaves the middle of one and arrives at the middle of the other, with one turn or two
        const toward = tx >= sx + sw - 0.01 ? 'x+' : tx + tw <= sx + 0.01 ? 'x-' : ty >= sy + sd - 0.01 ? 'y+' : 'y-', flip = { 'x+': 'x-', 'x-': 'x+', 'y+': 'y-', 'y-': 'y+' };
        const so = a.fromSide || toward, si = a.toSide || flip[so];
        const port = ([x, y, w, d], side) => side === 'x+' ? [x + w, y + d / 2, z] : side === 'x-' ? [x, y + d / 2, z] : side === 'y+' ? [x + w / 2, y + d, z] : [x + w / 2, y, z];
        const p0 = port([sx, sy, sw, sd], so), p1 = port([tx, ty, tw, td], si), pts = [p0];
        if (Math.abs(p0[0] - p1[0]) > 0.01 && Math.abs(p0[1] - p1[1]) > 0.01) {
          if (so[0] !== si[0]) pts.push(so[0] === 'x' ? [p1[0], p0[1], z] : [p0[0], p1[1], z]); // the sides are at right angles: one turn
          else if (so[0] === 'x') { const mx = a.bend != null ? a.bend : (p0[0] + p1[0]) / 2; pts.push([mx, p0[1], z], [mx, p1[1], z]); } // the sides face each other: two turns
          else { const my = a.bend != null ? a.bend : (p0[1] + p1[1]) / 2; pts.push([p0[0], my, z], [p1[0], my, z]); }
        }
        pts.push(p1); a.p = pts; a.routed = true; a.sided = true; continue;
      }
      let face;
      if (tx >= sx + sw - 0.01) face = 'x+'; else if (tx + tw <= sx + 0.01) face = 'x-'; else if (ty >= sy + sd - 0.01) face = 'y+'; else face = 'y-';
      a._r = { s: [sx, sy, sw, sd], t: [tx, ty, tw, td], z, face };
      ends.push(a);
    }
    // spread ports: arrows on the same face of the same object fan out along it, ordered by where the other end is
    const groups = {}, add = (k, v) => (groups[k] = groups[k] || []).push(v);
    for (const a of ends) { const f = a._r.face; add(a.from + '|s|' + f, [a, 's']); add(a.to + '|t|' + f, [a, 't']); }
    for (const g of Object.values(groups)) {
      const key = ([a, end]) => { const o = end === 's' ? a._r.t : a._r.s; return a._r.face[0] === 'x' ? o[1] + o[3] / 2 : o[0] + o[2] / 2; };
      g.sort((p, q) => key(p) - key(q));
      g.forEach(([a, end], i) => { const box = a._r[end], len = a._r.face === 'x+' ? box[3] : box[2]; a._r['o' + end] = (i - (g.length - 1) / 2) * Math.min(1.1, len / (g.length + 1)); });
    }
    for (const a of ends) {
      // a gate is passed through, not stopped at: lines into and out of it meet at the middle of the arch
      // a line meets a long gate in its own lane (the other end's y, kept inside the span), so lines through a wall stay straight
      const lane = (r, other, ax) => { const c = ax === 'x' ? other[1] + other[3] / 2 : other[0] + other[2] / 2, lo = (ax === 'x' ? r[1] : r[0]) + 0.8, hi = (ax === 'x' ? r[1] + r[3] : r[0] + r[2]) - 0.8; return Math.max(lo, Math.min(hi, c)); };
      if (by[a.to].kind === 'gate') { const r = a._r.t, ax = a._r.face[0], m = lane(r, a._r.s, ax); a._r.t = ax === 'x' ? [r[0] + r[2] / 2, m - 0.01, 0.01, 0.02] : [m - 0.01, r[1] + r[3] / 2, 0.02, 0.01]; if (a.clip == null) a.clip = false; }
      if (by[a.from].kind === 'gate') { const r = a._r.s, ax = a._r.face[0], m = lane(r, a._r.t, ax); a._r.s = ax === 'x' ? [r[0] + r[2] / 2, m - 0.01, 0.01, 0.02] : [m - 0.01, r[1] + r[3] / 2, 0.02, 0.01]; }
      const { s: [sx, sy, sw, sd], t: [tx, ty, tw, td], z, face } = a._r, os = a._r.os || 0, ot = a._r.ot || 0;
      const scx = sx + sw / 2, scy = sy + sd / 2, tcx = tx + tw / 2, tcy = ty + td / 2;
      const others = objs.filter(o => o.id !== a.from && o.id !== a.to && !(o.z > z + 2)).map(o => [...footprint(o), o.kind === 'gate' ? 1.1 : 0.25]);
      // route along `ax` ('x' or 'y') from (u0,v0) to (u1,v1) in local coords where u runs along ax; try bends and detours, keep the cheapest
      const route = (ax, u0, v0, u1, v1, sv, tv) => { // sv/tv: [lo, hi] of each end's face along v, so a port can slide to line up
        const loc = others.map(([ox, oy, ow, od, e]) => ax === 'x' ? [ox, oy, ow, od, e] : [oy, ox, od, ow, e]);
        const segHit = (p, q) => loc.filter(([ou, ov, ow, od, e]) => Math.abs(p[1] - q[1]) < 1e-6 ? (p[1] > ov - e && p[1] < ov + od + e && Math.max(p[0], q[0]) > ou - e && Math.min(p[0], q[0]) < ou + ow + e) : (p[0] > ou - e && p[0] < ou + ow + e && Math.max(p[1], q[1]) > ov - e && Math.min(p[1], q[1]) < ov + od + e)).length;
        const cost = (pts) => { let h = 0, L = 0; for (let i = 1; i < pts.length; i++) { h += segHit(pts[i - 1], pts[i]); L += Math.abs(pts[i][0] - pts[i - 1][0]) + Math.abs(pts[i][1] - pts[i - 1][1]); } return h * 100 + L + pts.length * 1.5; };
        const leg3 = (m) => [[u0, v0], [m, v0], [m, v1], [u1, v1]], dir = Math.sign(u1 - u0) || 1;
        const cands = a.bend != null ? [leg3(a.bend)] : [leg3((u0 + u1) / 2), leg3(u0 + dir * 0.9), leg3(u1 - dir * 0.9)];
        if (a.bend == null && Math.abs(v0 - v1) < 0.3) cands.unshift([[u0, v0], [u1, v0]]);
        // when the two faces overlap along v, a straight line beats a small zig-zag: slide one port to meet the other
        const inside = (v, r) => r && v > r[0] + 0.3 && v < r[1] - 0.3;
        if (a.bend == null && inside(v0, tv)) cands.push([[u0, v0], [u1, v0]]);
        if (a.bend == null && inside(v1, sv)) cands.push([[u0, v1], [u1, v1]]);
        const lo = Math.min(u0, u1), hi = Math.max(u0, u1), block = loc.filter(([ou, , ow]) => ou + ow > lo && ou < hi);
        if (a.bend == null && block.length) for (const vd of [Math.max(...block.map(b => b[1] + b[3] + b[4])) + 0.8, Math.min(...block.map(b => b[1] - b[4])) - 0.8]) cands.push([[u0, v0], [u0 + dir * 0.9, v0], [u0 + dir * 0.9, vd], [u1 - dir * 0.9, vd], [u1 - dir * 0.9, v1], [u1, v1]]);
        const best = cands.sort((p, q) => cost(p) - cost(q))[0];
        return best.map(([u, v]) => (ax === 'x' ? [u, v, z] : [v, u, z]));
      };
      if (face === 'x+') a.p = route('x', sx + sw, scy + os, tx, tcy + ot, [sy, sy + sd], [ty, ty + td]);
      else if (face === 'y+') a.p = route('y', sy + sd, scx + os, ty, tcx + ot, [sx, sx + sw], [tx, tx + tw]);
      else if (face === 'y-') a.p = route('y', sy, scx + os, ty + td, tcx + ot, [sx, sx + sw], [tx, tx + tw]);
      else { // a return to something earlier in the flow runs behind the row, so it never crosses the front strip
        const yb = a.bend != null ? a.bend : Math.min(sy, ty) - 1.8, x0 = scx + os, x1 = tcx + ot;
        a.p = [[x0, sy, z], [x0, yb, z], [x1, yb, z], [x1, ty, z]];
      }
      delete a._r; a.routed = true;
    }
    // Between floors. A line leaves along the upper floor, goes straight down just past the slab's front edge, and
    // runs along the lower floor. When the lower thing sits right below the edge the line lands on its top; when it is
    // under the slab itself the line runs to the point above it and goes down through the slab. Each arrow tries a few
    // such paths and keeps the cheapest: short, few turns, not on top of another line, not through another thing.
    const legs3 = (q) => q.slice(1).map((b, i) => [q[i], b]), level = (A, B) => Math.abs(A[2] - B[2]) < 1e-6;
    const routeCost = (pts, a) => {
      const others = arrows.filter(o => o !== a && o.p && o.p.length > 1).flatMap(o => legs3(o.p));
      let c = pts.length * 1.5;
      { const A = pts[pts.length - 2], B = pts[pts.length - 1]; if (level(A, B)) c += Math.max(0, 6 - Math.abs(A[0] - B[0]) - Math.abs(A[1] - B[1])) * 3; } // a short last run reads as a hook at the target
      for (const [A, B] of legs3(pts)) {
        c += Math.abs(A[0] - B[0]) + Math.abs(A[1] - B[1]) + Math.abs(A[2] - B[2]) * 0.5;
        if (!level(A, B)) { // a drop must not come down inside another thing, or down the same column as another line
          const zl = Math.min(A[2], B[2]);
          for (const [C, D] of others) if (!level(C, D) && Math.abs(C[0] - A[0]) < 0.5 && Math.abs(C[1] - A[1]) < 0.5 && Math.min(Math.max(A[2], B[2]), Math.max(C[2], D[2])) - Math.max(zl, Math.min(C[2], D[2])) > 0.3) c += 100;
          for (const o of objs) { if (o.id === a.from || o.id === a.to || o.kind === 'pin') continue; const oz = o.z != null ? o.z : 0.6, [ox, oy, ow, od] = footprint(o); if (zl >= oz - 0.1 && zl < oz + (o.h || 1) && A[0] > ox - 0.2 && A[0] < ox + ow + 0.2 && A[1] > oy - 0.2 && A[1] < oy + od + 0.2) c += 100; }
          continue;
        }
        const ax = Math.abs(A[1] - B[1]) < 1e-6 ? 0 : 1, lo = Math.min(A[ax], B[ax]), hi = Math.max(A[ax], B[ax]);
        for (const [C, D] of others) {
          if (!level(C, D) || Math.abs(C[2] - A[2]) > 0.5) continue;
          const bx = Math.abs(C[1] - D[1]) < 1e-6 ? 0 : Math.abs(C[0] - D[0]) < 1e-6 ? 1 : -1; if (bx < 0) continue;
          const clo = Math.min(C[bx], D[bx]), chi = Math.max(C[bx], D[bx]);
          if (bx === ax) { if (Math.abs(A[1 - ax] - C[1 - ax]) < 0.9 && Math.min(hi, chi) - Math.max(lo, clo) > 0.3) c += 100; } // on top of another line, or close enough that two arrowheads would touch
          else if (C[ax] > lo + 0.05 && C[ax] < hi - 0.05 && A[bx] > clo + 0.05 && A[bx] < chi - 0.05) c += 8;                     // crosses one
        }
        for (const q of plates) { const nm = q.edgeName || (q.name && q.nameAt !== 'back' ? q.name : ''); if (!nm || Math.abs(q.z + (q.thick || 0.6) + 0.2 - A[2]) > 0.5) continue; // its name runs along the front-left strip
          const nx0 = q.x + 0.4, nx1 = q.x + 1 + nm.length * 0.8, ny0 = q.y + q.d - 1.9, ny1 = q.y + q.d;
          if (ax === 1 ? (A[0] > nx0 && A[0] < nx1 && hi > ny0 + 0.2 && lo < ny1 + 0.2) : (A[1] > ny0 && A[1] < ny1 && hi > nx0 && lo < nx1)) c += 30; }
        for (const o of objs) { if (o.id === a.from || o.id === a.to || o.kind === 'pin') continue; const oz = o.z != null ? o.z : 0.6; if (Math.abs(oz + 0.2 - A[2]) > 0.5) continue; const [ox, oy, ow, od] = footprint(o), e = 0.25;
          if (ax === 0 ? (A[1] > oy - e && A[1] < oy + od + e && hi > ox - e && lo < ox + ow + e) : (A[0] > ox - e && A[0] < ox + ow + e && hi > oy - e && lo < oy + od + e)) c += 100; }
      }
      return c;
    };
    const floorCands = (hi, lo) => {
      const [hx, hy, hw, hd] = footprint(hi), [lx, ly, lw, ld] = footprint(lo);
      const hz = hi.z != null ? hi.z : 0.6, lz = lo.z != null ? lo.z : 0.6, zh = hz + 0.2, zl = lz + 0.2, lt = lz + (lo.kind === 'people' ? 2 * (lo.size || 1) : lo.h || 0);
      const hcx = hx + hw / 2, hcy = hy + hd / 2, lcx = lx + lw / 2, lcy = ly + ld / 2;
      const pu = plates.find(q => Math.abs(q.z + (q.thick || 0.6) - hz) < 0.31 && hcx > q.x - 0.05 && hcx < q.x + q.w + 0.05 && hcy > q.y - 0.05 && hcy < q.y + q.d + 0.05); // the slab the upper thing stands on
      if (!pu) return [];
      const out = [], clamp = (v, a, b) => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v))), m = 1.1;
      if (lcx > pu.x + 0.2 && lcx < pu.x + pu.w - 0.2 && lcy > pu.y + 0.2 && lcy < pu.y + pu.d - 0.2) { // the lower thing is under this slab: to a point above it, then down through
        const sx = Math.min(1.1, lw / 3), sy = Math.min(1.1, ld / 3);
        for (const [tx, ty] of [[lcx, lcy], [lcx - sx, lcy], [lcx + sx, lcy], [lcx, lcy - sy], [lcx, lcy + sy]]) { // a few landing points, so several lines into one thing do not share a drop
          let pts;
          if (tx >= hx && tx <= hx + hw && ty >= hy && ty <= hy + hd) pts = [[tx, ty, zh]];
          else if (ty > hy + hd || ty < hy) { const ue = clamp(tx, hx + 0.4, hx + hw - 0.4); pts = [[ue, ty > hy ? hy + hd : hy, zh], [ue, ty, zh]]; if (Math.abs(ue - tx) > 0.05) pts.push([tx, ty, zh]); }
          else { const ue = clamp(ty, hy + 0.4, hy + hd - 0.4); pts = [[tx > hx ? hx + hw : hx, ue, zh], [tx, ue, zh]]; if (Math.abs(ue - ty) > 0.05) pts.push([tx, ty, zh]); }
          pts.push([tx, ty, lt]); out.push({ p: pts, top: true });
        }
        return out;
      }
      for (const ax of ['x', 'y']) { // v runs out past the edge, u runs along it
        const T = ax === 'y' ? (q) => q : ([u, v, z]) => [v, u, z];
        const [hu0, hu1, hv1] = ax === 'y' ? [hx, hx + hw, hy + hd] : [hy, hy + hd, hx + hw];
        const [lu0, lu1, lv0, lv1] = ax === 'y' ? [lx, lx + lw, ly, ly + ld] : [ly, ly + ld, lx, lx + lw];
        const ve = ax === 'y' ? pu.y + pu.d : pu.x + pu.w, lcu = (lu0 + lu1) / 2, lcv = (lv0 + lv1) / 2, vE = ve + m;
        if (lcv <= ve + 0.2) continue; // the lower thing is not out past this edge
        const su = Math.min(1.1, (lu1 - lu0) / 3), sv = Math.min(1.1, (lv1 - lv0) / 3);
        if (lo.kind === 'gate') { // a gate is passed through, not landed on: come down beside it and go in at its side
          for (const side of [lu1 + 1.6, lu0 - 1.6]) { const ue = clamp(side, hu0 + 0.4, hu1 - 0.4), tv = clamp(vE, lv0 + 0.8, lv1 - 0.8); if ((ue > lu1 + 0.5 || ue < lu0 - 0.5) && tv > ve + 0.5) out.push({ p: [[ue, hv1, zh], [ue, tv, zh], [ue, tv, zl], [ue > lu1 ? lu1 : lu0, tv, zl]].map(T), top: true }); }
        }
        for (const off of [0, -su, su, 'lo', 'hi']) { // the last two: the ends of the upper thing's face, for a second line out of the same thing
          let ue = off === 'lo' ? hu0 + 0.5 : off === 'hi' ? hu1 - 0.5 : clamp(lcu + off, hu0 + 0.4, hu1 - 0.4); if (typeof off === 'string' && hu1 - hu0 < 2.2) continue;
          if (ue <= lu0 + 0.3 && hu1 - 0.1 > lu0 + 0.3) ue = Math.min(hu1 - 0.1, lu0 + 0.6);        // slide the port to the end of the face when that puts the drop over the lower thing
          else if (ue >= lu1 - 0.3 && hu0 + 0.1 < lu1 - 0.3) ue = Math.max(hu0 + 0.1, lu1 - 0.6);
          const inU = ue > lu0 + 0.3 && ue < lu1 - 0.3, start = [ue, hv1, zh];
          if (inU && lv1 - 0.4 >= ve + 0.5 && lv0 <= vE + 0.3) { const vd = clamp(vE, Math.max(lv0 + 0.4, ve + 0.5), lv1 - 0.4); out.push({ p: [start, [ue, vd, zh], [ue, vd, lt]].map(T), top: true, pen: lo.kind === 'gate' ? 20 : 0 }); } // right below the edge: land on its top
          else if (inU && lv0 > vE) out.push({ p: [start, [ue, vE, zh], [ue, vE, zl], [ue, lv0, zl]].map(T) });                                                                                     // further out, in line: straight on to its back
          else if (!inU) {
            const us = ue < lcu ? lu0 : lu1;
            for (const tv of [lcv, lcv - sv, lcv + sv]) { // on along v, then across to its side
              if (tv >= vE + 0.3) out.push({ p: [start, [ue, vE, zh], [ue, vE, zl], [ue, tv, zl], [us, tv, zl]].map(T) });
              else if (tv > ve + 0.5) out.push({ p: [start, [ue, tv, zh], [ue, tv, zl], [us, tv, zl]].map(T) });
            }
            if (lv0 > vE + 0.3) for (const tu of [lcu, lcu - su, lcu + su]) out.push({ p: [start, [ue, vE, zh], [ue, vE, zl], [tu, vE, zl], [tu, lv0, zl]].map(T) }); // across first, then on to its back
          }
        }
      }
      return out;
    };
    for (const a of floors) {
      const s = by[a.from], t = by[a.to], hi = (s.z != null ? s.z : 0.6) > (t.z != null ? t.z : 0.6) ? s : t, lo = hi === s ? t : s;
      const dg = a._diag, plumb = Math.abs((dg[0][0] - dg[1][0]) - (dg[0][1] - dg[1][1])) < 0.05; // straight down the page already: a floating plate set right above its target
      const cands = plumb || a.n != null || a.w != null || a.tether ? [] : floorCands(hi, lo); // a count band or a tether is one shape along the whole path: it keeps the straight line
      if (!cands.length) { a.p = a._diag; a.auto = true; delete a._diag; continue; } // no slab to leave from, or the lower thing is behind it: the straight line, drawn on top as before
      const best = cands.map(c => [routeCost(c.p, a) + (c.pen || 0), c]).sort((u, v) => u[0] - v[0])[0][1];
      a.p = hi === s ? best.p : best.p.slice().reverse(); a.auto = true; a.axisAuto = true; delete a._diag;
      if (best.top && hi === s && a.clip == null) a.clip = false; // it ends on the top face, at the point it lands on
      if (best.top) a.onTop = true;
    }
    const withN = arrows.filter(a => a.n != null && !a.tether);
    if (withN.length) {
      const max = Math.max(...withN.map(a => a.n)), wmax = L.flowWidth || 18;
      for (const a of withN) { if (a.w == null) a.w = Math.max(2.5, (wmax * a.n) / max); if (a.label == null) a.label = Number(a.n).toLocaleString('en-US') + (a.unit ? ' ' + a.unit : ''); }
    }
  }

  function draw(svg, scene, opts) {
    const asked = (!opts.lookChosen && root.ISO_LOOK_OVERRIDE) || opts.look || 'outline', look = LOOK_ALIAS[asked] || asked; // ISO_LOOK_OVERRIDE: set by iso-check --look, to see a page in another look
    if (!LOOKS.includes(look) && root.console) root.console.warn(`IsoMap: unknown look "${asked}". Looks: ${LOOKS.join(', ')}`);
    const shaded = look === 'shaded' || look === 'quiet', quiet = look === 'quiet', lit = look !== 'outline', dark = look === 'lit-dark';
    const S = opts.scale || 15, C = 0.8660254 * S, H = 0.5 * S;
    const P = (x, y, z) => [(x - y) * C, (x + y) * H - z * S];
    const B = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    const grow = (sx, sy, pad = 0) => { B.x0 = Math.min(B.x0, sx - pad); B.y0 = Math.min(B.y0, sy - pad); B.x1 = Math.max(B.x1, sx + pad); B.y1 = Math.max(B.y1, sy + pad); };
    let curPolys = null; // screen polygons of the object being drawn, kept for audit()
    const pts = (arr) => {
      const sp = arr.map(([x, y, z]) => { const [a, b] = P(x, y, z); grow(a, b); return [a, b]; });
      if (curPolys) curPolys.push(sp);
      return sp.map(([a, b]) => a.toFixed(1) + ',' + b.toFixed(1)).join(' ');
    };
    const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
    const floorM = [C, H, -C, H]; // floor (x, y) -> screen, before the z shift
    const floor = (z) => `matrix(${C.toFixed(4)},${H.toFixed(4)},${(-C).toFixed(4)},${H.toFixed(4)},0,${(-z * S).toFixed(4)})`;
    const pal = Object.assign({}, dark ? PAL_DARK : quiet ? PAL_QUIET : shaded ? PAL_SHADED : PAL, opts.palettes || {});
    const plateStyle = Object.assign({}, dark ? PLATE_DARK : quiet ? PLATE_QUIET : shaded ? PLATE_SHADED : PLATE, opts.plateStyles || {});
    const logos = opts.logos || {};

    // states: one scene, several renders (before / after, today / planned)
    const st = opts.state;
    const pick = (list) => (list || []).filter(o => !o.in || (st && o.in.includes(st))).map(o => { const ov = st && o.states && o.states[st]; if (!ov) return o; const c = Object.assign({}, o, ov); if (AUTOZ.has(o) && ov.z == null) delete c.z; return c; });
    const plates = pick(scene.plates), objs = pick(scene.objs), arrows = pick(scene.arrows), STEPS = scene.steps || [];
    // defaults, so a missing size draws something sensible instead of NaN geometry
    for (const o of objs) {
      const kd = KINDS[o.kind || 'box'] || KINDS.box;
      if (o.z == null || AUTOZ.has(o)) { o.z = 0.6; AUTOZ.add(o); }
      if (o.kind !== 'people') { if (o.w == null) o.w = 4; if (o.d == null) o.d = kd.d || 4; if (o.h == null) o.h = kd.h != null ? kd.h : 2; }
    }
    { // a stack: plates that name the slab they sit `under` step down from it by one gap, and are drawn as thick slabs with no drop lines
      const pid = Object.fromEntries(plates.map(p => [p.id, p])), tops = stackTops(plates), gapZ = (scene.layout && scene.layout.stackGap) || 5.8;
      const depth = (p) => { let n = 0, q = p; while (tops.has(q) && n < 60) { q = pid[q.under]; n++; } return n; };
      for (const T of new Set(tops.values())) {
        const chain = [T, ...plates.filter(p => tops.get(p) === T)], deepest = Math.max(...chain.map(depth));
        for (const p of chain) { if (p.thick == null) p.thick = 0.9; if (p.drops == null) p.drops = false; }
        const typed = chain.find(p => p.z != null && !STACKZ.has(p)), base = typed ? typed.z - (deepest - depth(typed)) * gapZ : 0; // a z typed on one slab moves the whole stack
        for (const p of chain) if (p.z == null || STACKZ.has(p)) { p.z = base + (deepest - depth(p)) * gapZ; STACKZ.add(p); }
      }
      for (const p of plates) if (p.float && p.above && pid[p.above] && (p.z == null || STACKZ.has(p))) { const T = pid[p.above]; p.z = (T.z || 0) + (T.thick || 0.6) + (p.lift != null ? p.lift : 4.8); STACKZ.add(p); if (p.drops == null) p.drops = false; } // a user's plate floats above the slab it uses
    }
    for (const p of plates) { if (p.z == null) p.z = p.level != null ? p.level * 6 : p.float ? 6 : 0; if (p.ticks && !p.nameAt) p.nameAt = 'back'; }
    for (const o of objs) if (AUTOZ.has(o) && o.zone) { const zp = plates.find(q => q.id === o.zone); if (zp) o.z = (zp.z || 0) + (zp.thick || 0.6); } // no z given: it stands on its plate's top, with or without typed x and y, and before anything is stacked on it
    layoutScene(plates, objs, scene.layout || {}, arrows);
    routeArrows(arrows, objs, scene.layout || {}, plates);

    svg.innerHTML = '';
    svg.classList.remove('look-ink', 'look-outline', 'look-lit', 'look-lit-dark', 'look-shaded', 'look-quiet'); svg.classList.add('look-' + look); if (look === 'outline') svg.classList.add('look-ink'); if (shaded) svg.classList.add('look-shaded');
    const defs = el('defs', {}, svg);
    let clipN = 0;
    const uid = 'iso' + Math.random().toString(36).slice(2, 7);
    const gradCache = {}, hatchCache = {};
    const grad = (c) => { // lit faces darken toward the floor, like ambient occlusion
      if (gradCache[c]) return gradCache[c];
      const id = `${uid}g${Object.keys(gradCache).length}`, lg = el('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      el('stop', { offset: '0%', 'stop-color': shade(c, dark ? 0.04 : 0.1) }, lg); el('stop', { offset: '100%', 'stop-color': shade(c, dark ? -0.28 : -0.1) }, lg);
      return (gradCache[c] = `url(#${id})`);
    };
    const hatch = (c) => {
      if (hatchCache[c]) return hatchCache[c];
      const id = `${uid}h${Object.keys(hatchCache).length}`, pt = el('pattern', { id, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(35)' }, defs);
      el('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: c, 'stroke-width': 1.6, opacity: 0.55 }, pt);
      return (hatchCache[c] = `url(#${id})`);
    };
    if (dark) el('rect', { x: -1e5, y: -1e5, width: 2e5, height: 2e5, fill: '#07090C', class: 'room' }, svg);
    const gradTopCache = {};
    const gradTop = (c) => { // shaded: the top face catches the light from the back-left and falls off toward the front-right
      if (gradTopCache[c]) return gradTopCache[c];
      const id = `${uid}t${Object.keys(gradTopCache).length}`, lg = el('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
      el('stop', { offset: '0%', 'stop-color': shade(c, 0.55) }, lg); el('stop', { offset: '100%', 'stop-color': shade(c, -0.035) }, lg);
      return (gradTopCache[c] = `url(#${id})`);
    };
    const gradSideCache = {};
    const gradSide = (c) => { // shaded: side faces are lit at the top edge and darken toward the floor (ambient occlusion)
      if (gradSideCache[c]) return gradSideCache[c];
      const id = `${uid}s${Object.keys(gradSideCache).length}`, lg = el('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      el('stop', { offset: '0%', 'stop-color': shade(c, 0.1) }, lg); el('stop', { offset: '55%', 'stop-color': c }, lg); el('stop', { offset: '100%', 'stop-color': shade(c, dark ? -0.3 : -0.16) }, lg);
      return (gradSideCache[c] = `url(#${id})`);
    };
    const roundCache = {};
    const gradRound = (p) => { // shaded: a drum or a body reads round when light falls across it
      const key = p.l + p.r; if (roundCache[key]) return roundCache[key];
      const id = `${uid}r${Object.keys(roundCache).length}`, lg = el('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
      el('stop', { offset: '0%', 'stop-color': shade(p.l, -0.05) }, lg); el('stop', { offset: '24%', 'stop-color': shade(p.l, 0.42) }, lg); el('stop', { offset: '58%', 'stop-color': p.r }, lg); el('stop', { offset: '100%', 'stop-color': shade(p.r, -0.16) }, lg);
      return (roundCache[key] = `url(#${id})`);
    };
    const roundPath = (sp, r) => { // a polyline with eased corners
      const f = (q) => q[0].toFixed(1) + ',' + q[1].toFixed(1);
      if (sp.length < 3) return 'M' + sp.map(f).join(' L');
      let d = 'M' + f(sp[0]);
      for (let i = 1; i < sp.length - 1; i++) {
        const [px, py] = sp[i - 1], [cx, cy] = sp[i], [nx, ny] = sp[i + 1], l1 = Math.hypot(cx - px, cy - py) || 1, l2 = Math.hypot(nx - cx, ny - cy) || 1, rr = Math.min(r, l1 / 2, l2 / 2);
        d += ` L${f([cx - ((cx - px) / l1) * rr, cy - ((cy - py) / l1) * rr])} Q${f([cx, cy])} ${f([cx + ((nx - cx) / l2) * rr, cy + ((ny - cy) / l2) * rr])}`;
      }
      return d + ' L' + f(sp[sp.length - 1]);
    };
    if (shaded) {
      const av = el('linearGradient', { id: uid + 'aov', x1: 0, y1: 0, x2: 0, y2: 1 }, defs); el('stop', { offset: '35%', 'stop-color': '#1B2A4A', 'stop-opacity': 0 }, av); el('stop', { offset: '100%', 'stop-color': '#1B2A4A', 'stop-opacity': dark ? 0.4 : 0.2 }, av);
      const f2 = el('filter', { id: uid + 'cast', x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs); el('feGaussianBlur', { stdDeviation: 7 }, f2);
      const f3 = el('filter', { id: uid + 'ao', x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs); el('feGaussianBlur', { stdDeviation: 2.2 }, f3);
      const f4 = el('filter', { id: uid + 'ground', x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs); el('feGaussianBlur', { stdDeviation: 16 }, f4);
      const f5 = el('filter', { id: uid + 'chip', x: '-20%', y: '-40%', width: '140%', height: '200%' }, defs); el('feDropShadow', { dx: 0, dy: 1.2, stdDeviation: 1.6, 'flood-color': '#1B2A4A', 'flood-opacity': 0.14 }, f5);
      const pt = el('pattern', { id: uid + 'dots', width: 1.5, height: 1.5, patternUnits: 'userSpaceOnUse' }, defs); el('circle', { cx: 0.75, cy: 0.75, r: 0.055, fill: dark ? '#3A4654' : '#B9C3CE' }, pt);
    }
    if (lit) { const f = el('filter', { id: uid + 'blur', x: '-20%', y: '-20%', width: '140%', height: '140%' }, defs); el('feGaussianBlur', { stdDeviation: 3 }, f); }

    let boxN = 0;
    function box(g, x, y, z, w, d, h, p, extra = {}) {
      const top = [[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]];
      const left = [[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]];
      const right = [[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]];
      const sw = extra.sw || 1, dash = extra.dash || '';
      const fl = lit && !dark ? shade(p.l, -0.04) : p.l, fr = lit && !dark ? shade(p.r, -0.1) : p.r;
      if (shaded && !dash) {
        const rad = Math.max(0, Math.min(extra.r != null ? extra.r : 0.34, w * 0.24, d * 0.24)), N = rad > 0.02 ? 7 : 1;
        const ring = []; // rounded outline on the floor, in order: back, right, front, left
        const corner = (cx, cy, a0) => { for (let i = 0; i <= N; i++) { const a = a0 + (Math.PI / 2) * (i / N); ring.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]); } };
        if (N === 1) ring.push([x, y], [x + w, y], [x + w, y + d], [x, y + d]);
        else { corner(x + rad, y + rad, Math.PI); corner(x + w - rad, y + rad, -Math.PI / 2); corner(x + w - rad, y + d - rad, 0); corner(x + rad, y + d - rad, Math.PI / 2); }
        const T = ring.map(([a, b]) => P(a, b, z + h)), Bm = ring.map(([a, b]) => P(a, b, z));
        const reg = (sp) => { sp.forEach(([a, b]) => grow(a, b)); if (curPolys) curPolys.push(sp); return sp.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '); };
        let iMax = 0, iMin = 0, iFront = 0;
        T.forEach((q, i) => { if (q[0] > T[iMax][0]) iMax = i; if (q[0] < T[iMin][0]) iMin = i; if (q[1] > T[iFront][1]) iFront = i; });
        const n = T.length, run = (from, to) => { const out = []; for (let i = from; ; i = (i + 1) % n) { out.push(i); if (i === to) break; } return out; };
        const low = run(iMax, iMin); // the visible lower edge of the top: right corner, round the front, to the left corner
        const line = extra.line;
        if (h > 0.02) {
          const skirt = [...low.map(i => T[i]), ...low.slice().reverse().map(i => Bm[i])];
          const xl = T[iMin][0], xr = T[iMax][0], xf = T[iFront][0], W = Math.max(1, xr - xl), bl = Math.max(0.02, Math.min(0.2, (rad * C * 1.1) / W));
          const fpos = (xf - xl) / W, id = uid + 'b' + (boxN++);
          const lg = el('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: xl.toFixed(1), y1: 0, x2: xr.toFixed(1), y2: 0 }, defs);
          el('stop', { offset: 0, 'stop-color': shade(p.l, -0.05) }, lg); el('stop', { offset: Math.max(0.01, fpos - bl).toFixed(3), 'stop-color': p.l }, lg);
          if (rad > 0.05 && h > 0.5) el('stop', { offset: fpos.toFixed(3), 'stop-color': shade(p.l, 0.3) }, lg); // the rounded front edge catches the light
          el('stop', { offset: Math.min(0.99, fpos + bl).toFixed(3), 'stop-color': p.r }, lg); el('stop', { offset: 1, 'stop-color': shade(p.r, -0.07) }, lg);
          const sp = reg(skirt);
          el('polygon', { points: sp, fill: `url(#${id})`, stroke: line || (quiet ? p.s : shade(p.r, -0.24)), 'stroke-width': line ? 0.9 : quiet ? 0.9 : 0.7, 'stroke-opacity': line ? 0.5 : quiet ? 0.75 : 0.55, 'stroke-linejoin': 'round', class: 'f' }, g);
          if (h > 0.3) el('polygon', { points: sp, fill: `url(#${uid}aov)`, 'pointer-events': 'none' }, g);
        }
        el('polygon', { points: reg(T), fill: gradTop(p.t), stroke: line || (quiet ? p.s : shade(p.l, -0.16)), 'stroke-width': line ? 0.9 : quiet ? 0.9 : 0.7, 'stroke-opacity': line ? 0.5 : quiet ? 0.75 : 0.5, 'stroke-linejoin': 'round', class: 'f' }, g);
        if (extra.rim !== false && h > 0.02) el('polyline', { points: low.map(i => T[i][0].toFixed(1) + ',' + T[i][1].toFixed(1)).join(' '), fill: 'none', stroke: '#FFFFFF', 'stroke-width': h > 0.9 ? 1.3 : 0.9, 'stroke-opacity': dark ? 0.35 : 0.9, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', class: 'rim', 'pointer-events': 'none' }, g);
        return;
      }
      for (const [face, fill, side] of [[left, fl, 1], [right, fr, 1], [top, p.t, 0]]) {
        const a = { points: pts(face), 'stroke-linejoin': 'round', class: 'f' };
        if (!lit) Object.assign(a, { fill, stroke: p.s, 'stroke-width': sw, 'stroke-dasharray': dash });
        else if (dash) Object.assign(a, { fill: side && h > 0.3 ? grad(fill) : fill, 'fill-opacity': 0.55, stroke: p.s, 'stroke-width': 0.9, 'stroke-dasharray': dash });
        else Object.assign(a, { fill: side && h > 0.3 ? grad(fill) : fill, stroke: side ? shade(fill, -0.06) : fill, 'stroke-width': 0.6 });
        el('polygon', a, g);
      }
    }
    function prism(g, ring, z, h, p, extra = {}) { // ring: convex footprint on the floor, listed back, right, front, left
      const T = ring.map(([a, b]) => P(a, b, z + h)), Bm = ring.map(([a, b]) => P(a, b, z)), n = T.length;
      const reg = (sp) => { sp.forEach(([a, b]) => grow(a, b)); if (curPolys) curPolys.push(sp); return sp.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '); };
      let iMax = 0, iMin = 0; T.forEach((q, i) => { if (q[0] > T[iMax][0]) iMax = i; if (q[0] < T[iMin][0]) iMin = i; });
      const low = []; for (let i = iMax; ; i = (i + 1) % n) { low.push(i); if (i === iMin) break; }
      const dash = extra.dash || '', sw = extra.sw || 1;
      for (let j = 0; j < low.length - 1; j++) { // one side face per visible edge; an edge that runs down to the left faces left
        const a = low[j], b = low[j + 1], facesLeft = T[b][1] < T[a][1], tone = facesLeft ? p.l : p.r;
        const at = { points: reg([T[a], T[b], Bm[b], Bm[a]]), 'stroke-linejoin': 'round', class: 'f' };
        if (shaded && !dash) Object.assign(at, { fill: h > 0.3 ? gradSide(tone) : tone, stroke: quiet ? p.s : shade(p.r, -0.24), 'stroke-width': quiet ? 0.9 : 0.7, 'stroke-opacity': quiet ? 0.75 : 0.55 });
        else if (!lit || dash) Object.assign(at, { fill: tone, 'fill-opacity': lit && dash ? 0.55 : 1, stroke: p.s, 'stroke-width': sw, 'stroke-dasharray': dash });
        else Object.assign(at, { fill: h > 0.3 ? grad(tone) : tone, stroke: shade(tone, -0.06), 'stroke-width': 0.6 });
        el('polygon', at, g);
      }
      const top = { points: reg(T), 'stroke-linejoin': 'round', class: 'f' };
      if (shaded && !dash) Object.assign(top, { fill: gradTop(p.t), stroke: quiet ? p.s : shade(p.l, -0.16), 'stroke-width': quiet ? 0.9 : 0.7, 'stroke-opacity': quiet ? 0.75 : 0.5 });
      else if (!lit || dash) Object.assign(top, { fill: p.t, 'fill-opacity': lit && dash ? 0.55 : 1, stroke: p.s, 'stroke-width': sw, 'stroke-dasharray': dash });
      else Object.assign(top, { fill: p.t, stroke: p.t, 'stroke-width': 0.6 });
      el('polygon', top, g);
      if (shaded && !dash) el('polyline', { points: low.map(i => T[i][0].toFixed(1) + ',' + T[i][1].toFixed(1)).join(' '), fill: 'none', stroke: '#FFFFFF', 'stroke-width': 1.2, 'stroke-opacity': 0.9, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'pointer-events': 'none' }, g);
    }
    function filled(g, o, p, fx, part) { // progress: the done share solid, the rest a dashed ghost
      const f = Math.max(0, Math.min(1, o.fill)), ghost = dark ? { t: '#1A2129', l: '#141A21', r: '#10151B', s: p.s } : { t: '#FFFFFF', l: '#F7F8FA', r: '#EEF1F4', s: p.s };
      if (f > 0) part(o.z, o.h * f, p, fx);
      if (f < 1) part(o.z + o.h * f, o.h * (1 - f), ghost, { ...fx, dash: '3 3', sw: 1 });
    }
    function ellipsePoly(cx, cy, rx, ry, n = 16) { const a = []; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; a.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]); } return a; }
    function person(g, cx, cy, z, p, faded, img, sz = 1) {
      const r = 0.42 * sz, h = 1.5 * sz;
      const [bx, by] = P(cx, cy, z), [tx, ty] = P(cx, cy, z + h);
      const rx = r * S * 1.2247, ry = r * S * 0.7071, ps = lit ? shade(p.r, -0.15) : p.s;
      grow(bx, by, rx); grow(tx, ty - (img ? 26 * Math.max(1, sz * 0.85) : 12 * sz), rx);
      if (curPolys) curPolys.push([[bx - rx, ty - 12 * sz], [bx + rx, ty - 12 * sz], [bx + rx, by + ry], [bx - rx, by + ry]]);
      const pg = el('g', { opacity: faded ? 0.5 : 1 }, g);
      el('ellipse', { cx: bx, cy: by, rx, ry, fill: shaded ? gradRound(p) : p.r, stroke: shaded ? 'none' : ps, class: 'f' }, pg);
      el('rect', { x: bx - rx, y: ty, width: 2 * rx, height: by - ty, fill: shaded ? gradRound(p) : lit ? grad(p.l) : p.l, stroke: 'none' }, pg);
      if (!shaded) { el('line', { x1: bx - rx, y1: ty, x2: bx - rx, y2: by, stroke: ps }, pg); el('line', { x1: bx + rx, y1: ty, x2: bx + rx, y2: by, stroke: ps }, pg); }
      el('ellipse', { cx: tx, cy: ty, rx, ry, fill: p.t, stroke: shaded ? shade(p.l, -0.04) : ps, 'stroke-width': shaded ? 0.6 : 1, class: 'f' }, pg);
      if (img) { // a face photo as the head: real people read faster than icons
        const id = `${uid}c${clipN++}`, R = 10.5 * Math.max(1, sz * 0.85), hy = ty - R - 2.5;
        const cp = el('clipPath', { id }, defs); el('circle', { cx: tx, cy: hy, r: R }, cp);
        el('circle', { cx: tx, cy: hy, r: R + 1.4, fill: dark ? '#07090C' : '#FFFFFF', stroke: ps, 'stroke-width': 1.2 }, pg);
        el('image', { href: img, x: tx - R, y: hy - R, width: 2 * R, height: 2 * R, 'clip-path': `url(#${id})`, preserveAspectRatio: 'xMidYMid slice' }, pg);
        if (curPolys) curPolys.push([[tx - R, hy - R], [tx + R, hy - R], [tx + R, hy + R], [tx - R, hy + R]]);
      } else el('circle', { cx: tx, cy: ty - 7 * sz, r: 4.6 * sz, fill: shaded ? gradTop(shade(p.t, 0.35)) : p.t, stroke: shaded ? shade(p.r, -0.06) : ps, 'stroke-width': shaded ? 0.7 : 1 }, pg);
    }
    function cyl(g, x, y, z, w, d, h, p, extra = {}) { // a data store: drum with two bands
      const cx = x + w / 2, cy = y + d / 2, r = Math.min(w, d) / 2;
      const [bx, by] = P(cx, cy, z), [tx, ty] = P(cx, cy, z + h);
      const rx = r * S * 1.2247, ry = r * S * 0.7071, sw = extra.sw || 1, dash = extra.dash || '', st2 = lit && !dash ? shade(p.r, -0.08) : p.s;
      grow(bx - rx, by + ry); grow(bx + rx, ty - ry);
      if (curPolys) curPolys.push([...ellipsePoly(tx, ty, rx, ry).filter(q => q[1] <= ty + 1e-6).sort((u, v) => u[0] - v[0]), ...ellipsePoly(bx, by, rx, ry).filter(q => q[1] >= by - 1e-6).sort((u, v) => v[0] - u[0])]); // the drum's outline, in order round it: over the top from left to right, down the right side, back under the base. Out of order, a line arriving from the left was never cut at the drum's edge and its head ended up behind it
      const op = lit && dash ? 0.55 : 1;
      if (shaded && !dash) {
        const side = `M${bx - rx},${ty} L${bx - rx},${by} A${rx},${ry} 0 0 0 ${bx + rx},${by} L${bx + rx},${ty} A${rx},${ry} 0 0 1 ${bx - rx},${ty} Z`;
        el('path', { d: side, fill: gradRound(p), class: 'f' }, g);
        el('path', { d: side, fill: `url(#${uid}aov)`, 'pointer-events': 'none' }, g);
        if (extra.bands !== false) for (const k2 of [1 / 3, 2 / 3]) { const yy = by - (by - ty) * k2; el('path', { d: `M${bx - rx},${yy} A${rx},${ry} 0 0 0 ${bx + rx},${yy}`, fill: 'none', stroke: shade(p.r, -0.22), 'stroke-width': 0.8, opacity: 0.4 }, g); el('path', { d: `M${bx - rx},${yy + 1.2} A${rx},${ry} 0 0 0 ${bx + rx},${yy + 1.2}`, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 0.8, opacity: 0.35 }, g); }
        el('path', { d: side, fill: 'none', stroke: quiet ? p.s : shade(p.r, -0.24), 'stroke-width': quiet ? 0.9 : 0.7, 'stroke-opacity': quiet ? 0.75 : 0.5, 'pointer-events': 'none' }, g);
        el('ellipse', { cx: tx, cy: ty, rx, ry, fill: gradTop(p.t), stroke: quiet ? p.s : shade(p.l, -0.16), 'stroke-width': quiet ? 0.9 : 0.7, 'stroke-opacity': quiet ? 0.75 : 0.5, class: 'f' }, g);
        el('path', { d: `M${tx - rx},${ty} A${rx},${ry} 0 0 0 ${tx + rx},${ty}`, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 1.3, 'stroke-opacity': dark ? 0.35 : 0.9, 'pointer-events': 'none' }, g);
        return;
      }
      el('path', { d: `M${bx - rx},${ty} L${bx - rx},${by} A${rx},${ry} 0 0 0 ${bx},${by + ry} L${tx},${ty + ry} Z`, fill: lit ? grad(p.l) : p.l, 'fill-opacity': op, class: 'f' }, g);
      el('path', { d: `M${tx},${ty + ry} L${bx},${by + ry} A${rx},${ry} 0 0 0 ${bx + rx},${by} L${bx + rx},${ty} Z`, fill: lit ? grad(p.r) : p.r, 'fill-opacity': op, class: 'f' }, g);
      if (extra.bands !== false) for (const k of [1 / 3, 2 / 3]) { const yy = by - (by - ty) * k; el('path', { d: `M${bx - rx},${yy} A${rx},${ry} 0 0 0 ${bx + rx},${yy}`, fill: 'none', stroke: st2, 'stroke-width': 0.8, opacity: 0.55 }, g); }
      if (!lit || dash) el('path', { d: `M${bx - rx},${ty} L${bx - rx},${by} A${rx},${ry} 0 0 0 ${bx + rx},${by} L${bx + rx},${ty}`, fill: 'none', stroke: p.s, 'stroke-width': lit ? 0.9 : sw, 'stroke-dasharray': dash, class: 'f' }, g);
      el('ellipse', { cx: tx, cy: ty, rx, ry, fill: p.t, 'fill-opacity': op, stroke: lit && !dash ? st2 : p.s, 'stroke-width': lit ? 0.6 : sw, 'stroke-dasharray': dash, class: 'f' }, g);
    }
    function icon(g, name, x, y, z, size) {
      const d = ICON[name] || logos[name];
      if (!d) return;
      const wrap = el('g', { transform: floor(z) }, g);
      const inner = el('g', { transform: `translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})` }, wrap);
      if (typeof d === 'object') el('path', { d: d.d, fill: 'none', stroke: d.stroke || (dark ? '#E9EDF1' : '#3C4856'), 'stroke-width': d.sw || 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, inner);
      else el('path', { d, fill: ICON_FILL[name] || (opts.logoFills && opts.logoFills[name]) || '#18212A' }, inner);
    }
    function floorText(g, text, x, y, z, size, fill, cls = 'plate-name') {
      const wrap = el('g', { transform: floor(z) }, g);
      const t = el('text', { x, y, 'font-size': size, fill, 'font-weight': 700, 'letter-spacing': size * 0.12, class: 'mono ' + cls }, wrap);
      t.textContent = text;
      return t;
    }

    const L0 = el('g', { class: 'plates' }, svg), Lrim = el('g', { class: 'rims' }, svg), Lsh = el('g', { class: 'shadows' }, svg), L1 = el('g', { class: 'arrows' }, svg),
      L2 = el('g', { class: 'objs' }, svg), L1b = el('g', { class: 'arrows over' }, svg), L3 = el('g', { class: 'labels' }, svg), L4 = el('g', { class: 'dots' }, svg);
    const groups = {}, polys = {}, plateNames = [], deferred = [], labelSpecs = [], trustPlates = [], later2 = [], anchors = {}, items = [], offAxis = [], boxOf = {}, physics = { cycles: 0 }, hopKeys = new Map(), arrowSegs = {}, worldOrd = new Map();
    const k = { S, C, H, P, el, pts, box, prism, cyl, person, icon, floor, floorText, grow, pal, opts, defs, filled, lit, dark, shaded, L3, grad, uid, uidN: (() => { let n = 0; return () => n++; })(), later: (fn) => deferred.push(fn), addPoly: (sp) => { if (curPolys) curPolys.push(sp); } };

    // dotted drop lines under floating plates (z > 0)
    for (const p of plates) if (p.z > 0 && p.drops !== false) for (const [cx, cy] of [[p.x, p.y + p.d], [p.x + p.w, p.y + p.d]]) {
      const zb = Math.max(0.6, ...plates.filter(q => q !== p && cx > q.x && cx < q.x + q.w && cy > q.y && cy < q.y + q.d && q.z + (q.thick || 0.6) <= p.z + 1e-6).map(q => q.z + (q.thick || 0.6))); // it lands on the plate below its corner, when there is one, and never runs on through it
      const [a, b] = P(cx, cy, zb), [c, d] = P(cx, cy, p.z);
      items.push({ el: el('line', { x1: a, y1: b, x2: c, y2: d, stroke: dark ? '#2E3843' : '#C2CBD4', 'stroke-dasharray': '2 5' }, L0), box: [cx, cy, zb, cx, cy, p.z] });
    }
    for (const p of [...plates].sort((p, q) => (p.z || 0) - (q.z || 0) || (p.x + p.y + p.w + p.d) - (q.x + q.y + q.w + q.d))) { // back to front
      const g = el('g', { class: 'obj plate', 'data-id': p.id, tabindex: opts.static ? -1 : 0, role: 'button', 'aria-label': p.tip ? p.tip.t : p.name || p.edgeName || p.id }, L0);
      const ps = plateStyle[p.pal] || plateStyle.gh;
      const TH = p.thick || 0.6;
      const under = plates.filter(q => q !== p && (q.z || 0) + (q.thick || 0.6) <= p.z + 1e-6 && q.x < p.x + p.w && p.x < q.x + q.w && q.y < p.y + p.d && p.y < q.y + q.d).sort((u, v) => v.z - u.z)[0];
      if (shaded && !ps.dash) {
        if (under) { // physics: a slab's shadow lands on the slab below it, and only there
          const uz = under.z + (under.thick || 0.6), dz = p.z - uz, a2 = Math.min(1.9, 0.22 * dz + 0.3), b2 = a2 /* the way every object's shadow falls: toward the viewer, straight down the page */, cid = uid + 'sclip' + k.uidN();
          const cc = under.sharp ? 0.3 : 1.0, ux0 = under.x, uy0 = under.y, ux1 = under.x + under.w, uy1 = under.y + under.d; // the slab's corners are round, so the clip cuts them off
          const cp = el('clipPath', { id: cid }, defs); el('polygon', { points: pts([[ux0 + cc, uy0, uz], [ux1 - cc, uy0, uz], [ux1, uy0 + cc, uz], [ux1, uy1 - cc, uz], [ux1 - cc, uy1, uz], [ux0 + cc, uy1, uz], [ux0, uy1 - cc, uz], [ux0, uy0 + cc, uz]]) }, cp);
          const sg = el('g', { 'clip-path': `url(#${cid})`, 'pointer-events': 'none', class: 'slab-shadow' }, Lsh);
          el('polygon', { points: [[p.x + a2, p.y + b2], [p.x + p.w + a2, p.y + b2], [p.x + p.w + a2, p.y + p.d + b2], [p.x + a2, p.y + p.d + b2]].map(([x, y]) => P(x, y, uz).map(n => n.toFixed(1)).join(',')).join(' '), fill: dark ? '#000000' : '#1B2A4A', opacity: dark ? 0.4 : 0.065, filter: `url(#${uid}ground)` }, sg);
          items.push({ el: sg, flat: uz, tier: 0 });
        } else if (p.z < 0.5) { // nothing below it but the page: one wide soft shadow
          const sh = [[p.x + 0.6, p.y + 0.6], [p.x + p.w + 1.4, p.y + 0.6], [p.x + p.w + 1.4, p.y + p.d + 1.4], [p.x + 0.6, p.y + p.d + 1.4]].map(([x, y]) => P(x, y, p.z - 0.5).map(n => n.toFixed(1)).join(',')).join(' ');
          el('polygon', { points: sh, fill: dark ? '#000000' : '#1B2A4A', opacity: dark ? 0.55 : 0.1, filter: `url(#${uid}ground)`, 'pointer-events': 'none' }, g);
        }
      }
      box(g, p.x, p.y, p.z, p.w, p.d, TH, ps, { dash: ps.dash, sw: 1.2, rim: false, line: ps.s, r: p.sharp ? 0.3 : 1.1 });
      const tz = p.z + TH;
      if (shaded && !ps.dash && !p.texture) { // a fine dot grid on the floor, in floor space, so it recedes with the plate
        const fg = el('g', { transform: floor(tz), 'pointer-events': 'none' }, g);
        el('rect', { x: p.x + 0.4, y: p.y + 0.4, width: p.w - 0.8, height: p.d - 0.8, fill: `url(#${uid}dots)`, opacity: 0.9 }, fg);
      }
      if (p.texture) { // the layer's own pattern, drawn in floor space so it recedes with the slab
        const tx0 = p.texture, tg = el('g', { transform: floor(tz), 'pointer-events': 'none', class: 'texture' }, g), tp = pal[tx0.pal] || pal.exist, m = 0.9;
        if (tx0.kind === 'dots') { // one dot per thing; `on` of them filled, scattered, with the count printed in the label
          const { cells, on: onSet } = dotCells(p);
          for (const c of cells) el('circle', { cx: c[0].toFixed(2), cy: c[1].toFixed(2), r: 0.27, fill: onSet.has(c) ? tp.r : (dark ? '#141B23' : '#FFFFFF'), stroke: onSet.has(c) ? tp.s : (dark ? '#56616D' : '#B7C1CC'), 'stroke-width': 0.05 }, tg);
        } else if (tx0.kind === 'rings') { // nested dashed frames: an engine, a core
          for (let q = 1; q <= (tx0.n || 4); q++) { const ins = q * (tx0.step || 1.15); if (p.w - 2 * ins < 1 || p.d - 2 * ins < 1) break; el('rect', { x: p.x + ins, y: p.y + ins, width: p.w - 2 * ins, height: p.d - 2 * ins, rx: 0.5, fill: 'none', stroke: tp.s, 'stroke-width': 0.06, 'stroke-dasharray': q % 2 ? '0.28 0.22' : '', opacity: 0.75 }, tg); }
        } else if (tx0.kind === 'grid') { // a ruled floor: storage, a table
          const st = tx0.step || 1; let dd = '';
          for (let x = p.x + m; x <= p.x + p.w - m + 1e-6; x += st) dd += `M${x.toFixed(2)} ${(p.y + m).toFixed(2)}V${(p.y + p.d - m).toFixed(2)}`;
          const yEnd = p.y + p.d - (p.name || p.edgeName ? 2.0 : m); dd = ''; for (let x = p.x + m; x <= p.x + p.w - m + 1e-6; x += st) dd += `M${x.toFixed(2)} ${(p.y + m).toFixed(2)}V${yEnd.toFixed(2)}`;
          for (let y = p.y + m; y <= yEnd + 1e-6; y += st) dd += `M${(p.x + m).toFixed(2)} ${y.toFixed(2)}H${(p.x + p.w - m).toFixed(2)}`;
          el('path', { d: dd, fill: 'none', stroke: tp.s, 'stroke-width': 0.045, opacity: 0.6 }, tg);
        }
      }
      if (p.edge === 'trust') { // a trust boundary: a strong band painted on the plate's own top, set in from the edge.
        // It is flat on purpose: a raised wall would have floor lines passing through it and would double the plate's
        // side on the front edges. Lines on the floor cross a line on the floor; a red ring marks each ungated crossing.
        const ins = shaded ? 0.45 : 0.35, bw = shaded ? 0.13 : 0.4, q = (x0, y0, x1, y1) => pts([[x0, y0, tz], [x1, y0, tz], [x1, y1, tz], [x0, y1, tz]]);
        const outer = q(p.x + ins, p.y + ins, p.x + p.w - ins, p.y + p.d - ins), inner = q(p.x + ins + bw, p.y + ins + bw, p.x + p.w - ins - bw, p.y + p.d - ins - bw);
        const ring = (str) => 'M' + str.split(' ').join(' L') + ' Z';
        el('path', { d: ring(outer) + ' ' + ring(inner), fill: ps.s, 'fill-rule': 'evenodd', opacity: dark ? 0.9 : 0.85, class: 'trust-band' }, g);
        trustPlates.push(p);
      }
      for (const sp of p.spans || []) { // a measured stretch of time on a timeline floor: a bracket with its length printed
        const tn = TONE[sp.tone || 'red'] || TONE.red, yy = sp.y != null ? p.y + p.d - sp.y : p.y + p.d * 0.45, [a, b] = P(sp.from, yy, tz), [c, d] = P(sp.to, yy, tz);
        const [a2, b2] = P(sp.from, yy - 0.6, tz), [c2, d2] = P(sp.to, yy - 0.6, tz);
        el('polyline', { points: `${a2},${b2} ${a},${b} ${c},${d} ${c2},${d2}`, fill: 'none', stroke: tn[0], 'stroke-width': 2, 'stroke-linejoin': 'round' }, g);
        if (sp.label) { const tt = el('text', { x: (a + c) / 2, y: (b + d) / 2 + 16, 'font-size': 11.5, 'font-weight': 700, fill: tn[0], 'text-anchor': 'middle', class: 'olab sub mono-sm span', 'data-for': p.id }, L3); tt.textContent = sp.label; grow((a + c) / 2, (b + d) / 2 + 20, 40); }
      }
      // a timeline floor: ticks across the plate at x positions, an optional red "now" line
      for (const t of p.ticks || []) {
        const [a, b] = P(t.at, p.y + 0.5, tz), [c, d] = P(t.at, p.y + p.d - 0.5, tz);
        el('line', { x1: a, y1: b, x2: c, y2: d, stroke: ps.s, 'stroke-width': 0.8, 'stroke-dasharray': '2 4', opacity: 0.7 }, g);
        if (t.label) floorText(g, t.label, t.at + 0.25, p.y + p.d - 0.8, tz, 0.85, ps.s, 'tick');
      }
      if (p.now != null) {
        const [a, b] = P(p.now, p.y + 0.3, tz), [c, d] = P(p.now, p.y + p.d - 0.3, tz);
        el('line', { x1: a, y1: b, x2: c, y2: d, stroke: '#D11F45', 'stroke-width': 2 }, g);
        floorText(g, 'NOW', p.now + 0.25, p.y + 1.6, tz, 0.85, '#D11F45', 'tick');
      }
      let tx = p.x + 0.9;
      if (p.logo && logos[p.logo]) { icon(g, p.logo, p.x + 1.7, p.y + p.d - 1.35, tz, 1.5); tx = p.x + 3.1; }
      const inset = p.edge === 'trust' ? 0.3 : 0, ny = p.nameAt === 'back' ? p.y + 1.6 + inset : p.y + p.d - 0.85 - inset;
      if (inset) tx += inset;
      if (p.name) plateNames.push({ id: p.id, plate: p, z: tz, el: floorText(g, p.name, tx, ny, tz, shaded ? 0.8 : 1.05, shaded ? shade(ps.s, dark ? 0.2 : -0.05) : ps.s) });
      if (p.edgeName) { // the layer's name written on its own front edge strip, large, so no leader is needed
        const wrapE = el('g', { transform: floor(tz) }, g), te = el('text', { x: p.x + 0.7, y: p.y + p.d - 0.62, 'font-size': p.edgeSize || 1.18, 'font-weight': 500, fill: dark ? '#E3E8ED' : '#2A343E', class: 'plate-edge' }, wrapE);
        te.textContent = '\u2192 ' + p.edgeName;
        if (p.edgeSub) { const ts = el('tspan', { fill: dark ? '#8C99A6' : '#7A8794', 'font-weight': 400 }, te); ts.textContent = '  ' + p.edgeSub; }
        plateNames.push({ id: p.id, plate: p, z: tz, el: te }); // an edge name is a plate name: labels keep off it and the check measures it
      }
      groups[p.id] = g; anchors[p.id] = P(p.x + p.w - 1.3, p.y + p.d * 0.5, tz);
      items.push({ el: g, box: [p.x, p.y, p.z, p.x + p.w, p.y + p.d, p.z + TH] });
    }

    const arrowEls = {}, arrowPts = {}, overKeys = new Set(), axisKeys = new Set(), landed = new Set(), sidedKeys = new Set();
    const aAll = (x) => [arrowEls[x], ...(arrowSegs[x] || []).map(s => s.el)]; // a line drawn piece by piece is several elements: light, dim and hide them together
    // painter order: front-most corner (x + y), then z
    const depth = (o) => o.kind === 'people' ? (o.at ? o.at[0][0] + o.at[0][1] : o.x + o.y) : (o.x + (o.w || 4)) + (o.y + (o.d || 3)) + (o.z || 0) * 0.2;
    const stepOf = {}; STEPS.forEach((s, i) => s.hot.forEach(id => { if (!(id in stepOf)) stepOf[id] = i + 1; }));
    const drawOrder = [];
    const byIdAll = Object.fromEntries(objs.map(o => [o.id, o]));
    for (const o of [...objs].sort((a, b) => depth(a) - depth(b))) {
      drawOrder.push(o.id);
      const shN = Lsh.childNodes.length;
      const g = el('g', { class: 'obj' + (o.faded ? ' faded' : '') + (o.hatch ? ' hatched' : ''), 'data-id': o.id, tabindex: opts.static ? -1 : 0, role: 'button', 'aria-label': o.tip ? o.tip.t : o.label }, L2);
      if (o.faded) g.setAttribute('opacity', '0.6');
      const p = o.ctx ? (dark ? CTX_DARK : CTX) : (pal[o.pal] || pal.exist);
      if (o.ctx) g.classList.add('ctx');
      const fx = { sw: o.strong ? 1.6 : 1.2, dash: o.faded ? '4 3' : '' };
      const kind = KINDS[o.kind || 'box'] || KINDS.box;
      curPolys = polys[o.id] = [];
      const res = kind.draw(k, g, o, p, fx) || {};
      curPolys = null;
      const top = res.top || [o.x + o.w / 2, o.y + o.d / 2, o.z + (o.h || 0)], foot = res.foot || [o.x + o.w, o.y + o.d, o.z];
      groups[o.id] = g; anchors[o.id] = P(...top);
      if (o.hatch) for (const pl of polys[o.id]) el('polygon', { points: pl.map(q => q.map(n => n.toFixed(1)).join(',')).join(' '), fill: hatch(p.s), stroke: 'none', 'pointer-events': 'none' }, g);
      if (shaded && (o.pal === 'gate' && (o.kind === 'gate') || o.hero) && !o.faded) {
        const e = 1.6, gp = [[o.x - e, o.y - e], [o.x + o.w + e, o.y - e], [o.x + o.w + e, o.y + o.d + e], [o.x - e, o.y + o.d + e]].map(([x, y]) => P(x, y, o.z).map(n => n.toFixed(1)).join(',')).join(' ');
        el('polygon', { points: gp, fill: p.r, opacity: dark ? 0.5 : 0.3, filter: `url(#${uid}ground)`, 'pointer-events': 'none' }, Lsh);
      }
      if (shaded && res.fp !== null && !o.faded) {
        const [fx0, fy0, fw, fd] = res.fp || [o.x, o.y, o.w, o.d], hh = Math.max(0.4, Math.min(6, (top[2] - o.z))), a = Math.min(3.2, 0.55 * hh + 0.3), b = a * 0.32, e = 0.12;
        const poly = (arr) => arr.map(([x, y]) => P(x, y, o.z).map(n => n.toFixed(1)).join(',')).join(' ');
        el('polygon', { points: poly([[fx0, fy0 + fd], [fx0, fy0], [fx0 + fw, fy0], [fx0 + fw + a, fy0 + b], [fx0 + fw + a, fy0 + fd + b], [fx0 + a, fy0 + fd + b]]), fill: dark ? '#000000' : '#1B2A4A', opacity: dark ? 0.5 : 0.11, filter: `url(#${uid}cast)` }, Lsh);
        el('polygon', { points: poly([[fx0 - e, fy0 - e], [fx0 + fw + e * 3, fy0 - e], [fx0 + fw + e * 3, fy0 + fd + e * 3], [fx0 - e, fy0 + fd + e * 3]]), fill: dark ? '#000000' : '#1B2A4A', opacity: dark ? 0.5 : 0.2, filter: `url(#${uid}ao)` }, Lsh);
      } else if (lit && res.fp !== null) { // a soft contact shadow under the footprint
        const [fx0, fy0, fw, fd] = res.fp || [o.x, o.y, o.w, o.d], e = 0.35;
        el('polygon', { points: [[fx0 - e, fy0 - e], [fx0 + fw + e * 2, fy0 - e], [fx0 + fw + e * 2, fy0 + fd + e * 2], [fx0 - e, fy0 + fd + e * 2]].map(([x, y]) => P(x, y, o.z).map(n => n.toFixed(1)).join(',')).join(' '), fill: '#000', opacity: dark ? 0.45 : 0.13, filter: `url(#${uid}blur)` }, Lsh);
      }

      if (Lsh.childNodes.length > shN) { const sg = el('g', { class: 'shadow-of', 'pointer-events': 'none' }, Lsh); while (Lsh.childNodes[shN] !== sg) sg.appendChild(Lsh.childNodes[shN]); items.push({ el: sg, flat: o.z, tier: 1 }); }
      { const fb = res.fp || [o.x, o.y, o.w, o.d]; let b0 = [fb[0], fb[1], fb[0] + fb[2], fb[1] + fb[3]];
        if (o.at) { const xs = o.at.map(q => q[0]), ys = o.at.map(q => q[1]); b0 = [Math.min(...xs) - 0.5, Math.min(...ys) - 0.5, Math.max(...xs) + 0.5, Math.max(...ys) + 0.5]; }
        if (!b0.every(Number.isFinite)) b0 = [top[0] - 1, top[1] - 1, top[0] + 1, top[1] + 1];
        boxOf[o.id] = [b0[0], b0[1], o.z, b0[2], b0[3], Math.max(top[2], o.z + 0.05)]; items.push({ el: g, box: boxOf[o.id] }); }
      // label above the top face, or below the foot; lab = [dx, dy] nudges it clear of neighbors
      const [dx, dy] = o.lab || [0, 0];
      let lx, ly;
      if (o.below) { const [, fy] = P(...foot), [cx] = P(top[0], top[1], o.z || 0); lx = cx + dx; ly = fy + 22 + dy; } // centered under the object, below its lowest corner
      else { const [tx, ty] = P(...top); const lift = shaded && res.fp !== null && o.kind !== 'people' ? Math.min(64, (((res.fp ? res.fp[2] : o.w) || 0) + ((res.fp ? res.fp[3] : o.d) || 0)) * H * 0.5) : 0; lx = tx + dx; ly = ty - (shaded ? 16 + lift : 14) + dy - (o.sub ? 13 : 0); }
      if (o.signal) { deferred.push(() => { // a thin pillar from the object's top with a mono chip: one number that matters, pinned to where it lives
        const sg = o.signal, tone = TONE[sg.tone || 'red'] || TONE.red, [px, py] = P(...top), hpx = (sg.h || 4) * S, cy = py - hpx;
        const gg = el('g', { class: 'signal', 'data-for': o.id }, L3);
        el('line', { x1: px, y1: py, x2: px, y2: cy, stroke: tone[0], 'stroke-width': 2, 'stroke-linecap': 'round' }, gg);
        el('circle', { cx: px, cy: py, r: 3, fill: tone[0] }, gg);
        const code = sg.code || '', cw = code ? Math.max(22, code.length * 7.6 + 6) : 0;
        const tt = el('text', { x: px + 6 + cw + 6, y: cy + 4.5, 'font-size': 12, 'font-weight': 700, fill: dark ? '#FFFFFF' : '#18212A', class: 'mono sig', 'data-for': o.id }, gg);
        tt.textContent = sg.text || '';
        const tw = (tt.getComputedTextLength && tt.getComputedTextLength()) || (sg.text || '').length * 7.5; // a zero measure means no layout: estimate
        const bg = el('rect', { x: px, y: cy - 10, width: tw + cw + 18, height: 20, fill: dark ? '#0F1419' : '#FFFFFF', stroke: tone[0], 'stroke-width': 1.2 }, gg);
        gg.insertBefore(bg, tt);
        if (code) { const cr = el('rect', { x: px, y: cy - 10, width: cw + 4, height: 20, fill: tone[0] }, gg); gg.insertBefore(cr, tt); const ct = el('text', { x: px + (cw + 4) / 2, y: cy + 4.2, 'font-size': 11, 'font-weight': 700, fill: '#FFFFFF', 'text-anchor': 'middle', class: 'mono' }, gg); ct.textContent = code; }
        // the chip grows to whichever side has less in the way (signal.side forces one): drawn after every object, so it can look
        const W = tw + cw + 18, hitsAt = (x0) => { let n = 0; for (const id in polys) { if (id === o.id) continue; for (let a = 0; a < 8; a++) for (let b = 0; b < 2; b++) { const q = [x0 + (W * (a + 0.5)) / 8, cy - 10 + (20 * (b + 0.5)) / 2]; if (polys[id].some(pl => inPoly(q, pl))) n++; } } return n; };
        const left = sg.side === 'left' || (sg.side !== 'right' && hitsAt(px - W) < hitsAt(px));
        if (left) gg.querySelectorAll('rect, text').forEach(e => e.setAttribute('x', (+e.getAttribute('x') - W).toFixed(1)));
        grow(left ? px - W - 4 : px, cy - 12); grow(left ? px : px + W + 4, cy);
      }); }
      if (!o.label && !o.sub) continue;
      const t1 = el('text', { x: lx, y: ly, 'font-size': shaded ? 11.5 : 13, 'font-weight': shaded ? 600 : 700, fill: o.ctx ? '#8C99A6' : o.pal === 'gate' ? '#B5153A' : '#18212A', 'text-anchor': 'middle', class: 'olab', 'data-for': o.id }, L3);
      t1.textContent = o.label || '';
      let t2 = null;
      if (o.sub) { t2 = el('text', { x: lx, y: ly + (shaded ? 13.5 : 14), 'font-size': shaded ? 10 : 11, fill: shaded ? '#637180' : '#45525F', 'text-anchor': 'middle', class: 'olab sub', 'data-for': o.id }, L3); t2.textContent = o.sub; }
      const w0 = o.label ? ((t1.getComputedTextLength && t1.getComputedTextLength()) || o.label.length * 7) : 0; // a zero measure means no layout: estimate
      let w = w0;
      if (shaded) { // the name sits in a small chip, like a tag in a product UI, so it never fights the drawing behind it
        const sw2 = t2 ? ((t2.getComputedTextLength && t2.getComputedTextLength()) || o.sub.length * 6.2) : 0;
        w = Math.max(w0, sw2);
        const hasB = stepOf[o.id] && o.label && opts.badges !== false, hasM = o.mark && MARK[o.mark] && o.label;
        const padL = hasB ? 25 : 9, padR = hasM ? 24 : 9, cy0 = ly - 14.5, ch = t2 ? 33.5 : 20.5;
        const chip = el('rect', { x: lx - w / 2 - padL, y: cy0, width: w + padL + padR, height: ch, rx: 7, fill: dark ? '#141B23' : '#FFFFFF', stroke: o.pal === 'gate' ? '#F3A6B5' : dark ? '#2E3843' : '#D9DFE7', 'stroke-width': 1, filter: `url(#${uid}chip)`, class: 'chip', 'data-for': o.id }, L3);
        L3.insertBefore(chip, t1);
        t1.setAttribute('text-anchor', 'start'); t1.setAttribute('x', (lx - w / 2).toFixed(1));
        if (t2) { t2.setAttribute('text-anchor', 'start'); t2.setAttribute('x', (lx - w / 2).toFixed(1)); }
        grow(lx - w / 2 - padL - 6, cy0 - 6); grow(lx + w / 2 + padR + 6, cy0 + ch + 8);
      }
      const n = stepOf[o.id];
      if (n && o.label && opts.badges !== false) { // step badge: its own class, because the label halo stroke would erase the number
        const bx = lx - w / 2 - 13, by = ly - (shaded ? 4 : 4.5);
        const bg = el('g', { class: 'badge', 'data-for': o.id }, L3);
        el('circle', { cx: bx, cy: by, r: shaded ? 7.4 : 8.5, fill: o.pal === 'gate' ? '#D11F45' : '#18212A' }, bg);
        el('text', { x: bx, y: by + (shaded ? 3.2 : 3.6), 'font-size': shaded ? 9 : 10, 'font-weight': 700, fill: '#FFFFFF', 'text-anchor': 'middle', class: 'mono' }, bg).textContent = n;
        grow(bx - 12, by);
      }
      if (o.mark && MARK[o.mark] && o.label) { // status glyph after the label: shape and color both say it
        const m = MARK[o.mark], mx = shaded ? lx - w / 2 + w0 + 6 : lx + w / 2 + 5, my = ly - 11.5;
        const mg = el('g', { class: 'badge mark', 'data-for': o.id, transform: `translate(${mx.toFixed(1)} ${my.toFixed(1)})` }, L3);
        el('rect', { width: 14, height: 14, rx: 2.5, fill: m.fill }, mg);
        el('path', { d: m.d, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, mg);
        if (o.mark === 'wait') el('circle', { cx: 7, cy: 7, r: 4.4, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 1.4 }, mg);
        grow(mx + 18, my);
      }
      labelSpecs.push({ id: o.id, o, top, foot, pinned: !!o.lab || opts.autoLabels === false, below: !!o.below, els: [...L3.querySelectorAll(`[data-for="${CSS.escape(o.id)}"]`)].filter(e => !e.closest('.signal')) });
    }
    deferred.forEach(fn => fn());
    later2.forEach(fn => fn());

    function clipToTarget(sp, target, source) {
      const inside = (q) => target.some(pl => inPoly(q, pl));
      const fromIn = (q) => source && source.some(pl => inPoly(q, pl));
      let L = 0; const seg = []; for (let i = 1; i < sp.length; i++) { const l = Math.hypot(sp[i][0] - sp[i - 1][0], sp[i][1] - sp[i - 1][1]); seg.push(l); L += l; }
      if (L < 30) return sp;
      let walked = 0;
      for (let i = 0; i < seg.length; i++) for (let s = 0; s <= seg[i]; s += 2) {
        const q = [sp[i][0] + (sp[i + 1][0] - sp[i][0]) * (seg[i] ? s / seg[i] : 0), sp[i][1] + (sp[i + 1][1] - sp[i][1]) * (seg[i] ? s / seg[i] : 0)];
        if (walked + s > L * 0.25 && inside(q) && !fromIn(q)) return [...sp.slice(0, i + 1), q];
        if (s + 2 > seg[i]) walked += seg[i];
      }
      return sp;
    }
    // arrows are drawn after the objects (their layer still sits under them), so each one can stop at the
    // visible outline of its target: the head then lands on the edge you can see, not behind the box.
    const bCross = [], byIdAll0 = Object.fromEntries(objs.map(o => [o.id, o]));
    const floorOf = (z) => { let best = null; for (const q of plates) { const tq = q.z + (q.thick || 0.6); if (z >= tq - 1e-6 && z - tq <= 0.45 && (best == null || tq > best)) best = tq; } return best; };
    for (const a of arrows) {
      const key = a.from + '>' + a.to;
      const g = el('g', { class: 'arrow' + (a.red ? ' red' : '') + (a.tether ? ' tether' : '') + (a.ctx ? ' ctx' : ''), 'data-from': a.from, 'data-to': a.to }, a.over ? L1b : L1);
      const tone = a.red ? TONE.red : a.ctx ? TONE.mute : (TONE[a.tone] || TONE.ink);
      const stroke = dark && !a.red && !a.tone ? '#C9D2DC' : tone[0];
      let sp = a.p.map(([x, y, z]) => P(x, y, z));
      const sp0 = sp.slice(), zs = a.p.map(q => q[2]), levels = Math.max(...zs) - Math.min(...zs) > 0.02;
      if (a.hopPeak) hopKeys.set(key, a.hop);
      if (a.over) overKeys.add(key);
      if (a.axisAuto) axisKeys.add(key);
      if (a.sided) sidedKeys.add(key);
      if (a.onTop) { const lowEnd = a.p[0][2] < a.p[a.p.length - 1][2] ? a.from : a.to; if (byIdAll0[lowEnd] && byIdAll0[lowEnd].kind !== 'gate') landed.add(lowEnd); } // a gate keeps its name over the arch
      const legOk = (A3, B3) => { const dx = Math.abs(A3[0] - B3[0]) > 1e-6, dy = Math.abs(A3[1] - B3[1]) > 1e-6, dz = Math.abs(A3[2] - B3[2]) > 1e-6; return dz ? ((!dx && !dy) || Math.abs((A3[0] - B3[0]) - (A3[1] - B3[1])) < 1e-6) : !(dx && dy); };
      let onAxes = true; for (let i = 0; i < a.p.length - 1; i++) if (!legOk(a.p[i], a.p[i + 1])) onAxes = false;
      if (!onAxes && !a.routed && !a.auto && !a.arc) offAxis.push(key); // only a path the author wrote is reported, and not one marked arc: true
      const multi = levels && onAxes && !a.tether && !a.w; // a line with a leg off the axes is drawn the old way, on top, and reported; so are a tether and a count band, which are one shape along the whole path
      if (a.sided && !a.over && polys[a.to] && a.clip !== false && a.p.length > 1) { // it stops at the side of the footprint; when the drawn thing is smaller than that, run on until it is reached
        const A3 = a.p[a.p.length - 2], B3 = a.p[a.p.length - 1], tg = byIdAll0[a.to] || {}, ax = Math.abs(B3[0] - A3[0]) > Math.abs(B3[1] - A3[1]) ? 0 : 1, reach = (ax === 0 ? tg.w : tg.d) || 3, far = B3.slice(); far[ax] += Math.sign(B3[ax] - A3[ax]) * reach;
        const longer = [...sp, P(...far)], cutAt = clipToTarget(longer, polys[a.to], polys[a.from]);
        sp = cutAt !== longer ? cutAt : clipToTarget(sp, polys[a.to], polys[a.from]);
      } else
      if (!a.over && polys[a.to] && a.clip !== false) sp = clipToTarget(sp, polys[a.to], polys[a.from]);
      sp.forEach(([x, y]) => grow(x, y, 6 + (a.w || 0) / 2));
      const ptsStr = sp.map(q => q.map(n => n.toFixed(1)).join(',')).join(' ');
      if (a.w) el('polyline', { points: ptsStr, fill: 'none', stroke: tone[1], 'stroke-width': a.w, 'stroke-linejoin': 'round', 'stroke-linecap': 'butt', opacity: dark ? 0.45 : 0.65, class: 'band' }, g);
      if (a.tether) el('polyline', { points: ptsStr, fill: 'none', stroke: dark ? '#8C99A6' : '#637180', 'stroke-width': 1.8, 'stroke-dasharray': '1 4.5', 'stroke-linecap': 'round' }, g);
      else if (multi) { // physics: a line that changes level is drawn piece by piece, so each piece is hidden by exactly what stands in front of it
        const inkc = !shaded ? stroke : a.red ? '#E0284F' : a.dash ? (dark ? '#8C99A6' : '#7A8794') : (stroke === '#18212A' ? '#2A343E' : stroke), dashes = a.red || a.dash ? (shaded ? '1.5 5.5' : '5 4') : '';
        const segList = arrowSegs[key] = [];
        const labelMid = {}; // per leg: the middle of its longest drawn piece, where a label can sit
        for (let i = 0; i < a.p.length - 1; i++) {
          const A3 = a.p[i], B3 = a.p[i + 1], same = (q) => Math.abs(A3[q] - B3[q]) < 1e-6, level = same(2), riser = !level, last = i === a.p.length - 2, lo = A3[2] <= B3[2] ? A3 : B3, hiP = lo === A3 ? B3 : A3, rise = Math.abs(A3[2] - B3[2]) + Math.abs(A3[0] - B3[0]);
          // a line straight up or down that meets a slab on the way is not drawn inside it: it stops under the slab and
          // goes on above it, with a small ring on the slab where it passes through
          const cut = riser && same(0) && same(1) ? plates.filter(q => lo[0] > q.x && lo[0] < q.x + q.w && lo[1] > q.y && lo[1] < q.y + q.d && q.z > lo[2] + 0.05 && q.z + (q.thick || 0.6) < hiP[2] + 0.45).sort((u, v) => u.z - v.z) : [];
          const pieces = []; // [from, to] in the direction of travel
          if (cut.length) {
            const zc = [lo[2]]; for (const q of cut) zc.push(q.z, q.z + (q.thick || 0.6)); zc.push(hiP[2]);
            const endK = last ? (lo === A3 ? zc.length - 2 : 0) : -1; // the piece the line ends on is kept however short it is: it carries the arrowhead
            for (let k = 0; k < zc.length; k += 2) if (zc[k + 1] - zc[k] > 0.25 || k === endK) { const l3 = [lo[0], lo[1], zc[k]], h3 = [lo[0], lo[1], zc[k + 1]]; pieces.push(lo === A3 ? [l3, h3] : [h3, l3]); }
            if (lo !== A3) pieces.reverse();
            for (const q of cut) { const qt = q.z + (q.thick || 0.6), [rx, ry] = P(lo[0], lo[1], qt), rg = el('g', { class: g.getAttribute('class') + ' seg via', 'data-from': a.from, 'data-to': a.to }, L1); el('circle', { cx: rx.toFixed(1), cy: ry.toFixed(1), r: 3, fill: dark ? '#141B23' : '#FFFFFF', stroke: inkc, 'stroke-width': 1.4 }, rg); segList.push({ el: rg, s0: [rx, ry], s1: [rx, ry] }); items.push({ el: rg, flat: qt, tier: 2 }); }
          } else pieces.push([A3, B3]);
          let far = -1;
          pieces.forEach(([a3, b3], k) => {
            const end = last && k === pieces.length - 1;
            let s0 = cut.length ? P(...a3) : sp0[i], s1 = cut.length ? P(...b3) : sp0[i + 1];
            if (end && polys[a.to] && a.clip !== false) { const c2 = clipToTarget([s0, s1], polys[a.to], null); if (c2.length > 1) { s0 = c2[0]; s1 = c2[c2.length - 1]; } }
            const sg = el('g', { class: g.getAttribute('class') + ' seg', 'data-from': a.from, 'data-to': a.to }, L1);
            el('path', { d: `M${s0[0].toFixed(1)} ${s0[1].toFixed(1)}L${s1[0].toFixed(1)} ${s1[1].toFixed(1)}`, fill: 'none', stroke: inkc, 'stroke-width': 1.6, 'stroke-dasharray': dashes, 'stroke-linecap': 'round', class: 'line' }, sg);
            if (end) { const ang = Math.atan2(s1[1] - s0[1], s1[0] - s0[0]), hk = shaded ? 9.5 : 8, hp = [[s1[0], s1[1]], [s1[0] - hk * Math.cos(ang - 0.42), s1[1] - hk * Math.sin(ang - 0.42)], [s1[0] - hk * Math.cos(ang + 0.42), s1[1] - hk * Math.sin(ang + 0.42)]]; el('polygon', { points: hp.map(q => q.map(n => n.toFixed(1)).join(',')).join(' '), fill: inkc, stroke: shaded ? inkc : 'none', 'stroke-width': shaded ? 1.2 : 0, 'stroke-linejoin': 'round' }, sg); }
            segList.push({ el: sg, s0, s1 });
            const len = Math.hypot(s1[0] - s0[0], s1[1] - s0[1]); if (len > far) { far = len; labelMid[i] = [(s0[0] + s1[0]) / 2, (s0[1] + s1[1]) / 2]; }
            const pl = a3[2] <= b3[2] ? a3 : b3, zf = level ? floorOf(a3[2]) : null;
            const onto = end && a.onTop && a.clip === false && groups[a.to] ? groups[a.to] : null; // it lands on that thing's top face, so it is drawn after it
            items.push(riser ? { el: sg, box: [pl[0], pl[1], pl[2], pl[0], pl[1], pl[2] + (cut.length ? Math.abs(a3[2] - b3[2]) : rise)], after: onto } : zf != null ? { el: sg, flat: zf, tier: 2 } : { el: sg, box: [Math.min(a3[0], b3[0]), Math.min(a3[1], b3[1]), Math.min(a3[2], b3[2]), Math.max(a3[0], b3[0]), Math.max(a3[1], b3[1]), Math.max(a3[2], b3[2])] });
          });
        }
        segList.mid = labelMid;
      } else {
        if (shaded) {
          const dstr = roundPath(sp, 6), ink = a.red ? '#E0284F' : a.dash ? (dark ? '#8C99A6' : '#7A8794') : stroke;
          el('path', { d: dstr, fill: 'none', stroke: dark ? '#07090C' : '#FFFFFF', 'stroke-width': 6.5, 'stroke-opacity': 0.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'halo' }, g);
          el('path', { d: dstr, fill: 'none', stroke: ink === '#18212A' ? '#2A343E' : ink, 'stroke-width': 1.6, 'stroke-dasharray': a.red || a.dash ? '1.5 5.5' : '', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'line' }, g);
        } else
        el('polyline', { points: ptsStr, fill: 'none', stroke, 'stroke-width': 1.6, 'stroke-dasharray': a.red || a.dash ? '5 4' : '', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
        const [x1, y1] = sp[sp.length - 2], [x2, y2] = sp[sp.length - 1];
        const ang = Math.atan2(y2 - y1, x2 - x1), hk = a.w ? Math.max(8, a.w * 0.45 + 6) : shaded ? 9.5 : 8;
        const hp = [[x2, y2], [x2 - hk * Math.cos(ang - 0.42), y2 - hk * Math.sin(ang - 0.42)], [x2 - hk * Math.cos(ang + 0.42), y2 - hk * Math.sin(ang + 0.42)]];
        el('polygon', { points: hp.map(q => q.join(',')).join(' '), fill: shaded ? (a.red ? '#E0284F' : a.dash ? '#7A8794' : stroke) : stroke, stroke: shaded ? (a.red ? '#E0284F' : a.dash ? '#7A8794' : stroke) : 'none', 'stroke-width': shaded ? 1.4 : 0, 'stroke-linejoin': 'round' }, g);
      }
      if (a.label) {
        const routed = a.routed && sp.length > 2 && a.lat == null, t = routed ? 0.5 : (a.lat || 0.5), [ax, ay] = routed ? sp[sp.length - 2] : sp[0], [bx, by] = sp[sp.length - 1];
        let lx = ax + (bx - ax) * t + (a.dx || 0), ly = ay + (by - ay) * t + (a.dy || 0);
        if (multi && a.p.length > 2 && (!a.auto || a.axisAuto)) { let bi = 0, bl = -1; for (let i = 0; i < a.p.length - 1; i++) { const up = Math.abs(a.p[i][0] - a.p[i + 1][0]) < 1e-6 && Math.abs(a.p[i][1] - a.p[i + 1][1]) < 1e-6, l = Math.hypot(sp0[i + 1][0] - sp0[i][0], sp0[i + 1][1] - sp0[i][1]); if ((a.labelSeg != null ? i === a.labelSeg : up) && l > bl) { bl = l; bi = i; } } if (a.axisAuto && a.labelSeg == null && (bl < 46 || a.onTop)) { bl = -1; for (let i = 0; i < a.p.length - 1; i++) { const flatLeg = Math.abs(a.p[i][2] - a.p[i + 1][2]) < 1e-6, l = Math.hypot(sp0[i + 1][0] - sp0[i][0], sp0[i + 1][1] - sp0[i][1]) * (a.onTop && !flatLeg ? 0.2 : 1); if (l > bl) { bl = l; bi = i; } } } const lm = (arrowSegs[key] && arrowSegs[key].mid && arrowSegs[key].mid[bi]) || [(sp0[bi][0] + sp0[bi + 1][0]) / 2, (sp0[bi][1] + sp0[bi + 1][1]) / 2]; lx = lm[0] + (a.dx || 0); ly = lm[1] + 4 + (a.dy || 0); }
        const tt = el('text', { x: lx, y: ly, 'font-size': 11.5, fill: a.red ? '#B5153A' : '#45525F', 'text-anchor': a.anchor || 'middle', class: 'alab' }, L3);
        tt.textContent = a.label; tt.dataset.from = a.from; tt.dataset.to = a.to;
        const lels = [tt];
        if (shaded) {
          const tw = (tt.getComputedTextLength && tt.getComputedTextLength()) || a.label.length * 6.2, anch = a.anchor || 'middle', x0 = anch === 'middle' ? lx - tw / 2 : anch === 'end' ? lx - tw : lx;
          const bg = el('rect', { x: x0 - 7, y: ly - 12.5, width: tw + 14, height: 18, rx: 9, fill: dark ? '#141B23' : '#FFFFFF', stroke: a.red ? '#F3A6B5' : dark ? '#2E3843' : '#D9DFE7', 'stroke-width': 1, class: 'alab-bg' }, L3);
          L3.insertBefore(bg, tt); bg.dataset.from = a.from; bg.dataset.to = a.to; lels.unshift(bg);
        }
        labelSpecs.push({ arrow: key, sp: routed ? sp.slice(-2) : sp, lat: t, pinned: (multi && a.p.length > 2 && !a.auto) || a.dx != null || a.dy != null || opts.autoLabels === false, els: lels });
      }
      if (levels) L1b.appendChild(g); // a line that changes level and is not drawn piece by piece stays whole and on top, or the slab it starts on would cut it off; for a piece-by-piece line this group holds only the open-crossing ring
      if (!multi && !levels) { const zf0 = floorOf(Math.min(...zs)), xs = a.p.map(q => q[0]), ys = a.p.map(q => q[1]); items.push(zf0 != null ? { el: g, flat: zf0, tier: 2 } : { el: g, box: [Math.min(...xs), Math.min(...ys), Math.min(...zs), Math.max(...xs), Math.max(...ys), Math.max(...zs)] }); }
      arrowEls[key] = g; arrowPts[key] = sp;
      if (trustPlates.length && !a.tether && !a.ctx) for (const tp of trustPlates) {
        const bi = 0.55, inside = (q) => q[0] > tp.x + bi && q[0] < tp.x + tp.w - bi && q[1] > tp.y + bi && q[1] < tp.y + tp.d - bi; // the middle of the painted band
        for (let i = 1; i < a.p.length; i++) {
          const q0 = a.p[i - 1], q1 = a.p[i]; if (inside(q0) === inside(q1)) continue;
          let lo = 0, hi = 1; for (let it = 0; it < 24; it++) { const m = (lo + hi) / 2, q = [q0[0] + (q1[0] - q0[0]) * m, q0[1] + (q1[1] - q0[1]) * m]; if (inside(q) === inside(q0)) lo = m; else hi = m; }
          const cx = q0[0] + (q1[0] - q0[0]) * lo, cy = q0[1] + (q1[1] - q0[1]) * lo, cz = q0[2] + (q1[2] - q0[2]) * lo;
          const gated = [a.from, a.to].some(id => byIdAll0[id] && byIdAll0[id].kind === 'gate') || objs.some(o => o.kind === 'gate' && cx > o.x - 1.5 && cx < o.x + o.w + 1.5 && cy > o.y - 1.5 && cy < o.y + o.d + 1.5) || a.crossOk;
          bCross.push({ key, plate: tp.id, gated });
          if (!gated) { const [sx, sy] = P(cx, cy, cz); el('circle', { cx: sx, cy: sy, r: 5.5, fill: '#FFFFFF', stroke: '#D11F45', 'stroke-width': 2.2, class: 'open-cross' }, g); }
        }
      }
    }

    const labelStats = { moved: 0, total: 0, stuck: [] };
    sortWorld();
    placeLabels();
    // notes on the glass: a detail card pinned to one object, and a row of names above the map that each point at one thing
    for (const o of objs) if (o.card && anchors[o.id]) drawCard(o);
    if (scene.index && scene.index.length) drawIndex(scene.index);
    function sortWorld() { // physics: what hides what comes from where things are, never from a layer the author picked
      const INF = 1e9, bx = items.map(it => it.flat != null ? [-INF, -INF, it.flat, INF, INF, it.flat] : it.box), n = items.length, eps = 1e-6;
      // two things need an order only if they overlap on the page; without this test, things far apart would chain into false loops
      const sb = items.map(it => { try { const r = it.el.getBBox(); return [r.x - 3, r.y - 3, r.x + r.width + 3, r.y + r.height + 3]; } catch (e) { return [-INF, -INF, INF, INF]; } });
      const meet = (u, v) => u[0] < v[2] && v[0] < u[2] && u[1] < v[3] && v[1] < u[3];
      const behind = (u, v) => u[3] <= v[0] + eps || u[4] <= v[1] + eps || u[5] <= v[2] + eps; // u is wholly behind, left of, or below v
      const key = items.map((it, i) => it.flat != null ? it.flat * 10 - 1e6 + (it.tier || 0) + i * 1e-4 : bx[i][3] + bx[i][4] + bx[i][2] * 0.2 + i * 1e-6);
      const out = Array.from({ length: n }, () => []), indeg = new Array(n).fill(0);
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { if (!meet(sb[i], sb[j])) continue; const ij = behind(bx[i], bx[j]), ji = behind(bx[j], bx[i]); if (ij && !ji) { out[i].push(j); indeg[j]++; } else if (ji && !ij) { out[j].push(i); indeg[i]++; } }
      items.forEach((it, i) => { if (!it.after) return; const j = items.findIndex(o => o.el === it.after); if (j < 0) return; // an order the geometry alone cannot give: this piece is drawn after that thing
        const k = out[i].indexOf(j); if (k >= 0) { out[i].splice(k, 1); indeg[j]--; } if (!out[j].includes(i)) { out[j].push(i); indeg[i]++; } });
      const done = new Array(n).fill(false), Lw = el('g', { class: 'world plates objs arrows' }); svg.insertBefore(Lw, L3);
      for (let c = 0; c < n; c++) {
        let best = -1; for (let i = 0; i < n; i++) if (!done[i] && indeg[i] === 0 && (best < 0 || key[i] < key[best])) best = i;
        if (best < 0) { physics.cycles++; for (let i = 0; i < n; i++) if (!done[i] && (best < 0 || key[i] < key[best])) best = i; }
        done[best] = true; Lw.appendChild(items[best].el); worldOrd.set(items[best].el, c); for (const j of out[best]) indeg[j]--;
      }
      svg.insertBefore(L1b, L3);
    }
    function drawCard(o) {
      const c = o.card, W = c.w || 196, rows = c.rows || [], rh = 18, hh = 30, Hh = hh + rows.length * rh + 5, op = pal[o.pal] || pal.exist, ink = dark ? '#C9D2DC' : '#45525F';
      const ax = anchors[o.id][0] + (c.from ? c.from[0] : 0), ay = anchors[o.id][1] + (c.from ? c.from[1] : 0);
      const x0 = ax + (c.at ? c.at[0] : -W - 90), y0 = ay + (c.at ? c.at[1] : -Hh / 2);
      const cg = el('g', { class: 'card', 'data-for': o.id, 'pointer-events': 'none' }, L3);
      const sx = x0 > ax ? x0 : x0 + W < ax ? x0 + W : Math.max(x0 + 8, Math.min(x0 + W - 8, ax)), sy = y0 > ay ? y0 : y0 + Hh < ay ? y0 + Hh : Math.max(y0 + 10, Math.min(y0 + Hh - 10, ay));
      el('path', { d: `M${sx.toFixed(1)} ${sy.toFixed(1)}L${ax.toFixed(1)} ${ay.toFixed(1)}`, stroke: ink, 'stroke-width': 0.9, fill: 'none' }, cg);
      el('circle', { cx: ax, cy: ay, r: 2.3, fill: ink }, cg);
      const box = { x: x0, y: y0, width: W, height: Hh, rx: 6, fill: '#FFFFFF', stroke: '#C7CFD7', 'stroke-width': 1 }; if (shaded) box.filter = `url(#${uid}chip)`;
      el('rect', box, cg);
      const tt = el('text', { x: x0 + 11, y: y0 + 19.5, 'font-size': 12, 'font-weight': 700, fill: '#18212A', class: 'cardt' }, cg); tt.textContent = c.title || o.label || '';
      if (c.tag) { const tg2 = el('text', { x: x0 + W - 15, y: y0 + 19, 'font-size': 9, 'font-weight': 600, fill: op.s, 'text-anchor': 'end', class: 'cardt' }, cg); tg2.textContent = c.tag; const tw = (tg2.getComputedTextLength && tg2.getComputedTextLength()) || c.tag.length * 5.3; cg.insertBefore(el('rect', { x: x0 + W - 15 - tw - 6, y: y0 + 8.5, width: tw + 12, height: 15, rx: 7.5, fill: op.t }), tg2); }
      const TN = { ok: '#0E8A52', warn: '#D97A2B', bad: '#D11F45' }, vx = x0 + W * 0.6;
      rows.forEach(([key, val, tone], i) => { const y = y0 + hh + i * rh, bad = tone === 'bad';
        if (bad) el('rect', { x: x0 + 1, y: y + 0.5, width: W - 2, height: rh - 0.5, fill: '#FFF0F3' }, cg); // the row that is the problem is the loudest row
        el('line', { x1: x0 + 10, y1: y, x2: x0 + W - 10, y2: y, stroke: '#E3E8ED', 'stroke-width': 1 }, cg);
        el('text', { x: x0 + 11, y: y + 12.6, 'font-size': 10.5, fill: bad ? '#B5153A' : '#45525F', 'font-weight': bad ? 600 : 400, class: 'cardt' }, cg).textContent = key;
        if (TN[tone]) el('circle', { cx: vx - 8, cy: y + 9, r: 2.8, fill: TN[tone] }, cg);
        el('text', { x: vx, y: y + 12.6, 'font-size': 10.5, fill: bad ? '#B5153A' : '#18212A', 'font-weight': bad ? 700 : 400, class: 'mono cardt' }, cg).textContent = val; });
      grow(x0 - 10, y0 - 10); grow(x0 + W + 10, y0 + Hh + 12);
    }
    function drawIndex(list) { // each name sits above the thing it names; the line is the same hairline every other pointer uses
      const its = list.filter(i => anchors[i.to]).map(i => ({ ...i, a: anchors[i.to] })).sort((u, v) => u.a[0] - v.a[0]); if (!its.length) return;
      const ig = el('g', { class: 'index', 'pointer-events': 'none' }, L3), bh = 22, ink = dark ? '#C9D2DC' : '#45525F', top0 = B.y0 - 50, right = [-1e9, -1e9];
      for (const it of its) {
        const one = el('g', { class: 'idx-item', 'data-for': it.to }, ig); // one group per name, tied to the thing it names: focus, the walk and `enter` treat it like that thing's label
        const tx = el('text', { 'font-size': 10.5, 'text-anchor': 'middle', fill: dark ? '#FFFFFF' : '#18212A', 'letter-spacing': '.06em', class: 'mono idx' }, one); tx.textContent = String(it.label).toUpperCase();
        const stepN = opts.badges !== false ? stepOf[it.to] : 0, bw = stepN ? 18 : 0; // the step this thing is first lit on: its name chip would carry it, and here the box is its name
        const w = ((tx.getComputedTextLength && tx.getComputedTextLength()) || it.label.length * 7.2) + 20 + bw, [ax, ay] = it.a, ey = ay - 5;
        const row = ax - w / 2 >= right[0] + 10 ? 0 : ax - w / 2 >= right[1] + 10 ? 1 : 0, cx = Math.max(ax, right[row] + 10 + w / 2), y = top0 + row * 30, my = top0 + 30 + bh + 12;
        right[row] = cx + w / 2;
        el('path', { d: Math.abs(cx - ax) < 0.5 ? `M${cx.toFixed(1)} ${y + bh}V${ey.toFixed(1)}` : `M${cx.toFixed(1)} ${y + bh}V${my}H${ax.toFixed(1)}V${ey.toFixed(1)}`, fill: 'none', stroke: ink, 'stroke-width': 0.9 }, one);
        el('circle', { cx: ax, cy: ey, r: 2.3, fill: ink }, one);
        tx.setAttribute('x', (cx + bw / 2).toFixed(1)); tx.setAttribute('y', y + 15);
        if (stepN) { el('circle', { cx: cx - w / 2 + 13, cy: y + bh / 2, r: 7.2, fill: '#18212A' }, one); el('text', { x: cx - w / 2 + 13, y: y + bh / 2 + 3.2, 'font-size': 9, 'font-weight': 700, fill: '#FFFFFF', 'text-anchor': 'middle', class: 'mono' }, one).textContent = stepN; }
        one.insertBefore(el('rect', { x: cx - w / 2, y, width: w, height: bh, fill: dark ? '#141B23' : '#FFFFFF', stroke: ink, 'stroke-width': 0.9 }), tx);
        grow(cx - w / 2 - 6, y - 8); grow(cx + w / 2 + 6, y + bh);
      }
    }

    // ---------- automatic label placement ----------
    // Every label tries a few positions (above, beside, below, lifted on a leader) and keeps the one that costs least:
    // overlap with other labels and signal chips, sitting on other objects, lines running through it, covering plate
    // names, then a preference for the conventional spot. Greedy in priority order, then two refinement passes.
    // `lab` on an object, or dx/dy on an arrow, pins a label where the author put it. opts.autoLabels: false turns it off.
    function placeLabels() {
      const T = (m) => { const r = m && /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(m); return r ? [+r[1], +r[2]] : [0, 0]; };
      const bboxOf = (els) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const e of els) { const b = e.getBBox(), [tx, ty] = T(e.getAttribute('transform')); if (!b.width && !b.height) continue; x0 = Math.min(x0, b.x + tx); y0 = Math.min(y0, b.y + ty); x1 = Math.max(x1, b.x + b.width + tx); y1 = Math.max(y1, b.y + b.height + ty); } return x0 > x1 ? null : { x0, y0, x1, y1 }; };
      const shiftEl = (e, dx, dy) => {
        const tag = e.tagName.toLowerCase(), num = (a, d) => e.setAttribute(a, (+e.getAttribute(a) + d).toFixed(1));
        if (tag === 'text') { num('x', dx); num('y', dy); }
        else if (tag === 'circle' || tag === 'ellipse') { num('cx', dx); num('cy', dy); }
        else if (tag === 'rect') { num('x', dx); num('y', dy); }
        else if (tag === 'line') { num('x1', dx); num('y1', dy); num('x2', dx); num('y2', dy); }
        else if (tag === 'g') { const m = e.getAttribute('transform'); if (m && /translate/.test(m)) { const [tx, ty] = T(m); e.setAttribute('transform', `translate(${(tx + dx).toFixed(1)} ${(ty + dy).toFixed(1)})`); } else [...e.children].forEach(c => shiftEl(c, dx, dy)); }
      };
      const ov = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
      const mv = (r, dx, dy) => ({ x0: r.x0 + dx, y0: r.y0 + dy, x1: r.x1 + dx, y1: r.y1 + dy });
      // fixed obstacles: signal chips, bar values and layer labels drawn by kinds, plate names (projected onto the floor)
      const fixed = [];
      L3.querySelectorAll('.signal').forEach(sg => { const b = sg.getBBox(); fixed.push({ x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height }); });
      L3.querySelectorAll('.mono-sm').forEach(t => { const b = t.getBBox(); if (b.width) fixed.push({ x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height }); });
      const plateRects = plateNames.map(pn => { const b = pn.el.getBBox(); const c = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(([fx, fy]) => [floorM[0] * fx + floorM[2] * fy, floorM[1] * fx + floorM[3] * fy - pn.z * S]); return { x0: Math.min(...c.map(q => q[0])), y0: Math.min(...c.map(q => q[1])), x1: Math.max(...c.map(q => q[0])), y1: Math.max(...c.map(q => q[1])) }; });
      // object outlines with a bounding box, for the "sits on another object" cost
      const objBoxes = Object.entries(polys).map(([id, pls]) => { const all = pls.flat(); return { id, pls, x0: Math.min(...all.map(q => q[0])), y0: Math.min(...all.map(q => q[1])), x1: Math.max(...all.map(q => q[0])), y1: Math.max(...all.map(q => q[1])) }; }).filter(o => o.pls.length && isFinite(o.x0));
      // arrow lines sampled every 5 px
      const samples = []; for (const x in arrowPts) { const sp = arrowPts[x]; for (let i = 1; i < sp.length; i++) { const L = Math.hypot(sp[i][0] - sp[i - 1][0], sp[i][1] - sp[i - 1][1]); for (let s = 0; s <= L; s += 5) samples.push([sp[i - 1][0] + (sp[i][0] - sp[i - 1][0]) * (L ? s / L : 0), sp[i - 1][1] + (sp[i][1] - sp[i - 1][1]) * (L ? s / L : 0), x]); } }
      const tips = Object.entries(arrowPts).filter(([x]) => shaded && axisKeys.has(x)).map(([x, sp]) => { const [x1, y1] = sp[sp.length - 2], [x2, y2] = sp[sp.length - 1], d = Math.hypot(x2 - x1, y2 - y1) || 1; return [x2 - ((x2 - x1) / d) * 5, y2 - ((y2 - y1) / d) * 5, x]; }); // where the arrowhead of each line routed between floors is: it lands on a top face, the spot a name would otherwise take
      const specs = labelSpecs.map(sp => ({ ...sp, r: bboxOf(sp.els) })).filter(sp => sp.r);
      for (const sp of specs) {
        const r = sp.r, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2, C0 = [{ dx: 0, dy: 0, rank: 0 }];
        sp.w = r.x1 - r.x0;
        if (sp.arrow) {
          const at = (t) => along(sp.sp, Math.max(0.12, Math.min(0.88, t)));
          [-1, 1].forEach((side, k) => [sp.lat, sp.lat - 0.14, sp.lat + 0.14, sp.lat - 0.28, sp.lat + 0.28].forEach((t, j) => {
            const [px, py] = at(t);
            C0.push({ dx: px - cx, dy: side < 0 ? py - 3 - r.y1 : py + 4 - r.y0, rank: 1 + j + k });
          }));
        } else {
          const ob = objBoxes.find(b => b.id === sp.id), [ax, ay] = P(...sp.top), [, fy] = P(...sp.foot), [fcx] = P(sp.top[0], sp.top[1], sp.o.z || 0);
          const right = ob ? ob.x1 : ax + 30, left = ob ? ob.x0 : ax - 30, midY = ob ? (ob.y0 + ob.y1) / 2 : ay;
          const cand = sp.below
            ? [[0, 0], [right + 8 - r.x0, midY - cy], [left - 8 - r.x1, midY - cy], [ax - cx, ay - 16 - r.y1]]
            : [[0, 0], [right + 8 - r.x0, midY - cy], [left - 8 - r.x1, midY - cy], [fcx - cx, fy + 10 - r.y0], [ax + 12 - r.x0, ay - 4 - r.y1], [ax - 12 - r.x1, ay - 4 - r.y1]];
          C0.length = 0; cand.forEach(([dx, dy], i) => C0.push({ dx, dy, rank: i }));
          if (!sp.below) [-22, -40].forEach((dy, i) => C0.push({ dx: 0, dy, rank: cand.length + i, leader: true }));
          if (shaded && landed.has(sp.id) && !sp.below && !sp.pinned) { /* only where names are chips on leaders: a bare name has to stay right beside its thing */ const keep = C0.filter(c => !c.leader && (c.dx || c.dy)); if (keep.length) { C0.length = 0; keep.forEach((c, i) => C0.push({ ...c, rank: i })); } } // a line comes down onto this thing: its name goes beside or below
        }
        sp.cands = C0; sp.pos = C0[0];
      }
      const placedRect = (sp) => mv(sp.r, sp.pos.dx, sp.pos.dy);
      function cost(sp, c, others) {
        const R = mv(sp.r, c.dx, c.dy), pd = { x0: R.x0 - 2, y0: R.y0 - 2, x1: R.x1 + 2, y1: R.y1 + 2 };
        let e = c.rank * 1.5 + (c.leader ? 2 : 0);
        for (const o of others) e += ov(pd, placedRect(o)) / 10;
        for (const f of fixed) e += ov(pd, f) / 10;
        for (const pr of plateRects) e += ov(pd, pr) / 30;
        let hits = 0; const own = sp.arrow ? new Set(sp.arrow.split('>')) : new Set([sp.id]);
        const keepOff = !sp.arrow && OWN_OFF.has(sp.o.kind); // a label on top of blocks or bars hides the data it names
        for (const ob of objBoxes) {
          if ((own.has(ob.id) && !keepOff) || ob.x1 < R.x0 || ob.x0 > R.x1 || ob.y1 < R.y0 || ob.y0 > R.y1) continue;
          for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const q = [R.x0 + (R.x1 - R.x0) * (i + 0.5) / 4, R.y0 + (R.y1 - R.y0) * (j + 0.5) / 3]; if (ob.pls.some(pl => inPoly(q, pl))) hits++; }
        }
        e += hits * 2.5;
        if (!sp.arrow) { // a name must sit nearer its own object than any other, or the reader pins it on the wrong thing
          const gap = (b) => Math.hypot(Math.max(0, b.x0 - R.x1, R.x0 - b.x1), Math.max(0, b.y0 - R.y1, R.y0 - b.y1));
          const mine = objBoxes.find(b => b.id === sp.id);
          if (mine) { const dm = gap(mine), near = Math.min(1e9, ...objBoxes.filter(b => b.id !== sp.id).map(gap)); if (near + 8 < dm) e += 6 + (dm - near) / 4; }
        }
        const lines = new Set(); let inside = 0;
        for (const q of samples) if (q[2] !== sp.arrow && q[0] > R.x0 && q[0] < R.x1 && q[1] > R.y0 && q[1] < R.y1) { lines.add(q[2]); inside++; }
        let onTip = 0; for (const q of tips) if (q[2] !== sp.arrow && q[0] > R.x0 - 3 && q[0] < R.x1 + 3 && q[1] > R.y0 - 3 && q[1] < R.y1 + 3) onTip++; // a name over an arrowhead hides where the line goes
        return e + lines.size * 8 + inside * 0.3 + onTip * 14;
      }
      const movable = specs.filter(sp => !sp.pinned);
      movable.sort((a, b) => (!!a.arrow - !!b.arrow) || (b.w - a.w)); // object labels first, longest first
      const placed = specs.filter(sp => sp.pinned);
      for (const sp of movable) { let best = sp.cands[0], be = 1e9; for (const c of sp.cands) { const e = cost(sp, c, placed); if (e < be) { be = e; best = c; } } sp.pos = best; sp.cost = be; placed.push(sp); }
      for (let pass = 0; pass < 2; pass++) for (const sp of movable) {
        const others = specs.filter(o => o !== sp); let best = sp.pos, be = cost(sp, sp.pos, others);
        for (const c of sp.cands) { const e = cost(sp, c, others); if (e < be - 0.01) { be = e; best = c; } }
        sp.pos = best; sp.cost = be;
      }
      // A label must not sit on its own line's arrowhead: the reader loses which way the line goes. Only a label that
      // ends up there is moved, after everything else is placed: back along its line, or to one side of it, whichever
      // disturbs least. Nothing else is re-placed, so a figure with no such label draws exactly as before.
      for (const sp of movable) {
        if (!sp.arrow || !arrowPts[sp.arrow] || arrowPts[sp.arrow].length < 2) continue;
        const q = arrowPts[sp.arrow], tip = q[q.length - 1]; let prev = q[q.length - 2]; for (let i = q.length - 2; i >= 0; i--) { prev = q[i]; if (Math.hypot(prev[0] - tip[0], prev[1] - tip[1]) > 6) break; } // the point the line comes from: far enough back to give a direction
        const onTip = (c) => { const R = mv(sp.r, c.dx, c.dy); return tip[0] > R.x0 - 5 && tip[0] < R.x1 + 5 && tip[1] > R.y0 - 5 && tip[1] < R.y1 + 5; };
        if (!onTip(sp.pos)) continue;
        const L = Math.hypot(prev[0] - tip[0], prev[1] - tip[1]) || 1, ux = (prev[0] - tip[0]) / L, uy = (prev[1] - tip[1]) / L, h = sp.r.y1 - sp.r.y0, others = specs.filter(o => o !== sp), now = cost(sp, sp.pos, others);
        const tries = [];
        for (let k = 8; k <= 220; k += 8) { const c = { dx: sp.pos.dx + ux * k, dy: sp.pos.dy + uy * k, rank: sp.pos.rank }; if (!onTip(c)) { tries.push(c); break; } }          // back along the line, away from the head
        for (const s of [-1, 1]) for (let k = h / 2 + 8; k <= h * 2 + 24; k += 8) { const c = { dx: sp.pos.dx - uy * k * s, dy: sp.pos.dy + ux * k * s, rank: sp.pos.rank }; if (!onTip(c)) { tries.push(c); break; } } // to one side of it
        let best = null, be = now + 14; for (const c of tries) { const e = cost(sp, c, others); if (e < be) { be = e; best = c; } }
        if (best) { sp.pos = best; sp.cost = Math.min(sp.cost, be); }
      }
      for (const sp of specs) {
        const { dx, dy } = sp.pos;
        if (dx || dy) sp.els.forEach(e => shiftEl(e, dx, dy));
        const R = placedRect(sp);
        if (shaded && sp.id && sp.top) {
          const [tx0, ty0] = sp.below ? P(sp.top[0], sp.top[1], sp.o.z || 0) : P(...sp.top);
          let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9; for (const pl of polys[sp.id] || []) for (const [a, b] of pl) { bx0 = Math.min(bx0, a); by0 = Math.min(by0, b); bx1 = Math.max(bx1, a); by1 = Math.max(by1, b); }
          const mx = (R.x0 + R.x1) / 2, my = (R.y0 + R.y1) / 2, above = R.y1 <= ty0 + 2 && mx > bx0 - 4 && mx < bx1 + 4;
          let ax = tx0, ay = ty0;
          if (!above && bx0 < bx1) { // the nearest point on the object's own outline, not on its bounding box (a slanted panel leaves the box corners empty)
            let bd = 1e9; for (const pl of polys[sp.id] || []) for (let i = 0; i < pl.length; i++) { const [x1, y1] = pl[i], [x2, y2] = pl[(i + 1) % pl.length], vx = x2 - x1, vy = y2 - y1, L2 = vx * vx + vy * vy || 1, tt = Math.max(0, Math.min(1, ((mx - x1) * vx + (my - y1) * vy) / L2)), qx = x1 + vx * tt, qy = y1 + vy * tt, dd = Math.hypot(qx - mx, qy - my); if (dd < bd) { bd = dd; ax = qx; ay = qy; } }
            const ccx = (bx0 + bx1) / 2, ccy = (by0 + by1) / 2, dl = Math.hypot(ccx - ax, ccy - ay) || 1; ax += ((ccx - ax) / dl) * 4; ay += ((ccy - ay) / dl) * 4;
          }
          const cx = Math.max(R.x0 + 8, Math.min(R.x1 - 8, ax)), cy = Math.max(R.y0, Math.min(R.y1, ay));
          if (Math.hypot(cx - ax, cy - ay) > 7) {
            const col = sp.o && sp.o.pal === 'gate' ? '#E0284F' : dark ? '#7A8794' : '#8C99A6';
            const ln = el('line', { x1: cx.toFixed(1), y1: cy.toFixed(1), x2: ax.toFixed(1), y2: ay.toFixed(1), stroke: col, 'stroke-width': 1, class: 'leader', 'data-for': sp.id }), dt = el('circle', { cx: ax.toFixed(1), cy: ay.toFixed(1), r: 2.1, fill: col, stroke: dark ? '#07090C' : '#FFFFFF', 'stroke-width': 1, class: 'leader', 'data-for': sp.id });
            L3.insertBefore(dt, L3.firstChild); L3.insertBefore(ln, L3.firstChild);
          }
        } else
        if (sp.pos.leader) { const [ax, ay] = P(...sp.top); el('line', { x1: ax, y1: ay - 2, x2: (R.x0 + R.x1) / 2, y2: R.y1 + 1, stroke: '#8C99A6', 'stroke-width': 1, class: 'leader', 'data-for': sp.id }, L3); }
        grow(R.x0 - 4, R.y0 - 4); grow(R.x1 + 4, R.y1 + 4);
        sp.moved = !!(dx || dy);
      }
      labelStats.moved = specs.filter(s => s.moved).length; labelStats.total = specs.length;
      labelStats.stuck = specs.filter(s => !s.pinned && s.cost > 20).map(s => s.arrow ? `arrow label on ${s.arrow}` : `label of ${s.id}`);
    }

    const pad = 14;
    let full =[B.x0 - pad, B.y0 - pad, B.x1 - B.x0 + 2 * pad, B.y1 - B.y0 + 2 * pad].map(n => +n.toFixed(0));
    const natural = full.slice(); // this map's own bounds, whatever frame it is later given
    let vb = full.slice();
    const setVB = (v) => { vb = v; svg.setAttribute('viewBox', v.map(n => n.toFixed(1)).join(' ')); };
    setVB(full);
    if (shaded && opts.lattice !== false) {
      const lp = el('pattern', { id: uid + 'lat', width: 3, height: 3, patternUnits: 'userSpaceOnUse' }, defs); el('path', { d: 'M3 0H0V3', fill: 'none', stroke: dark ? '#1C2530' : '#DDE3EA', 'stroke-width': 0.05 }, lp);
      const rg = el('radialGradient', { id: uid + 'latf', gradientUnits: 'userSpaceOnUse', cx: full[0] + full[2] / 2, cy: full[1] + full[3] / 2, r: Math.max(full[2], full[3]) * 0.62 }, defs);
      el('stop', { offset: 0.25, 'stop-color': '#fff', 'stop-opacity': 1 }, rg); el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 0 }, rg);
      const mk = el('mask', { id: uid + 'latm', maskUnits: 'userSpaceOnUse', x: full[0], y: full[1], width: full[2], height: full[3] }, defs); el('rect', { x: full[0], y: full[1], width: full[2], height: full[3], fill: `url(#${uid}latf)` }, mk);
      const wrapG = el('g', { mask: `url(#${uid}latm)`, class: 'lattice', 'pointer-events': 'none' }), lgp = el('g', { transform: floor(0) }, wrapG);
      el('rect', { x: -400, y: -400, width: 800, height: 800, fill: `url(#${uid}lat)` }, lgp);
      svg.insertBefore(wrapG, L0);
    }

    // highlight
    const byId = Object.fromEntries([...plates, ...objs].map(o => [o.id, o]));
    let lastSet = new Set(), lastArrows = new Set();
    function highlight(ids, arrowKeys) {
      svg.classList.add('focusing');
      const set = new Set(ids);
      ids.forEach(id => { if (byId[id] && plates.includes(byId[id])) objs.forEach(o => { if (o.zone === id) set.add(o.id); }); });
      for (const id in groups) groups[id].classList.toggle('hot', set.has(id) || (plates.includes(byId[id]) && [...set].some(s => byId[s] && byId[s].zone === id)));
      const ak = new Set(arrowKeys || Object.keys(arrowEls).filter(x => { const [f, t] = x.split('>'); return set.has(f) || set.has(t); }));
      for (const x in arrowEls) aAll(x).forEach(e => e.classList.toggle('hot', ak.has(x)));
      svg.querySelectorAll('.olab, .chip, .badge, .signal, .card, .idx-item').forEach(t => t.classList.toggle('hot', set.has(t.dataset.for))); // the chip too: unlit, the shaded look dims it behind its own lit name
      svg.querySelectorAll('.alab').forEach(t => t.classList.toggle('hot', ak.has(t.dataset.from + '>' + t.dataset.to)));
      lastSet = set; lastArrows = ak;
      for (const id in groups) groups[id].classList.remove('xray');
      for (const id of set) { if (!polyBox[id]) continue; const i = drawOrder.indexOf(id); for (const j of drawOrder.slice(i + 1)) { if (set.has(j) || !polyBox[j]) continue; const A = polyBox[id], Bx = polyBox[j]; if (Bx.x1 < A.x0 || Bx.x0 > A.x1 || Bx.y1 < A.y0 || Bx.y0 > A.y1) continue; const cov = (polys[id] || []).flat().filter(q => polys[j].some(pl => inPoly(q, pl))).length; if (cov >= 2) groups[j].classList.add('xray'); } }
    }
    function clearHi() { svg.classList.remove('focusing'); svg.querySelectorAll('.hot, .visited, .xray, .pending').forEach(n => n.classList.remove('hot', 'visited', 'xray', 'pending')); }
    const polyBox = Object.fromEntries(Object.entries(polys).filter(([, v]) => v.length).map(([id, pls]) => { const all = pls.flat(); return [id, { x0: Math.min(...all.map(q => q[0])), y0: Math.min(...all.map(q => q[1])), x1: Math.max(...all.map(q => q[0])), y1: Math.max(...all.map(q => q[1])) }]; }));

    // narrow screens: fit the whole map to the width, then zoom to whatever a step or focus highlights
    const wrap = svg.closest('[data-iso-wrap]') || svg.parentElement;
    if (wrap) { wrap.classList.toggle('iso-dark', dark); const stg = wrap.closest('.iso-stage'); if (stg) stg.classList.toggle('iso-dark-stage', dark); }
    const fitMode = opts.fit !== false && !opts.static;
    const zoom = !!opts.zoom && !opts.static && !!wrap;
    const narrow = () => fitMode && wrap && wrap.clientWidth > 0 && wrap.clientWidth < 720;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let zoomRaf = null;
    function zoomTo(target) {
      cancelAnimationFrame(zoomRaf);
      const from = vb.slice(), t0 = performance.now(), dur = reduce ? 1 : 450;
      const tick = (now) => { const f = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - f, 3); setVB(from.map((v, i) => v + (target[i] - v) * e)); if (f < 1) zoomRaf = requestAnimationFrame(tick); };
      zoomRaf = requestAnimationFrame(tick);
    }
    function zoomToHot() {
      if (!narrow()) { if (zoom && vb.some((v, i) => Math.abs(v - full[i]) > 0.01)) zoomTo(full); return; }
      const boxes = [];
      for (const id of lastSet) if (groups[id] && !plates.includes(byId[id])) boxes.push(groups[id].getBBox());
      svg.querySelectorAll('.olab.hot, .alab.hot, .signal.hot, .card.hot, .idx-item.hot').forEach(t => boxes.push(t.getBBox())); // a lit thing's card and its name in the pointing row are part of what the reader has to see
      for (const x of lastArrows) if (arrowEls[x]) (arrowSegs[x] ? arrowSegs[x].map(s => s.el) : [arrowEls[x]]).forEach(e => boxes.push(e.getBBox()));
      if (!boxes.length) return zoomTo(full);
      const x0 = Math.min(...boxes.map(b => b.x)) - 24, y0 = Math.min(...boxes.map(b => b.y)) - 24;
      const x1 = Math.max(...boxes.map(b => b.x + b.width)) + 24, y1 = Math.max(...boxes.map(b => b.y + b.height)) + 24;
      const A = full[2] / full[3]; let w = Math.max(x1 - x0, full[2] * 0.4), h = Math.max(y1 - y0, w / A); w = Math.max(w, h * A); h = w / A;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      let nx = Math.min(Math.max(cx - w / 2, full[0]), full[0] + full[2] - w), ny = Math.min(Math.max(cy - h / 2, full[1]), full[1] + full[3] - h);
      if (w >= full[2]) nx = full[0]; if (h >= full[3]) ny = full[1];
      zoomTo([nx, ny, Math.min(w, full[2]), Math.min(h, full[3])]);
    }
    function applyFit() {
      if (!wrap) return;
      const on = narrow();
      if (on === wrap.classList.contains('iso-fit') && wrap.dataset.isoFitInit) return;
      wrap.dataset.isoFitInit = '1';
      wrap.classList.toggle('iso-fit', on);
      // inline, so a page's own min-width / min-height rules for the map cannot undo the fit
      svg.style.minWidth = on ? '0' : ''; svg.style.minHeight = on ? '0' : '';
      if (on) wrap.scrollLeft = 0;
      if (on && walking && lastSet.size) zoomToHot(); else setVB(full);
    }
    function clear() { clearHi(); if (narrow()) zoomTo(full); }
    // wide screens: the walk panel and legend float over the map's corners. Measure what they cover and grow the
    // frame just enough (top for the walk, bottom for the legend) that nothing in the scene sits under them.
    function clearPanels() {
      const stg = wrap && wrap.closest('.iso-stage'); if (!stg || stg.classList.contains('pair') || narrow() || opts.panels === false) return;
      const panels = [...stg.querySelectorAll('.walk, .iso-legend')].filter(el2 => getComputedStyle(el2).position === 'absolute' && el2.offsetParent);
      if (!panels.length) return;
      const sr = svg.getBoundingClientRect(); if (!sr.width) return;
      const unit = vb[2] / sr.width; let top = 0, bottom = 0;
      const items = [...svg.querySelectorAll('.objs > .obj:not(.plate), .labels > text, .labels > .badge, .labels > .signal, .plates > .plate text')];
      for (const P of panels) {
        const pr = P.getBoundingClientRect(), isTop = pr.top - sr.top < sr.height / 2;
        for (const it of items) {
          const r = it.getBoundingClientRect(); if (!r.width) continue;
          if (r.right < pr.left - 6 || r.left > pr.right + 6 || r.bottom < pr.top - 6 || r.top > pr.bottom + 6) continue;
          if (isTop) top = Math.max(top, pr.bottom + 10 - r.top); else bottom = Math.max(bottom, r.bottom + 10 - pr.top);
        }
      }
      if (top > 0 || bottom > 0) { full = [full[0], full[1] - top * unit, full[2], full[3] + (top + bottom) * unit]; setVB(full); }
    }

    const tipEl = opts.tipEl;
    let pinned = null, walking = false, step = -1, timer = null, raf = null, fitRO = null, lastFocus = null;
    const ac = typeof AbortController === 'function' ? new AbortController() : null, sig = ac ? { signal: ac.signal } : undefined;
    const ui = opts.walk || {};
    let dragging = false;

    if (zoom) {
      wrap.classList.add('iso-zoom');
      const max = Number.isFinite(+opts.zoom.max) && +opts.zoom.max >= 1 ? +opts.zoom.max : 4;
      const points = new Map(); let anchor = null, swallow = false;
      const mid = () => { const p = [...points.values()].slice(0, 2); return p.length === 1 ? [p[0].x, p[0].y, 0] : [(p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)]; };
      const toSvg = (x, y) => { const ctm = svg.getScreenCTM(); if (!ctm) return null; const p = svg.createSVGPoint(); p.x = x; p.y = y; return p.matrixTransform(ctm.inverse()); };
      const moveView = (from, to, scale) => {
        const a = toSvg(from[0], from[1]), b = toSvg(to[0], to[1]); if (!a || !b) return;
        const w = Math.max(full[2] / max, Math.min(full[2], vb[2] / scale)), ratio = w / vb[2], h = vb[3] * ratio;
        const x = a.x - (b.x - vb[0]) * ratio, y = a.y - (b.y - vb[1]) * ratio;
        setVB([Math.max(full[0], Math.min(full[0] + full[2] - w, x)), Math.max(full[1], Math.min(full[1] + full[3] - h, y)), w, h]);
      };
      wrap.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (points.size >= 2) return;
        if (!points.size) { swallow = false; dragging = false; }
        cancelAnimationFrame(zoomRaf); points.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); anchor = mid();
      }, sig);
      window.addEventListener('pointermove', e => {
        const p = points.get(e.pointerId); if (!p) return;
        p.x = e.clientX; p.y = e.clientY;
        if (!dragging && [...points.values()].some(q => Math.hypot(q.x - q.x0, q.y - q.y0) >= 4)) { dragging = true; swallow = true; wrap.classList.add('iso-dragging'); }
        if (dragging) { const next = mid(); moveView(anchor, next, anchor[2] && next[2] ? next[2] / anchor[2] : 1); anchor = next; }
      }, sig);
      const end = e => { if (!points.has(e.pointerId)) return; points.delete(e.pointerId); if (points.size) anchor = mid(); else { dragging = false; wrap.classList.remove('iso-dragging'); } };
      window.addEventListener('pointerup', end, sig); window.addEventListener('pointercancel', end, sig);
      wrap.addEventListener('click', e => { if (swallow) { swallow = false; e.preventDefault(); e.stopImmediatePropagation(); } }, Object.assign({ capture: true }, sig));
      wrap.addEventListener('wheel', e => { e.preventDefault(); cancelAnimationFrame(zoomRaf); const d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? wrap.clientHeight : 1); moveView([e.clientX, e.clientY], [e.clientX, e.clientY], Math.exp(-d * 0.002)); }, Object.assign({ passive: false }, sig));
      wrap.addEventListener('dblclick', () => zoomTo(full), sig);
    }

    // a static map on a narrow screen fits the width (no zoom, nothing to step through)
    if (opts.static && wrap && wrap.clientWidth > 0 && wrap.clientWidth < 720) { wrap.classList.add('iso-fit'); svg.style.minWidth = '0'; svg.style.minHeight = '0'; }
    if (!opts.static) {
      applyFit();
      if (window.ResizeObserver && wrap) { fitRO = new ResizeObserver(() => applyFit()); fitRO.observe(wrap); }
      const showTip = (id, evt) => {
        if (dragging) return;
        const o = byId[id]; if (!o || !o.tip || !tipEl) { if (!walking) highlight([id]); return; }
        tipEl.innerHTML = `<span class="tip-tag">${esc(o.tip.tag || '')}</span><b>${esc(o.tip.t)}</b>` + (o.tip.b || []).map(s => `<p>${esc(s)}</p>`).join('');
        tipEl.hidden = false;
        const wr = wrap.getBoundingClientRect();
        let x, y;
        if (evt && evt.clientX != null && evt.type !== 'focus') { x = evt.clientX - wr.left + wrap.scrollLeft; y = evt.clientY - wr.top; }
        else { const r = groups[id].getBoundingClientRect(); x = r.left + r.width / 2 - wr.left + wrap.scrollLeft; y = r.top - wr.top; }
        const tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
        let left = x + 16, top = y + 16;
        if (left + tw > wrap.scrollLeft + wrap.clientWidth - 8) left = x - tw - 16;
        if (top + th > wrap.clientHeight - 8) top = y - th - 16;
        tipEl.style.left = Math.max(wrap.scrollLeft + 8, left) + 'px';
        tipEl.style.top = Math.max(8, top) + 'px';
        if (!walking) highlight([id]);
      };
      const hideTip = () => { if (pinned) return; if (tipEl) tipEl.hidden = true; if (!walking) clearHi(); };
      for (const id in groups) {
        const g = groups[id];
        g.addEventListener('mousemove', e => { if (!pinned) showTip(id, e); });
        g.addEventListener('mouseleave', hideTip);
        g.addEventListener('focus', e => showTip(id, e));
        g.addEventListener('blur', () => { pinned = null; hideTip(); });
        g.addEventListener('click', e => { e.stopPropagation(); pinned = pinned === id ? null : id; showTip(id, e); if (!pinned) hideTip(); });
        g.addEventListener('keydown', e => { if (e.key === 'Escape') { pinned = null; hideTip(); g.blur(); } });
      }
      // a thing's name, chip, step badge, signal and pointing-row name act like the thing: hover lights it and shows its
      // tip, a click pins it. Without this the pointer fell through a label to the bare svg (2026-11-22).
      L3.querySelectorAll('.olab[data-for], .chip[data-for], .badge[data-for], .signal[data-for], .idx-item[data-for]').forEach(t => {
        const id = t.dataset.for; if (!groups[id] || t.closest('.card')) return;
        t.classList.add('lab-live'); t.style.pointerEvents = 'auto';
        t.addEventListener('mousemove', e => { if (!pinned) showTip(id, e); });
        t.addEventListener('mouseleave', hideTip);
        t.addEventListener('click', e => { e.stopPropagation(); pinned = pinned === id ? null : id; showTip(id, e); if (!pinned) hideTip(); });
      });
      document.addEventListener('click', () => { if (pinned) { pinned = null; hideTip(); } }, sig);
    }

    // walk one item through the steps
    function along(sp, f) {
      const segs = []; let L = 0;
      for (let i = 1; i < sp.length; i++) { const l = Math.hypot(sp[i][0] - sp[i - 1][0], sp[i][1] - sp[i - 1][1]); segs.push(l); L += l; }
      let d = f * L;
      for (let i = 0; i < segs.length; i++) { if (d <= segs[i] || i === segs.length - 1) { const q = segs[i] ? Math.min(1, d / segs[i]) : 1; return [sp[i][0] + (sp[i + 1][0] - sp[i][0]) * q, sp[i][1] + (sp[i + 1][1] - sp[i][1]) * q]; } d -= segs[i]; }
      return sp[sp.length - 1];
    }
    let dotBtns = [];
    if (ui.dots && !opts.static) { // step dots: see the whole route, jump to any step
      ui.dots.innerHTML = '';
      dotBtns = STEPS.map((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'walk-dot'; b.textContent = i + 1; b.setAttribute('aria-label', `Step ${i + 1}`); b.addEventListener('click', () => { stop(); go(i); }); ui.dots.appendChild(b); return b; });
    }
    function go(i) {
      if (!STEPS.length) return;
      step = (i + STEPS.length) % STEPS.length; lastFocus = null;
      const s = STEPS[step];
      walking = true; if (tipEl) tipEl.hidden = true; pinned = null;
      highlight(s.hot, s.go);
      const visited = new Set(); STEPS.slice(0, step).forEach(p => (p.go || []).forEach(x => visited.add(x)));
      for (const x in arrowEls) aAll(x).forEach(e => e.classList.toggle('visited', visited.has(x) && !(s.go || []).includes(x)));
      for (const o of [...objs, ...plates]) if (o.enter && groups[o.id]) groups[o.id].classList.toggle('pending', o.enter - 1 > step);
      for (const a of arrows) if (a.enter && arrowEls[a.from + '>' + a.to]) aAll(a.from + '>' + a.to).forEach(e => e.classList.toggle('pending', a.enter - 1 > step));
      svg.querySelectorAll('.labels [data-for]').forEach(t => { const o = byId[t.dataset.for]; if (o && o.enter) t.classList.toggle('pending', o.enter - 1 > step); });
      zoomToHot();
      if (ui.n) ui.n.textContent = `${step + 1} / ${STEPS.length}`;
      if (ui.t) ui.t.textContent = s.t;
      dotBtns.forEach((b, j) => { b.classList.toggle('on', j === step); b.classList.toggle('done', j < step); });
      if (ui.onStep) ui.onStep(step, s);
      cancelAnimationFrame(raf); L4.innerHTML = '';
      const dots = (s.go || []).filter(x => arrowPts[x]).map(x => ({ sp: arrowPts[x], c: el('circle', { r: 6.5, fill: '#F84866', stroke: dark ? '#07090C' : '#FFFFFF', 'stroke-width': 2.5, class: 'walkdot' }, L4) }));
      const t0 = performance.now(), dur = reduce ? 1 : 1100;
      const tick = (now) => {
        const f = Math.min(1, (now - t0) / dur), e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
        dots.forEach(d => { const [x, y] = along(d.sp, e); d.c.setAttribute('cx', x); d.c.setAttribute('cy', y); });
        if (f < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }
    const playLabel = ui.play ? ui.play.textContent : '';
    function resume() { // keep playing from the current step
      if (opts.static || !STEPS.length) return;
      clearInterval(timer);
      if (ui.play) { ui.play.textContent = '❚❚ Pause'; ui.play.setAttribute('aria-pressed', 'true'); }
      timer = setInterval(() => { if (step + 1 >= STEPS.length) { stop(); return; } go(step + 1); }, ui.interval || 3200);
    }
    function stop() { clearInterval(timer); timer = null; if (ui.play) { ui.play.textContent = playLabel; ui.play.setAttribute('aria-pressed', 'false'); } }
    function reset() {
      stop(); step = -1; walking = false; lastFocus = null; L4.innerHTML = ''; clear();
      if (ui.n) ui.n.textContent = `– / ${STEPS.length}`;
      if (ui.t && ui.idleText) ui.t.textContent = ui.idleText;
      dotBtns.forEach(b => b.classList.remove('on', 'done'));
      if (ui.onStep) ui.onStep(-1, null);
    }
    // highlight any set of ids from outside the walk, e.g. a swimlane step or a list row
    function focus(ids, text) {
      stop(); walking = true; lastFocus = [ids, text]; L4.innerHTML = ''; if (tipEl) tipEl.hidden = true; pinned = null;
      highlight(ids); zoomToHot();
      if (ui.t && text) ui.t.textContent = text;
      if (ui.n) ui.n.textContent = '';
    }
    if (!opts.static) {
      if (ui.play) ui.play.addEventListener('click', () => {
        if (timer) { stop(); return; }
        go(step + 1 >= STEPS.length ? 0 : step + 1);
        resume();
      }, sig);
      if (ui.next) ui.next.addEventListener('click', () => { stop(); go(step + 1); }, sig);
      if (ui.prev) ui.prev.addEventListener('click', () => { stop(); go(step <= 0 ? STEPS.length - 1 : step - 1); }, sig);
      if (ui.reset) ui.reset.addEventListener('click', reset, sig);
      if (ui.n) ui.n.textContent = `– / ${STEPS.length}`;
      // arrow keys step the walk while the map or its controls have focus
      const stage = (wrap && wrap.closest('.iso-stage')) || wrap;
      if (stage && STEPS.length) stage.addEventListener('keydown', e => {
        if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
        if (e.key === 'ArrowRight') { e.preventDefault(); stop(); go(step + 1); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); go(step <= 0 ? STEPS.length - 1 : step - 1); }
      }, sig);
    }
    // screen readers get the story as text: the svg's aria-label names it, then the walk steps (or the pieces) as a list.
    // Never a <title> on the svg itself: the browser shows it as a plain tooltip over the whole map, on top of the tip
    // (2026-11-22).
    if (wrap && !opts.static) {
      let sr = wrap.querySelector('.iso-sr'); if (!sr) { sr = document.createElement('ol'); sr.className = 'iso-sr'; wrap.appendChild(sr); }
      sr.innerHTML = (STEPS.length ? STEPS.map(s2 => s2.t) : objs.filter(o => o.tip).map(o => `${o.tip.t}: ${(o.tip.b || []).join(' ')}`)).map(t => `<li>${esc(t)}</li>`).join('');
    }
    if (opts.hot && opts.hot.length) highlight(opts.hot);
    if (!opts.static) clearPanels(); // after the walk panel has its dots and counter, so its height is final

    // ---------- audit: measure what a reader would trip on; report, never fail ----------
    function inPoly(pt, poly) {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi)) c = !c;
      }
      return c;
    }
    // an object hides a line only where it is drawn after it; a line kept on top is hidden by nothing
    const coveredAfter = (pt, skip, lineEl) => { const lo = worldOrd.get(lineEl); if (lo == null) return null; for (const id in polys) { if (skip && skip.has(id)) continue; const go = worldOrd.get(groups[id]); if (go != null && go < lo) continue; for (const pl of polys[id]) if (inPoly(pt, pl)) return id; } return null; };
    const coveredBy = (pt, skip) => { for (const id in polys) { if (skip && skip.has(id)) continue; for (const pl of polys[id]) if (inPoly(pt, pl)) return id; } return null; };
    const rectOf = (b) => ({ x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height });
    const overlap = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
    function audit() {
      const issues = [];
      const name = (t) => t.classList.contains('alab') ? `arrow label "${t.textContent}"` : t.classList.contains('sig') ? `signal "${t.textContent}"` : `label "${t.textContent}"`;
      // in the shaded looks a name sits in a chip: the chip is what collides, and it carries both lines of the label
      const chips = {}; svg.querySelectorAll('.labels rect.chip').forEach(c => { chips[c.dataset.for] = c; });
      const texts = [...svg.querySelectorAll('.labels text.olab, .labels text.alab, .labels text.sig')].filter(t => t.textContent.trim() && !(t.classList.contains('sub') && chips[t.dataset.for]));
      const rects = texts.map(t => { const chip = t.classList.contains('olab') && chips[t.dataset.for]; const prev = t.classList.contains('alab') ? t.previousElementSibling : null, pill = prev && prev.classList.contains('alab-bg') ? prev : null, box = t.classList.contains('sig') ? t.parentNode.getBBox() : null;
        const frame = box && t.parentNode.querySelector('rect'); // a signal's own chip, without its pillar
        return { t, chip: !!chip, r: rectOf(box || (chip || pill || t).getBBox()), tr: rectOf(frame ? frame.getBBox() : t.getBBox()) }; });
      svg.querySelectorAll('.labels .badge').forEach(b => rects.push({ t: { textContent: 'badge ' + b.textContent, classList: { contains: () => false } }, r: rectOf(b.getBoundingClientRect ? (() => { const bb = b.getBBox(); const m = b.getAttribute('transform'); if (!m) return bb; const [, tx, ty] = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(m) || [0, 0, 0]; return { x: bb.x + +tx, y: bb.y + +ty, width: bb.width, height: bb.height }; })() : b.getBBox()), badge: b.dataset.for }));
      const onOwn = new Set();
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
        const A = rects[i], Bq = rects[j];
        if (A.t.dataset && Bq.t.dataset && A.t.dataset.for && A.t.dataset.for === Bq.t.dataset.for) continue;
        if ((A.badge && Bq.t.dataset && Bq.t.dataset.for === A.badge) || (Bq.badge && A.t.dataset && A.t.dataset.for === Bq.badge)) {
          // a step badge or status mark belongs beside its own label, never on it: this is what a label measured without layout looks like
          const lab = A.badge ? Bq.t : A.t, labRect = A.badge ? Bq.tr : A.tr, badgeRect = A.badge ? A.r : Bq.r; // the text itself: a badge inside its chip is where it belongs
          if (!lab.classList.contains('sub') && !onOwn.has(lab) && overlap(labRect, badgeRect) > 6) { onOwn.add(lab); issues.push({ kind: 'badge-on-label', msg: `a badge or status mark sits on its own label "${lab.textContent}": the text was measured before the page had layout or before its font loaded` }); }
          continue;
        }
        const ov = overlap(A.r, Bq.r);
        if (ov > 6) issues.push({ kind: 'label-overlap', msg: `${name(A.t)} overlaps ${name(Bq.t)}`, area: Math.round(ov) });
      }
      // plates on the same level that overlap draw one slab through another; give them a gap or put one on its own level
      for (let i = 0; i < plates.length; i++) for (let j = i + 1; j < plates.length; j++) {
        const A = plates[i], B = plates[j];
        if (Math.abs((A.z || 0) - (B.z || 0)) > 0.5) continue;
        const ox = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x), oy = Math.min(A.y + A.d, B.y + B.d) - Math.max(A.y, B.y);
        if (ox > 0.05 && oy > 0.05) issues.push({ kind: 'plate-overlap', msg: `plates ${A.id} and ${B.id} overlap on the same level (${ox.toFixed(1)} x ${oy.toFixed(1)}); move one, or set z to stack it` });
      }
      // plate names: sample along the text; count points under objects or labels
      const glass = [...svg.querySelectorAll('.labels .card')].map(c => ({ what: `the card on ${c.dataset.for}`, r: rectOf(c.querySelector('rect').getBBox()) })).concat([...svg.querySelectorAll('.labels .index rect')].map(b => ({ what: 'a box in the pointing row', r: rectOf(b.getBBox()) })));
      for (const pn of plateNames) {
        const bb = pn.el.getBBox(), N = 14; let hid = 0, by = '';
        for (let q = 0; q < N; q++) {
          const fx = bb.x + (bb.width * (q + 0.5)) / N, fy = bb.y + bb.height * 0.6;
          const pt = [floorM[0] * fx + floorM[2] * fy, floorM[1] * fx + floorM[3] * fy - pn.z * S];
          const hitObj = coveredBy(pt);
          const hitLab = rects.find(R => pt[0] >= R.r.x0 && pt[0] <= R.r.x1 && pt[1] >= R.r.y0 && pt[1] <= R.r.y1);
          const hitNote = glass.find(R => pt[0] >= R.r.x0 && pt[0] <= R.r.x1 && pt[1] >= R.r.y0 && pt[1] <= R.r.y1); // a pinned card or a pointing-row box sits on top of everything, names included
          if (hitObj || hitLab || hitNote) { hid++; by = by || (hitObj ? `object ${hitObj}` : hitLab ? name(hitLab.t) : hitNote.what); }
        }
        if (bb.x + bb.width > pn.plate.x + pn.plate.w - 0.2) issues.push({ kind: 'plate-name-long', msg: `plate name "${pn.el.textContent}" is longer than plate ${pn.id}` });
        { // floor lines running across the name make it hard to read; move the line (bend) or the name (nameAt)
          const near = (pt) => Object.keys(arrowPts).find(x => { const sp = arrowPts[x]; for (let i = 1; i < sp.length; i++) { const [x0, y0] = sp[i - 1], [x1, y1] = sp[i], dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((pt[0] - x0) * dx + (pt[1] - y0) * dy) / L2)) : 0; if (Math.hypot(pt[0] - x0 - t * dx, pt[1] - y0 - t * dy) < 4) return true; } return false; });
          const crossedBy = new Set();
          for (let q = 0; q < N; q++) { const fx = bb.x + (bb.width * (q + 0.5)) / N, fy = bb.y + bb.height * 0.55, pt = [floorM[0] * fx + floorM[2] * fy, floorM[1] * fx + floorM[3] * fy - pn.z * S], k2 = near(pt); if (k2) crossedBy.add(k2); }
          if (crossedBy.size) issues.push({ kind: 'plate-name-crossed', msg: `plate name "${pn.el.textContent}" has line(s) across it: ${[...crossedBy].join(', ')}` });
        }
        if (hid / N > 0.12) issues.push({ kind: 'plate-name-covered', msg: `plate name "${pn.el.textContent}" is ${Math.round((100 * hid) / N)}% covered (first by ${by})` });
      }
      // arrows: how much of each line shows, and whether the head shows
      for (const x in arrowPts) {
        const sp = arrowPts[x], [f, t] = x.split('>'), segsX = arrowSegs[x], over = segsX ? hopKeys.has(x) : arrowEls[x].parentNode === L1b && overKeys.has(x); // a hop and a line the author put on top are left alone; a line the engine keeps on top is still checked for length
        if (arrowEls[x].classList.contains('tether') || over) { let L2 = 0; for (let i = 1; i < sp.length; i++) L2 += Math.hypot(sp[i][0] - sp[i - 1][0], sp[i][1] - sp[i - 1][1]); if (L2 > full[2] * 0.5 && !over) issues.push({ kind: 'arrow-long', msg: `line ${x} runs ${Math.round((100 * L2) / full[2])}% of the map width; put what it ties together side by side` }); continue; }
        const skip = new Set([f, t]); let hid = 0; const N = 40;
        let L = 0; for (let i = 1; i < sp.length; i++) L += Math.hypot(sp[i][0] - sp[i - 1][0], sp[i][1] - sp[i - 1][1]);
        const pieces = segsX ? segsX.map(s => ({ el: s.el, sp: [s.s0, s.s1] })) : [{ el: arrowEls[x], sp }], plen = (q) => { let l = 0; for (let i = 1; i < q.length; i++) l += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); return l; }, Lp = pieces.reduce((s, pc) => s + plen(pc.sp), 0) || 1;
        let tot = 0; for (const pc of pieces) { const m = Math.max(2, Math.round((N * plen(pc.sp)) / Lp)); for (let n = 1; n < m; n++) { tot++; if (coveredAfter(along(pc.sp, n / m), skip, pc.el)) hid++; } }
        const lastSp = pieces[pieces.length - 1].sp, [x1, y1] = lastSp[lastSp.length - 2], [x2, y2] = lastSp[lastSp.length - 1], d = Math.hypot(x2 - x1, y2 - y1) || 1; // the piece as drawn: its end is already cut back to the target's edge
        const headBy = coveredAfter([x2 - ((x2 - x1) / d) * 4, y2 - ((y2 - y1) / d) * 4], new Set((byIdAll[t] && byIdAll[t].kind === 'gate') || sidedKeys.has(x) ? [t] : []), pieces[pieces.length - 1].el); // a line that names its sides runs on to the drawn thing: its head touches it by design // a line into a gate ends under its own arch
        if (headBy) issues.push({ kind: 'arrowhead-hidden', msg: `arrow ${x}: head is hidden behind ${headBy}` });
        if (hid / (tot || 1) > 0.3) issues.push({ kind: 'arrow-hidden', msg: `arrow ${x}: ${Math.round((100 * hid) / (tot || 1))}% of the line is behind other objects` });
        const fromUser = axisKeys.has(x) && [f, t].some(id => { const zp = byIdAll[id] && plates.find(q => q.id === byIdAll[id].zone); return zp && zp.float && zp.above && plates.some(q => q.id === zp.above); }); // a user's line is as long as the row the engine set the user in: there is no end for the author to move
        if (L > full[2] * 0.6 && !fromUser) issues.push({ kind: 'arrow-long', msg: `arrow ${x} crosses ${Math.round((100 * L) / full[2])}% of the map width; move one end instead of routing around` });
      }
      // labels sitting on a different object read as that object's label
      for (const R of rects) {
        if (!R.t.dataset || R.badge) continue;
        const own = new Set(R.t.classList.contains('alab') ? [R.t.dataset.from, R.t.dataset.to] : [R.t.dataset.for]); let on = 0, by = '';
        for (const fy of (R.chip ? [0.3, 0.75] : [0.5])) { // a chip holds two lines of text: test each, as the two texts were tested before chips existed
          const ys = R.r.y0 + (R.r.y1 - R.r.y0) * fy; let hit = 0, who = '';
          for (let q = 0; q < 5; q++) { const pt = [R.r.x0 + ((R.r.x1 - R.r.x0) * (q + 0.5)) / 5, ys]; for (const id in polys) { if (own.has(id)) continue; if (polys[id].some(pl => inPoly(pt, pl))) { hit++; who = who || id; break; } } }
          if (hit > on) { on = hit; by = who; }
        }
        if (on >= 3) issues.push({ kind: 'label-on-object', msg: `${name(R.t)} sits on top of ${by}, so it reads as part of that object` });
      }
      // objects mostly hidden behind objects drawn in front of them
      drawOrder.forEach((id, i) => {
        // a block stacked straight on top (same footprint, starts where this one ends) is a stacked tower, not a hiding problem
        const me = byIdAll[id], onTop = (j) => { const o = byIdAll[j]; return me && o && o.x === me.x && o.y === me.y && o.w === me.w && o.d === me.d && Math.abs((o.z || 0) - ((me.z || 0) + (me.h || 0))) < 0.05; };
        const later = drawOrder.slice(i + 1).filter(j => !onTop(j)); if (!later.length || !polys[id] || !polys[id].length) return;
        const samples = [];
        for (const pl of polys[id]) { const cx = pl.reduce((a, q) => a + q[0], 0) / pl.length, cy = pl.reduce((a, q) => a + q[1], 0) / pl.length; samples.push([cx, cy]); pl.forEach(q => samples.push([(q[0] + cx) / 2, (q[1] + cy) / 2])); }
        let hid = 0, by = '';
        for (const q of samples) for (const j of later) { if (polys[j] && polys[j].some(pl => inPoly(q, pl))) { hid++; by = by || j; break; } }
        if (samples.length && hid / samples.length > 0.25) issues.push({ kind: 'object-hidden', msg: `${id} is ${Math.round((100 * hid) / samples.length)}% hidden behind ${by}` });
      });
      // tangle: how often arrow lines cross each other (both judges marked long crossing lines as the main clutter)
      const segs = (sp) => sp.slice(1).map((q, i) => [sp[i], q]);
      const cross = ([a, b], [c, d]) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
      const keys = Object.keys(arrowPts).filter(x => !arrowEls[x].classList.contains('tether')); let crossings = 0; const pairs = [];
      for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
        const [f1, t1] = keys[i].split('>'), [f2, t2] = keys[j].split('>'); if (f1 === f2 || t1 === t2 || t1 === f2 || t2 === f1) continue;
        const h1 = hopKeys.get(keys[i]), h2 = hopKeys.get(keys[j]); if ((h1 && (f2 === h1 || t2 === h1)) || (h2 && (f1 === h2 || t1 === h2))) continue; // a hop flies over the lines of the thing it hops; that is its point, not a tangle
        let n = 0; for (const s1 of segs(arrowPts[keys[i]])) for (const s2 of segs(arrowPts[keys[j]])) if (cross(s1, s2)) n++;
        if (n) { crossings += n; pairs.push(`${keys[i]} × ${keys[j]}`); }
      }
      // lines running through other things' labels read as tangle even when no two arrows cross
      let through = 0;
      for (const x of keys) {
        const [f, t] = x.split('>'), sp = arrowPts[x], hit = new Set();
        for (let n = 1; n < 60; n++) { const q = along(sp, n / 60); for (const R of rects) { const fr = R.t.dataset && (R.t.dataset.for || R.t.dataset.from); if (fr === f || fr === t || R.badge === f || R.badge === t) continue; if (R.t.dataset && R.t.dataset.from === f && R.t.dataset.to === t) continue; if (q[0] > R.r.x0 && q[0] < R.r.x1 && q[1] > R.r.y0 && q[1] < R.r.y1) hit.add(R.t.textContent); } }
        through += hit.size;
        if (hit.size >= 2) issues.push({ kind: 'arrow-through-labels', msg: `arrow ${x} runs through ${hit.size} other labels (${[...hit].slice(0, 3).map(h => '"' + h + '"').join(', ')})` });
      }
      if (crossings > 2) issues.push({ kind: 'arrow-crossings', msg: `${crossings} places where arrows cross: ${pairs.slice(0, 6).join(', ')}${pairs.length > 6 ? ', …' : ''}` });
      const ids = new Set([...plates, ...objs].map(o => o.id));
      for (const a of arrows) for (const e of [a.from, a.to]) if (!ids.has(e)) issues.push({ kind: 'arrow-end-missing', msg: `arrow ${a.from}>${a.to}: no object or plate called "${e}"` });
      // flows with counts should add up: what comes into a thing either leaves it or is accounted for as loss
      const fin = {}, fout = {}; for (const a of arrows) if (a.n != null && !a.tether) { fout[a.from] = (fout[a.from] || 0) + a.n; fin[a.to] = (fin[a.to] || 0) + a.n; }
      for (const o of objs) if (fin[o.id] && fout[o.id]) { const lost = Math.max(0, (o.loss || 0) - arrows.filter(a => a.from === o.id && a.n != null && (a.loss || (byIdAll[a.to] && byIdAll[a.to].pal === 'loss'))).reduce((t, a) => t + a.n, 0)), diff = fin[o.id] - fout[o.id] - lost; if (Math.abs(diff) > 0.02 * fin[o.id]) issues.push({ kind: 'flow-unbalanced', msg: `${o.id}: ${fin[o.id]} in, ${fout[o.id]} out${lost ? `, ${lost} lost` : ''}; ${diff > 0 ? diff + ' unaccounted' : -diff + ' more out than in'} (set loss: n on the object if that is the point)` }); }
      const gates = objs.filter(o => o.kind === 'gate' && !o.faded);
      if (gates.length > 1) issues.push({ kind: 'gate-count', msg: `${gates.length} solid gates (${gates.map(o => o.id).join(', ')}); the arch is the one control the story turns on: draw one, and show other checks as pink boxes or as a mark` });
      const open = bCross.filter(c => !c.gated);
      if (open.length) issues.push({ kind: 'open-crossing', msg: `${open.length} arrow(s) cross a trust boundary with no gate: ${open.map(c => c.key).join(', ')}. Fine if that is the finding; otherwise route through the gate or set crossOk` });
      for (const s2 of labelStats.stuck) issues.push({ kind: 'label-stuck', msg: `${s2} found no clear spot; shorten it, move the object, or drop it` });
      const stats = {
        crossings, through, boundaryCrossings: bCross.length, openCrossings: open.length, inferred: [...objs, ...plates].filter(o => o.tip && JSON.stringify(o.tip).includes('INFERRED')).length, noTip: objs.filter(o => !o.tip && !o.ctx).map(o => o.id), labelsMoved: labelStats.moved, labels: labelStats.total,
        plates: plates.length, objects: objs.length, arrows: arrows.length, steps: STEPS.length,
        labelChars: texts.reduce((s, t) => s + t.textContent.length, 0),
        objectsWithTip: objs.filter(o => o.tip).length,
        kinds: [...new Set(objs.map(o => o.kind || 'box'))].join(','), look,
        widthUnits: Math.round(full[2]), heightUnits: Math.round(full[3]),
      };
      const bad = [...plates, ...objs].filter(o => ['x', 'y', 'w', 'd'].some(q => o[q] != null && !Number.isFinite(+o[q])) || (o.kind === 'people' && (o.at || []).some(q => !q.every(Number.isFinite))));
      if (bad.length || !full.every(Number.isFinite)) issues.unshift({ kind: 'bad-geometry', msg: `non-numeric position or size on ${bad.map(o => o.id).join(', ') || 'the scene'}; the map cannot size itself until this is fixed` });
      { // notes on the glass (a pinned card, the boxes of a pointing row) must not cover a name or each other
        const notes = [...svg.querySelectorAll('.labels .card')].map(c => ({ what: `the card on ${c.dataset.for}`, own: c.dataset.for, r: rectOf(c.querySelector('rect').getBBox()) })).concat([...svg.querySelectorAll('.labels .index rect')].map(b => ({ what: 'a box in the pointing row', own: null, r: rectOf(b.getBBox()) })));
        for (let i = 0; i < notes.length; i++) {
          for (const R of rects) { if (R.badge || (R.t.dataset && R.t.dataset.for === notes[i].own)) continue; if (overlap(notes[i].r, R.r) > 12) { issues.push({ kind: 'note-overlap', msg: `${notes[i].what} covers ${name(R.t)}; move it with card.at, or move the label` }); break; } }
          for (let j = i + 1; j < notes.length; j++) if (overlap(notes[i].r, notes[j].r) > 12) issues.push({ kind: 'note-overlap', msg: `${notes[i].what} overlaps ${notes[j].what}` });
        }
      }
      for (const x of new Set(offAxis)) issues.push({ kind: 'line-off-axis', msg: `arrow ${x} has a leg that follows none of the three axes; lines run along the floor or straight up and down` });
      for (const o of objs) { const b = boxOf[o.id]; if (!b) continue; for (const q of plates) { const dzq = q.z - b[5]; if (dzq <= 0) continue; const hid = [[b[0], b[1]], [b[3], b[1]], [b[0], b[4]], [b[3], b[4]], [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2]].filter(([x, y]) => x + dzq > q.x && x + dzq < q.x + q.w && y + dzq > q.y && y + dzq < q.y + q.d).length; if (hid >= 3) { issues.push({ kind: 'under-slab', msg: `${o.id} is mostly hidden under plate ${q.id}; move it into the strip that shows (within ${(dzq).toFixed(1)} of that plate's front edges)` }); break; } } }
      for (const o of objs) { const b = boxOf[o.id]; if (!b) continue; const cx = (b[0] + b[3]) / 2, cy = (b[1] + b[4]) / 2; for (const q of plates) { const top = q.z + (q.thick || 0.6); if (cx > q.x && cx < q.x + q.w && cy > q.y && cy < q.y + q.d && b[2] > q.z - 1e-6 && b[2] < top - 0.05) { issues.push({ kind: 'under-slab', msg: `${o.id} stands inside plate ${q.id} (its base is at ${b[2].toFixed(2)}, the plate's top is at ${top.toFixed(2)}), so the plate is drawn over it; set its z to the plate's top` }); break; } } }
      if (physics.cycles) issues.push({ kind: 'depth-cycle', msg: `${physics.cycles} thing(s) could not be put in a consistent front-to-back order; two boxes probably pass through each other` });
      return { issues, stats };
    }

    // one frame for several renders (before / after), so positions line up across them
    function setFrame(v) { full = v.slice(); setVB(full); }
    // a pin made from a name has no focus to lose, so a redraw (setLook) drops it here
    function destroy() { stop(); pinned = null; if (tipEl) tipEl.hidden = true; clearHi(); cancelAnimationFrame(raf); cancelAnimationFrame(zoomRaf); if (ac) ac.abort(); if (fitRO) fitRO.disconnect(); if (zoom) wrap.classList.remove('iso-zoom', 'iso-dragging'); }
    return { go, clear, reset, focus, audit, svg, scene, look, destroy, resume, step: () => step, state: () => ({ step, playing: !!timer, focus: lastFocus }), frame: () => full.slice(), bounds: () => natural.slice(), setFrame };
  }

  // render the same scene in several states (or several scenes) into a row of svgs that share one frame
  function renderSet(items) {
    return Promise.all(items.map(it => render(it.svg, it.scene, it.opts || {}))).then(apis => {
      const sync = () => { // one frame for the set: the union of each map's own bounds
        const fs = apis.map(a => a.bounds()), x0 = Math.min(...fs.map(f => f[0])), y0 = Math.min(...fs.map(f => f[1]));
        const x1 = Math.max(...fs.map(f => f[0] + f[2])), y1 = Math.max(...fs.map(f => f[1] + f[3]));
        apis.forEach(a => a.setFrame([x0, y0, x1 - x0, y1 - y0]));
      };
      apis.forEach(a => { a.onLook = sync; }); // a look change redraws one map with new bounds (chips are bigger than text)
      sync();
      return apis;
    });
  }

  root.IsoMap = { render, renderSet, defineKind, looks: LOOKS, kinds: KINDS, palettes: PAL, palettesDark: PAL_DARK, plateStyles: PLATE, instances, version: 7 };
})(window);
