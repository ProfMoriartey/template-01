# Template 01 · Optician

A VidaKai Studio template: a dark, scroll-told site for an independent optician or eye clinic, built around four effects: a hero made of tiny letters, a phrase that turns into one huge word, a helix of rotating cards and rows of text that type themselves, ending on a pair of bracket eyes.
The demo content is a fictional business, **VidaKai Optics**, an optician in Porto that gives 45-minute eye exams, fits frames from twelve small makers by hand and cuts lenses in its own workshop.

The page is one long scroll:

1. **Hero.** Eye-chart symbols (tumbling E, Landolt C, chart letters) built from hundreds of tiny glowing letters. The pointer pushes a hole through them, and two giant glass words tilt with the pointer.
2. **Story.** The first words of the subtitle lift out, each mono letter rolls into the display face, and the phrase grows to the full width. The other words wipe away, and the key word ("SEE") fills the screen and wanders with a trail of 40 outlined ghosts.
3. **What we do.** Three blurred pictures that clear and turn cobalt on hover. Each opens a panel with the service, its facts, drifting words and crawling trails of chart letters; the exam panel adds a real duochrome test strip.
4. **The frame wall.** Twelve frame collections on a WebGL helix that scroll turns. Hovering a card peels it flat toward you, with the collection name running through a slit.
5. **How we work.** Twelve rows of LOOK CLOSER / SEE CLEARLY type themselves in behind a block cursor, then fold away letter by letter.
6. **Visit.** A cobalt band with `{ ( ) ( ) }` drawn as eyes that glance and blink, plus hours, address and links.

Two kinds of detail page sit behind it:

- **Frame pages** (`/frames/<slug>`, one per frame on the wall): the frame large under a magnifying loupe, finish swatches that redraw it, its size drawn the way opticians measure it, lens options with prices, closer pictures and related frames.
- **Care pages** (`/care/<slug>`, one per exam or surgery): the hero's letter field with that treatment's own chart symbols, the steps in order on a line that fills as you scroll, who it suits and who it does not, aftercare, questions and other care.

## Stack

- **Next.js 16** (App Router, TypeScript), statically prerendered
- **Tailwind CSS 4** for the base layer, CSS Modules for components
- **GSAP** (ScrollTrigger, SplitText) for animation, **Lenis** for smooth scroll
- **WebGL2** with no 3D library for the hero letters, the frame wall and the cursor light; **Canvas 2D** for the placeholder pictures, the letter trails and the glyph atlas
- **Google Fonts** via `next/font`: Archivo (display, wide width axis), IBM Plex Mono (text and labels)

## Run

```bash
npm install
npm run dev
```

```bash
npm run build && npm start
```

```bash
npm run lint
```

## Make it a client's site

| What | Where |
| --- | --- |
| All copy, numbers, links, contact details, hours, services, collections, image slots | `src/content/site.ts` |
| Hero glass words and subtitle | `site.hero.words`, `site.hero.lines` |
| Hero symbols (which optotypes and letters, how long each holds) | `site.hero.symbols`, `site.hero.interval` |
| The phrase the story lifts out, and the word that stays | `site.story.phrase` (must start the first hero line), `site.story.word` |
| Services and their panels | `site.services.items` |
| Frames (wall cards and frame pages): maker, price, shape, finishes, size, fit, story | `site.frames.items = [frame({ … })]` |
| Lens options and labels on every frame page | `site.framePage` |
| Exams and surgeries (care pages): facts, steps, suitability, aftercare, questions | `site.care.items` |
| Manifesto phrases | `site.manifesto.phrases` |
| Colours (grounds, glow, accent, placeholder backdrops and frame finishes) | `:root` in `src/app/globals.css` |
| Fonts | `src/app/layout.tsx` |
| Effect numbers (falloff, push, timings) | the constant block at the top of each effect file (see below) |

### Re-theme

Change the one `:root` block at the top of `globals.css`:

```css
--night: #0c1226;   /* hero, story and frame wall */
--paper: #eef0ea;   /* light sections */
--ink: #141a33;     /* text on paper, the footer eyes */
--glow: #9fdcff;    /* the glowing letters, the story word, text on night */
--cobalt: #2d4bff;  /* accent: footer band, hover tint, focus */
--light: #5d7dff;   /* cursor light */

--scene-*                  /* backdrops of the drawn pictures */
--acetate-* / --metal-*    /* frame finishes of the drawn pictures */
```

The canvases read these at runtime, so keep them as plain hex values.

### Image slots

Every picture is a `Media` slot. Two kinds:

```ts
{ type: "scene", kind: "frames", shape: "round", finish: "tortoise", backdrop: "sand", alt: "…" } // drawn in code
{ type: "image", src: "/frames/aster.jpg", alt: "Aster frames in tortoiseshell" }                  // real photo
```

Drawn kinds are `frames` (shapes `round`, `square`, `cateye`, `aviator`, `panto`; finishes `tortoise`, `black`, `crystal`, `honey`, `olive`, `rose`, `steel`, `gold`), `lens` and `phoropter`. Backdrops are `mist`, `sand`, `slate`, `sage`, `blush` and `paper`. `zoom` frames the subject closer.

Put photos in `public/`. Frame wall cards and frame page heroes are 16:10 (photos are cropped to cover), service cards are square, and panel side pictures are 3:4.

A frame's picture is drawn from its `shape`, first `finish` and `backdrop`. To use photos, give it one per finish: `photos: { tortoise: { type: "image", src: "/frames/aster-tortoise.jpg", alt: "…" } }`. The wall, the hero swatches and the gallery pick them up.

## Sections and effects

### Hero: the letter field

`src/components/sections/story/glyphField.ts` (numbers in `FIELD`)

1. Each symbol frame is drawn large on a hidden canvas, fitted to 95% of the width and at most 72% of the height. The tumbling E is a 5 × 5 unit Snellen E; the Landolt C is a ring with a one-unit gap.
2. A grid is walked over the drawing. Step X = 0.6 × letter size × 1.15, step Y = 1.1 × letter size × 1.15: **8.28 × 15.18 px** at 1440 wide with 12 px letters. Letter size scales with `clamp(width / 1440, 0.6, 1)` (× 1.25 on phones). Every grid point on ink becomes a particle, drawn as a tiny chart letter: E particles are `E`s, C particles are `C`s.
3. WebGL2 draws every particle twice, blended additively: a soft gaussian halo 3.6× the letter size, then the sharp letter from a glyph atlas. Thin symbols get up to 2.2× more gain so every frame glows about the same.
4. **Flag wave**: amplitude 32.35 px, speed 3.56, frequency 1.2286 (two sine waves vertically, one horizontally).
5. **Pointer push**: inside **314 px** (× scale), each letter is pushed straight away from the pointer by `(1 − d/314) × 91.8 px`, so the hole has a crisp rim where letters pile up. Letters near the pointer swell by at most 8%, capped at 1.09×, so neighbours 8.28 px apart never touch.
6. **Timing**: letters grow in over 1.6 s (each starts at a random delay, eased), the symbol changes every 3 s with a 0.5 s regrow, and everything shrinks away over the first 80% of the hero's exit.

### Hero: glass words

`GLASS` in `Story.tsx`. Each word is real text stacked ten times in 3D (each copy 0.016 em further back): the front copy carries a sheen and a lit rim, and the others are translucent night that dims the glow behind. They rest at ±8°, sway 15°, tilt up to 16° toward the pointer, and each letter twists up to 45° with vertical pointer position. Rotation eases 6% per frame, and on scroll the words drift 400 px apart. They clear from a 50 px blur in 0.52 s, the second word 0.12 s later.

### Story: phrase to word

`DESKTOP` / `PHONE` in `Story.tsx`. One pinned stage; progress is counted in screens:

| Phase | Screens | What happens |
| --- | --- | --- |
| Exit | 0 → 0.65 | The rest of the subtitle slides apart (±0.5 × width) and fades; the letter field fades. |
| Swap | 0.65 → 1.65 | Each letter cell grows from its mono width to its display width while the mono glyph drops 1.3 × size and the display glyph rolls in from above. Overlap 0.95, eased. |
| Scale | 1.65 → 3.4 | Font size grows exponentially to the size that fills 96% of the width, gliding to the centre. |
| Strip | 3.4 → 3.9 | Every letter outside the key word wipes out of its own cell, outer letters first. |
| Grow | 3.9 → 5.2 | The key word scales to `min(0.8 × width / its width, 0.85 × height / size)`. |
| Wander | 5.2 → 6.9 | Letters follow a Catmull-Rom curve through 5 random points (±9% width, ±32% height), each 0.05 s behind the last, tilting up to 7° with speed. 40 outlined ghosts trail 0.15 s behind; a new curve is picked whenever the word comes to rest. |

Phones use shorter phases (about 4.8 screens in all).

### What we do

`src/components/sections/services/`. Cards are blurred 14 px at 72% opacity; hover or keyboard focus clears them over 0.6 s, adds a cobalt colour wash and types the label (25 ms per letter). Cards are magnetic (`motion/Magnetic.tsx`: they follow 0.4 × the pointer's offset, 0.4 s power3.out, and spring back in 0.5 s). The panel is a dialog: it wipes open from the middle (0.7 s), the title rises letter by letter, Esc or `[X]` closes it, and focus returns to the card. `Snakes.tsx` draws four trails of chart letters at 1.8–3 px per frame, turning by a random walk and wrapping at the edges.

### The frame wall (rotating cards)

`src/components/sections/frames/helix.ts` (numbers in `HELIX`)

1. **Cards**: height `min(0.28 × screen height, 0.6 × width / 1.6)`, ratio 1.6, mesh 32 × 12.
2. **Strip**: card i sits at `(i − position) × step + x`, step = card width × 1.3.
3. **Helix**: the strip is turned by a lead angle of **53°** (42° on phones), then wrapped round a horizontal cylinder whose radius makes one card span **105°** (131° on phones).
4. **Life**: the radius ripples (17 px per 300 px of card height); scroll speed bends card edges and swells the radius 3%. Back faces show at 12% brightness.
5. **Scroll**: the section is `(1 + 11 × 0.7 + 0.15) × 100svh`, which is 0.7 screens per card. The position follows the scroll with a 0.3 per-frame ease.
6. **Hover**: the card under the pointer is found exactly by rendering card ids into a quarter-size framebuffer and reading one pixel. That card peels flat toward the camera, left edge first, over 0.6 s (up to 1.6× size). The others dim to 35%, and a 28 px band through its middle opens onto the marquee. Hover is off while the wall moves faster than 2 cards a second. A click opens the collection.
7. **Marquee**: the collection line scrolls at 61 px/s through a band at the screen's centre, hidden by cards in front. When the active collection changes, the old line rolls out and the new one rolls in (0.7 s).
8. The counter and 12-cell progress bar under it are DOM, and each cell fills in 11 steps.

The collections are also a real HTML list, read by screen readers and shown as a scroll-snap row without WebGL2 or with reduced motion.

### How we work (the many lines)

`src/components/sections/manifesto/Manifesto.tsx` (numbers in `LINES`)

- 12 rows (28 on phones) fill the screen between 80 px margins (50 on phones). On desktop each row starts one screen width further along one endless line of the two phrases, so no two rows line up. On phones each row holds one phrase, starting one letter later each time.
- Letters form runs. Each run starts at `row × 8.5 + random × 10` units, its block cursor (0.5 × 0.72 em) blinks for 6 units at 0.1 s, then one letter appears per unit. Random numbers are seeded (7), so the pattern is the same on every visit.
- The fold starts at `row × 3 + random × 12` units; each letter slides left into its neighbour over 5 units.
- The pinned stage spends 3 screens typing, 0.4 full, 4 folding and 0.1 empty. All of it is spans of real text.

### Visit: the eyes

`src/components/site/Eyes.tsx`. Four SVG frames of `{ ( ) ( ) }` (open, glance right, glance left, blink), stacked and swapped by a stepped CSS animation with no JavaScript. The loop is 4 s in 0.33 s slots: open, right, left, blink, open, blink, then open for 2 s. The paths are stroked, so they take `--ink` and scale with the band.

### Header, cursor and light

- `site/Header.tsx`: fixed top and bottom bars whose colour follows each section's `data-tone`. The centre label types the current section's `data-label` at 28 ms per letter, and the bottom bar shows opening hours and the live time in `site.timeZone`.
- `site/Cursor.tsx` (mouse and trackpad only): a drawn 22 px arrow that tilts −15° over links. Behind it, a light rendered at half resolution: a gaussian of radius 320 px at 14% strength that trails the pointer by 0.15 s and stops drawing once settled.
- `motion/SmoothScroll.tsx`: Lenis on GSAP's ticker, lerp 0.05 with a mouse and 0.09 on touch.

## Frame pages

`src/app/frames/[slug]/page.tsx`, components in `src/components/product/`. Each frame in `site.frames.items` is built at build time.

| Part | File | What it does |
| --- | --- | --- |
| Hero | `FrameHero.tsx` | Name (rising letter by letter through masks, 0.03 s apart), intro, price, material, size code and fit. The finish swatches redraw the picture, or swap to that finish's photo, with a 0.5 s fade. |
| Loupe | `Loupe.tsx` | A 96 px magnifying glass that shows the picture 2.2× larger. It follows the pointer with a 0.12 s lag and grows in over about 0.3 s. The rim darkens toward the edge like thick glass, with a lit edge and highlight at the upper left (the same light as the drawings), measuring ticks and a centre cross. On touch it appears while a finger is down, lifted 120 px above it. Works on drawings and photos. |
| Story | `FrameDetails.tsx` → `FrameStory` | The maker and a few paragraphs. |
| Size | `SizeDiagram.tsx` | The size code as printed in the arm (`47□22-145`), a table, and a drawing in the boxing system opticians use: each lens in its box, A = lens width, B = lens height, DBL = bridge, plus the arm at half scale. Drawn at 4.4 units per mm; the lines draw themselves (1.2 s, dimensions 0.6 s later) once 35% is on screen. |
| Lenses | `FrameDetails.tsx` → `LensOptions` | Lens types and prices from `site.framePage.lenses`. |
| Gallery | `FrameDetails.tsx` → `FrameGallery` | A close crop of the main finish, then the other finishes on other backdrops. |
| Related | `FrameDetails.tsx` → `RelatedFrames` | The frames in `related`, linked. |

## Care pages (exams and surgery)

`src/app/care/[slug]/page.tsx`, components in `src/components/care/`. Each item in `site.care.items` is built at build time; `kind` is `"exam"` (in store) or `"surgery"` (with partner surgeons).

| Part | File | What it does |
| --- | --- | --- |
| Hero | `CareHero.tsx` | The home page's letter field (same `GlyphField`, same push and glow numbers) with the item's own `symbols`, on the right half (the top on phones), shrinking away as the hero scrolls off. Name, intro and four key facts (`meta`) on the left. |
| Steps | `CareSteps.tsx` | The steps in order, each with a duration. A line on the left fills with scroll (from when the list's top reaches 70% of the screen to when its bottom reaches 40%), and each number turns cobalt as the line passes it. |
| Suitability | `CareDetails.tsx` → `CareFit` | Good for (+), not for (−) and aftercare (→), with a line saying suitability is decided at a consultation. |
| Questions | `CareDetails.tsx` → `CareFaq` | Native `<details>`, so keyboard and screen readers work without script. |
| Other care | `CareDetails.tsx` → `CareRelated` | The items in `related` as large links. |

The demo text on the surgery pages is general information written for a fictional clinic. A real client's clinicians must check and replace it.

## Phones, reduced motion and no WebGL

- **Phones**: shorter story phases, a 1.25× larger letter grid, helix arc 131° and lead 42°, stacked service cards, the manifesto in one-phrase rows, and the footer columns in two. Detail pages stack, with the picture or letter field first. The fixed hours bar is hidden (the footer has the hours). No horizontal scroll at 390 px.
- **Reduced motion**: no smooth scroll and no pinned scenes. The hero draws one still frame, the frame wall becomes a scroll-snap row of pictures, the manifesto shows fully typed, and the eyes stay open.
- **No WebGL2**: the hero keeps its glass words and subtitle, and the frame wall shows the same scroll-snap row.
- All text is real HTML. Canvases are `aria-hidden` or carry an `aria-label`, and draw only while their section is on screen.
- WebGL cleanup frees buffers, textures, framebuffers and programs but never loses the context, so React's development double mount redraws straight away.

## What a client supplies

- Photos: frame collections (16:10), the three services (square) and the panel side pictures (3:4)
- The real business name, two hero words, subtitle and story phrase
- Services: what is included, prices, durations and guarantees
- Frames: names, makers, materials, prices, real measurements (lens, bridge, arm, height, weight), finishes and a photo per finish
- Exams and surgeries: real prices, durations, steps, suitability and aftercare, checked by their clinicians, and the partner surgeons' details
- Address, phone, email, opening hours, time zone and social links
- Privacy and complaints-book pages
