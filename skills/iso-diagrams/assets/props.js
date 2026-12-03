/* props.js: an add-on for iso-map.js. Props are plain objects from the customer's world (a plant, a truck, a crate),
   registered with IsoMap.defineKind.
   Kinds: factory, warehouse, truck, crate, towers, checklist, warning, phone, fxstack, silo, container, shelving.
   Every prop honours o.x o.y o.z o.w o.d o.h, takes its colours from the object's palette p plus neutral greys, is built from
   the engine's own solids (k.box, k.cyl) plus a few flat faces, and works in outline, shaded and quiet.
   Extra field: o.plot = true draws a round ground disc under the prop; the catalog page uses it.
   Load after iso-map.js. */
(function (root) {
  const IsoMap = root.IsoMap;
  if (!IsoMap || !IsoMap.defineKind) { if (root.console) root.console.warn('props.js: load iso-map.js first'); return; }
  const def = IsoMap.defineKind;

  // ---------- colour ----------
  const shade = (hex, f) => { // same as the engine's: f < 0 toward black, f > 0 toward white
    const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
    return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  };
  const mix = (a, b, t) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), ch = (s) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t); return '#' + [16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join(''); };
  const tint = (p, f, s) => ({ t: shade(p.t, f), l: shade(p.l, f), r: shade(p.r, f), s: s || p.s }); // a sibling palette from p: lighter (f > 0) or darker (f < 0)
  const GREY = (p) => ({ t: '#F2F4F7', l: '#DCE2E8', r: '#C3CBD4', s: p.s });   // neutral light grey solid, outline from p
  const SLATE = (p) => ({ t: '#8E99A6', l: '#6C7885', r: '#4E5964', s: p.s });  // neutral mid-dark grey (tyres, glass, doors)
  const INK = '#3A4551';                                                       // darkest neutral, for flat details (glass, door leaves)

  // ---------- per-draw environment: the look flags, face painters and gradients that the engine keeps private ----------
  const envs = new WeakMap();
  function env(k, p) {
    let E = envs.get(k); if (E && E.p === p) return E;
    const o2 = k.opts || {}, look = (!o2.lookChosen && root.ISO_LOOK_OVERRIDE) || o2.look || 'outline', quiet = look === 'quiet';
    const cache = {};
    const lg = (key, make) => cache[key] || (cache[key] = make());
    const gradTop = (c) => lg('t' + c, () => { const id = k.uid + 'pt' + k.uidN(), g = k.el('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: 1 }, k.defs); k.el('stop', { offset: '0%', 'stop-color': shade(c, 0.55) }, g); k.el('stop', { offset: '100%', 'stop-color': shade(c, -0.035) }, g); return `url(#${id})`; });
    const gradSide = (c) => lg('s' + c, () => { const id = k.uid + 'ps' + k.uidN(), g = k.el('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, k.defs); k.el('stop', { offset: '0%', 'stop-color': shade(c, 0.1) }, g); k.el('stop', { offset: '55%', 'stop-color': c }, g); k.el('stop', { offset: '100%', 'stop-color': shade(c, k.dark ? -0.3 : -0.16) }, g); return `url(#${id})`; });
    const gradRound = (q) => lg('r' + q.l + q.r, () => { const id = k.uid + 'pr' + k.uidN(), g = k.el('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: 0 }, k.defs); k.el('stop', { offset: '0%', 'stop-color': shade(q.l, -0.05) }, g); k.el('stop', { offset: '24%', 'stop-color': shade(q.l, 0.42) }, g); k.el('stop', { offset: '58%', 'stop-color': q.r }, g); k.el('stop', { offset: '100%', 'stop-color': shade(q.r, -0.16) }, g); return `url(#${id})`; });
    const str = (arr) => arr.map(([x, y, z]) => k.P(x, y, z).map(n => n.toFixed(1)).join(',')).join(' ');
    // a flat solid face in 3D, painted like the engine paints its own: role 'top' (lit from the back left) or 'side'
    const face = (g, arr, fill, role, q, sw) => {
      const a = { points: str(arr), 'stroke-linejoin': 'round', class: 'f' };
      if (!k.lit) Object.assign(a, { fill, stroke: q.s, 'stroke-width': sw || 1.2 });
      else if (k.shaded) Object.assign(a, { fill: role === 'top' ? gradTop(fill) : gradSide(fill), stroke: quiet ? q.s : shade(fill, -0.26), 'stroke-width': quiet ? 0.9 : 0.7, 'stroke-opacity': quiet ? 0.75 : 0.55 });
      else Object.assign(a, { fill: role === 'top' ? fill : k.grad(fill), stroke: shade(fill, -0.06), 'stroke-width': 0.6 });
      k.addPoly(arr.map(([x, y, z]) => k.P(x, y, z)));
      return k.el('polygon', a, g);
    };
    // a flat detail painted ON a face (window, door leaf, tape, glyph): no hover region of its own, no outline in the shaded looks
    const mark = (g, arr, fill, stroke, sw, op) => k.el('polygon', { points: str(arr), fill, stroke: stroke || 'none', 'stroke-width': sw || 0.7, 'stroke-linejoin': 'round', opacity: op == null ? 1 : op, 'pointer-events': 'none' }, g);
    const line = (g, a3, b3, stroke, sw, op) => { const [x1, y1] = k.P(...a3), [x2, y2] = k.P(...b3); return k.el('line', { x1, y1, x2, y2, stroke, 'stroke-width': sw, 'stroke-linecap': 'round', opacity: op == null ? 1 : op, 'pointer-events': 'none' }, g); };
    E = { p, quiet, gradTop, gradSide, gradRound, str, face, mark, line };
    envs.set(k, E); return E;
  }

  // wall / floor-plane quads: u runs along x (or y), v is height
  const quadY = (x0, x1, y, z0, z1) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];   // on a plane of constant y (the long left-facing wall)
  const quadX = (y0, y1, x, z0, z1) => [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]];   // on a plane of constant x (the right-facing wall)
  const disc = (cx, cz, r, y, n = 18) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [cx + r * Math.cos(a), y, cz + r * Math.sin(a)]; }); // a circle in an xz plane

  // the round plot: a thin disc under the prop. Returns the height the prop should stand at.
  function plot(k, g, o) {
    if (!o.plot) return o.z;
    const cx = o.x + o.w / 2, cy = o.y + o.d / 2, R = o.plotR || Math.max(o.w, o.d) * 0.7;
    k.cyl(g, cx - R, cy - R, o.z, 2 * R, 2 * R, 0.14, k.pal.paper, { bands: false, sw: 1 });
    return o.z + 0.14;
  }
  const done = (o, fp, z, topz) => ({ top: [o.x + o.w / 2, o.y + o.d / 2, topz], foot: [fp[0] + fp[2], fp[1] + fp[3], z], fp });
  const sorted = (list, key) => list.slice().sort((a, b) => key(a) - key(b));
  // keep a prop inside its footprint when it is asked for a very different aspect ratio
  const cellOf = (o) => ({ A: (u) => o.x + u * o.w, B: (v) => o.y + v * o.d });

  // ============================================================ factory
  // a tall main block with a roof monitor, a lower wing with a sawtooth roof, three stacks. 3 boxes, 1 sawtooth (3 teeth: 3 faces each), 3 stacks (a cyl + cap each)
  def('factory', { h: 3.2, draw(k, g, o, p, fx) {
    const E = env(k, p), z = plot(k, g, o), { A, B } = cellOf(o), H = o.h;
    const lite = tint(p, 0.28), grey = GREY(p), dark = SLATE(p);
    // main block, back left
    const mx0 = A(0.04), mx1 = A(0.55), my0 = B(0.06), my1 = B(0.56);
    k.box(g, mx0, my0, z, mx1 - mx0, my1 - my0, H, p, fx);
    k.box(g, A(0.12), B(0.14), z + H, o.w * 0.2, o.d * 0.24, H * 0.16, lite, fx); // roof monitor
    // ruled window strip on the two faces of the main block
    const wz0 = z + H * 0.6, wz1 = z + H * 0.8, glass = mix(p.l, INK, 0.38), glassR = mix(p.r, INK, 0.4);
    for (let i = 0; i < 3; i++) { const a = mx0 + (mx1 - mx0) * (0.08 + i * 0.31), b = a + (mx1 - mx0) * 0.24; E.mark(g, quadY(a, b, my1, wz0, wz1), glass); }
    for (let i = 0; i < 2; i++) { const a = my0 + (my1 - my0) * (0.1 + i * 0.45), b = a + (my1 - my0) * 0.36; E.mark(g, quadX(a, b, mx1, wz0, wz1), glassR); }
    // three stacks, behind the wing, right of the main block
    const sr = Math.min(o.w, o.d) * 0.1;
    sorted([[0.64, 0.1, 1.5], [0.8, 0.2, 1.15], [0.7, 0.4, 0.88]], s => s[0] + s[1]).forEach(([u, v, hh]) => {
      const cx = A(u), cy = B(v), sh = H * hh;
      k.cyl(g, cx - sr, cy - sr, z, 2 * sr, 2 * sr, sh, grey, { bands: false });
      k.cyl(g, cx - sr * 1.16, cy - sr * 1.16, z + sh - 0.2, 2 * sr * 1.16, 2 * sr * 1.16, 0.2, dark, { bands: false }); // dark rim at the top
    });
    // lower wing in front with a sawtooth roof
    const wx0 = A(0.04), wx1 = A(0.96), wy0 = B(0.56), wy1 = B(0.96), wh = H * 0.42;
    k.box(g, wx0, wy0, z, wx1 - wx0, wy1 - wy0, wh, lite, fx);
    const nT = Math.max(2, Math.round((wx1 - wx0) / 0.95)), tw = (wx1 - wx0) / nT, th = Math.min(tw * 0.45, H * 0.2);
    for (let i = 0; i < nT; i++) { // each tooth: a slope rising to the right, a glazed wall on its right, a triangle on its left end
      const xs = wx0 + i * tw, xe = xs + tw, zb = z + wh;
      E.face(g, [[xs, wy1, zb], [xe, wy1, zb], [xe, wy1, zb + th]], lite.l, 'side', p, fx.sw);                 // left end, a triangle
      E.face(g, [[xs, wy0, zb], [xe, wy0, zb + th], [xe, wy1, zb + th], [xs, wy1, zb]], lite.t, 'top', p, fx.sw); // the slope
      E.face(g, quadX(wy0, wy1, xe, zb, zb + th), mix(lite.r, INK, 0.5), 'side', p, fx.sw);                      // glazing
    }
    // loading door on the long wall
    const dx0 = wx0 + (wx1 - wx0) * 0.1, dx1 = dx0 + (wx1 - wx0) * 0.2;
    E.mark(g, quadY(dx0, dx1, wy1, z, z + wh * 0.62), INK, p.s, 0.7);
    return done(o, [mx0, my0, wx1 - mx0, wy1 - my0], z, z + H * 1.5);
  } });

  // ============================================================ warehouse
  // a long block with a gabled roof (ridge along x) and a roller door. 1 box + 2 roof slopes + gable end + door
  def('warehouse', { h: 3, d: 2.8, draw(k, g, o, p, fx) {
    const E = env(k, p), z = plot(k, g, o), H = o.h;
    const bw = Math.min(o.d, o.w * 0.62), x0 = o.x + o.w * 0.03, x1 = o.x + o.w * 0.97, y0 = o.y + (o.d - bw) / 2, y1 = y0 + bw, ym = (y0 + y1) / 2;
    const zE = z + H * 0.62, zR = z + H, roof = tint(p, -0.12);
    k.box(g, x0, y0, z, x1 - x0, y1 - y0, zE - z, p, fx);
    E.face(g, [[x1, y0, zE], [x1, y1, zE], [x1, ym, zR]], p.r, 'side', p, fx.sw);                               // gable end (right face)
    E.face(g, [[x0, y0, zE], [x1, y0, zE], [x1, ym, zR], [x0, ym, zR]], roof.t, 'top', p, fx.sw);                // back slope, lit
    E.face(g, [[x0, y1, zE], [x1, y1, zE], [x1, ym, zR], [x0, ym, zR]], mix(roof.t, roof.l, 0.55), 'top', p, fx.sw); // front slope
    // roller door with ruled slats on the long wall, a small door on the gable end
    const dw = (x1 - x0) * 0.26, dx0 = x0 + (x1 - x0) * 0.14, dh = (zE - z) * 0.72;
    E.mark(g, quadY(dx0, dx0 + dw, y1, z, z + dh), INK, p.s, 0.7);
    for (let i = 1; i < 5; i++) E.line(g, [dx0 + 0.06, y1, z + dh * i / 5], [dx0 + dw - 0.06, y1, z + dh * i / 5], '#8794A1', 0.8, 0.9);
    E.mark(g, quadX(ym - bw * 0.1, ym + bw * 0.1, x1, z, z + dh * 0.7), INK, p.s, 0.7);
    return done(o, [x0, y0, x1 - x0, y1 - y0], z, zR);
  } });

  // ============================================================ truck
  // cargo box, cab-over cab with glass, low chassis, wheels. 3 boxes, 3 wheels (flat discs), 2 glass quads
  def('truck', { h: 2.6, d: 2.6, draw(k, g, o, p, fx) {
    const E = env(k, p), z = plot(k, g, o), H = o.h, W = o.w;
    const tw = Math.min(o.d, W * 0.46), y0 = o.y + (o.d - tw) / 2, y1 = y0 + tw, X = (u) => o.x + u * W;
    const lite = tint(p, 0.3), tyre = SLATE(p), hub = GREY(p), r = H * 0.17, zc = z + H * 0.26, zb = z + H * 0.13;
    k.box(g, X(0.02), y0 + tw * 0.08, zb, W * 0.96, tw * 0.84, H * 0.17, tyre, fx);  // chassis
    k.box(g, X(0.0), y0, zc, W * 0.64, tw, H * 0.74, lite, fx);                       // cargo box
    k.box(g, X(0.66), y0, zc, W * 0.3, tw, H * 0.46, p, fx);                          // cab
    const cx1 = X(0.96);
    E.mark(g, quadX(y0 + tw * 0.12, y1 - tw * 0.12, cx1, zc + H * 0.2, zc + H * 0.4), INK, p.s, 0.7);               // windscreen
    E.mark(g, quadY(X(0.78), X(0.93), y1, zc + H * 0.2, zc + H * 0.4), INK, p.s, 0.7);                               // side window
    for (const u of [0.15, 0.32, 0.82]) { // wheels on the near side: a darker disc behind for the tread, a disc, a hub
      const cx = X(u), yw = y1 + 0.1;
      E.mark(g, disc(cx, z + r, r, yw - 0.22), SLATE(p).r, p.s, 0.6);
      E.face(g, disc(cx, z + r, r, yw), SLATE(p).l, 'side', p, 1);
      E.mark(g, disc(cx, z + r, r * 0.42, yw + 0.01, 12), hub.l, p.s, 0.5);
    }
    return done(o, [o.x, y0, W, tw], z, zc + H * 0.74);
  } });

  // ============================================================ crate
  // a box with a tape stripe over the top and down the long face; n crates (1 to 6), the later ones stacked. n boxes
  const CRATES = { 1: [[0, 0, 0]], 2: [[0, 0, 0], [1, 0, 0]], 3: [[0, 0, 0], [1, 0, 0], [0, 0, 1]], 4: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], 5: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1]], 6: [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 1, 1]] };
  def('crate', { h: 1.6, draw(k, g, o, p, fx) {
    const E = env(k, p), z = plot(k, g, o), n = Math.max(1, Math.min(6, Math.round(o.n || 1)));
    const cells = CRATES[n], span = n === 1 ? 1 : 2, cs = Math.min(o.w, o.d) / span, ch = Math.min(o.h * 0.9, cs * 0.92) * (n === 1 ? 1 : 1);
    const cw = n === 1 ? Math.min(o.w, o.d) * 0.62 : cs * 0.9, size = n === 1 ? cw : cw;
    const tape = mix(p.l, p.s, 0.45), tapeT = mix(p.t, p.s, 0.22);
    const ox = o.x + (o.w - cs * span) / 2 + (cs - size) / 2, oy = o.y + (o.d - cs * span) / 2 + (cs - size) / 2;
    const hh = n === 1 ? size * 0.8 : cw * 0.8;
    sorted(cells, c => (c[0] + c[1]) * 10 + c[2]).forEach(([i, j, lv]) => {
      const x = ox + i * cs, y = oy + j * cs, zz = z + lv * hh, w = size, tx = x + w * 0.42, tx1 = tx + w * 0.16;
      k.box(g, x, y, zz, w, w, hh, p, fx);
      E.mark(g, [[tx, y, zz + hh], [tx1, y, zz + hh], [tx1, y + w, zz + hh], [tx, y + w, zz + hh]], tapeT, null, 0, 0.9);  // across the top
      E.mark(g, quadY(tx, tx1, y + w, zz, zz + hh), tape, null, 0, 0.9);                                                  // down the long face
    });
    const rows = Math.max(...cells.map(c => c[1])) + 1, cols = Math.max(...cells.map(c => c[0])) + 1, lv = Math.max(...cells.map(c => c[2]));
    return { top: [o.x + o.w / 2, o.y + o.d / 2, z + hh * (lv + 1)], foot: [ox + cols * cs, oy + rows * cs, z], fp: [ox, oy, cols * cs - (cs - size), rows * cs - (cs - size)] };
  } });

  // ============================================================ towers
  // two or three office blocks of different heights, floors ruled as glass bands. 3 boxes + 1 plant box + window bands
  def('towers', { h: 5, draw(k, g, o, p, fx) {
    const E = env(k, p), z = plot(k, g, o), { A, B } = cellOf(o), H = o.h, n = o.n || 3;
    const lite = tint(p, 0.25), glass = (f) => mix(f, INK, 0.3);
    const list = [{ u0: 0.04, u1: 0.46, v0: 0.04, v1: 0.5, h: H, pp: p }, { u0: 0.54, u1: 0.96, v0: 0.04, v1: 0.42, h: H * 0.72, pp: lite }, { u0: 0.12, u1: 0.62, v0: 0.6, v1: 0.96, h: H * 0.4, pp: p }].slice(0, Math.max(2, Math.min(3, n)));
    if (list.length === 2) list[1] = { u0: 0.3, u1: 0.76, v0: 0.6, v1: 0.96, h: H * 0.5, pp: lite };
    sorted(list, b => b.u1 + b.v1).forEach((b) => {
      const x0 = A(b.u0), x1 = A(b.u1), y0 = B(b.v0), y1 = B(b.v1), bh = b.h;
      k.box(g, x0, y0, z, x1 - x0, y1 - y0, bh, b.pp, fx);
      const fl = Math.max(3, Math.round(bh / 0.62)), pitch = (bh - 0.35) / fl;
      for (let i = 0; i < fl; i++) {
        const za = z + 0.2 + i * pitch + pitch * 0.2, zb = za + pitch * 0.5;
        E.mark(g, quadY(x0 + 0.16, x1 - 0.16, y1, za, zb), glass(b.pp.l));
        E.mark(g, quadX(y0 + 0.16, y1 - 0.16, x1, za, zb), glass(b.pp.r));
      }
    });
    k.box(g, A(0.14), B(0.14), z + H, o.w * 0.14, o.d * 0.14, H * 0.07, tint(p, 0.1), fx);   // plant on the tallest roof
    return done(o, [o.x, o.y, o.w, o.d], z, z + H * 1.07);
  } });

  // ============================================================ checklist
  // a standing board with a clip and check rows; n boards, staggered. per board: 1 box + 1 clip box + rows
  def('checklist', { h: 3.2, d: 1, draw(k, g, o, p, fx) {
    const E = env(k, p), z = plot(k, g, o), n = Math.max(1, Math.min(4, Math.round(o.n || 1))), gap = 0.35, t = 0.28, dark = SLATE(p);
    const bw = (o.w - gap * (n - 1)) / n, step = n > 1 ? Math.min(0.5, (o.d - t) / (n - 1)) : 0, y0 = o.y + Math.max(0, (o.d - t - step * (n - 1)) / 2); // the boards stand in the middle of the footprint's depth, so a line to the middle of a side meets them
    for (let i = 0; i < n; i++) {
      const bx = o.x + i * (bw + gap), by = y0 + i * step, bh = o.h * (1 - 0.06 * (n - 1 - i)), yy = by + t, ins = 0.2;
      k.box(g, bx, by, z, bw, t, bh, p, fx);
      const sx0 = bx + ins, sx1 = bx + bw - ins, sz0 = z + ins, sz1 = z + bh - ins - 0.15;
      E.mark(g, quadY(sx0, sx1, yy, sz0, sz1), '#FFFFFF', p.s, 0.8);
      const rows = Math.max(2, Math.min(5, Math.floor((sz1 - sz0) / 0.62))), rp = (sz1 - sz0 - 0.2) / rows, cs = Math.min(rp * 0.5, 0.42);
      for (let r = 0; r < rows; r++) {
        const zc = sz1 - 0.12 - rp * (r + 0.5), cx = sx0 + 0.14, ok = r < rows - 1 || rows === 2;
        E.mark(g, quadY(cx, cx + cs, yy, zc - cs / 2, zc + cs / 2), '#FFFFFF', p.s, 0.8);
        if (ok) { E.line(g, [cx + cs * 0.2, yy, zc], [cx + cs * 0.42, yy, zc - cs * 0.28], p.s, 1.5); E.line(g, [cx + cs * 0.42, yy, zc - cs * 0.28], [cx + cs * 0.85, yy, zc + cs * 0.32], p.s, 1.5); }
        const len = (sx1 - sx0 - cs - 0.5) * (r % 3 === 1 ? 0.62 : r % 2 ? 0.8 : 0.95);
        E.line(g, [cx + cs + 0.14, yy, zc], [cx + cs + 0.14 + Math.max(0.3, len), yy, zc], p.r, 2.2);
      }
      k.box(g, bx + bw / 2 - bw * 0.16, by - 0.03, z + bh - 0.2, bw * 0.32, t + 0.06, 0.34, dark, { sw: 0.8 }); // the clip
    }
    return done(o, [o.x, y0, o.w, t + step * (n - 1)], z, z + o.h + 0.15);
  } });

  // ============================================================ warning
  // a road-works style sign: a triangular plate with thickness (yellow rim, white field, black "!") on a short post and a foot.
  // The plate is turned 45 degrees in plan, so its base runs level on screen and the face looks straight at the viewer: nothing skews.
  // The thickness shows as a slanted edge on the right. n signs (1 to 3) stand in one row across the screen, so they never pile up.
  // per sign: foot + post (2 boxes) + 2 solid faces + field and "!" marks
  def('warning', { h: 3.6, d: 1.4, draw(k, g, o, p, fx) {
    const E = env(k, p), z = plot(k, g, o), n = Math.max(1, Math.min(3, Math.round(o.n || 1)));
    const R2 = Math.SQRT1_2, scale = [[1], [1, 0.88], [0.9, 1, 0.84]][n - 1], t = 0.26, pt = 0.2, post = SLATE(p), foot = GREY(p);
    const swMax = Math.min(o.h / 1.6 * 0.943, o.w * 0.95 / (n * 1.1)), pitch = swMax * 1.12, cx0 = o.x + o.w / 2, cy0 = o.y + o.d / 2;
    const white = mix('#FFFFFF', p.t, 0.1), rim = mix(p.t, p.l, 0.5), edge = tint(p, -0.12).r;
    const W = (c, u, w, zz) => [c[0] + (u + w) * R2, c[1] + (w - u) * R2, zz];      // u across the sign (screen right), w toward the viewer
    let top = z, minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (let i = 0; i < n; i++) {
      const sw = swMax * scale[i], th = sw / 0.943, u0 = (i - (n - 1) / 2) * pitch, c = [cx0 + u0 * R2, cy0 - u0 * R2];
      const zb = z + th * 0.4 + 0.12, zt = zb + th, hs = sw / 2, f = t / 2;
      k.box(g, c[0] - 0.5, c[1] - 0.5, z, 1.0, 1.0, 0.1, foot, { sw: 0.8 });                                      // foot plate
      k.box(g, c[0] - pt / 2 - f * R2 * 0.6, c[1] - pt / 2 - f * R2 * 0.6, z + 0.1, pt, pt, zb - z - 0.1 + 0.06, post, { sw: 0.7 }); // post, a little behind the plate
      E.face(g, [W(c, hs, -f, zb), W(c, 0, -f, zt), W(c, 0, f, zt), W(c, hs, f, zb)], edge, 'side', p, fx.sw);   // the thickness, a slanted edge on the right
      E.face(g, [W(c, -hs, f, zb), W(c, hs, f, zb), W(c, 0, f, zt)], rim, 'side', p, fx.sw);                      // the front face: yellow rim
      const ins = 0.17, ih = th * (1 - ins * 2.35), is = ih * 0.943, zi = zb + th * 0.1, fw = f + 0.01;
      E.mark(g, [W(c, -is / 2, fw, zi), W(c, is / 2, fw, zi), W(c, 0, fw, zi + ih)], white, p.s, 0.7, 1);          // white field
      const bt = sw * 0.065, bb = sw * 0.04, z1 = zb + th * 0.6, z0 = zb + th * 0.3;
      E.mark(g, [W(c, -bt, fw, z1), W(c, bt, fw, z1), W(c, bb, fw, z0), W(c, -bb, fw, z0)], INK);                  // bar of the "!"
      E.mark(g, Array.from({ length: 10 }, (_, j) => { const a = j / 10 * Math.PI * 2; return W(c, Math.cos(a) * sw * 0.05, fw, zb + th * 0.19 + Math.sin(a) * sw * 0.05 / 0.943); }), INK); // its dot
      top = Math.max(top, zt);
      [[-hs, 0], [hs, 0]].forEach(([u]) => { const q = W(c, u, 0, 0); minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]); minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]); });
    }
    return { top: [cx0, cy0, top], foot: [maxX, maxY, z], fp: [minX, minY, maxX - minX, maxY - minY] };
  } });

  // ============================================================ phone
  // a handset leaning on one raised end: rounded body with thickness, a screen with a camera slot, two chat bubbles and a home bar. About 1 : 2 : 0.1.
  // Long side along x (to the lower right); the far end (the top of the phone) is lifted so the screen faces the viewer.
  def('phone', { h: 2.2, d: 1.4, draw(k, g, o, p, fx) {
    const E = env(k, p), z = plot(k, g, o);
    const W = Math.min(o.d * 1.1, o.w * 0.5), L = Math.min(o.w * 1.0, W * 2.05), t = Math.max(0.16, W * 0.1), lift = Math.min(o.h * 0.4, L * 0.32);
    const x0 = o.x + (o.w - L) / 2, y0 = o.y + (o.d - W) / 2;
    const Z = (a) => z + t + lift * (1 - a / L);                                  // top surface height at distance a along the long side
    const outline = (m, r) => { // a rounded rectangle, anticlockwise in (x, y), inset by m
      const pts = [], a0 = m, a1 = L - m, b0 = m, b1 = W - m, R = Math.max(0.02, r - m * 0.6), cs = [[a1 - R, b0 + R, -90], [a1 - R, b1 - R, 0], [a0 + R, b1 - R, 90], [a0 + R, b0 + R, 180]];
      cs.forEach(([ca, cb, d0]) => { for (let i = 0; i <= 4; i++) { const an = (d0 + i * 22.5) * Math.PI / 180; pts.push([ca + R * Math.cos(an), cb + R * Math.sin(an)]); } });
      return pts;
    };
    const at = (pt, lz) => [x0 + pt[0], y0 + pt[1], (lz == null ? Z(pt[0]) : lz + 0) - (lz == null ? 0 : 0)];
    const body = outline(0, W * 0.16), top = body.map(q => [x0 + q[0], y0 + q[1], Z(q[0])]), bot = body.map(q => [x0 + q[0], y0 + q[1], Z(q[0]) - t]);
    // the edge of the body: only the rim that faces the viewer, back to front
    const edges = [];
    for (let i = 0; i < body.length; i++) {
      const j = (i + 1) % body.length, dx = body[j][0] - body[i][0], dy = body[j][1] - body[i][1], nx = dy, ny = -dx; // outward normal
      if (nx + ny > 0.0001) edges.push([i, j, (body[i][0] + body[j][0] + body[i][1] + body[j][1]) / 2, Math.abs(nx) > Math.abs(ny)]);
    }
    const shell = { t: mix(p.t, INK, 0.62), l: mix(p.l, INK, 0.62), r: mix(p.r, INK, 0.68), s: p.s };                  // a dark body: the glass reads against it
    sorted(edges, e => e[2]).forEach(([i, j, , xs]) => E.face(g, [top[i], top[j], bot[j], bot[i]], xs ? shell.r : shell.l, 'side', p, 0.6));
    // the top face of the body (the bezel), then the screen
    E.face(g, top, shell.t, 'top', p, fx.sw);
    const m = W * 0.09, scr = outline(m, W * 0.16).map(q => [x0 + q[0], y0 + q[1], Z(q[0]) + 0.012]);
    E.mark(g, scr, mix('#FFFFFF', p.t, 0.25), null, 0, 1);
    const sa = (a, b) => [x0 + a, y0 + b, Z(a) + 0.02], sc = (a0, a1, b0, b1) => [sa(a0, b0), sa(a1, b0), sa(a1, b1), sa(a0, b1)];
    // camera slot at the far end, home bar at the near end
    E.mark(g, sc(m + 0.12, m + 0.2, W * 0.4, W * 0.6), '#9AA5B1', null, 0, 1);
    E.mark(g, sc(L - m - 0.2, L - m - 0.1, W * 0.34, W * 0.66), '#9AA5B1', null, 0, 1);
    // chat bubbles: thin rounded rows down the screen, a short one left, a longer one right, a short one left
    const rr = (a0, a1, b0, b1, r) => { const c = [[a0 + r, b0 + r, 180], [a1 - r, b0 + r, 270], [a1 - r, b1 - r, 0], [a0 + r, b1 - r, 90]], q = []; c.forEach(([ca, cb, d0]) => { for (let i = 0; i <= 3; i++) { const an = (d0 + i * 30) * Math.PI / 180; q.push(sa(ca + r * Math.cos(an), cb + r * Math.sin(an))); } }); return q; };
    const sl = L - 2 * m, sb = W - 2 * m, bh = Math.min(0.26, sl * 0.075);
    [[0.2, 0.06, 0.62, p.l], [0.34, 0.36, 0.94, p.r], [0.48, 0.06, 0.5, p.l]].forEach(([u, v0, v1, c]) => { const a0 = m + sl * u; E.mark(g, rr(a0, a0 + bh, m + sb * v0, m + sb * v1, bh * 0.45), c, p.s, 0.5, 1); });
    return { top: [o.x + o.w / 2, o.y + o.d / 2, z + t + lift], foot: [x0 + L, y0 + W, z], fp: [x0, y0, L, W] };
  } });

  // ============================================================ fxstack
  // a short stack of thin slabs, hand-stacked, with an "fx" on the top slab. a function or a piece of logic. n slabs (default 4)
  def('fxstack', { h: 1.5, draw(k, g, o, p, fx) {
    const E = env(k, p), z = plot(k, g, o), n = Math.max(2, Math.min(7, Math.round(o.n || 4))), gap = 0.1, th = (o.h - gap * (n - 1)) / n;
    const sw = Math.min(o.w, o.d) * 0.78, cx = o.x + o.w / 2, cy = o.y + o.d / 2;
    const J = [[0, 0], [0.14, -0.1], [-0.1, 0.12], [0.12, 0.08], [-0.12, -0.07], [0.08, 0.03], [-0.05, 0.1]];
    let zt = z, x0 = cx - sw / 2, y0 = cy - sw / 2;
    for (let i = 0; i < n; i++) {
      x0 = cx - sw / 2 + J[i][0]; y0 = cy - sw / 2 + J[i][1];
      zt = z + i * (th + gap) + th;
      k.box(g, x0, y0, z + i * (th + gap), sw, sw, th, i === n - 1 ? tint(p, 0.12) : p, { ...fx, r: 0.2 });
    }
    const t = k.el('text', { x: x0 + sw / 2, y: y0 + sw / 2, 'font-size': sw * 0.5, 'font-style': 'italic', 'font-weight': 600, 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: p.s, 'font-family': "Georgia, 'Times New Roman', serif", 'pointer-events': 'none' }, k.el('g', { transform: k.floor(zt) }, g));
    t.textContent = 'fx';
    return done(o, [cx - sw / 2 - 0.15, cy - sw / 2 - 0.15, sw + 0.3, sw + 0.3], z, zt);
  } });

  // ============================================================ silo
  // a tall drum (the engine's cylinder, ringed by its own bands) with a lip, a dome cap and a small vent. n drums (1 to 3). 3 cyl + 1 dome per drum
  def('silo', { h: 5, draw(k, g, o, p, fx) {
    const E = env(k, p), z = plot(k, g, o), n = Math.max(1, Math.min(3, Math.round(o.n || 1))), lite = tint(p, 0.2), grey = GREY(p);
    const hs = [1, 0.8, 0.9];
    sorted(Array.from({ length: n }, (_, i) => i), i => i).forEach((i) => {
      const slot = o.w / n, r = Math.min(slot, o.d) * (n === 1 ? 0.3 : 0.36), cx = o.x + slot * (i + 0.5), cy = o.y + o.d / 2 + (n > 1 ? (i % 2 ? 0.2 : -0.2) : 0), dh = o.h * hs[i] * 0.86;
      k.cyl(g, cx - r, cy - r, z, 2 * r, 2 * r, dh, p, fx);
      k.cyl(g, cx - r * 1.07, cy - r * 1.07, z + dh - 0.04, 2 * r * 1.07, 2 * r * 1.07, 0.2, lite, { ...fx, bands: false });  // lip
      const zt = z + dh + 0.16, [bx, ty] = k.P(cx, cy, zt), rx = r * k.S * 1.2247, ry = r * k.S * 0.7071, dy = rx * 0.62;
      const whole = `M${bx - rx},${ty} A${rx},${dy} 0 0 1 ${bx + rx},${ty} A${rx},${ry} 0 0 1 ${bx - rx},${ty} Z`;
      const lp = `M${bx - rx},${ty} A${rx},${dy} 0 0 1 ${bx},${ty - dy} L${bx},${ty + ry} A${rx},${ry} 0 0 1 ${bx - rx},${ty} Z`, rp = `M${bx},${ty - dy} A${rx},${dy} 0 0 1 ${bx + rx},${ty} A${rx},${ry} 0 0 1 ${bx},${ty + ry} Z`;
      k.grow(bx - rx, ty - dy); k.grow(bx + rx, ty + ry);
      k.addPoly([[bx - rx, ty], [bx, ty - dy], [bx + rx, ty], [bx, ty + ry]]);
      if (!k.lit) { k.el('path', { d: lp, fill: lite.l, stroke: p.s, 'stroke-width': fx.sw, 'stroke-linejoin': 'round', class: 'f' }, g); k.el('path', { d: rp, fill: lite.r, stroke: p.s, 'stroke-width': fx.sw, 'stroke-linejoin': 'round', class: 'f' }, g); }
      else k.el('path', { d: whole, fill: E.gradRound(lite), stroke: E.quiet ? p.s : shade(lite.r, -0.24), 'stroke-width': E.quiet ? 0.9 : 0.7, 'stroke-opacity': E.quiet ? 0.75 : 0.55, class: 'f' }, g);
      const vr = r * 0.2, [vx, vy] = k.P(cx, cy, zt); // the vent sits on the apex of the dome
      k.cyl(g, cx - vr, cy - vr, zt + dy / k.S - 0.04, 2 * vr, 2 * vr, 0.3, grey, { bands: false });
    });
    return { top: [o.x + o.w / 2, o.y + o.d / 2, z + o.h], foot: [o.x + o.w, o.y + o.d, z], fp: [o.x + o.w * 0.1, o.y + o.d * 0.15, o.w * 0.8, o.d * 0.7] };
  } });

  // ============================================================ container (extra): a ribbed shipping container, n stacked (1 or 2). 1 box per container + ribs
  def('container', { h: 1.8, d: 1.9, draw(k, g, o, p, fx) {
    const E = env(k, p), z = plot(k, g, o), n = Math.max(1, Math.min(3, Math.round(o.n || 1))), cd = Math.min(o.d, o.w * 0.4), ch = o.h / n, y0 = o.y + (o.d - cd) / 2, y1 = y0 + cd, x0 = o.x + o.w * 0.02, x1 = o.x + o.w * 0.98, rib = mix(p.l, p.s, 0.35);
    for (let i = 0; i < n; i++) {
      const zz = z + i * ch, inset = i % 2 ? 0.25 : 0, bx0 = x0 + inset;
      k.box(g, bx0, y0, zz, x1 - x0 - inset, cd, ch, p, fx);
      const nr = Math.floor((x1 - bx0) / 0.32);
      for (let j = 1; j < nr; j++) { const xx = bx0 + 0.16 + j * ((x1 - bx0 - 0.32) / nr); E.line(g, [xx, y1, zz + ch * 0.12], [xx, y1, zz + ch * 0.88], rib, 0.9, 0.7); }
      E.line(g, [x1, y0 + cd / 2, zz + ch * 0.1], [x1, y0 + cd / 2, zz + ch * 0.9], rib, 1, 0.9);       // the door seam on the end
      E.line(g, [x1, y0 + cd * 0.3, zz + ch * 0.35], [x1, y0 + cd * 0.3, zz + ch * 0.65], rib, 1.6, 0.9);
      E.line(g, [x1, y0 + cd * 0.7, zz + ch * 0.35], [x1, y0 + cd * 0.7, zz + ch * 0.65], rib, 1.6, 0.9);
    }
    return done(o, [x0, y0, x1 - x0, cd], z, z + o.h);
  } });

  // ============================================================ shelving (extra): warehouse racking, 3 shelves loaded with cartons. 4 posts + 3 shelves + cartons
  def('shelving', { h: 3.4, d: 1.8, draw(k, g, o, p, fx) {
    const E = env(k, p), z = plot(k, g, o), H = o.h, pw = 0.16, dd = Math.min(o.d, o.w * 0.4), y0 = o.y + (o.d - dd) / 2, x0 = o.x + o.w * 0.04, W = o.w * 0.92, post = SLATE(p), shelf = GREY(p), lite = tint(p, 0.3);
    const lv = [0.1, 0.4, 0.7].map(f => z + H * f);
    for (const [px, py] of [[x0, y0], [x0 + W - pw, y0]]) k.box(g, px, py, z, pw, pw, H, post, { sw: 0.8 });   // back posts
    lv.forEach((zz, li) => {
      k.box(g, x0, y0, zz, W, dd, 0.11, shelf, { sw: 0.9 });
      const items = [[0.08, 0.2, 0.55], [0.34, 0.26, 0.4], [0.64, 0.24, 0.62]];
      items.forEach(([u, wf, hf], ii) => { const bw = W * wf, bh = H * 0.22 * (0.7 + 0.3 * hf) * (li === 2 ? 0.85 : 1), by = y0 + dd * 0.12; k.box(g, x0 + W * u, by, zz + 0.11, bw, dd * 0.74, bh, (li + ii) % 2 ? lite : p, { ...fx, sw: 0.9 }); });
    });
    for (const [px, py] of [[x0, y0 + dd - pw], [x0 + W - pw, y0 + dd - pw]]) k.box(g, px, py, z, pw, pw, H, post, { sw: 0.8 });   // front posts
    return done(o, [x0, y0, W, dd], z, z + H);
  } });
})(typeof window !== 'undefined' ? window : globalThis);
