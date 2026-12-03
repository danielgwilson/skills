# Patterns

Twelve layouts that cover most stories, each with the question it answers, the recipe, and a scene skeleton that relies on the engine's layout and routing. Flow runs along x (screen down-right), parallel things along y (down-left), trust or level in z. Where an example file exists in `examples/`, open it: it is the same pattern filled in.

How to pick one: name the one question the figure answers. If two patterns fit, the story has two questions, and that means two figures.

The skeletons use the `tip` helper from the template: `const tip = (t, tag, ...b) => ({ t, tag, b })`.

## 1. Gateway and trust boundary
*Does everything go through one control, and what gets around it?* Agent platforms, guardrails, data access. Example: `examples/agent-guardrails.html`.

The inside is one plate with `edge: 'trust'`. Askers sit on a plate before it and the systems they reach on a plate after it, with the one `gate` between. Every arrow crosses the trust band. The engine marks crossings with no gate on them with a red ring, and the check lists them. An ungated path is usually the finding, so draw it `red` and make it a step. To route the ungated arrow beside the gate rather than through it, put the gate on a different row from the agent: a gate shorter than the plate leaves a lane next to it.

```js
plates: [{ id: 'ask', pal: 'gh', name: 'WHO ASKS' }, { id: 'rt', pal: 'ours', name: 'AGENT RUNTIME', edge: 'trust' }, { id: 'sys', pal: 'vendor', name: 'SYSTEMS' }],
objs: [
  { id: 'ops', kind: 'people', zone: 'ask', n: 4, label: 'Ops staff', sub: '40 asks a day' },
  { id: 'agent', kind: 'chip', zone: 'rt', pal: 'fresh', strong: true, label: 'Agent' },
  { id: 'gw', kind: 'gate', zone: 'rt', w: 1.5, d: 5, h: 4.4, pal: 'gate', label: 'Gateway', sub: 'checks every write' },
  { id: 'ehr', kind: 'cyl', zone: 'sys', pal: 'vendor', label: 'Records' },
  { id: 'mail', zone: 'sys', row: 1, col: 0, pal: 'vendor', label: 'Email' },
],
arrows: [{ from: 'ops', to: 'agent', crossOk: true }, { from: 'agent', to: 'gw' }, { from: 'gw', to: 'ehr', label: 'writes' }, { from: 'agent', to: 'mail', red: true, label: 'sends direct' }],
```

## 2. Layered stack
*Who can reach what?* Client, platform, data; or public, internal, restricted.

Plates stack in z, with the most trusted floor lowest. Objects that talk sit at matching x, so arrows drop straight down between floors (the engine routes between floors as vertical drops). Use at most three floors.

## 3. Pipeline with freshness
*Where does data go, and where does it get old?* Example: `examples/data-freshness.html`.

Sources, loader, store (`discs` with a count per layer), readers, left to right. Arrows carry volume with `n`. Old data gets the `stale` palette and `mark: 'wait'`. A sync that stops on a date gets a `signal`. If "how long" matters, add a timeline plate in a second lane (`lane: 1, alignTo: 'firstPlate'`) with `ticks`, `now` and a `span` for the gap. A timeline plate with no objects on it is fine.

## 4. Funnel or fan-out
*Where do we lose people, or where does the work go?* Example: `examples/funnel.html`.

Stages left to right. Each arrow gets `n`, so band width follows the count and the count is printed. Losses leave sideways as thin `red` arrows into one small pile per stage (same `col`, `row: 1`, `pal: 'loss'` so a loss never reads as the control), and the arithmetic must hold (the check reports a stage where in ≠ out + loss; set `loss: n` on the object). People who reach the end are `units` with "1 block = N people" in `sub`. The worst drop gets a `signal`.

```js
objs: [{ id: 'visit', zone: 'top', label: 'Visited' }, { id: 'start', zone: 'mid', label: 'Started', loss: 7100 }, { id: 'done', kind: 'units', zone: 'end', counts: [{ n: 52, pal: 'off' }], cols: 13, label: '520 booked', sub: '1 block = 10 people' }],
arrows: [{ from: 'visit', to: 'start', n: 12400 }, { from: 'start', to: 'done', n: 520 }],
```

## 5. Who asks, who decides, who builds
*Where does a decision get made, and does the real path skip it?* Example: `examples/who-decides.html`.

Three plates along x: askers (grouped into 4 to 6 boxes, names in tooltips), the decision (a `gate`, or a faded gate where nobody owns the call), and the builders as `people` at `size` 1.3. The real path that skips the gate is an arrow with `hop: 'gateId'`: the engine draws it red, up over the arch and down into the target. Label it with how often it happens.

## 6. Ownership
*Who owns what, and what has no owner?* Example: `examples/ownership.html`.

Each area is a box whose height is its load (pages, tickets), with the number printed. Each owner is a `people` figure at `size` 1.4 standing in front of their area (same `col`, next `row`). Backups are `tether` lines. An owner with no backup gets `mark: 'warn'`. Unowned areas sit on their own dashed plate with `mark: 'bad'`. Leave the gate out unless the story has a control.

## 7. Migration (before and after)
*What changed shape?* Example: `examples/migration.html`.

One scene, two states, drawn side by side with `renderSet` so every piece keeps its position. Use `in: ['after']` for what appears, and `states: { after: { fill: 1, mark: 'ok' } }` for what changes. Keep the pair only when the before map has its own content. Otherwise draw one "now" map with `fill` for how much moved and a `faded` ghost for what went away.

## 8. Incident timeline
*When did we find out, and how long did each part take?* Example: `examples/incident.html`.

A timeline plate along x with `ticks` for times and `spans` for detect, mitigate and resolve, each printing its length. The flow sits above it with the break as the `gate` or a `red` arrow. The people affected are `units` at the right, and the fix floats above the break.

## 9. Loop
*What repeats, and what changes each turn?* Build loops, review cycles. Example: `examples/build-loop.html`.

Steps in one row along x. The return arrow from the last step to the first is routed behind the row automatically. CI checks are `units` (one block per check, green or red), parallel builders are `chip`s or a `pen`, and the human approval is the `gate`. Put the before-and-after count the loop changes in a `bars` field.

## 10. Rollout or cutover plan
*What happens when, and where are we now?* A timeline plate with `ticks` per week and `now`. Each thing ships on the plate at its date: `fill` for how far it is, `hatch` for shadow mode or a flag that is off, `faded` for not started. The risky date gets a `signal`. A `span` shows a window (shadow mode, freeze).

## 11. Cost or budget flow
*Where does the money go?* The budget is a store (`cyl`) with `fill` for how much is spent. Arrows to each consumer carry `n` in dollars, with `unit: '$k'` on the arrow. The one runaway line gets a `signal`. A `$0` line is a flat slab, which is a finding on its own.

## 12. Service blueprint
*What does the customer see, and what happens behind it?* Two lanes: front stage (`lane: 0`) and back stage (`lane: 1`). The customer's steps run along x in front, and the support processes run behind them at matching x, joined by arrows that cross the line of visibility. Evidence the customer sees is `docs` or a `screen`. Scenery that matters for orientation only is `ctx`.

## Combining patterns

The strongest pages paired one map with something that listens to it:
- a terminal or event log synced to the walk;
- a swimlane whose rows call `api.focus`;
- a small cutaway map of one piece.

Pairing two patterns in one figure usually loses both. Put them in two figures that share colors.
