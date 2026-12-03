# Iso engine test bench

A fixed set of scenarios that get redrawn and rechecked every time `assets/iso-map.js` changes. One run shows what an engine change altered in figures nobody was looking at.

Why it exists. On 2026-11-18 a new figure passed the engine's own check and still had 34 located defects, found only when reviewers read the render tile by tile. The same day an engine change that fixed that figure quietly altered eleven others. The owner's ask: "a 'test bench' of scenarios for complex and compelling diagrams we regularly test on as we iterate".

## Run

```sh
cd scripts && npm run setup        # once per machine: installs Playwright
node bench/run.mjs --out bench/out/before                           # the skill's own engine
# ...change assets/iso-map.js...
node bench/run.mjs --out bench/out/after --compare bench/out/before
```

Options: `--engine <file>` and `--css <file>` test another copy of the engine; `--looks outline,shaded,quiet`; `--only id,id`; `--jobs 3`.

- Draws every scenario in every look at 1280 px wide (device scale 2) and at 390 px.
- Records page errors, console warnings, the check's findings by kind, the frame size and the render time.
- Writes `report.json`, `index.html` (a local gallery with every finding), `contact-<look>.png` (one labelled sheet per look) and `png/`.
- With `--compare` it prints, per scenario and look, the pixels that differ from the earlier run and the change in findings, and writes `diff/*.png` and `diff-contact-<look>.png` with changes in red.
- A run against the same engine differs by 0 pixels, so any difference is the engine. One exception was seen, once, on 2026-11-21: a run in which every scenario differed from the baseline by 20 to 3,000 scattered pixels, and the next run of the same files was identical again. If every scenario differs by a trace amount, run it again before reading anything into it.
- Exit code 1 if any scenario throws a page error.
- `bench/out/` is not committed. Each run folder keeps a copy of the engine, stylesheet and scenes it used.

## Behaviour checks

```sh
node bench/behave.mjs                          # the skill's own examples and engine
node bench/behave.mjs --against <other copy>   # also compare each example's frame with another copy of the skill
```

The render bench compares one still frame per scenario, with no step lit. `behave.mjs` drives the example pages the way a reader does and checks what a still cannot show:

- every line a walk step follows is lit on that step and marked visited on the next;
- focus lights every piece of a line that changes level, and the phone zoom frames the lit things;
- look switches leave one drawing, keep the step, and wait when the map is hidden;
- an object with a zone and no `z` stands on its slab;
- with `--against`, each example's frame is the size it is on the other copy.

Why it exists. On 2026-11-18 the v6 engine passed the render bench with the walk highlight dead on every line that changes level and with five example frames grown by up to 195 px. A code review found both; these checks fail on that engine in 14 places. Add a check here when a bug is found that a still frame would not show.

## Scenarios

| id | What it stresses |
|---|---|
| agent-guardrails | a trust boundary, one gate, an ungated path, an agent chip |
| build-loop | a closed loop with return arrows behind and over the row |
| data-freshness | a pipeline across plates, one block per thing, stacked layers, many small labels |
| funnel | arrow width from counts, loss piles, flow balance, a floating plate |
| incident | a timeline plate with ticks, spans and a now line |
| migration-before, migration-after | one scene in two states |
| ownership | people, bars, tether lines |
| who-decides | decision paths and many labelled arrows in a small area |
| template | the starter scene |
| ribbon | seven plates in a ribbon with 20 parts and short band arrows |
| floors | three stacked levels with objects on each and arrows between levels: what hides what |
| islands | one core plate with five small plates around it |
| city | one large plate with 14 objects of mixed kind and height and 16 arrows |
| stack | a system in layers: lines that change level, things under a slab, slab-on-slab shadows, edge names, a pinned card, a pointing row |
| stack-layout | the same stack with no coordinates: slabs under one another, a row of users, things in the strip that shows, a pin on a filled dot, lines routed between floors |
| supply | a business drawn with the props add-on, lines that name the sides they leave and arrive by, automatic labels |

Everything is fictional. No real company, product or person names go in a scenario.

## Add a scenario

Create `bench/scenes/<id>.js`:

```js
(window.BENCH = window.BENCH || []).push({
  id: 'my-scene',
  title: 'Plain title',
  stresses: 'one line: what this scenario is here to stress',
  scene: () => ({ plates: [...], objs: [...], arrows: [...], steps: [] }), // a fresh object every call
  opts: { scale: 14 },   // any IsoMap.render option except look; add state: 'x' for one state of a shared scene
});
```

Add one when a figure breaks in a way no scenario would have caught. Make it concrete, with real-looking numbers, following `references/scene-design.md`.

## The loop for an engine change

1. Run the bench before the change.
2. Change the engine.
3. Run it again with `--compare`, and run `node bench/behave.mjs --against <a checkout of the released skill>`.
4. Open `contact-<look>.png` and `diff-contact-<look>.png` for each look. Anything in red, or with a changed finding count, is the blast radius. Decide for each: better, worse or the same.
5. Send the changed figures to reviewers who look (below).
6. The accepted run is the next `--compare` baseline.

Finding counts are not acceptance. The check misses things a person sees at once: a slab name under a block, an object drawn in front of the slab above it, two labels that could belong to either of two things.

## Reviewers who look

A reviewer here is an agent (or a person) that views the images. What made the difference on 2026-11-18:

- **Tiles, not the whole image.** Cut the 2x render into overlapping tiles and read every tile: `magick figure.png -crop 1000x1000+X+Y +repage tile.png`, about 200 px of overlap, then zoom on anything odd with `-resize 200%`. A reviewer shown only the whole figure reports that it looks fine.
- **One lens each.** Three reviewers in parallel found far more than one asked for everything:
  - *One consistent world.* Treat the figure as a model on a table under one lamp. Report what is drawn in front of something it is behind, lines that leave the three axes, shadows that land in mid-air, patterns off the grid.
  - *Craft against a reference.* Give it the reference art. Count the line styles and dot styles in each, compare label and card proportions, and ask for fixes with numbers.
  - *A cold reader.* Tell it nothing about the figure. Ask what it is a picture of, what the eye lands on first, what story it tells, and every element it cannot explain. Have it look again at 390 px wide.
- **Located findings.** Ask for a pixel box and a plain description of what is seen for each one, marked as seen, ranked worst first.
- **Name what is already known**, so the report is spent on what is not.
- **A second pass.** After fixing, send a fresh reviewer the before and after images with the list of first-pass defects, and ask for fixed, partly fixed or still there with one line of evidence each.
