---
name: iso-diagrams
description: "Builds isometric 3D storytelling diagrams as inline SVG for HTML pages and decks: system and agent architecture with trust boundaries, data pipelines, funnels and flows, migrations, incidents, team ownership, and who-asks-who-decides process maps. Scenes are plain data drawn by assets/iso-map.js, which lays out objects, routes arrows and places labels itself. Shapes say what things are, data marks (one block per thing, bar per value, arrow width per count) carry quantities, modifiers carry state, and a walk player steps one real item through the map, with hover detail, phone zoom and a self-audit. Use when a report, plan, story or deck needs a system map, architecture or flow diagram, an org or process picture, anything 'isometric' or '3D', or when a section is turning into paragraphs about how pieces connect. Works on its own with the bundled template and examples. Not for plain charts, big free-form graphs or ERDs, or WebGL scenes."
---

# Isometric diagrams

One figure that shows a system, a flow or a group of people as small 3D objects on floor plates. A reader sees at a glance what each piece is, how big it is, whose it is, what state it is in and where the trouble sits. Hover gives the evidence, and a walk player follows one real item through the map.

These maps came out of a run of internal planning and story pages in late 2026, where they were the part readers remembered. The person who asked for them put the brief like this: "3D objects / shapes / visuals that more intuitively / visually indicate what the different pieces are, how important / large they are, new vs. existing, internal vs. external boundary boxes and walls ... with hover tooltips / context". The first page that answered it got "AMAZING". The failure this replaces is a section that explains connections in paragraphs. [Taste](references/taste.md) has the full profile of what lands and what gets thrown out, with quotes.

## The one rule: geometry has to mean something

3D earns its place only when a reader can name what each visual property encodes. When footprint, height and position carry meaning, the map wins. When they're decoration, it reads as "an amorphous volume" or as a toy. So:

- **Plates are places and boundaries**: a company, a system, a team, a trust zone.
- **Shape says what a thing is**: a box is a service, a chip is an AI agent, a terminal is where it acts, a cylinder stores, a screen is looked at, a loose pile of docs is records, a single doc is a policy or contract, a sheet is a spreadsheet or a rule table, a step is one transform, a decision is where the flow branches, a msg is a message, a stream is a topic with messages in flight, a rack is machines, a globe is the outside world, people are people, and the pink arch is the one control the story turns on. `templates/primitives.html` shows every one.
- **The engine works out what hides what, and where lines go.** You never pick a drawing layer or draw a path between floors, and a stack of layers needs no coordinates at all. Lines run along the floor or straight up and down. [The language](references/language.md) has these rules, the two families of mark (things in the world, notes on the glass) and what counts as a noun.
- **Data marks carry quantities**, and the number is printed too. One block per patient (`units`), one bar per week (`bars`), arrow width per count (`n`).
- **Modifiers carry state on any shape**: progress `fill`, a `hatch` for partly on, `faded` for planned, `ctx` for scenery, `mark` for ok / broken / at risk / waiting, and a `signal` pillar for the one number that matters.

Variety comes from data marks and structure (floors, levels, timelines, before/after), never from clip-art. A board of toy metaphor objects (a pavilion, a vault, a booth) with thick outlines was rejected whole as "too cartoony ... childish". When you reach for a building, a robot or a coin, use a data mark or a plate instead.

## Workflow

1. **Mine facts before drawing.** Collect the numbers and names the figure will show, each with its source. The facts that make a map worth having are:
   - measured numbers: counts, volumes, durations, error rates;
   - failures with their causes;
   - real values in flight: an actual request, ticket or field name;
   - the limits the system works around.

   In a codebase, look in commit history, long comments, config, and the biggest files. A guess is marked INFERRED in its tooltip; a made-up example is marked as one. If nothing specific turns up, say so and offer a different visual rather than drawing a generic one.
2. **One question, one claim.** Pick the single question the figure answers, and write the heading as the plain claim it proves ("Every agent write passes one gateway, except email"). Then find the matching pattern in [patterns](references/patterns.md); there are twelve, each with a recipe and a scene skeleton.
3. **Choose marks.** For each fact, decide which shape, data mark or modifier shows it. [Scene design](references/scene-design.md) has the vocabulary, the rules for numbers, and clutter discipline. Six to fourteen objects is the range that has read well. Two tests before you build:
   - **The no-text test:** with every label hidden, does the structure still say something?
   - **The relabel test:** could this map be relabelled for another project unchanged? If yes, it is too generic.
4. **Build from data, not coordinates.**
   - Copy `templates/iso-page.html` and the `assets/` folder next to your page.
   - Write the scene: plates in flow order, objects with a `zone` (plus `row`/`col` when there is more than one line), arrows with `from`/`to` (plus `n` for counts).
   - The engine places what has no coordinates, routes what has no path, sizes arrow bands from counts and moves labels out of each other's way. Set `x`/`y`, `p` or `lab` only where you want something exact.
   - The [engine reference](references/engine.md) covers every option.
5. **Write the walk.** Follow one concrete item through the map in 5 to 10 steps, one sentence each with a fact in it. Name the button after the item ("Walk one ticket").
6. **Check, then look.**
   - One-time setup: `cd scripts && npm run setup`.
   - Then run `node scripts/iso-check.mjs page.html [outDir]`. It reports overlaps, hidden objects and arrowheads, lines through labels, crossings, open trust-boundary crossings, flows that don't add up, missing tooltips and stuck labels. It also writes desktop, phone and walk-step screenshots.
   - The check also loads the page in a hidden frame and then shows it, which is how a viewer swaps a new version into a page someone already has open. A `hidden load` finding means badges and status marks landed on the label text; the fix is to copy the current `assets/iso-map.js` beside the page.
   - A page with a look switch gets one run per look: add `--look outline`, `--look shaded` or `--look quiet`. Names sit in different places in each look (plain text in one, chips on stems in the others), so a pinned name that is clean in one can cover a plate name in another.
   - Fix what is real, then open every shot and look: a clean report is not acceptance.
   - Don't leave `arrow-long`, `object-hidden` or `gate-count` open: in blind tests those were the figures that lost. Scene design's "What won and lost in blind tests" lists the rest.
   - If the same problems survive three rounds of fixes, simplify: fewer objects, shorter labels, or two figures.
7. **Show the figure early.** Put the key figure in front of the reader you're building for before building the rest of the page around it.

## Looks

The same scene renders five ways with `opts.look`. Meaning, shapes and colors stay the same in each; only the drawing changes.

| Look | What it is | Use it for |
|---|---|---|
| `shaded` | Lit faces, rounded forms, a soft shadow under every object, names in chips on stems, eased lines | New pages. The template and the examples start here |
| `quiet` | `shaded` with paper-white bodies: the hue moves to a hairline edge and only the one control keeps full color | Maps with many parts, where a dozen colored blocks would compete with the control |
| `outline` | Thin colored outlines and flat pastel faces on white | Print, dense reference figures, pages that already use it |
| `lit` | No outlines, faces shaded toward the floor, soft contact shadows | Stories and boards on white |
| `lit-dark` | Light solids on a slate room | Dark stories and operator walls, on a dark page |

`outline` is what the engine draws when a scene names no look, so pages written before the shaded looks draw exactly as they did. Its old name, `ink`, still works.

Why `shaded` for new pages: on 2026-11-16 the outline look was compared with current diagram tools and judged not to have improved; the shaded prototype was the one that landed ("I love this").

A page can let the reader switch looks. Put buttons carrying `data-look` in one element and pass it as `opts.lookSwitch` (the template does), or call `api.setLook(name)`. The map redraws in place and the walk stays on its step. Offer the switch when readers differ, for example when some will want the flat diagram for a document; otherwise pick one look and leave the switch out.

No saturated field behind any look. `shaded` and `quiet` have no dark version yet: on a dark page they stay a light panel, like a screenshot.

## Examples

`examples/` holds worked figures, one per common pattern, all fictional and all checked:
- `agent-guardrails.html`: trust boundary, gateway, an ungated path.
- `data-freshness.html`: pipeline, layers, stale data, a timeline.
- `funnel.html`: counts that thin stage by stage.
- `who-decides.html`: askers, a decision gate, a skip.
- `ownership.html`: areas, owners, backups, gaps.
- `migration.html`: before/after pair.
- `incident.html`: timeline with detect and resolve spans.
- `build-loop.html`: steps, checks, a return arrow.
- `platform-stack.html`: a system in layers, written with no coordinates. Users float above, slabs carry their names on the edge, a card is pinned to the one control.
- `supply-chain.html`: a business drawn with the props add-on (a plant, a warehouse, trucks, crates), each line naming the sides it leaves and arrives by.

Open the one closest to your story before writing a scene; copying its structure is the fastest start. `templates/primitives.html` shows every shape, modifier and arrow in each look.

## Building it into a page

- The template page is self-contained, with its own fonts and tokens. To put the figure inside a styled report, keep the `<section>` and scripts and load the page's own stylesheet before `iso.css`. `iso.css` reads `--ink`, `--font-sans` and `--font-mono` when they exist.
- On a slide, render with `{ static: true, hot: [...] }`. One scene can serve several slides, each lighting what its title claims.
- For a big map a reader explores, render with `zoom: true`.
- Before and after go side by side through `IsoMap.renderSet`, so positions line up.
- Give the figure company where it helps: a synced log (`walk.onStep`), a list or swimlane that calls `api.focus(ids, text)`, or a cutaway map of one piece.
- A new version of a page keeps every figure the old one had.

## Changing the engine

Any change to `assets/iso-map.js` goes through the bench in `bench/`: sixteen scenario files (the examples, a long ribbon, three stacked floors, a hub with islands, a dense city, a layered stack placed by hand and one placed by the engine, a business drawn with props) drawn in every look, with a comparison against the run before the change. Run it before and after, look at the contact sheets and the red diff sheets, run `bench/behave.mjs` for what a still frame cannot show (the walk, hover, look switches, frame sizes), then have reviewers who view the images read the changed figures tile by tile. `bench/README.md` has the commands and the reviewer method.

The reason: a figure can pass `iso-check` and still be wrong to the eye. On 2026-11-18 one did, with 34 located defects, and the engine change that fixed it altered eleven other figures that nobody had open.

## Scope

This skill owns the figure: the scene, the engine and the check. Typography, palette and layout of the surrounding page come from whatever page system you use. A page with its own brand overrides the palettes through `opts.palettes` and `opts.plateStyles`, and adds a one-off shape with `IsoMap.defineKind`, instead of editing the engine. For big free-form graphs, ERDs or exact dependency maps, use a graph layout tool; for 3D scenes with camera moves, use WebGL.
