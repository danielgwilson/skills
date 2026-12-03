# Scene design

How to turn a system, a flow or a group of people into a scene that reads at a glance. Open `templates/primitives.html` beside this file: it draws every kind, modifier and arrow below, in each look. Worked figures are in `examples/`; layouts by question are in [patterns](patterns.md).

## Variety comes from data and structure, not clip-art

Readers want variety, and the obvious way to get it gets rejected. On 2026-11-06 a story board drew metaphor objects (a pavilion, a booth, a vault, a two-box person) as toy blocks with thick ink outlines on a violet field, and all of it was thrown out: "too cartoony overall and kinda jittery". The surfaces that land draw the data itself: one block per file, one bar per merged change, a red pillar rising out of the exact thing a metric lives in, and a legend line that says what one mark is.

So the variety in this skill comes from three places, and none of them is a new picture of a thing:

- **Data marks.** `units` (one block = one patient, file or request), `bars` (one bar = one week or one person), `discs` (the layers of one store), `fill` (how much has moved), signal pillars carrying the one number that matters.
- **Structure.** Plates for boundaries, floating plates for what is planned or outside, timeline floors for when, stacked levels, side-by-side states for before and after.
- **A few honest object shapes**, each one geometric and each with a single meaning: a cylinder stores, a screen is looked at, a chip thinks, a gate stops, people are people. IBM's isometric guidance says the same: build objects from a few volumes and keep one light and one stroke style.

When you reach for a building, a robot, a coin or an envelope, use a data mark or a plate instead.

## Kinds: what a thing is

| Thing in the world | Kind | Notes |
|---|---|---|
| A service, tool, component, team, budget line | `box` | The default. `icon: 'key'` on the box that holds a credential. `strong: true` for the main subject. |
| An AI model, agent or session | `chip` | A slab with a die and pins. Keeps agents distinct from ordinary services, which matters on every agent-platform page. |
| A store: database, warehouse, bucket | `cyl` | A drum with bands. Reads as storage without a label. |
| The layers inside one store (raw, merged, views) | `discs` | `layers: [{ pal, label }]`, bottom first. Each layer label sits to the right ("raw 214"). |
| Something people look at: app, console, dashboard, phone | `screen` | A standing panel with a window face, `d` about 1. A narrow one (`w` 1.6, `h` 3) is a phone. |
| Records, tickets, files, claims, a failure list | `docs` | A loose pile, as if set down on a desk; the top sheet is dog-eared. `pal` colors it (`loss` for lost items, `gate` for failures). It draws six sheets at most, so print the count in `sub`. A pile says "paper that accumulates", which is why it fits records and nothing else. |
| A rule set, a policy table, config, a questionnaire | `sheet`, or `units` when the count is the point | Rules are rows, so draw the table and `flag` the rows the story is about. When the number matters (227 rules, 62 with no source), draw `units`: one block per rule, colored by state. On 2026-11-16 a paper stack standing for a state's rules drew "why paper stack as an indicator for rules?". A stack says records; rules are not records. |
| One transform in a pipeline: parse, score, dedupe, enrich | `step` | A block with a point on the side the work leaves from. Use it where a plain box would hide that this thing changes what passes through. |
| A branch: approve or reject, route A or route B | `decision` | A six-sided block; each way out is a labelled arrow. It routes, it does not stop: the thing that can block is still the one `gate`. |
| One document: a policy, contract, spec, runbook, an agreement | `doc` | A standing page with a folded corner and text lines. Use it when the document itself matters (the policy that says who approves). |
| A spreadsheet or table people work from | `sheet` | A flat slab ruled into `rows` × `cols`, header tinted; `flag: [i]` tints rows (the 3 bad rows). Ops stories run on spreadsheets; draw the sheet. |
| A message: email, chat, notification, a ticket arriving | `msg` | A flat card with an envelope flap; `n` stacks several. Use for the thing that moves, not the system that sends it. |
| An event stream, topic, bus or webhook feed | `stream` | A low track along x with direction chevrons and `n` messages riding it (`itemPal` colors them). Messages in flight are the data: 4 queued = 4 blocks. |
| A share of something: utilization, SLA used, budget spent | `dial` | A disc with a wedge for `value` 0..1 (`valuePal` colors it). Print the number in `sub`; the wedge shows roughly how full. |
| The outside world: the public internet, customers at large, other companies | `globe` | A shaded sphere sitting on the plate, its grid lines in true perspective. One per map at most; a named vendor is a plate, not a globe. |
| A command line, an agent's run, a script | `terminal` | A standing panel with a dark face, a prompt and output lines. Pair it with `chip` for an agent: the chip thinks, the terminal is where it acts. |
| A server, host, node pool or cluster | `rack` | A tall block ruled into `slots` with one status light each; `down: [i]` turns lights red (1 of 5 down). Use when machines are the subject; otherwise a service is a `box`. |
| Countable things where the count is the point | `units` | One block per thing, colored by state: `counts: [{ n: 19, pal: 'off' }, { n: 7, pal: 'stale' }]`, `cols`. Up to about 100 blocks reads; past that, make one block worth 10 or 100 and say so in the legend. Footprint: `min(n, cols) × 1.15 − 0.25` wide and `ceil(n / cols) × 1.15 − 0.25` deep at the default cell and gap, so 79 blocks at `cols: 8` take about 9 × 11.25 units; size the plate first. |
| A series of values: per week, per person, per area | `bars` | `values`, `labels`, `showValues`, `hot: [i]` for the bar the story is about, `scale: 'sqrt'` for wide ranges. One bar = one something; say what in `sub`. Bars are a chart-like series where the names are secondary. A handful of named systems that arrows point at each get their own object (a box or a stacked tower with its own label) instead: in a blind test, six systems drawn as one `bars` row "collapsed into one small stair" and lost to towers. |
| Humans | `people` | `x, y, n` for a tidy cluster, or `at` per figure. `size: 1.3` to 1.6 when people are the subject (team and ownership maps), so they are not tiny next to boxes. `img` puts face photos on the heads. |
| A named person who decides or absorbs a cost | `box` with the name, or one `people` figure at `size` 1.6 | Boxes read as roles; a single large figure reads as a person. |
| A fleet of identical workers: sandboxes, VMs, sessions | `pen` | Walls around boxes, `cells` sets how many; the front row is live, the rest idle and dashed. |
| Many equal things where the count is a detail | `grid` | `cell`, `gap`, `cols`, `rows`. Footprint is `cols × cell + (cols − 1) × gap`. |
| The control the story turns on | `gate` | An arch with a lock. See "The gate" below. |
| Waiting work: approvals, jobs | `queue` | A tray with cards. |
| A kill switch or flag | `switch` | A lever on a block. |
| An alarm or watcher | `tower` | A post with a pulsing light. Use rarely; it pulls the eye. A `signal` is usually better. |
| A fence of rules | a long thin `box` | `d` about 0.4. |
| Several variants of one thing (3 policy tiers, 4 regions) | `box` with `stack: n` | The height splits into n slabs, so height still means weight and the slab count is a claim: name the variants in the tooltip. 2 to 5. |
| A trust boundary | a plate with `edge: 'trust'` | A band painted on the plate's top, just inside its edge. Arrows that cross it with no `gate` on the way get a red ring, and the check lists them. Set `crossOk: true` on an arrow whose crossing is fine (an authenticated ask, a read). |

## Modifiers: what state a thing is in

Any object takes these, so state never needs a new shape.

| Modifier | Means | Notes |
|---|---|---|
| `fill: 0.6` | 60% done: migrated, rolled out, exported, covered | `box` and `cyl`. The done share is solid, the rest a dashed ghost. Put the number in `sub` too. |
| `hatch: true` | Partly true: in shadow mode, behind a flag, on in some places, partly moved | Diagonal lines over the faces. Name which in `sub` ("flag off", "staging only"). |
| `faded: true` | Planned, proposed, not built | Dashed and see-through. |
| `mark: 'ok' / 'bad' / 'warn' / 'wait'` | Live / broken / at risk / waiting or stale | A small square after the label. Shape and color both carry the meaning, so it survives grayscale. |
| `signal: { code, text, tone, h }` | The one number that matters, pinned to where it lives | A thin pillar from the object's top with a mono chip ("R1 · 41% skip"). One to three per map; more and nothing stands out. |
| `ctx: true` | Scenery: there for orientation, not part of the story | A quiet neutral palette and gray label. Works on arrows too. Use it instead of deleting context the reader needs to find their place. |
| `enter: k` | Appears at walk step k | Objects and arrows stay almost invisible until the walk reaches step k, so the map builds up as the story goes. Idle shows everything. |
| `in: ['after']`, `states: { after: {...} }` | This thing exists or looks different in another state | Render the scene once per state with `IsoMap.renderSet`, side by side. |

## Numbers

From the research on reading quantities: position and length read accurately, area and volume read poorly, and nobody compares heights across an isometric map precisely.

- **Print the number.** Every quantity the reader needs gets written in `sub`, a signal chip or a band label. Height and width only say "more" or "less".
- **Counts use `units`** when there are few enough to count, so 19 green and 4 red blocks say 19 and 4.
- **Flows use arrow width** (`w`), like a Sankey: 12,400 visits as a fat band that thins to 520, with the count written on each band. Do not draw flow volume as box height.
- **Wide ranges use the square root**, said in the legend ("height ∝ √ calls"). One map used linear height (count / 8) because its counts only ran 1 to 70.
- **The legend says what one mark is**: "1 block = 1 patient", "1 bar = 1 week".
- **Every printed number says what it counts.** "3.1% vs 7.8%" failed a blind reader test because nothing said which rate was which; "directory 3.1% · search 7.8%" passes. Bars get `labels` (or the name in the paired object's `sub`), or readers tie a value to the wrong bar by position.
- **When size isn't data, keep sizes alike.** A judge read the biggest box as the biggest number. Vary size only where it encodes something, and say what in the legend.

## Arrows

| Arrow | Means |
|---|---|
| plain | Something moves this way. Label it with what moves ("cli call", "1-hour token"). |
| `n: 1100` | A count. The band width follows it (largest = 18 px), and the number becomes the label. The check reports any object whose counts in and out don't add up; set `loss: n` on the object for what drops out. |
| `w: 4–20` | Volume by hand, when there is no count. Write the number as the label. |
| `tone: 'off' / 'fresh' / 'stale' / ...` | Colors the line and band to match what moves. |
| `red: true` | A break or a skip. |
| `dash: true` | Intended, planned, or only sometimes. |
| `tether: true` | Belongs to, owns, same thing as. A dotted line with no head, for ownership and backups. Use it instead of an arrow when nothing moves. |
| `over: true` | Drawn above everything, for skips over a gate and links between floors. |

- Leave out `p` and the engine routes the arrow on the floor in at most three straight legs: out of the face that looks at the target, ports spread when several arrows share a face, returns run behind the row, lines into a gate pass under the arch, and arrows between floors run along the upper floor, straight down past the slab's edge, and along the lower floor. Set `bend` to move the middle leg, `fromSide` and `toSide` to pick the sides a line leaves and arrives by, or give `p` for an exact path.
- With `p`, run arrows just above the floor (`z` 0.7 to 0.9) through gaps. The engine stops each one at the visible edge of its target so the head shows.
- **Shorten long arrows by moving things, not by bending lines.** Put a shared destination (a log, a store, an inbox) at the back between its sources. Send many arrows through one hub, but keep the hub compact: a long slab with five arrows leaving it routes them into elbows tucked behind it. Five targets in a column, each in its own row, read cleaner. An arrow across most of the map usually means an object is on the wrong plate.
- **Through, beside or over: make it unmistakable.** A line into a gate passes under the arch in its own lane (a long gate keeps each lane straight). A line that isn't checked runs past the gate's end with clear space, never grazing a pillar; the router keeps extra clearance around gates. A skip is `hop: 'gateId'`: along the floor, straight up, across above the beam, straight down. `templates/primitives.html` has all three side by side.
- **A skip goes over the gate, visibly.** `hop: 'gateId'` on the arrow does it for you. By hand: start and end at the floor, lift the middle point above the gate (`z` = gate height + 2 to 3), set `over: true`, and give the label a large negative `dy` so it sits above the arch. Along the floor, a bypass reads as passing through the gate.
- Arrow labels sit at fraction `lat` of the straight line between the first and last points. On a bent arrow, set `lat` and `dx`/`dy` to land beside the segment you mean.

## The gate

Draw the arch only when the story has a control in it: a gateway, an approval, a sizing step, a check that stops things. An ownership map, a data inventory or a team chart usually has none, so leave it out. In the second blind round a judge noted that the arch "is reused as the control motif in every scenario, so it carries little meaning after the first one".

When there is a control, draw one solid pink arch per map: the control the story turns on. Faded arches for proposed controls don't count against that. Other things that can block are pink boxes (`pal: 'gate'`). A control that exists but isn't enforced keeps the arch and says so in `sub` ("run by hand", "no written owner"), which is a finding in its own right.

## Looks

The same scene renders five ways with `opts.look`. Meaning, shapes and colors stay the same; only the rendering changes.

- **`shaded`**: faces lit from one side, rounded corners, a contact shadow and one cast shadow under each object, thin plates with a dot grid, names in white chips on stems, lines with eased corners and a white halo, a soft glow under the one control. For new pages; the template and examples start here.
- **`quiet`**: `shaded` with paper-white bodies. The hue moves to a hairline edge; the control (`gate`) and what is new (`fresh`) keep their color. For maps with many parts: when a dozen blocks are each a different color, the pink control stops standing out. A 20-part flow was the case that prompted it.
- **`outline`**: thin colored outlines, flat pastel faces, white ground. What the engine draws when no look is named (old name `ink`). For print, dense reference figures and pages already using it.
- **`lit`**: no outlines, faces shaded toward the floor, soft contact shadows, mono uppercase labels. For stories and boards on a white ground.
- **`lit-dark`**: light solids on a slate room (`#07090C`), like a codebase city lit by file age. For dark stories and operator walls. The page around it should be dark too.

Names behave differently by look. In `outline` a name is plain text beside the top of its object. In `shaded` and `quiet` it is a chip lifted above the top face, joined by a stem that ends on the object's own outline. Chips take more room than text, so a dense scene crowds sooner: shorten the `sub` lines first, then pin the few names that still collide.

A reader can switch looks on the page (`opts.lookSwitch`). The template has the switch; the examples do not. Offer it when some readers want the flat diagram, and check the page once per look. Don't put a violet or saturated field behind any look.

## Color: what a hue says

A hue is a category, and the legend has to name each one. Object palettes (`pal`):

| `pal` | Says |
|---|---|
| `fresh` | Ours, and live or new |
| `exist` | Already there: tools and systems the story does not change |
| `vendor` | Run by someone else |
| `gate` | The control, and things that failed at it |
| `key` | A credential or secret |
| `off` | Passing, healthy, fresh data, done |
| `stale` | Old, waiting, at risk |
| `loss` | People or things lost. Muted on purpose, so it never reads as the control |
| `main` | The one subject of the page, in dark ink |
| `paper` | Paper: the default for `docs`, `doc`, `sheet` |
| `blue`, `teal`, `plum`, `slate` | No fixed meaning: extra categories for a scene that has more kinds of thing than the hues above can name. Say what each one is in the legend |

Plates take `ours`, `gh` (neutral), `vendor` (dashed), `prod` and `secret` (dashed, for planned or proposed).

How many hues is a judgment call, not a count to hit. Data points from 2026-11-16: the eight bundled examples use two to five hues each, violet is in all eight, and `main` and `key` were in none. The palette felt thin to the reader then, and the finding was that the hues existed but scenes were not using them. So before adding a hue, check whether one of the unused ones already says it; `main` in particular gives a map one dark anchor. `plum` sits close to the pink control, so keep it off anything near the gate. A page with its own brand passes `opts.palettes`.

## Clutter discipline

In a blind test of 14 figures (7 scenarios, before and after this vocabulary existed), the data marks won every time they replaced a plain box, and lost every time they were added on top of an already full scene. Both judges named the same causes for every loss: labels colliding, chips clipped, and long lines running across the floor through other labels. So:

- **Replace, don't add.** When a fact becomes `units`, `bars` or a `signal`, take out the box or label that carried it before. Count a data mark as one object toward the 6 to 14.
- **One focal point.** One pink arch, at most two `signal` pillars, one red break. If three things are red, none is.
- **Fixes and plans sit beside or above what they change**: a faded twin on the same plate, or a floating object directly above (same `x − y`). A dashed line from a far corner to its target was the most common complaint in both rounds.
- **Long lines are moved, not routed.** If the check reports `arrow-through-labels`, move the target or the source closer before nudging labels.
- **A before/after pair earns its space only when "before" has its own content.** If the before map would be mostly empty, draw one "now" map with `fill`, `hatch`, `mark` and a faded ghost for what went away, and keep the pair for a change of shape (a gate added, a path removed). One judge preferred the pair for completeness, the other the single map for calm; the deciding question is whether the reader learns something from the before map.

## What won and lost in blind tests

Twelve figures, built cold by agents from six briefs and judged blind (Nov 14), plus fourteen from an earlier round. The same few things decided almost every pair:

- **The finding's data marks sit with the thing they describe.** One winner kept the red queue, its breach blocks and the open seat together on one plate. One loser put the same breach blocks on a far plate, joined by a long dotted line. Put a pile, a strip or a signal on the plate of the object it measures, beside it.
- **One arch.** A figure with six arches, one per vendor lane, read as six controls and lost. The arch is the one control; other checks are pink boxes or a `mark`.
- **A strip that encodes the share.** "4 of 10 queries run on shared passwords" as a 10-block strip with 4 red beat "~40%" written twice. When the finding is a share, draw it as `units`.
- **No line across the map.** Every loss but one had a dashed or banded line running across most of the floor. The check reports it as `arrow-long`. Move an end; don't accept it.
- **Callouts don't sit on labels.** A signal chip printed over its own object's name cost points in every round. If the check or your eye finds one, shorten the chip text or set `signal.side`.
- **Print the number the reader needs, not the one they must compute.** Readers misread "about $3k" as the saving when it was the cost after the fix, and had to work out "22%" from two counts. Write "saves ~$18k a month" and "22% never get a visit".
- **Compact beats complete.** Big empty plates, floating mini-charts and side plates made figures feel unfinished. If a plate holds one small thing, merge it into its neighbor.

## Composition

- **Let the engine lay out first.** Give objects a `zone`, and `row`/`col` where there is more than one line; plates line up in the order listed, `lane: n` starts a new line in front. Then adjust: `x`/`y` on anything you want exactly placed, `layout: { gap, rowGap, plateGap }` on the scene to loosen or tighten. Rows sit farther apart than columns on purpose, so diagonal neighbors don't share a screen column.

- **Flow runs along x** (screen down-right): plates sit left to right in the order work moves. Depth (y, down-left) holds parallel things.
- **Screen position is `x − y` across, `x + y` down.** Two objects with the same `x − y` stack in one screen column: the front one hides the bottom of the back one and their labels collide. When the check reports `object-hidden` or `label-on-object`, this is almost always why. Shift one along x. As a data point, objects with 100 px labels needed about 6.5 units between them along a column.
- **A long line of plates draws small.** Plates in a row along x run down-right on screen, so each one added makes the figure both wider and taller, and it shrinks to fit the page. Data point from 2026-11-16: seven stage plates in one line measured 1,986 by 1,094 units and drew at 62% of size at page width; the reader called it "hard to follow". Two ways out. Split it into two figures. Or place the plates as a ribbon, alternating the two floor axes (a step along +x, then a step along −y), which runs left to right on screen: the same seven plates at the same scale measured 1,351 by 578 units and drew about 1.5 times larger in the same width. The engine has no ribbon layout yet, so give the plates coordinates: for equal square plates of side `s` and gap `g`, with `K = s + g`, `j = Math.floor(i / 2)` and `even = i % 2 === 0`, plate `i` sits at `x = (even ? j : j + 1) * K`, `y = -j * K`. In a ribbon the flow goes slab to slab, so one short band across each shared edge replaces the arrows between parts.
- **Tall things go to the back or the right.** A tall gate, tower or bar covers whatever sits up-left of it.
- **Leave the front strip of each plate empty** for its name (about 2 units before `y + d`), or put the name at the back with `nameAt: 'back'`. Keep names shorter than the plate.
- **Floating plates** hold what is outside the story: planned, money, a model. `float: true, above: 'id'` puts the plate directly above the object it changes, in the same screen column, so its arrow drops straight down. By hand: for a target at `(tx, ty)`, place it at `(tx − k, ty − k)` with `k` about 10 to 14, at `z` 7 to 9.
- **Levels** (client, platform, data) are plates stacked in z, each a floor. Lowest floor = most trusted. Three floors at most; arrows between floors use `over: true`.
- **Timeline floors**: a long plate along x with `ticks: [{ at, label }]`, `now: x`, and `spans: [{ from, to, label, tone }]` for measured stretches (time to detect, shadow mode, a freeze), each a bracket with its length printed. Objects sit on it by date. Put one in a second lane (`lane: 1`) under a migration, rollout or incident map, or use it on its own for a plan.
- **Leave the scene's top-left and bottom-left corners empty** on wide screens: the walk panel and legend float there (`panel-covers-map` in the check). Most flows start top-left, so when the first plate lands under the panel, add `walk-right` to the `.iso-stage` to float the walk top-right instead. In most scenes the back-right corner is the emptiest.
- **A return arrow in a loop** runs behind the row (smaller y, at `z` 0.9) or over it (`over: true`), not across the plates' front strips.
- **About 6 to 14 objects.** The cleanest map in the source set had 8. Units, bars and discs count as one object each. Past 14, split into two figures (one per zoom level, as in the C4 model) or move detail into tooltips. If the facts list 12 askers, group them into 4 to 6 boxes and put the names in tooltips.
- **Stacked towers** (two parts of one count): same `x, y, w, d`, the top block starting at the lower block's `z + h`. Label the top block, give the lower one `label: ''`, aim arrows at the top, and put both ids in a step's `hot`. Or use `bars`.

## Stacks: a system in layers

Use a stack when the question is "what is this system made of": who uses it on top, the system in the middle, what it stands on underneath. It is compact and centred, where a flow sprawls along a diagonal. `examples/platform-stack.html` is the worked case and [language.md](language.md) has the rules behind it.

Write it with no coordinates. The engine places the slabs, the users, what stands on each slab and every line:

```js
plates: [
  { id: 'plat', pal: 'ours', edgeName: 'Acme platform' },
  { id: 'access', under: 'plat', pal: 'gh', edgeName: 'Access rules', texture: { kind: 'dots', on: 0.18, pal: 'gate' } },
  { id: 'data', under: 'access', pal: 'gh', edgeName: 'Data', texture: { kind: 'grid', pal: 'exist' } },
  { id: 'u-app', float: true, above: 'plat', pal: 'gh' },            // a user of the platform
],
objs: [
  { id: 'app', kind: 'screen', zone: 'u-app', label: '' },
  { id: 'api', zone: 'plat', col: 0, label: 'Scheduling API', sub: '1,200 bookings a week' },
  { id: 'key', kind: 'pin', zone: 'access', label: '54 of 300 have no owner', sub: 'filled dot = a rule nobody owns' },
  { id: 'src', kind: 'units', zone: 'data', cols: 12, cell: 0.78, gap: 0.22, counts: [{ n: 19, pal: 'off' }, { n: 5, pal: 'stale' }], label: '24 tables' },
],
arrows: [{ from: 'app', to: 'api', label: 'HTTPS' }],
index: [{ label: 'Patient app', to: 'app' }],
```

What to decide, and what the engine then does with it:

- **Name each slab on its edge** with `edgeName`. The slabs share the top one's footprint, with a gap of 5.8 and `thick: 0.9` (`layout.stackGap` changes the gap).
- **A lower slab is a pattern that carries a count.** `texture: { kind: 'dots', on: 0.18 }` draws one ring per cell and fills that share. Count what is drawn and say it in a `pin` note ("54 of 300 have no owner"); the engine sets the pin on a dot that is really filled, in the part that shows. To get a round number of dots, type the top slab's `w` and `d`. A pattern with no key reads as decoration; a reader asked "what do the red dots mean" on the first try.
- **Only a strip of each lower slab shows**, along its two front edges, as wide as the gap. The engine puts what stands on a lower slab in that strip, in one row behind the slab's name, and sets `units` in the cells of a ruled floor. Keep those things low: one that is taller than the strip is deep has its top hidden, and the check reports `under-slab`.
- **Each user is a small floating plate** with `above: '<top slab>'` and one thing on it. They sit above and behind the stack, each where its line needs no turn: the first level with the thing it calls, the last in line with it from behind, and one in the middle straight above it. Name them with a pointing row (`scene.index`) and leave their own labels empty.
- **Each user gets one line.** Name its two ends and put the protocol on it. The engine takes it off the user's plate, straight down, and along the floor to the thing it calls.
- **Pin a card to the one object the story turns on**, with its real rows, and mark the row that is the problem as `bad`. Its place is still yours to set (`card.at`).

What was tried and dropped on 2026-11-18: bundles of two or three parallel lines for "many connections" (they read as railway track), a ring on the floor under each object (a reader could not say what it meant), and a pointing row on a long flow (the lines ran through everything).

## Props: the customer's world

`assets/props.js` adds twelve plain objects from a business rather than from software: factory, warehouse, truck, crate, towers, checklist, warning, phone, fxstack, silo, container, shelving. Use one when the thing in the story is that thing: a plant is a `factory`, a shipment is a `truck`, stock is `crate`s. Keep using `box`, `cyl` and `chip` for services, stores and agents. `examples/supply-chain.html` is the worked case, and `templates/props.html` shows all twelve.

A prop is a noun, never a metaphor. A lock for "security" or a rocket for "launch" is the toy look that was rejected on 2026-11-06. Give every prop one number in its `sub`, and put a verb on every line between them.

## Recipes

Recipes by question (gateway, pipeline, funnel, who decides, ownership, migration, incident, loop, rollout, cost, service blueprint) are in [patterns](patterns.md), each with a scene skeleton.

## Writing the walk and the tooltips

- **Walk one concrete thing**, and name the button after it: "Walk one request", "Follow one visit".
- **One stable map; each step changes only the highlight and the caption.** The research on animation favors steps the reader controls over playback, so give the walk `dots` (every step visible and clickable) and let arrow keys step. Walked arrows stay tinted, so the route builds up.
- **One sentence per step, one fact per sentence**, naming who acts. About 5 to 10 steps; the strongest pages had 7 to 10. Longer paths split into two figures.
- **The break is a step**, not a footnote: the item stops, the caption says what is lost and how many.
- **Number captions** ("1. ...") when something else listens to the walk (a synced log).
- **The idle caption invites action**: "Press play to follow one booking from a patient's phone to the EHR, or hover any piece."
- **Tooltips**: `tag` is a status word (Existing, Built, Intended, Break, Vendor, Example number), `t` the name, `b` one to three short paragraphs of evidence. Tooltips add detail; anything essential is also on the map, because phones and screenshots lose hovers.
- **Fictional examples are marked** in three places: an EXAMPLE eyebrow, "a made-up patient" in the idle caption, and the tooltip tag "Example number". When real mechanics carry made-up data, a figcaption after the stage says which is which.
- **Keep extra content out of `.iso-stage`**: on wide screens the walk panel and legend float in its corners.
- Don't name colors in tooltips ("the violet cap"); the legend names them.

## Pairings that made pages land

- **Map + synced log or terminal**, driven by `walk.onStep(i)`.
- **Map + swimlane**: a swimlane step calls `api.focus(ids, caption)`.
- **Before / after**, side by side through `IsoMap.renderSet`. Side by side beats a toggle because the reader compares by eye instead of from memory.
- **Cutaway**: a smaller second map that opens one piece of the first.
- **Mocks of what people see**, tagged MOCK, following the walk's example item.

## Data points

What worked on the reference pages, not rules: scale 15 (12 on slides, 13 for dense catalogs, 17 for a 6-object loop); plates 0.6 thick; objects at z 0.6; arrows at z 0.7 to 0.9; boxes 3.4 to 7 wide and 1 to 4 tall; gates 4.4 to 6 tall; floating plates at z 7 to 9; maps 1000 to 1450 px wide; signal pillars 3 to 4.5 units tall; units cells 0.9 with 0.25 gaps; people `size` 1.3 to 1.6 on team maps.
