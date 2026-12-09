# Engine reference: assets/iso-map.js (v7)

`IsoMap.render(svg, scene, opts)` draws a scene into an inline `<svg>` and resolves to an api. `templates/primitives.html` draws everything on this page; open it before choosing shapes.

Version history in one line each:
- **v2** added phone fit, arrow clipping, `focus`, `onStep` and `audit()`.
- **v3** added:
  - the kinds `units`, `bars`, `discs` and `chip`;
  - the modifiers `fill`, `hatch`, `mark` and `signal`;
  - arrow `w`, `tone` and `tether`;
  - timeline plates;
  - states with `renderSet`;
  - the `lit` and `lit-dark` looks;
  - step dots, keyboard stepping and the walked-arrow trail;
  - `defineKind`.

- **v4** made the engine own the geometry:
  - layout for anything without coordinates;
  - floor routing for arrows without `p`;
  - automatic label placement;
  - arrow `n` (counts that set the band width) with a flow-balance check;
  - trust boundaries (`edge: 'trust'`) with open crossings marked;
  - `ctx`, `stack`, `enter`, timeline `spans`, floating plates placed `above` a target;
  - see-through occluders on focus;
  - a screen-reader list;
  - more audit checks.

- **v5** changed how a map is drawn, and nothing about how it is laid out:
  - the `shaded` and `quiet` looks, and the name `outline` for the flat look (`ink` still works);
  - `api.setLook(name)`, `api.destroy()` and `opts.lookSwitch`;
  - `docs` drawn as a loose pile in every look;
  - the kinds `step` and `decision`;
  - the hues `blue`, `teal`, `plum` and `slate`;
  - `iso-check.mjs --look`.

Every v3 scene still draws: what has coordinates keeps them. Labels may move a little, since placement is now automatic; set `opts.autoLabels: false` to keep v3 positions exactly.

- **v6** made the engine own what hides what, and added the parts of a layered stack:
  - draw order worked out from boxes in space, in place of fixed layers;
  - lines that change level drawn piece by piece, each hidden by what stands in front of it;
  - a slab's shadow cast on the slab below;
  - plate `texture`, `thick`, `sharp` and `edgeName`; object `card`; `scene.index`; the kind `pin`;
  - three new findings: `line-off-axis`, `under-slab`, `depth-cycle`;
  - an add-on, `assets/props.js`, with twelve real-world kinds.

  The rules behind it are in [language.md](language.md). The v6 section at the end of this page has the fields.

- **v7** took positions and paths off the author for stacks and floors:
  - a stack needs no coordinates: a plate names the slab it sits `under`, and a floating plate whose `above` names a plate is one of its users;
  - lines between floors are routed along the axes (along the upper floor, down past the slab's edge, along the lower floor);
  - `fromSide` and `toSide` name the sides a line leaves and arrives by;
  - a line through a slab is drawn in pieces, with a ring where it passes;
  - the pointing row and the card follow `enter`, focus and the phone zoom.

  The v7 section at the end of this page has the fields. Measured on the bench on 2026-11-21, v7 against v6: 14 of the 16 scenarios are identical to the pixel in every look. The two that differ are the three-floor scenario, where every line between floors is now routed, and the props scenario, where two props were redrawn.

Every v5 scene still draws, with no new findings. Measured on the bench on 2026-11-18, v6 against v5:

- Outline look: 9 of the 14 renders are identical to the pixel, and 4 more differ by under 0.01%. The three-floor scenario differs by 0.4%.
- Shaded and quiet: 4 are identical and the rest differ by 0.2% or less, from eased line corners (radius 6, was 11) and from lines now passing behind the objects that stand in front of them. The three-floor scenario differs by 4.6%, because upper slabs now shade the slabs below and its gate is now partly behind the corner of the floor above it.
- Every example's frame is the same size as on v5, and every walk lights the same lines (`bench/behave.mjs --against <a v5 checkout>`).

Every v4 scene draws the same in v5 unless it uses `docs`, or sets `icon` on a `cyl`. Measured on 2026-11-17: the four bundled v4 examples with no `docs` rendered the same on both engines (zero differing pixels on three; 63 of 4.3 million on the fourth, the same count the v4 engine shows against itself from run to run), and the four with `docs` differed only at the pile.

## Markup

```html
<link rel="stylesheet" href="assets/iso.css">
<div class="iso-stage">
  <div class="walk" role="group" aria-label="Walk one request">
    <button id="walk-play" class="walk-btn walk-main" aria-pressed="false">▶ Walk one request</button>
    <button id="walk-prev" class="walk-btn" aria-label="Previous step">‹</button>
    <button id="walk-next" class="walk-btn" aria-label="Next step">›</button>
    <button id="walk-reset" class="walk-btn" aria-label="Reset">Reset</button>
    <span id="walk-n" class="walk-n"></span>
    <div id="walk-dots" class="walk-dots" aria-label="Steps"></div>
    <p id="walk-t" class="walk-t" aria-live="polite">Press play to follow one request, or hover any piece.</p>
  </div>
  <div class="iso-wrap" data-iso-wrap tabindex="0" aria-label="...">
    <svg id="iso" role="img" aria-label="One or two sentences saying what the map shows."></svg>
    <div class="iso-tip" id="iso-tip" hidden></div>
  </div>
  <div class="iso-legend"><span class="lg-fresh"><i></i>Ours, live</span> ...</div>
</div>
<script src="assets/iso-map.js"></script>
```

At 1000 px and wider the walk panel and legend float into the map's empty top-left and bottom-left corners.

Legend classes:
- Status marks: `lg-ok`, `lg-bad`, `lg-warn`, `lg-wait`.
- Colors: `lg-fresh` (or `lg-new`), `lg-exist`, `lg-gate`, `lg-key`, `lg-vendor`, `lg-off`, `lg-stale`, `lg-main`.
- Plates and states: `lg-outside` (dashed plate), `lg-faded`, `lg-hatch`, `lg-fill`.
- Marks and lines: `lg-unit` (one small block), `lg-signal` (a red pillar), `lg-band` (a volume band), `lg-tether` (a dotted ownership line), `lg-ctx` (scenery), `lg-trust` (a trust band), `lg-open` (an ungated crossing), `lg-span` (a time bracket).
- Any swatch takes a color: `<span class="lg-unit" style="--lg:#FF9BAE;--lg-s:#B5153A"><i style></i>1 block = 1 breach</span>` (the empty `style` attribute on the `<i>` switches it to the variables).

## Layout and routing (v4)

Layout settings live on the scene: `scene.layout = { gap, rowGap, plateGap, flowWidth }`.

Give coordinates only where you want them exact. The rest is placed:

- **Objects** with a `zone` and no `x`/`y` sit on their plate in a grid. `col` (default: the order listed within the row) runs along x and `row` (default 0) along y, toward the front. Each column is as wide as its widest object and each row as deep as its deepest, with `layout.gap` (3.5) between columns and `layout.rowGap` (5) between rows. Rows sit farther apart than columns on purpose, so diagonal neighbors don't share a screen column; each extra row costs about 5 units of plate depth, so for several identical workers a `pen` is more compact than rows of chips.
- **Plates** without `w`/`d` size themselves to fit, with a front strip for the name. Plates without `x`/`y` line up along x in the order listed, with `layout.plateGap` (3) between them. `lane: n` starts a new line of plates in front of the last; `alignTo: 'plateId'` starts a plate at the same x as another (a timeline under the flow it describes). An empty `name: ''` draws no plate name, for a plate whose objects carry the title.
- **Floating plates:** `float: true` lifts a plate to z 6. `above: 'objId'` puts it directly above that object, in the same screen column, and `lift` (6) sets how far back it moves.
- **Stacking:** `on: 'objId'` stacks an object on top of another, with the same footprint and z set to the other's top.
- **Arrows** without `p` are routed on the floor in at most three straight legs, out of the face that looks at the target.
  - Several arrows on one face spread out along it, ordered by where their other end is.
  - A return to something earlier in the flow runs behind the row.
  - Lines into or out of a `gate` meet at the middle of the arch.
  - Arrows between floors (more than 1.5 apart in z) drop straight down.
  - `bend` moves the middle leg, and `z` sets the height.
- **Counts:** arrow `n` sets the band width (the largest count draws `layout.flowWidth`, 18 px) and becomes the label unless there is one, with `unit` appended. Object `loss: n` says how many drop out, for the balance check. Arrows with `n` that leave the object into a `pal: 'loss'` pile (or carry `loss: true`) count toward that loss, so draw a loss as an arrow into a pile or as `loss`, and the check counts it once either way.
- **Footprints** come from the kind's own fields where size is data: `units` from counts, cols, cell and gap; `bars` from values; `people` from `n` and `size`. You never compute them by hand.

## Labels (v4)

Every label tries a few spots and keeps the one that collides least with other labels, signal chips, other objects, arrow lines and plate names, preferring the conventional spot. Object labels try above, right, left, below, above-right, above-left, then lifted on a leader line. Arrow labels try points along the line, above and below it. `units`, `bars`, `grid`, `pen`, `docs` and `people` keep their labels off their own marks.

- `lab: [dx, dy]` on an object, or `dx`/`dy` on an arrow, pins the label where you put it.
- `opts.autoLabels: false` turns placement off for the whole map.
- A label with no clear spot shows up in the check as `label-stuck`: shorten it, move the object, or drop it.

## Coordinates

World x runs with the flow (screen down-right), y is depth (screen down-left), z is up. Screen position: `sx = (x − y)·C`, `sy = (x + y)·H − z·S`, with `S = opts.scale` (15), `C = 0.866·S`, `H = 0.5·S`. The viewBox fits whatever was drawn.

## Levels and draw order

Every mark lives on one level, and every level draws in a fixed order, so what is in front is never a matter of luck.

**Levels (where a thing stands).** Level 0 is the floor. A plate's `level: n` puts it at `z = 6n`; `float: true` is level 1 with a dashed, planned look. Objects on a plate (`zone`) stand on its top; objects on another object (`on`) stand on its top. Two plates on the same level must not overlap: the check reports `plate-overlap`. To stack one on another, give it a higher level.

**Draw order (what covers what), back to front:**
1. Plates, lowest level first, then back to front.
2. Paint on a plate's top: the trust band, ticks, spans, NOW, the plate name. All flat.
3. Lines on the floor (arrows at floor height). They pass over paint and under objects.
4. Objects, back to front by depth. When a step or hover highlights one, whatever stands in front of it turns see-through.
5. Raised lines: `over: true`, `hop` bridges, lines between levels.
6. Signals and callouts.
7. Labels, placed last so they avoid everything above.

Nothing flat should look like a wall, and nothing standing should look flat: a boundary is paint on the floor, a control is the one arch that stands up. If a line seems to pass through something, check which level each one is on before nudging coordinates.

## Scene

```js
{
  plates: [{ id, x, y, z, w, d, pal, name, nameAt?: 'front'|'back', ticks?: [{ at, label }], now?, logo?, tip, in?, states? }],
  objs:   [{ id, kind, zone, x, y, z, w, d, h, pal, label, sub?, below?, lab?: [dx, dy], icon?, strong?, tip,
             faded?, hatch?, fill?, mark?, signal?, in?, states?, ...kind fields }],
  arrows: [{ from, to, p: [[x, y, z], ...], label?, lat?, dx?, dy?, anchor?, red?, dash?, tone?, w?, tether?, over?, clip?, in?, states? }],
  steps:  [{ hot: [ids], go: ['from>to', ...], t: 'caption' }],
}
```

- `tip` is `{ t: title, tag: status word, b: [paragraphs] }`; a helper keeps scenes short: `const tip = (t, tag, ...b) => ({ t, tag, b })`.
- `zone` is the plate id. Highlighting a plate highlights everything on it.
- `label` and `sub` sit above the top face; `below: true` puts them under the object, centered (people too). `lab` nudges in screen pixels, y down. `label: ''` draws no label.
- A step badge appears beside the label of each object the first time it is `hot`.
- Plates: the name runs along the front edge, which is the plate's x length, so `plate-name-long` compares the name to `w`. A plate's `tip` is the place to describe something with no object of its own (a server being retired).
- Plates: `edge: 'trust'` paints a strong band on the plate's top, set in from its edge (flat, so floor lines cross it cleanly and nothing clips through a wall), and arrows that cross it with no gate on the way get a red ring. `spans: [{ from, to, label, tone, y }]` draws a bracket on the floor between two x positions with its label printed upright, for measured stretches of time. It sits mid-plate by default, clear of tick labels at the front edge and NOW at the back; `y` is the distance from the front edge if you need another spot. Ticks, spans and `now` are in world x units: map time to x yourself (for example `x = x0 + minutes / 5`) and keep tick labels short (times or dates), putting event names in span labels so neighboring ticks don't collide. `ticks` draw dashed lines across the plate at those x positions with mono labels near the front edge; `now` draws a red line marked NOW; `nameAt: 'back'` moves the plate name to the back edge, out of the way of tick labels.

## Kinds

| kind | extra fields | draws |
|---|---|---|
| `box` (default) | `icon`, `strong`, `fill` | A block |
| `chip` | `pins` (per side, default 3) | An AI model or agent: a slab with a die and pins |
| `cyl` | `fill`, `icon` | A drum, for stores. `icon` draws on the top face (new in v5; before, a drum ignored it) |
| `discs` | `layers: [{ pal, label, faded }]`, `gap` | Stacked layers of one store, labels to the right |
| `screen` | | A standing panel with a window on its front-left face; `d` about 1 |
| `docs` | `n` | A loose pile of separate sheets, each a little off the one below, top sheet dog-eared with text lines, in its `pal` (paper by default). Six sheets are drawn at most: the pile says what the thing is, and the count goes in `sub` or in `units` |
| `step` | `icon` | One transform in a pipeline: a block with a point on the +x side, where the work leaves |
| `decision` | `icon` | Where the flow branches: a six-sided block. A flowchart diamond does not survive the projection, since every square already draws as one |
| `doc` | | A standing page with a folded corner and text lines; `d` about 0.6 |
| `sheet` | `rows`, `cols`, `flag: [i]`, `flagPal`, `headPal` | A flat spreadsheet slab, header tinted, flagged rows tinted |
| `msg` | `n` | A flat card with an envelope flap; `n` stacks several |
| `stream` | `n`, `itemPal` | A low track along x with chevrons and `n` messages riding it; `d` 1.6 |
| `dial` | `value` 0..1, `valuePal` | A disc with a wedge for the value |
| `globe` | | A sphere resting on the plate with a contact shadow; latitude and meridian circles drawn in the iso view, back halves faint. Diameter `min(w, d)` |
| `terminal` | | A standing panel with a dark face, prompt and output lines; `d` about 1 |
| `rack` | `slots`, `down: [i]` | A tall block ruled into slots, one status light each, red where down |
| `units` | `counts: [{ n, pal, faded, h }]` or `n`, `cols`, `cell` (0.9), `gap` (0.25) | One block per thing, in count order, back rows first |
| `bars` | `values`, `vmax`, `scale: 'sqrt'`, `hot: [i]`, `hotPal`, `cell` (0.8), `gap` (0.2), `showValues`, `labels: [...]` | One bar per value along x; `h` is the tallest bar. `showValues` prints each value on its bar; `labels` names each bar under its front edge. Give bars `cell` 1.4 or more when they carry labels. |
| `people` | `at` or `x, y, n`; `size`; `img: [url, ...]`; `pal` | Figures; `size` scales them; `img` puts a face photo on each head |
| `pen` | `cells` | A walled pen; front row live, the rest idle and dashed |
| `grid` | `cell`, `gap`, `cols`, `rows` | A grid of equal blocks |
| `gate` | | An arch with a lock. `w` is pillar thickness along x, `d` the span |
| `queue` | | A tray with cards |
| `tower` | | A post with a pulsing red light |
| `switch` | | A block with a lever |

Sizes default when left out: `z` is 0.6, `w` and `d` are 4, and each kind sets its own height. A non-numeric position shows up as `bad-geometry` at the top of the check.

`IsoMap.defineKind(name, { h, d, draw(k, g, o, p, fx) })` adds a kind for one page. `k` holds the helpers (`box`, `cyl`, `P`, `el`, `pts`, `icon`, `floor`, `grow`, `pal`, `filled`). `draw` returns `{ top, foot, fp }`; `k.addPoly(screenPoints)` registers an outline drawn without `box`/`cyl` (for hover and the audit), and `k.grad(color)` gives the lit-look face gradient: label anchor points, plus the floor footprint `[x, y, w, d]` for the contact shadow. Build from `box` and `cyl` so the new kind keeps the family look and the audit sees its faces.

## Modifiers

| field | draws |
|---|---|
| `faded: true` | Dashed, 60% opacity |
| `hatch: true` | Diagonal lines over every face |
| `fill: 0..1` | `box` and `cyl` only: solid to that share, dashed ghost above |
| `mark: 'ok' \| 'bad' \| 'warn' \| 'wait'` | A 14 px glyph square after the label |
| `ctx: true` | Scenery: a quiet neutral palette and a gray label (arrows too: a muted line). Not lowered opacity, which muddies overlaps |
| `stack: n` | `box` only: the height splits into n slabs with small gaps, for n variants of one thing |
| `enter: k` | Objects, plates and arrows: almost invisible during the walk until step k (1-based); idle shows everything |
| `signal: { code, text, tone, h, side }` | The chip grows toward whichever side has less in the way (`side: 'left'` or `'right'` forces one). A pillar `h` units tall (default 4) from the top, with a chip: an optional colored code cell (sized to the code; keep it to a short tag like R1 or NOV 30), then mono text. `tone`: `red` (default), `off`, `stale`, `fresh`, `ink`, `vendor`, `key`, `mute` |

## Arrows

- `w` adds a band of that width (px) under the line, in the tone's light color, and grows the head to match.
- `tone` colors the line: `ink` (default), `red`, `fresh`, `off`, `stale`, `vendor`, `key`, `mute`.
- `tether: true` draws a dotted line with no head (ownership, association); the audit skips it.
- `n` (a count) sets the band width and default label; `unit` is appended after a space ("1,200 rows"). For a compact form like "1.2M rows/day", keep `n` for the width and write the `label` yourself. A flow that has stopped is not `n: 0`: draw it `dash` with `tone: 'stale'` and a label that says since when ("0 rows since Nov 5"). `ctx: true` draws a muted line.
- `hop: 'gateId'` draws a skip over a control: from the top of the source, up over the arch, down into the target, red and on top. Leave `p` out. The label lands near the peak.
- `crossOk: true` marks a trust-boundary crossing as fine (no red ring, not counted as open).
- `red`, `dash`, `over` and `clip: false` work as before. Arrows clip at the visible outline of their `to` object unless `over` or `clip: false` is set.

## States

Give objects, arrows or plates `in: ['after']` (present only in that state) or `states: { after: { fill: 1, mark: 'ok' } }` (overrides in that state). Then render once per state:

```js
IsoMap.renderSet([
  { svg: before, scene: clone(scene), opts: { state: 'before', static: true } },
  { svg: after,  scene: clone(scene), opts: { state: 'after',  static: true } },
]); // one shared frame, so positions line up
```

A state override only changes the fields it names: an object that is `faded` in the base scene stays faded unless the state sets `faded: false` too. Pass a fresh copy of the scene to each render (`JSON.parse(JSON.stringify(scene))`), since the engine fills defaults into the objects.

Markup for the pair: give the stage `class="iso-stage pair"` (the walk then sits above the pair and the legend below, instead of floating over a map), put each svg in its own `.iso-wrap` inside `<div class="iso-pair">`, and pass the one `tipEl` to both renders, with an `.iso-pair-cap` label above each ("Before · Oct 28", "Now · Nov 6"). The pair sits side by side on wide screens and stacks on phones. Keep the walk panel and legend outside the pair (or give the walk to only one map), and render the map without a walk with `badges: false` so it carries no step numbers.

## Options

```js
IsoMap.render(svg, scene, {
  tipEl,                          // the .iso-tip element
  walk: { play, prev, next, reset, n, t, dots, idleText, interval, onStep(i, step) },  // dots: a container for step buttons
  look: 'outline',                // the default (old name 'ink'); or 'shaded', 'quiet', 'lit', 'lit-dark'
  lookSwitch,                     // an element whose buttons carry data-look; the engine wires them and keeps aria-pressed
  state: 'after',                 // which state to draw, with in / states on scene items
  scale: 15,
  palettes: { name: { t, l, r, s } }, plateStyles: { name: { t, l, r, s, dash } },
  logos: { name: svgPathD }, logoFills: { name: '#hex' },   // copy path data from simple-icons into the page
  static: false,                  // true: no listeners, no tooltips, no fit; slides and screenshots
  hot: [ids],                     // start with these highlighted
  fit: 'auto',                    // narrow screens fit the map and zoom to each step; false = sideways scroll
  zoom: true,                     // drag to pan, wheel or pinch to zoom, double-click to return; { max: 4 } sets the deepest zoom
})
```

## Api

`render` resolves to `{ go(i), clear(), reset(), focus(ids, text), audit(), frame(), setFrame(v), setLook(name), look, step(), destroy(), svg, scene }` and pushes it onto `IsoMap.instances`. The svg gets `data-iso="ready"`.

- `setLook(name)` redraws the same scene in another look, in place. The walk goes back to the step it was on and keeps playing if it was playing; a `focus` highlight is put back. The api object stays the same one, so references to it keep working. `look` is the current name, `step()` the current step (-1 when idle) and `state()` returns `{ step, playing, focus }`. A name that is not a look logs a warning and changes nothing.
- In a `renderSet`, a look change on one map works the shared frame out again for all of them, so a before/after pair stays aligned. The reason: chips are bigger than plain names, so a map's bounds change with its look. `bounds()` is a map's own frame, whatever frame it has been given.
- `destroy()` removes everything the map added: listeners, observers, timers, the look switch's clicks, its entry in `IsoMap.instances` and `data-iso="ready"`. Each redraw tears the old draw down first, which is why switching twenty times leaves each button bound once.
- A look switch is three buttons: `<span id="iso-looks"><button data-look="outline">Outline</button><button data-look="shaded">Shaded</button><button data-look="quiet">Quiet</button></span>` with `lookSwitch: document.getElementById('iso-looks')`. `iso.css` styles `.iso-looks`.

`render` draws only once the svg is laid out. A map inside a hidden frame, a closed tab panel or a closed `<details>` draws when it is first shown, and its promise resolves then. The reason: text measured with no layout is zero wide, so every step badge, status mark and signal chip lands on top of its label. This happened on a published page when the viewer swapped in a new version of a page that was already open: the map drew in a hidden frame and half the names could not be read. A page that carries an older copy of `iso-map.js` still has the problem; `iso-check.mjs` reports it as `hidden load`.

- `go(i)` plays step `i`; walked arrows from earlier steps stay tinted; the step dots show where you are. Arrow keys step while the stage has focus. `reset()` returns to idle.
- `focus(ids, text)` highlights any ids and sets the caption (swimlane step, list row, scroll position).
- `audit()` returns `{ issues: [{ kind, msg }], stats }`. Issue kinds: `bad-geometry`, `arrow-end-missing`, `flow-unbalanced`, `open-crossing`, `label-stuck`, `label-overlap`, `badge-on-label` (a step badge or status mark sits on its own label's text), `label-on-object`, `plate-name-covered`, `plate-name-crossed` (a line runs across a plate's name), `plate-name-long`, `plate-overlap` (two plates on one level overlap), `object-hidden` (a block stacked exactly on top doesn't count), `arrowhead-hidden`, `arrow-hidden`, `arrow-long`, `arrow-through-labels` (a line passing through two or more other labels), `arrow-crossings` (more than two places where arrows cross). `stats` also carries `crossings`, `through`, `boundaryCrossings`, `openCrossings`, `inferred` (tooltips marked INFERRED), `noTip` (objects without a tooltip), and `labelsMoved` of `labels`. `scripts/iso-check.mjs` calls it for every map and adds `panel-covers-map`. On wide screens the engine itself grows the frame so nothing sits under the floating walk panel or legend (`panels: false` turns that off).
- Side log synced to the walk: `walk: { ..., onStep: (i) => rows.forEach((r, k) => r.classList.toggle('on', i < 0 || k === i)) }`.

## Phone

With `fit: 'auto'` and a wrapper narrower than 720 px, the whole map fits the width and each `go` or `focus` animates the viewBox to the highlighted pieces. Reset zooms back out. Keep each step's `hot` set local so the zoom has somewhere to go.

With `zoom: true`, a finger on the map moves the map instead of the page. The reader can explore between steps, and the next `go` or `focus` returns control to the walk, including the automatic step zoom on narrow screens.

## Pitfalls already hit

- **Fonts.** `render` waits for `document.fonts.ready`; anything else that measures the map waits for the render promise.
- **Badges and marks need their own class.** The label halo would erase them otherwise.
- **Hit testing on arches.** A gate's middle is empty; test hovers against a face polygon.
- **Labels and hover.** Names, chips, step badges, signals and pointing-row names carry `data-for`; on an interactive map the engine turns their pointer events on and gives them the same hover, tip and click pin as the thing they name. Arrow labels stay inert. Until 2026-11-22 every label let the pointer fall through, and the engine put a `<title>` on the svg, so hovering a name showed the browser's plain tooltip of the whole map and over an object both tooltips showed at once. A page with an engine copy from before then still does this; re-copy `iso-map.js` and `iso.css`.
- **Inlining.** A `<body` string inside a CSS comment survives inlining and breaks the Artifact wrapper; strip such comments before publishing.
- **Pins and looks.** `lab: [dx, dy]` moves a name from its default spot, and that spot differs by look: beside the top in `outline`, lifted above the top face on a stem in `shaded` and `quiet`. A pin tuned in one look can land on a plate name in another, so check each look the page offers (`--look`).
- **Dark page theme.** In the `outline`, `shaded`, `quiet` and `lit` looks, keep the literal light colors and the white frame in dark theme, like a screenshot. For a dark page, use the `lit-dark` look instead of theming the SVG.
- **Long captions** make the layout jump; keep captions to one sentence.
- **Running the check** needs Playwright with Chromium. Once per machine: `cd scripts && npm run setup`. Or point `ISO_PLAYWRIGHT_DIR` at a folder that already has Playwright installed.

## v6: draw order, stacks and notes

The rules and the reasons are in [language.md](language.md). This section is the fields.

**Draw order.** Nothing to set. Every plate, object and line piece gets a box in space, and where two overlap on the page the one behind, left of or below the other is drawn first. `over: true` on an arrow no longer decides anything for a path that follows the axes. An object on a lower plate is drawn under the plate above it, so put it in the strip that shows or the check reports `under-slab`.

**Lines that change level.** Give the path in `p` as points `[x, y, z]`. Each leg runs along x, along y, or straight up and down:

```js
// off the user's plate, straight down, then along the platform floor to the API
{ from: 'app', to: 'api', label: 'HTTPS', p: [[-13.1, 4.6, C], [-11.6, 4.6, C], [-11.6, 4.6, F], [2.2, 4.6, F]] }
```

`C` and `F` are the two floor heights (a plate's top plus 0.1). The label sits on the drop; `labelSeg: i` puts it on another leg. Each leg is its own element, and the walk, hover and `enter` treat them as one line.

What stays whole and on top, as in v5:

- A path with a leg that follows none of the axes. It is reported as `line-off-axis`, unless the engine made the path (its `hop`, its own line between two floors) or the arrow says `arc: true`. `arc: true` is for the one hand-drawn arc over a control, as in `examples/who-decides.html`.
- A `tether`, and an arrow with a count band (`n` or `w`), when it changes level. Each is one shape along the whole path.

**Heights.** An object with a `zone` and no `z` stands on its plate's top, whatever the plate's height and thickness, with or without typed `x` and `y`. An object typed to a `z` inside a slab is drawn under that slab and reported as `under-slab`.

**Look switches on a hidden map.** `setLook` on a map that is not laid out (a closed tab or `<details>`) waits until the map is shown and then redraws. Nothing can be measured or ordered while it is hidden.

**Plates.**

| field | what it does |
|---|---|
| `thick` | Slab thickness (default 0.6). About 0.9 makes a stack read as blocks instead of trays. Objects on it stand at `z + thick`. |
| `sharp: true` | Tighter corners. |
| `edgeName` | The layer's name, written large in sentence case on the front-left strip, with an arrow in front. Use it in place of `name` on a slab in a stack. |
| `texture: { kind, pal, on, step }` | A floor pattern in the plate's own plane. `dots`: one ring per cell, a share `on` (0 to 1) filled in `pal`. `grid`: ruled lines every `step` (default 1). `rings`: nested dashed frames. The pattern stops short of the name strip. Count what is drawn and print that number. |
| `drops: false` | No dotted corner lines under a raised plate. Use it on the slabs of a stack. |

Shadows: a raised plate casts a soft shadow on the plate under it, and none when only the page is below.

**A pinned card.** `card` on any object:

```js
card: { title: 'Eligibility check', tag: 'The control', at: [176, -168], from: [18, -4],
        rows: [['Checked a week', '1,200'], ['Fail rate', '4.1%', 'warn'], ['Insurer API', 'up', 'ok'], ['Fallback', 'none', 'bad'], ['Owner', 'Platform']] }
```

`at` is the card's top-left corner from the object's top, in pixels. `from` moves the tether's end so it does not cover a glyph. A row's third item is its state: `ok`, `warn` or `bad` draw a dot, and `bad` tints the whole row. Leave it off a row with no state. `w` sets the width (default 196).

**A pointing row.** `scene.index: [{ label, to }]` draws boxed names above the figure, each above the thing it names, with one hairline down to it. When two would collide, the second goes on a lower row. Give the pointed-at objects `label: ''`, since the row is their name. It suits a compact stack and fails on a long diagonal flow.

**A pin.** `kind: 'pin'` is a point on a floor. Its label is a note that hangs from that point: `{ id: 'k', kind: 'pin', x: 20.85, y: 7.2, z: top, pal: 'gate', label: '54 of 300 have no owner', sub: 'filled dot = a rule nobody owns', lab: [150, 44] }`.

**Props.** `assets/props.js` is an add-on, loaded after `iso-map.js`. It registers `factory`, `warehouse`, `truck`, `crate`, `towers`, `checklist`, `warning`, `phone`, `fxstack`, `silo`, `container` and `shelving`. Each takes `x, y, w, d, h` and `pal` like any kind; `crate`, `checklist`, `warning`, `silo` and `container` take `n` for several. `templates/props.html` draws all twelve in each look.

## v7: stacks, floors and sides with no coordinates

**A stack.** `under: '<plate id>'` on a plate makes it the slab below that one. Every slab in the chain takes the top slab's `x, y, w, d`, steps down by `layout.stackGap` (default 5.8), and defaults to `thick: 0.9` and `drops: false`. Type `z` on a slab only to move the whole stack.

- What stands on a lower slab (`zone`, no `x` and `y`) goes in the strip that shows: one row along the front-left edge, behind the slab's name. `units` on a slab with a `grid` texture are set in its cells.
- A `pin` on a lower slab goes on a filled dot of the slab's `dots` texture, in the part that shows, and its note hangs out to the right. `lab` moves the note.
- `float: true, above: '<plate id>'` makes a plate a user of that slab. Users get a small square plate, 4.8 above the slab (`lift` changes it; on a plate whose `above` names an object, `lift` is still how far back it sits). They are set above and behind the slab in the order listed, each where the line to the thing it calls needs no turn on the floor: the first level with that thing along x, the last along y, and any other straight above it on the page, so its line is one straight drop. When that would crowd them, or a user calls nothing, they are spread evenly in one level row, wider than the slab if need be.
- An `under` that names a missing plate, itself, or leads round in a circle is ignored with a console warning, and that plate draws as an ordinary one.

**Lines between floors.** Leave out `p`. The line leaves the upper thing along its floor, goes straight down just past the slab's front edge, and runs along the lower floor.

- When the lower thing sits right below that edge, the line lands on its top face, the line's label rides its floor run, and in the looks with chips that thing's name moves beside or below it.
- When the lower thing is under the slab itself, the line runs to the point above it and goes down through the slab.
- A line into a gate comes down beside it and goes in at its side when that side is free.
- These keep the straight line of v6, drawn on top: an arrow with a count (`n` or `w`), a `tether`, a floating plate set straight above its target, and a lower thing that is behind the upper slab.

**A line through a slab.** Any line straight up or down that meets a slab is drawn up to the slab's underside and from its top on, with a small ring on the slab where it passes. This holds for a path given in `p` too.

**Sides.** `fromSide` and `toSide` on an arrow take `'x+'`, `'x-'`, `'y+'` or `'y-'`. The line leaves the middle of the first side and arrives at the middle of the second: straight when they line up, one turn when the sides are at right angles, two when they face each other (`bend` moves the middle leg). Give one and the engine picks the other. Sides apply to a line on one floor; a line between floors ignores them. Name two sides that face each other or stand at right angles: the same side on both ends runs the line through the target. When the drawn thing is smaller than its footprint, the line runs on until it reaches the drawing. Note that `in` on an arrow is something else: the states it appears in.

```js
{ from: 'plant', to: 'warehouse', fromSide: 'y+', toSide: 'y-', label: 'ships' }
```

**Notes that follow their thing.** Each name in `scene.index` and each `card` belongs to the object it names. `enter` hides it until that object enters, focus dims it with the rest, and on a phone the zoom takes in a lit object's card.

**A line's name and its arrowhead.** After every label is placed, a line's name that ended up on that line's own arrowhead is moved: back along the line, or to one side of it, whichever disturbs least. Nothing else is placed again, so a figure with no such name draws as before. Pin the name with `dx` and `dy` to place it yourself.

**Lines into a drum.** A line into a `cyl` is cut at the drum's outline wherever it arrives from. Before v7 a line from the left or the back ran on behind the drum and took its arrowhead with it.

**The check.** `plate-name-covered` now also counts a card or a pointing-row box that sits on a plate's name.

## v6 findings and add-on

**New findings from `audit()`.**

- `line-off-axis`: a path the author wrote leaves the axes.
- `under-slab`: an object is mostly hidden by a slab above it, or stands inside a slab.
- `depth-cycle`: two boxes pass through each other, so no order is right.
- `note-overlap`: a pinned card or a box in the pointing row covers a name, or two of them overlap.

`arrow-hidden` and `arrowhead-hidden` now count an object only where it is drawn after the line. An edge name is measured like a plate name.
