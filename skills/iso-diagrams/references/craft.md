# Craft

The visual rules behind the engine's defaults, why each one holds, and where it comes from. Read this when you change the look (palettes, a new kind, a page's brand) or when a map is correct but doesn't feel right. The sources are at the end. Numbers here are data points from those sources, not limits.

## Light and color

- **One light, three face tones, everywhere.** The top face is lightest, the left face is mid and the right face is darkest, for every object in every map. IBM's isometric guidance keeps light direction fixed and defines it in 2D, without blend modes. The engine's palettes are `{ t, l, r, s }` (top, left, right, stroke) for this reason. When you add a palette, change lightness only and keep one hue. As a data point for lit solids: left ≈ 86–90% and right ≈ 72–78% of the top's lightness.
- **Outlines carry state, not decoration.** Use thin outlines (about 1 px) in a darker tint of the face color, never black. Thick dark outlines on saturated fills are the main tell of a toy. The `lit` looks drop outlines and let face contrast do the work.
- **One saturated accent per figure.** Red marks the one break, pink the one control. Everything else is pastel or neutral. About 7 hues can be told apart reliably (Healey); stay at 6 categories or fewer, and give each category a shape as well, so meaning survives grayscale and color blindness.
- **Dark is its own palette, not an inversion.** `lit-dark` keeps the order top > left > right, swaps outlines for face contrast, and draws on slate. Inverted colors make shadows and outlines read wrong.

## State

- **Planned** is a phantom volume: dashed outline, light fill, floating or faded. Technical drawing uses phantom lines for "not yet, or another position".
- **Context** (`ctx`) is a quiet neutral palette, not lowered opacity. Opacity double-blends where shapes overlap and looks muddy. The research term is focus plus context: keep the surroundings legible and clearly secondary (Cockburn et al.).
- **Broken** is a red mark or a red line, never a box filled red.
- **Partly on** is a `hatch`; progress is `fill`. Both work in print and in grayscale.

## Labels

- **Labels stay upright and flat.** Only plate names and tick labels lie on the floor, and never numbers.
- **Label things directly, next to what they name.** A legend makes the eye travel; this is the split-attention effect (Mayer; Sweller). The legend says what marks mean ("1 block = 1 ticket"), not what objects are.
- **Placement is automatic.** The engine tries above, beside, below and lifted on a leader line, then keeps the spot that collides least with labels, objects and lines. The method is the classic candidate-position search from cartography (Christensen, Marks and Shieber; Imhof's position preferences). Pin a label with `lab: [dx, dy]` only when you need it somewhere exact.
- **Halos.** Labels carry a stroke in the background color (`paint-order: stroke`), so they survive a line crossing them. Cartographers have done this since Imhof.
- **At most three type sizes:** plate name, object name, number. A number in a signal chip is mono and bold.

## Depth and occlusion

- In a parallel projection, occlusion and shadow are the only depth cues (Ware; Wanger et al.). So the engine paints back to front by `x + y`, puts soft contact shadows under objects in the `lit` looks, and drops dotted lines from floating plates to the floor.
- **Things in the same screen column collide.** Screen x is `x − y`, so two objects with equal `x − y` stack, and the front one covers the back one. The engine's layout avoids this; when you place by hand, shift one along x.
- **See-through on focus.** When a step or hover highlights an object, anything standing in front of it turns nearly transparent (x-ray, from Elmqvist and Tsigas's taxonomy of occlusion management), rather than being moved.
- **Tall things go to the back.** A tall gate or tower hides what is behind and to its upper left.
- **Boundaries are paint, not walls.** A trust boundary is a band painted on the floor, just inside the plate's edge. A raised rim was tried first: floor lines appeared to pass through it, and on the front edges it doubled the plate's side, which a reader called "weird ... layers are wrong". Flat paint has no such conflict, and the red ring still marks each ungated crossing.
- **Every mark has a level.** Floor, paint, floor lines, objects, raised lines, callouts, labels: see "Levels and draw order" in [engine](engine.md). Plates on one level never overlap.

## Flow

- **Lines run on the floor along the grid axes**, in at most three straight legs. That reads as calm, and it matches how wires and pipes are drawn in technical illustration. The engine routes this way when `p` is left out.
- **Volume is width.** A band under the line, scaled to `n`, like a Sankey diagram. The number is printed too, because width only says more or less.
- **A return runs behind the row**, never across the front strip where plate names sit.
- **Long lines across the map mean an object is on the wrong plate.** Move the object instead of bending the line.

## Composition

- **Six to fourteen objects** has read well. The codemap skill, a similar tool, puts its comfortable limit at 15–20 nodes. Past that, split into two figures, one per level of zoom, as in the C4 model.
- **Grouping by plate is the strongest cue there is.** Common region beats closeness and color (Palmer and Rock). Put things that belong together on one plate before reaching for color.
- **One focal point.** Pop-out is lost when several channels shout at once (Wolfe and Horowitz; Healey and Enns). One gate, at most two signals, one red break.
- **Leave the top-left and bottom-left corners empty**, because the walk panel and legend float there on wide screens.

## The walk

- **Steps the reader controls beat autoplay.** Segmented, learner-paced material is understood better (Mayer and Chandler). The walk has numbered dots, arrow keys and a play button.
- **One stable map; each step changes only the highlight and the caption**, with the smallest change between steps. Viewers prefer sequences with low transition cost (Hullman et al.).
- **Walk, then explore.** Free hover after a guided walk is the martini-glass pattern from Segel and Heer's study of narrative visualization.
- **`enter: k`** lets the map build up: an object or arrow stays almost invisible until step k. Use it when the story is "first this existed, then this was added".

## Accessibility

- The svg is `role="img"` with an `aria-label` that says what the map shows. The engine adds a visually hidden ordered list of the walk steps, so a screen reader gets the story as text. Never put a `<title>` on the svg itself: the browser shows it as a plain tooltip over the whole map, on top of the engine's tip (fixed 2026-11-22; the engine drew one until then).
- Objects are focusable and show their tooltip on focus. Arrow keys step the walk. Reduced motion skips the animation.
- Color is never the only carrier of meaning: kinds have shapes, marks have glyphs, hatch and fill are patterns. Text keeps WCAG contrast: 4.5:1 for text, 3:1 for graphics.

## How to judge a map

- **The check script** measures the mechanical problems. Then look.
- **Cold readers:** a quick comprehension test with 3 to 5 questions ("What does X talk to?", "Which step needs a person?", "Where can this fail?"), plus a 5-second "what is this about?" test. An agent reading a screenshot can stand in for a first pass (Lam et al.'s evaluation scenarios).
- **Titles and labels draw most of the eye time** in eye-tracking studies of charts (Borkin et al.). A specific heading and direct labels matter as much as the 3D.

## Sources

- **IBM Design Language**:
  - Isometric style: https://www.ibm.com/design/language/illustration/isometric-style/design
  - Technical diagrams: https://www.ibm.com/design/language/infographics/technical-diagrams/design
- Christensen, Marks, Shieber 1995, "An empirical study of algorithms for point-feature label placement", ACM TOG 14(3). Imhof 1975, "Positioning names on maps".
- d3-labeler (simulated-annealing label placement): https://github.com/tinker10/D3-Labeler
- Palmer and Rock 1994, uniform connectedness and common region. Wolfe and Horowitz 2004; Healey and Enns 2012, on preattentive attention. Healey 1996, on choosing colors.
- Elmqvist and Tsigas 2008, "A taxonomy of 3D occlusion management for visualization", IEEE TVCG. Wanger, Ferwerda, Greenberg 1992, on shadows as a position cue. Ware, *Information Visualization: Perception for Design*.
- Cockburn, Karlson, Bederson 2009, overview+detail, zooming and focus+context.
- Mayer, *Multimedia Learning*; Mayer and Chandler 2001, on segmenting. Segel and Heer 2010, "Narrative visualization". Hullman et al. 2013, on sequence in narrative visualization.
- Borkin et al. 2013 and 2016, on memorability and eye tracking. Lam et al. 2012, "Empirical studies in information visualization: seven scenarios".
- Okabe and Ito, color-universal design palette: https://jfly.uni-koeln.de/color/ . WCAG 2.2 contrast: https://www.w3.org/TR/WCAG22/
- **Prior art:**
  - Ilograph walkthroughs: https://www.ilograph.com/docs/editing/walkthroughs/
  - IcePanel flows: https://docs.icepanel.io/visual-storytelling/flows
  - D2 steps and scenarios: https://d2lang.com/tour/composition
  - Cloudcraft overlays: https://cloudcraft.co
- **Other diagram skills:**
  - codemap (isometric codebase maps, a fact-mining workflow): https://github.com/beadnall/codemap
  - excalidraw-diagram-skill (render-and-look loop, the no-text test): https://github.com/coleam00/excalidraw-diagram-skill
- **On agents generating diagrams:**
  - VISTA (EMNLP 2026): deterministic geometry prevents overlaps by construction, and checking only the code misses visual defects. https://aclanthology.org/2026.emnlp-main.2403.pdf
  - GVR-Coder (generate, verify, repair): https://arxiv.org/html/2607.28073
- C4 model: https://c4model.com . Threat-model data-flow diagrams: https://owasp.org/www-community/Threat_Modeling_Process . Service blueprints: https://www.nngroup.com/articles/service-blueprints-definition/
