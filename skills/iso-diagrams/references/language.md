# The diagram language

What exists in a figure, how it behaves, and what the engine works out so the author does not have to. Read this before writing a scene with more than one level, or before adding a shape.

Why this exists. Three things the skill's owner said on 2026-11-18, looking at a figure that passed the check and still broke up close:

- "we need to define the 'physics' of our setup for consistency ... we shouldn't have to think about what layer to put things on so they show up correctly, where to position lines"
- "We need to have a language"
- "Might be worth having a 'test bench' of scenarios for complex and compelling diagrams we regularly test on as we iterate"

That figure had small cubes on its bottom slab drawn in front of the slab above them, and connections drawn as bundles of diagonal lines. Both had one cause. The engine drew in fixed layers (all slabs, then all lines, then all objects) and the author chose where each line went.

## 1. The world

One table, one lamp, one camera.

| Rule | What it means | Who does it |
|---|---|---|
| Space | x and y lie on the floor, z is up. One fixed projection. | engine |
| Hiding | What hides what is worked out from where things are. Each slab, object and line piece has a box in space. Where two overlap on the page, the one behind, left of or below the other is drawn first. | engine |
| Lines | A connection runs along the floor in x or y, or straight up and down. A line that changes level is drawn in pieces, and each piece is hidden by exactly what stands in front of it. | engine routes, draws and hides; the author names the two ends |
| Light | One lamp. An object casts one short shadow on the floor it stands on. A slab's shadow lands on the slab below it and nowhere else. A plate floating over nothing casts none. | engine |
| Showing | A slab hides most of the slab below it. Only a strip along the two front edges shows, as wide as the gap between them. Things on a lower slab sit in that strip. | engine, for anything with a `zone` and no coordinates; the check reports `under-slab` for the rest |
| Grid | Floor patterns and the blocks that stand on them share one unit grid. | engine, for blocks it places on a ruled floor |
| Standing | An object's height off the page comes from its slab. | engine, whenever the object has a `zone` and no `z` |

What the author no longer chooses: a drawing layer, whether a line is drawn over or under an object, the path of a line, the height of anything, or where the slabs of a stack and their users go.

How a line gets from one floor to another. It leaves along the upper floor, goes straight down just past the slab's front edge, and runs along the lower floor to its target. Three cases follow from where the lower thing is:

- right below the edge: the line lands on its top face, and that thing's name moves beside or below it;
- under the slab itself (a stack): the line runs to the point above it and goes down through the slab. It is not drawn inside the slab, and a small ring marks where it passes;
- behind the slab: there is no clean route, and the old straight line is kept on top.

Each line tries a few such paths and keeps the cheapest: short, few turns, a long last run, clear of other lines, other things and the slab's own name.

Why boxes and not layers. Take a cube on a data slab and an access slab above it. The cube's top is at height 1.6 and the slab's underside is at 5.8, so the cube is wholly below the slab and is drawn first. Where they overlap on the page, the slab covers it. No rule of the form "objects go on top of slabs" gets that right, because it is right for an object on the same slab and wrong for one on the slab below.

What the check reports as broken physics:

- `line-off-axis`: a path the author wrote has a leg that follows none of the three axes.
- `under-slab`: an object is mostly hidden by a slab above it.
- `depth-cycle`: two things pass through each other, so no order is right.

Accepted exceptions, all drawn whole and on top as before:

- the engine's own `hop` over a gate;
- the straight line the engine falls back to between two floors when the lower thing is behind the upper slab;
- one hand-drawn arc over a control, marked `arc: true`, for the path that skips the control;
- a tether or a count band that changes level.

A line straight down the page from a floating plate also passes: it is the same picture as a plate that floats higher, directly above its target.

## 2. Two families of mark

Everything on a figure is one of two things, and they never look alike.

**Things in the world.** Slabs, objects, floor patterns, connections, shadows. They obey the physics above. A connection is the ink line with an arrowhead.

**Notes on the glass.** Names, numbers, pointers. They are drawn flat, always on top, never hidden. Every pointer is one hairline in one grey with one small filled dot where it lands. A reader should tell a pointer from a connection at a glance. The figure that prompted this had nine line styles and four dot styles; its second pass has three line styles and one pointer.

## 3. Nouns: what can stand on a slab

| Family | What it is for | Kinds |
|---|---|---|
| Places | A system, a team, a trust zone, a layer | plate, floating plate, trust edge |
| Software things | Services, stores, screens, agents, checks | box, cyl, screen, chip, terminal, rack, gate, step, decision |
| Records | Things that pile up or get read | docs, doc, sheet, msg, stream |
| Counts | One mark per thing, so a number can be seen | units, bars, discs, dial, and dot or grid floors with a count |
| The customer's world | The real nouns a business runs on | the props add-on: factory, warehouse, truck, crate, towers, checklist, warning, phone, fxstack, silo, container, shelving |

Until 2026-11-18 nearly every kind was a software noun. A reference set from another company's site showed about 20 real-world objects on one plate, and the owner's read was that they "have FAR MORE primitives". The props add-on is the answer to that. The gap was in one family, and it is the family that makes a figure about a business rather than about software.

Adding a noun:

- It is a real thing with a one-word name, never a metaphor. A vault for "security" is a metaphor. A truck is a truck.
- It is built from the engine's own solids and shading, so it belongs to the same world as the box and the drum.
- It reads at about 90 px wide. Two of the first twelve did not: the warning sign leaned, because a flat upright face skews in this projection, and the phone read as a kiosk. Both were redrawn on 2026-11-21. The sign now stands at 45 degrees in plan, where a flat face looks straight at the viewer, and the phone lies tilted with a screen.
- A board of metaphor objects with thick outlines was rejected on 2026-11-06 as "too cartoony ... childish". Plain and small is the bar.

## 4. Verbs: connections

- Solid ink with an arrowhead: something moves or is called. Put the verb on it ("book", "write visit", "ships").
- Dashed grey: reads, or planned.
- Red dashed: it fails here.
- Width carries a count when the count is the point.
- Not in the language: bundles of parallel strands. They were tried and read as railway track.

## 5. Notes on the glass

| Note | Carries | Use it when |
|---|---|---|
| Name chip | A name and one number | Each object the reader has to name |
| Pinned card (`card`) | One object's real rows, with the problem row tinted | One object in the figure deserves its detail on the page, where a slide, a screenshot or a phone can show it |
| Pointing row (`scene.index`) | Boxed names above the figure, each straight above what it names | A compact stack. On a long diagonal flow the lines run through everything; that was tried. |
| Edge name (`edgeName`) | The layer's name, large, on its own front strip | Every slab in a stack |
| Pin note (kind `pin`) | A note hanging from a point on a floor | The key for a pattern: "filled dot = a rule nobody owns", pinned to a filled dot |

Counts in a note match the drawing. If the slab shows 300 dots with 54 filled, the note says 54 of 300.

## 6. Layers

A stack is slabs with one footprint and a gap. Each lower slab is a pattern that carries a count, plus a pin note that says what the marks mean. Users float above and behind, and reach down with a line that goes off their plate, straight down, then along the floor.

The author writes a stack with no coordinates:

- a slab names the slab it sits `under`;
- a user is a floating plate whose `above` names the top slab;
- everything else has a `zone`.

The engine does the rest. It gives every slab the top one's footprint, sets each user above and behind the stack where its line needs no turn on the floor, puts what stands on a lower slab in the strip that shows, pins a `pin` to a dot that is really filled, and routes every line. `examples/platform-stack.html` is the worked case: its scene has one typed size (the platform's, so the slab below has exactly 300 dots) and no positions.

## 7. Open

Closed on 2026-11-21, in engine v7: the stack layout, the route between floors, sides for a line (`fromSide`, `toSide`), the pointing row and the card following `enter`, focus and the phone zoom, slab shadows falling the same way as object shadows, and the two weak props (the warning sign and the phone were redrawn).

Two older faults turned up while reviewers read the new figures, and both are fixed for every figure:

- **A name chip on its own line's arrowhead.** Five of the ten example pages and the starter template had one. A reader could not tell which way that line went.
- **A line into a drum from its left or back.** The drum's outline was recorded with its points out of order, so the line was never cut at the drum's edge and its arrowhead ended up behind the drum. The starter template had this on its line into the store.

Decided, and staying as they are:

- **The glow under the gate stays.** A reviewer read it as a second lamp. It is the mark of the one control the story turns on, and it is part of the shaded look that was approved on 2026-11-16.
- **A slab hides what is under it, even the gate.** In the three-floor bench scenario the outline look shows half the gate's lock behind the corner of the floor above. That is correct for the model. Moving that gate forward was tried and it hid the planner instead, so the scenario keeps it as a known case; in a real figure the author leaves more room.
- **Phone width uses the walk.** At 390 px a stack fits and its small text cannot be read at that size, like every dense map. Each walk step zooms to the lit things, their card included. A figure meant for phones needs a walk.

Still open:

- **Outline look.** A name is bare text with no chip or leader, so it has to sit right beside its thing, and dense figures collide there first. The two looks with chips handle the same scenes cleanly.
- **A line into a thing with two or more lines already landing on its top.** Its name can be left with no clear spot. The three-floor bench scenario has one such case (`label-stuck`, the name sits below on a leader).
- **A lower thing behind the upper slab.** The line between them is still the straight one, drawn on top.
- **Two name chips in one example still sit on arrowheads.** A line's name is moved off that line's arrowhead after everything is placed, and only then. In `examples/data-freshness.html` three lines crowd into one store, and moving either of two chips would put it on the plate's name, so they stay. A first version of this rule, written as a cost inside the placer, moved labels in ten unrelated scenarios and added findings in three; it was replaced by the move-afterwards rule, which touches only a chip that is on its own arrowhead.
- **Many users with one target.** Three users of one thing each get a line with no turn. With more, or when their targets crowd, the users fall back to an even row and the middle lines turn once.
