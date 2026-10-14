# CARAPACE visual QA

Source visual truth: the three user-supplied print references:
- /var/folders/jd/j_yh1sj513z9pcfc_919rcmr0000gn/T/codex-clipboard-b1a408a7-895d-417e-9bf7-b3008bb6c040.png
- /var/folders/jd/j_yh1sj513z9pcfc_919rcmr0000gn/T/codex-clipboard-1b87bf5c-49a0-415e-8ee0-86e4111824f2.png
- /var/folders/jd/j_yh1sj513z9pcfc_919rcmr0000gn/T/codex-clipboard-e094f424-fbb7-4ed9-89f0-218f834c0774.png

These are composition references, not literal screens to clone. Crab-shell subjects, Japanese serif families, palette and lyric content are intentional adaptations approved in the implementation brief.

## Evidence and comparison

- Full book print proof: qa/atlas-verified.jpg (1265 × 3941 pixels); browser viewport 1265 × 720 CSS pixels, density 1.
- Same-input reference comparison: qa/reference-comparison.jpg. References and corresponding rendered page regions were normalized to 590 × 405 bounding regions without distorting their aspect ratios. Reference 2 is a single portrait page; adaptation covers a spread, so its full-width repetition is an intentional layout difference.
- Live book: qa/cover-live.jpg and qa/live-1.jpg through qa/live-14.jpg, 1280 × 720, density 1. These include every spread and the back cover.
- Focused post-fix evidence: qa/protection-final.png and qa/voltage-final.png. Additional full-resolution browser evidence is saved for the final preview and flat fallback.

## Comparison history and fixes

1. Initial proof: long translations approached the lower paper edge; lavender headlines disappeared against lavender shells; gallery title collided with the first vertical title; busy illustrations obscured small passages.
2. Fixes: moved long text into measured quiet ink areas, added restrained contrasting outlines to oversized print type, shifted the gallery vertical title below the horizontal opening, and restored complete passages separately from decorative fragments. Replaced disturbing interior imagery with intact shells and botanical screen-print artwork.
3. Applied all three reference compositions: P07–08 dark single-ink overprinting, P19–20 pale halftone/repeated type, P17–18 framed raster art/glyph matrix. Inspected the combined comparison board and all 28 rendered pages. Further proof exposed absent plant backgrounds on two spreads; restored normal plant linework and a faint clock-shell plate.
4. Post-fix proof: all key passages fit their readable areas; all 15 gallery titles are present without collision. Decorative type can cross the spine or crop, while the corresponding selected passages remain intact.

## Required surfaces

- Typography: Bodoni and Cormorant for English; Noto Serif JP, Kaisei Decol, Shippori Mincho and Zen Old Mincho for Japanese. Local font files load successfully. Vertical Japanese remains upright; long sound marks rotate. Intentional decorative cropping is restricted to display fragments.
- Layout rhythm: quiet opening and epilogue separate dense spreads; common spread coordinates preserve artwork across the spine. No universal page-rule template remains. Pure-book interface retained at the user's request; no extra controls or text/motion shortcuts.
- Colors: dark ochre, pale blue, acid green, lavender and dusty pink connect to the chapter sequence. Dense images have separate high-contrast reading areas.
- Image quality: four new generated assets are saved in public/assets and actually consumed. Source images inspected individually; no anatomical cutaway is used. Full-spread crops retain meaningful artwork without accidental blank gutters.
- Copy: 26 content pages; Japanese selections verified against source/lyrics.rtf; English translations made from Japanese. Chinese translations are not rendered. Inspiration attribution occurs only on P02. Original 15 song names retained, including MILABO.

## Validation

- Type check, 9 book/source/geometry tests, production build and 4 Sites packaging tests pass.
- All 13 spreads and cover/back boundaries traversed in the actual WebGL book.
- Rapid forward/reverse turns and short-drag cancellation verified in the browser.
- Console inspected: no runtime errors.
- Reduced/static artwork proof checked without adding interface controls. System reduced-motion preference remains respected.
- Final boundary reset and flat fallback checks recorded in qa/interaction-results.json.

Residual P3: very small repeated background text intentionally acts as print texture; key passages are separately readable. The production bundle retains Vite's non-blocking large-chunk warning.

final result: passed

## 2026-10-14 — album-designed chapter openings

Source visual truth:
- User before-state separator screenshot: `/var/folders/jd/j_yh1sj513z9pcfc_919rcmr0000gn/T/codex-clipboard-7c27b8b7-38df-42a1-98cf-9228adc70bd0.png` (2120 × 1472).
- User before-state P29–30 screenshot: `/var/folders/jd/j_yh1sj513z9pcfc_919rcmr0000gn/T/codex-clipboard-1019683d-4863-46c1-9834-62468b12b3c7.png` (3024 × 1898).
- Approved change: add recognizable album-specific imagery on all five separators and CRT/pixel-print vocabulary on P29–30, preserving the existing text and hierarchy. These screenshots establish the existing composition, not a requirement to reproduce the empty paper unchanged.
- New visual targets: `public/assets/separator-01.png` through `separator-05.png`, and `public/assets/pixel-opening.png`; generation briefs and source paths are in `docs/chapter-opening-assets.md`.

### Same-input comparison

`docs/separator-before-after.jpg` (1280 × 3383) contains all six before/current comparisons together. Both sides render from the same content model, colors and 1800 × 1240 spread canvas. The before-side uses the `74aa279` typography renderer with the current palette. Each panel is displayed at the same 604 × approximately 416 CSS pixels; density 1; no aspect distortion. This avoids treating the user screenshot's browser chrome, perspective or unknown device density as design drift.

Actual book proof: `docs/desktop-opening-2.jpg`, `desktop-opening-6.jpg`, `desktop-opening-10.jpg`, `desktop-opening-14.jpg`, `desktop-opening-15.jpg`, and `desktop-opening-18.jpg`, all 1280 × 720 pixels at 1280 × 720 CSS viewport, density 1. They show the five separators and P29–30 in the real WebGL book. The user's visible in-app tab was also verified at its actual 579 × 785 panel size; no mobile-specific reproduction was added.

### Comparison history

1. [P2, fixed] Opaque rectangles behind cues cut cloud/pixel/root artwork into stiff panels. The rectangle knockout was replaced by narrow paper-colored glyph knockouts. Re-captured combined proof confirms continuous artwork around the cues.
2. [P2, fixed] The third chapter's long roots crossed the English cue after removing the rectangle. The complete upper-right root fragment now fits above the cue; the lower-left fragment is separately placed without a severed chain at the spine. Focused proof: `docs/desktop-opening-10.jpg`; the corresponding before/current row in `docs/separator-before-after.jpg` confirms the unchanged cue position, line breaks and quiet reading field.
3. Final combined comparison and all six real-book captures reviewed after these fixes. No actionable P0/P1/P2 findings remain.

### Required fidelity surfaces

- Typography: original Japanese serif families, title line breaks, English cue/body families and sizes remain. P29–30's coarse rim is generated from its actual display fonts; crisp original lettering remains in front. All chapter numbers remain available in the header; translucent large numerals are decorative and may recede beneath imagery.
- Layout: existing title/cue positions, nested reading margins, page order and book scale stay intact. Added images inhabit surrounding paper. Third-chapter imagery was rearranged to preserve clear cue space.
- Colors/tokens: chapter palettes remain centralized; decoration uses each album family with bounded opacity. Body ink/paper contrast checks still pass at 4.5:1 or above.
- Images: distinct transparent raster assets supply lunar engraving, mountain/cloud forms, roots, pixel currents and paired hinges. No main illustration is repeated on its separator. No image was added to the prose reading spreads. Transparency and actual page compositing were checked; hidden RGB in zero-alpha pixels is not treated as printed glow.
- Copy: complete selected text, chapter titles, cues, prose and sequence pass model preservation tests. P29–30 has opaque quiet areas for its complete Japanese/English passage. No new site copy or UI controls were introduced.

### Validation and handoff

- All 46 pages rendered: zero errors, zero invalid reading regions. Current prologue/epilogue pixel comparison: four unchanged originals, zero differences. The separately authorized closing-collage changes in AGENTS.md are outside this comparison.
- Five separators and P29–30 inspected as normalized print comparisons and in the actual desktop WebGL book. Arrow-key forward/reverse navigation passed during capture; prior drag/edge-turn behavior was not modified. Browser console errors: none.
- Type checking, 16 book tests, 4 Sites tests, and production build passed after the final visual fix. Existing Three.js bundle advisory remains.
- Preview remains running locally and the visible book is left at the first chapter separator.

final result: passed

## Scoped monochrome editorial revision — 2026-10-14

Source visual: user-supplied editorial poster montage `/var/folders/jd/j_yh1sj513z9pcfc_919rcmr0000gn/T/codex-clipboard-7feeed94-5c6a-47e6-b156-8fb9f9480452.png` (1076×1514), with the user's approved implementation plan. The reference supplies editorial hierarchy and alignment, rather than literal poster content. User screenshots 2 and 3 establish the retained passages and shell artwork.

Full-view comparison evidence: `docs/monochrome-editorial-comparison.jpg` places the source alongside both rendered WebGL spreads. Source and captures are proportionally downscaled for comparison without stretching. Implementation screenshots use 1 image pixel per CSS pixel at 1440×900 and 1920×1080: `docs/monochrome-prologue-1440.png`, `docs/monochrome-prologue-1920.png`, `docs/monochrome-companionship-1440.png`, `docs/monochrome-companionship-1920.png`. Flat print evidence: `docs/monochrome-prologue-print.png` and `docs/monochrome-companionship-print.png` at 1440×900. All captures show the settled spreads; the live book retains its paper shader, grain and curved pages.

Findings: no actionable P0/P1/P2 issues in the scoped four pages. Focused crops were unnecessary because the full-size captures expose the complete titles, body paragraphs and shell image clearly.

- Typography: existing Bodoni, Cormorant and Japanese serif faces retained. Complete body passages use 40px with 1.45 leading; the prologue's larger Japanese passage retains its display role. Upright 味方 replaces scattered rotated glyphs. No passage is clipped, rotated or overprinted.
- Layout: title/body hierarchy, staggered margins and independent reading fields follow the approved plan. Full paragraphs stay clear of the spine and outer trim; translation starts align across the accompaniment spread. Page numbers and sequence remain.
- Palette: only original IDs 1, 2, 9 and 10 (current P01–02/P17–18) receive warm off-white paper and near-black ink. Shared chapter palettes remain intact.
- Assets: the existing 1536×1024 shell raster is separated into monochrome ink and placed at its original aspect ratio. No new or repeated illustration is introduced on P17–18.
- Content: complete Japanese excerpts, English translations and introduction are unchanged; all 46 pages remain available.

Comparison history: the initial rendered implementation passed without visual repairs. The preservation checks were updated to recognize the explicitly authorized prologue recoloring; content/order checks remain in force. The print-review baseline comparison now checks the unchanged epilogue instead of counting the intentionally redesigned prologue as unexpected drift.

Validation: type check and production build passed; 16/16 book tests and 4/4 Sites tests passed. All 46 pages rendered with zero paint failures; existing editorial reading-region checks and epilogue pixel comparisons show zero invalid regions/differences. These region checks cover the inserted editorial pages; the four revised original pages were inspected visually in flat print and WebGL views. Browser console errors: none. Arrow-key forward/reverse and outer-edge clicking were verified by visible spread changes. Dragging near the spine advanced the book, including the existing continuous-turn behavior. No interaction code was changed. Browser viewport override reset; preview remains open at the prologue.

final result: passed

## Paper Mono colored accompaniment — 2026-10-14

Source: https://paper.design/mono and the user's supplied blue/ochre repeated-type screenshot (`/var/folders/jd/j_yh1sj513z9pcfc_919rcmr0000gn/T/codex-clipboard-efe383f1-21f6-4e9d-9047-77e930d9705b.png`, 1139×1536). Public compiled script inspection identifies PNG sources and `typography:"frozen"` in the magazine registry; no editable layout code for this print is exposed. The reference is therefore adapted as print art direction in the existing canvas renderer, not copied as HTML text layout.

Comparison evidence: `docs/companion-halftone-comparison.jpg` places the source and the current WebGL spread in the same image, downscaled proportionally without stretching. Original captures: `docs/companion-halftone-print.png` (1440×900 flat print), `docs/companion-halftone-1440.png` and `docs/companion-halftone-1920.png` (1440×900 and 1920×1080 CSS viewports, image density 1). State: settled P17–18. Native panel screenshots cropped a viewport override; the direct browser screenshot API and DOM canvas bounds confirmed the full 1920×1080 view, which is the saved evidence. Full-size captures expose the body and overprint detail, so further crops were unnecessary.

Findings: no actionable P0/P1/P2 issues. Intentional adaptations: the user's own wording replaces reference demonstration copy; Japanese uses Shippori while the repeated English display uses bold Paper Mono; a newly generated pale botanical halftone raster replaces the reference's imagery. Display words contain screened ink and pale clipped passage fragments. Complete Japanese and English passages retain independent opaque reading regions, 40px/38px body sizes and 1.45 leading. Neither complete passage crosses the spine or overlaps the large display type. Ivory, blue and pale ochre restore color to P17–18 only; P01–02 retains the previously approved monochrome layout.

Typography, margins/rhythm, color/contrast, raster image fidelity and content completeness were visually checked in flat print and WebGL views. Comparison history: initial print and final WebGL checks passed without visual repair. Cached decorative text plates avoid rebuilding the screen pattern during repeated page paints. No book interaction code changed. Forward arrow navigation through nine spreads passed; browser console errors were empty. Type check, 16 book tests, build and 4 Sites tests passed. Preview left open on P17–18; viewport override reset.

final result: passed


## P37–38 official-jacket editorial revision — 2026-10-14

This section is the latest scoped QA result; earlier entries document earlier editions.

- Source visual truth: `/var/folders/jd/j_yh1sj513z9pcfc_919rcmr0000gn/T/codex-clipboard-65f1982a-1a56-4eb0-ad3f-4d2bd5fac79f.png` (1596×1136). Target before revision: the supplied P37–38 screenshot.
- Official image: https://zutomayo.net/release/16/ ; standard-edition jacket downloaded through the in-app browser pageAssets capability to `public/assets/gusare-jacket.jpg` (680×680). Original colors retained.
- Implementation: `docs/gusare-editorial-print.jpg` (1280×871 full-page capture) and `docs/gusare-editorial-live.jpg` (1280×720 browser capture). Browser CSS viewport 1280×720, screenshots at 1× density. Printed canvases are 900×1240 per page.
- Full-view comparison: `docs/gusare-editorial-comparison.jpg` places the reference and the rendered spread together, preserving both aspect ratios. Implementation content was cropped from the review screenshot at (110,87)–(1170,817). This is a style adaptation to a two-page book, not a literal poster clone: no reference copy or utility-pole image was imported.
- Visible comparison: white paper and deep-blue serif type; asymmetric quiet left page; 3×3 image fragments plus a larger complementary crop; large continuous original-color jacket divided by staggered white gutters on the right. Television, refrigerator and chains remain recognizable. Two horizontal English display words replace the four oversized repetitions.
- Focused reading inspection: both complete passages are visible on the full-page print screenshot and the actual book screenshot. Japanese is printed at 40px with 58px line spacing, English at 40px with 58px line spacing. Each passage fits in two lines, stays clear of the spine and imagery, and retains an opaque paper region. The complete upright title and both page numbers are visible.
- Browser review report: all 46 pages painted, zero paint errors, zero invalid inserted reading regions, zero differences in the existing epilogue baseline comparison. The original-page painter is outside that report's reading-region instrumentation, so P37–38 readability was also checked directly on both captures.
- Primary interactions: ArrowRight navigated from the cover through spread 19; dragging from the right printed page near the spine (690,390) to (340,390) advanced 19→20; ArrowLeft returned 20→19; outer-edge click at (1010,380) advanced 19→20. ArrowLeft then inspected spread 18 (P35–36), and ArrowRight returned to P37–38. No browser console errors or warnings in either review or book tab.
- Validation: `npm run check`, `npm run build`, `npm run test:book` (16/16), `npm run test:sites` (4/4) passed. Sites packaging files were emitted. Vite's existing large-bundle advisory remains; no runtime error.
- Comparison history: first rendered comparison found no actionable P0/P1/P2 issue; no post-comparison visual changes were needed. Adjacent spreads retain their distinct artwork and reading composition.
- Findings: no actionable visual or interaction defects within this revision. The source jacket is 680×680 and remains the official unaltered file; no higher-resolution substitute was used.

final result: passed


## P37–38 typography and placement refinement — 2026-10-14

Latest scoped QA, superseding the preceding two-word arrangement.

- Source: the same supplied editorial poster, 1596×1136. Original source font files are unavailable: the implementation uses existing Noto Serif JP (400) and Cormorant (400) to match the thin Mincho / light serif anatomy, without display outlines. Exact font identity is not claimed.
- Rendered proof: `docs/gusare-editorial-type-print.jpg` (1280×900 full-page review), `docs/gusare-editorial-type-spread.jpg` (1060×730 content crop), and `docs/gusare-editorial-type-live.jpg` (1280×720 actual book). Browser desktop review requested 1280×900; the actual native book capture is 1280×720. Density 1×.
- Combined comparison: `docs/gusare-editorial-type-comparison.jpg`; source and print screenshot share one input, with aspect ratios preserved. The implementation crop is (110,87)–(1170,817). Reference layout now directly informs the top horizontal line, two narrow Japanese columns, left whitespace, 3×3 small image fragments, upper-right main image, middle inset and paired lower image panels.
- Typeface/placement correction: removed the earlier 100px Kaisei title and Bodoni alone / together. Japanese now uses thin Mincho with 40px upright complete vertical reading columns; complete English is a 38px serif block with 1.45 leading in the left white margin. White horizontal English and vertical Japanese decorative repetitions overprint the image field; larger upright title fragments occupy its lower-left corner. Both complete languages remain readable independently of decorative repetitions.
- Focused proof: the full-size print capture and actual book screenshot show all complete reading text, full title in the inset, both page numbers, clear spine margins for complete copy and no collision in the white reading area. Large English decorative repetitions can disappear against the white image gutters; their complete text is available in the opaque left reading area.
- Iteration: prior arrangement did not match the user's requested type anatomy or poster placement; replaced it with the current arrangement. A first refined capture lacked a full-width bilingual top rhythm; added the English top line, then captured and compared again. No actionable P0/P1/P2 defects remain. Content length differs from the reference, so its sample copy and artificially long vertical passages were not reproduced.
- Validation: type check and build passed after the final top-line edit. All 16 book tests and 4 Sites tests passed during this refinement before that decorative-only edit. Review shows 0 paint errors across 46 pages; browser error logs empty. Actual book ArrowRight navigation reaches spread 19; no interaction code changed.

final result: passed
