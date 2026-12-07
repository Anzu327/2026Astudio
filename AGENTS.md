# Prototype Instructions

## Scoped monochrome editorial revision

- P01–02 and P17–18 (ON YOUR SIDE) use warm off-white paper and near-black ink, informed by the supplied asymmetric editorial poster references. This supersedes palette/composition preservation for these four pages only.
- Retain the existing prologue shell illustration as a monochrome print; no added imagery on P17–18. Preserve every complete Japanese passage and English translation, existing fonts, page order and book interaction.
- Use strong display/body hierarchy, staggered alignment and quiet space. Replace rotated scattered glyphs with upright type. Complete body text stays unrotated, uncropped and outside the spine, at 36–40px with approximately 1.45 leading on the 900×1240 canvas.

## Paper Mono colored accompaniment revision

- P17–18 now supersedes its monochrome revision: follow the supplied Paper Mono blue/ochre halftone page, with pale ivory paper, blue repeated display words, pale gold botanical raster background and fine text overprinting clipped inside display letters. P01–02 remains monochrome.
- Use the book's own 味方 / on your side wording; never copy the reference's ohno / paper mono demonstration text or code. The public reference implementation uses frozen PNG page typography, so adapt its visual printing logic to this book's canvas instead of claiming to reuse editable reference layout code.
- Complete Japanese and English passages remain independently readable in opaque, high-contrast quiet regions; experimental type is decorative. The supplied reference authorizes bold Paper Mono display type for this spread. Preserve page order and all book interactions.

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

Build app UI in `src/`. Keep `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` intact so the same local prototype can be handed to Sites. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.

## Durable CARAPACE decisions

- Desktop edition only; do not spend effort on mobile reproduction.
- Narrative copy uses Japanese lyrics supplied in lyrics.rtf and English translations made directly from Japanese. Controls and introduction remain English; retain the five selected Japanese chapter titles. Do not add Chinese copy to the site.
- Mention ZUTOMAYO only in the opening introduction; do not label body copy as lyrics or songs.
- Flat hand-drawn screen-print illustrations, restrained grain and a continuous carapace silhouette. Bold multicolor page, text, and illustration palettes are allowed; avoid realistic shell rendering.
- Recreate the Paper Mono book material and motion: grain, ink sheen, show-through, curved pages and overlapping turns. Prevent all blank pile layers from occluding printed pages.
- Use a dark background with only the reference-style cursor character field and subtle grid. Characters should decay promptly, approximately matching 0.96 per 60 Hz frame; do not retain sluggish trails or add other background decoration.

- Allow dragging from anywhere on a printed page, including near the spine. Keep click-to-turn and held automatic turns on the outer edge to avoid accidental turns when interacting with page content.

- 26 interior pages: preserve 24 narrative pages and add P25–26 as a collage of all 15 supplied song titles, mixing upright Japanese vertical type, horizontal type, sizes and font families.
- Strong artistic impact must express the chapter themes through crowded repetition, protective overlap, downward roots, inner current and quiet companionship. Use varied Japanese serif faces (Noto Serif JP, Kaisei Decol, Shippori Mincho, Zen Old Mincho); sans-serif is a limited contrast.

- Remove the bottom reader toolbar entirely so it cannot cover turning pages; retain page dragging, outer-edge turns, and arrow-key navigation.
- Carapace interiors must feel normal and gentle: flat screen-print shells, seaweed, botanical roots and abstract textures. No organs, anatomical cutaways, fleshy tissue or disturbing membranes. Additional raster assets must carry the theme; typography alone is insufficient.
- Remove the top masthead and its controls as well. Keep the experience focused on the book, with a modestly larger book (approximately 6%).
- Apply all three supplied print references: dark single-ink image/type overprinting (P07–08), pale halftone backgrounds with repeated display words (P19–20), and framed printed imagery opposite an alternating glyph matrix (P17–18). Adapt subject matter to chapter lyrics; never include the reference's demonstration copy or code.
- Keep every key selected passage available intact with high contrast, independently of cropped or overprinted decorative type. Inspect every page and image after changes.
- Do not reuse the same illustration across consecutive spreads. Remove the image or choose a distinct thematic asset; recoloring, rotating or cropping the same source does not resolve repetition. Alternate illustrated spreads with quieter typography where appropriate.
- For the current repetition cleanup, only remove consecutive duplicate illustrations; do not substitute other images. Keep one illustrated spread from each repeated run, with P17–18 retaining its framed image reference.
- Default interface is the book alone: no masthead, footer navigation, text-reading mode, or extra motion/text keyboard shortcuts. Keep existing page dragging and arrow-key turning. Readability must be achieved on the printed pages themselves.

## Additive edition after v1.0

- The restored 26-page design is committed and tagged as v1.0. Preserve all 26 original page designs, typography, colors, illustrations, selected text, and visual treatments. Original pages may only receive new sequential page numbers.
- Expand additively to 46 interior pages: P01–02 prologue; five eight-page chapters at P03–42; P43–44 epilogue; P45–46 the original 15-title collage. Each chapter is a new separator spread, its original opening artwork, a new reading spread, and its original response spread.
- Original first-person English reflections are an approved exception to the excerpt-only narrative rule. Write 100–140 words per chapter in 2–3 paragraphs; distinguish originals, Japanese excerpts, and direct English translations in the content model.
- Base reflections on the user-supplied Chinese ACAね MC transcript: apparent motion without progress; information overload; a protective boundary that enables meeting others; inward descent and quiet growth; mortality and self-sustaining inner thunder; remaining in the night to listen and accompany. Do not invent personal history, Japanese MC quotations, or a triumphant recovery ending.
- New reading spreads need designed editorial composition informed by Paper Mono: staggered starts, nested margins, vertical/horizontal relationships, and quiet paired blocks. Do not simply fill pages with prose, repeat one template, or shrink complete passages into footnotes.
- New chapter separators contain the complete selected Japanese title, chapter number, a short English cue, and substantial quiet space. They do not replace the existing chapter artwork.
- Complete new reading text must not cross the spine, be cropped, rotated, or overprinted. Use 34–40px body type on the 900×1240 print canvas with approximately 1.45 line spacing; reflow and edit original prose before reducing readability.
- Use existing raster assets only on their original pages. No substitute or repeated illustrations on inserted pages. Original print-reference spreads now occupy P13–14, P37–38, and P33–34 respectively.
- The additive 46-page decision supersedes the earlier 26-page total; existing book-only desktop UI and motion decisions still apply.


## Album-informed visual edition after v2.0

- The pre-visual-revision 46-page edition is saved in commit `74aa279`, message `v2.0`. No tag or push is requested.
- P03–42 may change paper, ink, accent colors and chapter illustrations to reflect each main song's first-release standard-edition album jacket. This explicitly supersedes the earlier original-color and original-illustration preservation rules for these chapter pages only. All text, typography, compositions, page order and book interaction stay intact. Covers, prologue, epilogue and title collage stay unchanged.
- Sources: 秒針を噛む → 正しい偽りからの起床; 上辺の私自身なんだよ → 沈香学; 奥底に眠るルーツ and ろんりねす → ぐされ; 低血ボルト → 朗らかな皮膚とて不服.
- Album elements must merge organically through shared contours, growth and material. Do not rigidly nest a literal album object inside an unchanged shell or paste symbols onto it. Shell silhouettes may be redesigned to support this fusion. Keep flat hand-drawn screen-print texture and gentle botanical subject matter.
- Five chapters need distinct illustrations, including distinct downward roots and quiet-companionship imagery for the two ぐされ chapters. Inserted reading and separator pages retain their quiet editorial composition without added illustrations.
- A few original response pages may carry sparse album-related background texture at low opacity, subordinate to the printed content. Complete selected passages retain opaque, high-contrast reading regions.
- Album vocabulary must also be visible on typography-led artwork where relevant. P29–30 needs recognizable CRT/pixel-print elements, not only purple/green colors: fuse stepped print rims with the existing display letterforms and add sparse distinct scanline/current artwork. Preserve the original fonts and complete selected passages; never repeat the P33–34 illustration here.
- Each chapter separator (P03–04, P11–12, P19–20, P27–28, P35–36) now needs its own album-informed raster decoration, beyond recoloring. Keep complete Japanese titles, chapter numbers, cues, fonts and substantial quiet space. This supersedes the earlier no-illustration rule for separator pages; prose reading pages remain free of added imagery. Use distinct open lunar engraving, mountain/cloud contours, descending chain roots, pixel currents and horizontal paired hinge/ring imagery respectively. No repeated main-artwork assets or rigidly nested album objects.

## Dense closing collage revision

- P45–46 may be recomposed as a dense song-title collage, superseding the earlier preservation rule for this spread only. Retain all 15 supplied ZUTOMAYO song titles and add verified official titles (currently 42 total), each appearing exactly once across the entire closing spread, and tightly interlock upright vertical and horizontal type at varied scales and serif faces. Avoid large internal gaps; retain book-only interaction.

- Closing collage P45–46 has no printed page numbers. Fill the former bottom numbering margin with type, retaining only a narrow trim-safe edge. Use neutral warm off-white paper and closely related charcoal ink tones instead of lime paper and contrasting green/purple/pink type. This explicitly supersedes palette preservation for these two pages only.

- Use the earlier compact single-line horizontal / upright vertical collage as the closing layout reference, with smaller type and modestly more breathing room. Do not fill the spread by enlarging or wrapping only 15 titles. Expanded titles are sourced from official album track lists; alternate recordings do not count as unique songs.

## P37–38 official-jacket editorial revision

- P37–38 (original P19–20, ろんりねす) now uses warm white paper, deep blue type and original-color crops of the official ぐされ standard-edition jacket. This scoped revision supersedes earlier composition and illustration preservation for these two pages only.
- Follow the supplied blue/white editorial poster: asymmetric quiet space, small image crop matrix, large continuous jacket image divided by white gutters, upright vertical Japanese title and two horizontal alone / together words. Do not copy the reference poster's text or imagery.
- Preserve complete Japanese and English passages, existing fonts, page numbers and book interactions. Complete passages remain on separate opaque quiet regions at 38–40px with approximately 1.45 leading. Other pages stay unchanged.
- Source: https://zutomayo.net/release/16/ ; standard-edition image https://zutomayo.net/upload/DISCOGRAPHY/16/5fa3f3c654836.jpeg ; local asset public/assets/gusare-jacket.jpg (680×680).

- P37–38 typography refinement: closely follow the supplied poster's actual type anatomy and placements, not only its grid. Use thin unoutlined Mincho Japanese and light book-serif English, a top Japanese horizontal headline, narrow blue vertical Japanese columns in the left white margin, small complete English reading copy below, white vertical/horizontal text over the right image field, and large upright Japanese display fragments below. This supersedes the earlier large isolated vertical title / two standalone English-word arrangement for this spread only. Preserve the original complete text in opaque quiet regions; image-overprinted repeats are decorative.


## Hong Kong portrait-poster cover revision

- Cover and back cover now follow the 1080×1350 ZUTOMAYO 2026 Hong Kong ZOMBIE CRAB LABO portrait poster: https://cdn.art-mate.net/uploads/artmate/202512/20251217_152254_Y4QdvQVBnG_p.jpg . Saved reference: docs/references/zutomayo-hk-2026-portrait.jpg. This supersedes cover/back preservation only; all 46 interior pages stay unchanged.
- Use the original poster as the image-edit source, retaining its misty photographic forest, mint-to-dark-green field, fine grid, grain, lavender broken ring and bone-white ornamental type/ribbons. Replace the central cemetery imagery with a protective carapace organically fused with seaweed, descending roots and inner water currents. No zombie hands, tombstones, organs or flesh.
- Keep the 900×1240 canvas. The full single-line CARAPACE title, AN ATLAS OF INNER WORLDS subtitle, An Interactive Art Book and VOL. 01 / OPEN TO FEEL remain live Canvas typography. Remove original event wording, dates, ticket prices and sponsor logos.
- Back cover uses a quiet forest field with a partial rim/root composition entering from the edge, without repeating the central shell, and THE NIGHT CONTINUES / CARAPACE typography. Preserve book-only desktop UI and every existing turn interaction.

- Cover refinement: move the title and visual composition down to reduce top-heavy balance. Live cover/back typography needs a mildly softened, distressed ink impression rather than crisp digital type. Central cover illustration must match the earlier flat hand-drawn screen-print shell/plant assets: continuous gentle silhouette, solid ink fields, hatching and halftone; no realistic fragmented, porous, cavernous or disturbing shell texture.

- Remove all remaining large HONG KONG ornamental letterforms from the cover artwork, including the upper left/right stretched ivory glyphs. Preserve the ring and nonverbal ribbons; fill their footprints with matching forest and fog.

## Front cover embossing

- Match the supplied embossed red print reference in material, not palette or layout: the existing front-cover type should feel pressed up from the same paper, with continuous surface color and texture over the letter faces, rounded slopes, directional highlights and a close contact shadow. Use the glyph relief to shape the light; avoid opaque ink faces, duplicated offsets and graphic outlines. Keep the cover art, type anatomy and placement. Apply only to the front cover; the back cover and interiors retain their current treatment.

## Interior paper finish

- Use Paper Mono as the material reference for all printed interior leaves. Keep visible fine fibers in the open paper, a restrained satin response in the ink, and faint reverse-side print. The texture and lighting follow the sheet through turns. Judge ink against each page's stock color so dark or colored stock stays matte. Keep the cover finishes, artwork, type and page interactions.

## Prologue name interaction

- On P02, hovering ZUTOMAYO disperses its printed ink into particles and reforms the complete Japanese name ずっと真夜中でいいのに。. Leaving reverses the morph. Keep the surrounding introduction and page layout intact; use the existing page surface so the effect follows book geometry. Reduced-motion mode changes the name directly.

## Whole-book native paper space after v2.1

- The complete pre-revision working tree is saved as commit `fd7f1ec`, message `v2.1`; no tag or push is requested.
- Across the whole book, replace ad hoc solid readability panels with native paper space established before painting decoration. Reposition or reduce decoration to respect complete passages; retain intentional compositional color fields.
- A is the main principle: continuous paper, clear margins and artwork composed around the text. B is permitted only as sparse support on dense repetition spreads (P09–10 and P25–26): reduce decorative ink line by line toward reading space, without blurring, masking or fading complete reading copy.
- Preserve complete copy, typefaces, palettes, page order and book-only interaction. Never shrink, crop or rotate body copy to solve overlap; reflow or move it upward. Added reading spreads retain their existing quiet compositions.

## Large-spread scale correction

- Readability must not reduce large artwork into small isolated decorations. Restore the v2.1 separator raster scale, cross-spine continuity, main artwork placements and Paper Mono repeated display sizes. Do not derive the overall artwork height from the body text's starting position.
- Keep the no-solid-body-panel decision. Reserve paper by moving individual conflicting elements; local decorative raster ink withdrawal is allowed where full-scale imagery crosses complete reading copy. Reading copy stays opaque and unblurred.
- P33–34 keeps space for both complete passages; retain its close, large artwork crop inside the frame rather than fitting the whole illustration into a small thumbnail.

## Large chapter identification

- Remove repeated small CHAPTER headings, separator footer motifs such as STILL / MOVING, WITHIN THE PAGE / WITHIN MYSELF reading-page labels, and their header rules. Keep printed page numbers and every complete passage.
- Mark each new chapter once on the left separator page with a large sequential number and the existing English chapter name. Use distinct Bodoni, Cormorant and Paper display typography appropriate to the chapter; no new narrative copy. This supersedes font-preservation rules for chapter identification only.
- Keep Japanese chapter titles, large raster spread scale and original reading-page compositions. Do not shrink illustrations to accommodate the new heading.

## Natural illustration edges

- Unframed chapter-separator illustrations must not be clipped to a page-interior rectangular band or erased around headings/cues. Preserve complete contours or let them bleed naturally past the physical page edge, retaining the large composition. Move the chapter-two English cue into the lower quiet region rather than interrupting its mountain/cloud contour.
- Include the complete branch tips when cropping chapter-three separator fragments. Main-artwork reading-space ink withdrawal uses a broad, gradual transition rather than a narrow disappearing rim; reading type stays opaque and sharp.
- Keep the intentional P33–34 print frame and P37–38 jacket crop grid. Their explicit compositional boundaries are distinct from accidental invisible clipping.

## Viewport fit and cursor letters

- Prioritize a large resting book: target approximately 85–88% of the available viewport height (at least 80% on landscape desktop screens), with proportional scaling limited by the full spread's width when necessary. Do not shrink the resting book to fit the most extreme perspective page-turn envelope; transient curled edges may extend beyond the viewport. Use the same scale for covers and interiors, keep scale stable through turns, update on resize, and do not add manual zoom controls or a fixed minimum viewport height. Static fallback uses proportional margins.
- Cursor background uses stable staggered lowercase `zutomayo` letters at high ink intensity; retain the existing grid, colors, lower-intensity dashes/dots and approximately 0.96 decay per 60 Hz frame.

- Background cursor letters, dashes and dots use ZUTOMAYO-inspired lavender purple (`#B9A2CF`) instead of blue; retain the existing grid color, intensity and decay.

## Paper Mono fluid background

- Recreate the actual https://paper.design/mono book-background dynamics, replacing the old stationary stamp/fade approximation. Use its WebGL velocity/pressure/advection simulation, 12×24px ASCII cells, brightness-ranked characters, 37px brush, 26.5 swirl, .732 ink input, .964 ink decay, .985 velocity decay, 30 pressure iterations and fixed 60Hz steps.
- Retain lavender purple `#B9A2CF`, dark background, subtle grid and `zutomayo` character vocabulary (with source asterisk/dash/dot levels). Brightness-driven glyph selection supersedes earlier stable staggered lettering. Include both source automatic flow paths with input-based suppression/recovery. Preserve book UI and turn interactions.

- Background characters use the original variable Paper Mono font at genuine weight 100; avoid the heavier static book font. This adjustment applies only to the ambient background.

- Background character refinement: use 0.88 font scale (approximately 17.4px in the existing 12×24px cells) and 0.65 opacity on the character layer only; preserve grid opacity and fluid dynamics.


## Merged chapter edition — 36 interior pages

- Supersedes the 46-page structure and independent separator requirements: each chapter is six pages (merged opening, reading, response). Openings occupy P03–04, P09–10, P15–16, P21–22 and P27–28; epilogue P33–34; unnumbered collage P35–36.
- Keep the former main-artwork layouts. Chapter one replaces its shell backdrop with the former separator's lunar/star-orbit artwork. Chapters two through four retain their main mountain-shell, dense descending roots, and stepped pixel typography respectively; remove their independent separator decorations.
- Chapter five retains the blue/white official-jacket crop grid and typography; integrate one paired-hinge crop from its former separator into a small matrix cell, without a second large illustration.
- Identify each chapter once on its opening left page with its number and English name. Keep the complete Japanese title in the display composition. Transfer separator cues to reading-page paper space; retain chapter five's extra English excerpt and Japanese walk line there intact.
- Preserve every original page's content and order, originalId, full passages, book interactions, covers, prologue, response layouts, epilogue and closing collage. Only necessary numbering changes apply outside merged openings and cue-bearing reading pages. Keep native paper space, full-scale main illustrations, and sharp complete reading copy.


## Epilogue translation

- P33 also prints the existing direct English translation of its Japanese passage beneath the Japanese: “If we are going to be bound to the past, / why not cherish it tenderly?” Keep the quiet paper, shell illustration and P34 layout intact.

## Narrative continuity revision after v1.3

- The complete pre-revision working tree is saved as commit `aefd1349f6536dea8b15a3feaad05ad34009eaa9`, message `v1.3`; no tag or push.
- Keep 36 interior pages. P02 now separates a qualified paraphrase of the MC themes retained in this document from the author's shell response. The repository has no verbatim MC transcript: do not fabricate a quotation. P01 remains unchanged. Retain the name-particle morph and reserve width for the complete Japanese name.
- First through fourth reading spreads replace redundant opening excerpts with 100–140-word, 2–3-paragraph original English responses distributed across the spread. Keep unique translations, especially “It is not that I am running away.” Fifth chapter retains supplementary complete passages and the walk line. Complete selected Japanese passages and direct English translations remain available at least once.
- Reading questions progress from apparent motion, to a boundary enabling meeting, to inward settling, to quiet unseen life, to recognising other lives' impressions. No invented personal history or triumphant recovery ending. Added reading text remains 36–40px, approximately 1.45 leading, sharp and horizontal; preserve chapter-specific editorial spacing.
- The same friendly shell is identified across chapter art through partial scalloped contours, forked ink and hatching: orbit, protective rim, descending roots, pixel current, then botanical/fossil contact. New raster fragments must not replace full-scale main artwork or add illustrations to reading pages.
- P27–28 retains its official-jacket grid and hinge cell, with a small shell-contact print. P31–32 now carries sparse recognisable botanical pressure impressions, a tiny spiral and paired contact traces. Preserve large typography and all complete text in native paper space.
- P25–26 reveals its inner ink once after all page-turn layers settle: quiet to 0.5s, reveal 0.5–0.9s, hold to 1.4s, settle to a legible print at 2.6s. It does not loop, restart on hover/resize, or animate complete reading text. Re-entering the spread may repeat it; reduced motion/static fallback shows the final print directly.

## Recognisable album opening plates — chapters 2–4

- Scope is P09–10, P15–16 and P21–22 only. Strengthen first-release standard-jacket recognition through hand-drawn screen-print reconstruction: 沈香学's spiral-wrapped pointed mountain, floating basin and long horizontal clouds; ぐされ's chain-wrapped refrigerator topped with CRT, transitioning into descending roots; 朗らかな皮膚とて不服's green convex CRT face, stepped cabinet and open botanical rear structure.
- Recognisable refrigerator and CRT silhouettes are explicitly allowed on these openings, superseding earlier avoidance of literal appliances there. Fuse contours with the friendly shell and plants; retain full-scale artwork and native paper reading space.
- Preserve all existing text, typefaces, sizes, placements, palettes, chapter/page numbering, the 36-page sequence and book interactions. Other spreads and shared response assets remain unchanged. Never reuse chapter five's jacket crop as chapter three artwork.
- Original official-jacket material may be added to these three openings when needed for recognition; hand-drawn reconstruction remains the primary approach. Source files and generation prompts are recorded in docs/album-opening-assets.md.
- Opening lower edges must remain substantial: keep the CRT base and descending artwork visible. Withdraw raster ink locally around complete passages, with a modest soft transition rather than fading away a large lower band; never fade complete reading type.
- Chapter-three opening must be calm and simple: smooth normal refrigerator/CRT contours, few loose chain links and a few broad seaweed/root branches. Remove dense thickets, frilled door edges, black cavities and tangled strands. Do not expose paper through rectangular or panel-like holes in artwork; compose the illustration above the complete passages instead. Chapters three/four now use placement and source composition without reading-space masks or fades.
- P15–16 background palette revision: replace the flat murky slate `#17394f` with the official ぐされ (Gusare) album-jacket cosmic cerulean sky, sweeping cyan/lilac/aqua aurora beam, soft central prism halo, and fine cosmic stardust flecks across the full spread, keeping deep-cerulean calm corners behind both complete passages, crisp enamel-white ink, electric-cyan `ROOTS` outline echo, and flame-orange CRT `REC` dot.

## Rapid edge clicks

- Preserve the original immediate overlapping page turns for rapid edge clicks and arrow-key input, including original timing, curl and held turns. Do not replace them with ignored input, a serial queue or accelerated playback. Fix premature replacement of exposed stationary page artwork in the rendering layers instead.

## Standalone offline delivery

- Provide a single `CARAPACE.html` in the project root that opens by double-click in a desktop browser, with all scripts, styles, images and fonts embedded. No local server or internet connection should be required. Regenerate with `npm run build:offline`; preserve the existing book design and interactions.

## Camera hand navigation

- Reuse the Milk Frog book's local open-palm swipe detection. Request camera access when the book opens. A viewer's leftward sweep advances one spread and a rightward sweep goes back. Reject the return stroke until the hand is briefly lowered. Only accept gestures when the book is settled and the pointer is free.
- Also allow a thumb–index pinch anywhere in camera view. The first valid horizontal pull selects the sheet, which follows the hand and can pause or reverse at any angle. Release at or beyond halfway to complete the turn; tracking loss returns the sheet to its starting side. Suppress swipe detection during the grip and briefly after release. Reduced motion retains open-palm swipes.
- Keep the book-only interface and existing mouse and keyboard turns. Use a local Worker, stop capture when the tab is hidden, and embed the hand model and its runtime in the standalone build.

- Developer diagnostics are hidden by default. Three quick `C` presses toggle an upper-left mirrored camera preview with hand landmarks and gesture status. Hiding the preview leaves hand navigation active.

- The triple-C diagnostics panel is in Simplified Chinese, with hand-gesture and physical-book modes and a camera source selector. The book itself retains its existing language choices. Physical-book mode defaults to markerless paper-edge tracking and retains a selectable magenta-marker method. With the camera and book fixed, calibrate the same leaf flat left, upright and flat right. For the markerless method, freeze each pose and identify the two outer corners in the preview. Use continuous progress in either direction and hold the last tracked position briefly through occlusion. Sustained tracking loss cancels the turn. Keep the reader book-only when diagnostics are hidden.

- Physical-book mode now defaults to automatic markerless calibration. From a stationary open book, learn the outer edge trajectory from one slow, complete page turn against a contrasting matte surface. The first turn sets up tracking. Subsequent turns synchronize continuously in both directions. Keep the three-pose point-and-click calibration and magenta markers as selectable fallbacks. This supersedes the manual-calibration default.

- Physical-book mode also offers hand-trajectory tracking from a low camera in front of the book on the same tabletop. No calibration is required. Use the front camera's reversed horizontal direction. Track a loose pinch, or accept a visible palm lifting and moving across the book before lowering. The digital turn follows the hand in either direction, including pauses and reversals. Use 30% of the camera image width for the full tracked turn and ease into the resting page after release. Finishing the action at or beyond halfway completes the turn. Sustained tracking loss returns it to the starting side. Keep automatic paper-edge tracking as the default.
- In hand-trajectory mode, automatically locate the flat book before arming a gesture. Require the pinch or palm lift to originate near the detected paper, then let the hand rise beyond the book during the turn. Show the detected book bounds in diagnostics. Ignore gestures when the book cannot be located.
- Automatic book localization supports white and pale yellow paper on a light tabletop. Use paper color and shape together, including when the tabletop and paper have similar brightness.
- Extend the hand-trajectory start area toward the reader for bottom-edge and bottom-corner turns. With the camera facing the reader from across the book, this strip is above the detected book in the preview. Show it with a dashed line and keep the original limits on the other three sides.

- The uncalibrated hand-trajectory mode combines the hand and paper. The hand controls continuous progress. Confirm movement in the nearby paper outside the hand landmarks before committing a completed turn. If only a hand moves, let the digital sheet settle back.
- Detect up to two hands in uncalibrated physical-book mode. Keep the active hand through the turn, reject ambiguous handoffs, and exclude both hands from paper evidence. After a confirmed turn, require a fresh stable paper reference before rearming and reject the immediate reverse return stroke. Keep deliberate turns in both directions.

## A1 companion poster exploration

- Create a separate A1 portrait companion poster exploring the cover's reversed color relationships. Typography is a primary visual element: bold, cool, abstract experimental CARAPACE lettering is welcome. Develop one preview first; keep the book itself unchanged. A visual concept preview is distinct from a final print-ready A1 file.
- Poster refinement: create normal and reversed palettes as a matched pair. Simplify the central illustration to smooth, continuous friendly shell contours with sparse broad botanical/current forms; remove fragmented tiny roots, dense speckles and intricate clutter. Remove bottom small copy. Use vector typography and illustration for A1 output, with editable SVG handoff for Figma; do not label an enlarged generated raster as print-ready.
- The first generated poster (`output/poster/CARAPACE-A1-concept-01.png`) is the selected visual source of truth. The later flat vector redesign was rejected: preserve the first image's custom giant letterforms, forest, orbital ring, ribbons, density and print character. Simplification is local to the central shell's fragmented detail, not permission to redesign the entire poster. Use the open Figma desktop document when available.
- Whole-image automatic vector tracing was rejected for fragmented shapes. Rebuild with clean intentional curves for display typography, shell, orbital lines and ribbons, plus a soft high-resolution raster forest background. Display letters may use solid color with no gradients. Preserve the selected poster's expressive letter anatomy and dense interlocking layout; do not revert to the earlier flat icon composition. Deliver both palettes as editable layered compositions and distinguish vector sharpness from raster resolution and color proofing.


## Monocular curved-paper prototype

- Default physical-book mode is now **无标记 · 单目曲面追踪**, following the user-selected BFS-Solo reference. Supersedes the previous default, with automatic/manual paper edge, magenta markers and hand trajectory still selectable.
- Use one fixed camera, an unmarked sheet and a flat-spread reference. Fit an inextensible curved sheet around the spine using evidence from multiple projected boundaries. Drive continuous progress in both directions and allow pauses. Hold through brief loss and cancel sustained loss. Treat the fitted curve as a simplified estimate, with landing inferred from the observed turn and a return to a flat spread. Full 3D scanning, unwrapping and absolute page recognition are outside this prototype.


- The monocular camera tracking prototype must use forward/backward frame-to-frame paper feature matches and require spatially distributed evidence when the leaf has enough texture. Use perspective from the flat spread and retain the curve fit. Distinguish newly exposed paper from the resting stack after a face change. Track pauses and reversals on either side of the middle, use a stationary flat reference after landing, and reject movement of both stacks. Show the inlier paper points and the fitted outline in diagnostics. Test the full turn sequence, ambiguous mid-turn views and false inputs before replacing the offline file. Real camera performance requires a continuous physical-book recording for verification.

- For ruled or low-texture paper, do not let feature matches on the stationary stack prevent a moving leaf from starting. A corroborated moving outline may start a turn when feature tracking drops out. Require a visible paper body and consistent displacement from the same starting side before relying on the contour. Rearm using the stable book footprint so background motion does not suppress the next turn. Diagnostics distinguish readiness, direction confirmation, missing evidence, and rearming.

- Keep the four-red-corner method selectable in the triple-C physical-book panel. Python/OpenCV owns the USB camera and sends live plain-text next/prev commands over loopback. Calibrate the four thick red pen marks with C on a flat spread. Persist anchors, resolution and sliders locally. Measure red pixels with per-corner hysteresis and bounded resting anchor adaptation.
- Red-corner tracking uses two-frame lift, crossing and landing confirmation. Trigger across the spine when possible and use flat settlement as fallback. Rearm for rapid same-direction turns before landing while suppressing reverse rebound. Display state, last trigger type and corner pixel counts in OpenCV.
- The camera facing the reader may show the pages reversed. Support reverse direction via `--reverse` and `R` without resetting calibration.
- Use 560 ms digital red-corner turns, at most three flying leaves and two pending commands. Keep both covers as red-corner boundaries. Clear pending commands on manual takeover, hiding the page or destroying the book.
- Provide separate double-click launchers for macOS and Windows that start the red-corner OpenCV process and open the standalone book already in that mode. Default these launchers to the user's reversed front-camera orientation. Keep the standalone HTML usable on its own.
- GitHub Pages also offers **色标 · 四角红点（浏览器）** in the triple-C physical-book panel. The local Worker tracks the four calibrated marks with the existing lift, crossing and landing rules and uses the same digital turn path. Provide a direction toggle for the reversed front-camera setup. Keep the optional local OpenCV launchers.
- The browser red-corner panel shows a larger live preview with four labelled detection circles and matched red pixel counts. Match the local tuning controls for minimum saturation, minimum brightness and detection radius. Allow manual click placement and dragging, pause red-corner turns during editing, and require four distinct red marks before applying new positions.

## Experimental text-only pilot

- Apply the art-book pilot only to P05, P12, and P17. P05 uses a large angular ink field, complementary clip paths for inverted parenthesis forms, and a 90° passage. P12 uses fragmented plates, an ink slash, tilted fragments and readable reversed redaction strips. P17 uses a curved SVG text path and a CSS contour void alongside fine atlas lines. Wait for visual approval before applying the treatments to other pages. Page textures use the existing book renderer and paper material.
- Determine text-only scope by what is actually printed on each page. Keep whole passages, existing palettes, paper and dark-room materials, cover and back cover, illustrated pages, and book interactions. Adjacent text-only pages use different templates when the approved layout is expanded.
- Final pilot refinement: keep the P17 contour plate and SVG poem fixed, with 14px of extra space above the flowing prose. Clear the P05 rotated passage from the bracket and trim. Give P12 one tilted headline, horizontal prose and reverse-print redactions, and keep the slash and fragments in pale background ink.

## Remaining text-only pages

- P05, P12, and P17 are final. Keep the covers, any illustrated pages, and the coupled P25–26 image/matrix reveal. The approved batches are P02/P06/P11/P18, P19/P20/P23/P24, and P29/P30/P35/P36. Deliver and pause after the first batch for visual approval.
- P02 uses an exposed modular point grid with three staggered introduction blocks and enough clear width for the complete ZUTOMAYO particle morph. P06 uses two heavy staggered horizontal beams. P11 uses its own opening question mark as a solid outer wall, with its complete translation on independent paper. P18 uses a restrained small/root typographic lockup and open paper. Reserve heavy diagonal ink for P19.
- P23 uses a vertical or stepped hard-edge fault to express the inner current. P36 uses extreme orthogonal hard cuts. P24 uses one dominant fractured element and a sharp physical reverse-print band that extends beyond the word or presses against the paragraph edge. Keep complete copy legible.
- Derive display words, punctuation, and visual metaphors from each page's own text. Keep adjacent pure-text pages visually distinct, paragraph copy intact and independently readable, and the P35–36 collage at 42 unique titles with no folios.
- The twelve text-page revisions are final. The only final touch-ups are P24's extended, sharply cut right end on the existing reverse-print archive band and P30's upper contour group moved 12px away from the first paragraph. Preserve the complete text, placements, and every other page.

## P31–32 fossil spread typography

- Treat P31–32 as one Ray Gun-inspired typographic composition printed across the two leaves. Preserve the original botanical/ammonite line art, exact Japanese and English copy, and both folios. Split the stretched SOMEDAY through the actual book gutter. Set monumental vertical 哀愁 against angled 濃度 and tightly overlapping, edge-bleeding AGAIN. Use subtle eroded ink and fossil overprinting on display type, a complete offset Japanese ghost echo, and two staggered italic farewell lines in the lower-right paper space.
- P31–32 palette and exaggerated art-book typography revision: replace the muted slate-teal/dusty-lavender scheme with the official ぐされ (Gusare) album jacket palette — deep cosmic cerulean stock, diagonal electric-cyan aurora and lilac prism glow, fine cosmic stardust, enamel white ink, searing warning-sticker flame orange (`#ff5a1f`) and electric cyan (`#2ae6f5`). Push typographic contrast with cyan/orange risograph misregistration, hollow wireframe strikes, an orange warning-tape bar for 分かち合える, and luminous cyan screen-printed fossils while keeping both complete passages and folios permanently sharp over calm deep-cerulean corners.

## P19–20 newsprint spread

- Recompose only P19–20 as an asymmetric Ray Gun-inspired spread on aged newsprint with black ink and one acid-yellow spot ink. Preserve the exact Japanese and English passages, both display phrases, folios, the circular plate, reverse-print strip and seven contour lines. This scoped change supersedes the earlier P19–20 palette and composition. Split the large Japanese display through the actual gutter, leave broad unprinted paper, and keep the two complete body passages readable on their own leaves. Restrict distressed edges to display printing and bake the SVG grain into the two page textures.
- The large display is now twice its previous size, with intentional top and outer-edge bleed. Enlarge the acid disk behind the word, invert the intersecting glyph strokes with difference blending, and strengthen the paper grain and varying halftone dots. Keep both complete passages and the reverse-print quote readable.
- On P19–20, animate only the circular spot ink as a failing industrial lamp. Once the spread settles, use a deterministic 5.5-second cycle with mostly steady light, two short stepped flicker windows and a 150 ms blackout followed by an immediate restart. The dark olive disc, halftone, and overprinted type remain visible during the outage. Both halves share the same clock. Reduced motion and the flat fallback hold the lit plate.
- P19–20 lower-half & 3D physical craft revision (Plan A): preserve the upper half and lamp cycle; replace the smooth lower waves and small floating bar with a cross-gutter graduated halftone ink-seep tide with offset acid-yellow and cobalt-blue risograph misregistration, 7 raw print-drag striations, an oversized cross-gutter torn black industrial tape (`today takes on colour.`), and a P19 lower-left edge-bleeding vertical ghost `染まってく` + pressroom ink-swatch bar (`03 / SEEP — 染まってく`). Connect P19–20 to `src/spreadMaterialCraft.ts` with deep `velvetMatte` newsprint + 3D pulp-fiber normal bump, raised silkscreen ink on `染み込` / `みたい`, raised satin gaffer-tape relief on the black strip, and a debossed circular press rim on the lamp disc.

## Text-only reading page stock & rich paper textures (Plan A)

- Replace diluted pastel reading-page backgrounds with natural art-book paper stocks while retaining album-derived ink and spot accents: P05–06 warm cotton `#ede7da` (`#101d48` ink, `#8c723f` accent), P11–12 cool mineral gray `#dfe2de` (`#162326` ink, `#8e3b4e` accent) with warm recycled cream `#f1ede4` tipped-in torn slips and subtle cast shadows on P12, P17–18 cool-mist mineral stone `#d7dcda` (`#143242` ink, `#5e5074` accent) with blind-deboss contour highlights across the gutter, P23–24 warm industrial cement gray `#dad8d0` (`#1d1c22` ink, `#5f4870` accent), and P29–30 warm ivory cotton `#f3efe6` (`#1d4268` ink, `#786b88` accent).
- Give text-only pages richer, chapter-differentiated physical paper textures in `src/printCraft.ts`: laid cotton (`P02`, `P05–06`, `P29–30`, `P35–36`), recycled botanical-fiber stock (`P11–12`), velvety fine-tooth drafting mineral stock (`P17–18`), and coarse dual-scale industrial board with heavier ink tooth (`P23–24`). Keep illustrated pages, covers, and complete reading copy sharpness intact.

## P33–34 Epilogue — 『形藻土』 (Keisoudo) revision

- P33–34 (EPILOGUE · よもすがら) now uses the official『形藻土』(Keisoudo) album jacket palette, material, and 12-specimen circular mandala (`public/assets/keisoudo-jacket.jpg`), superseding earlier epilogue palette preservation for these two pages only.
- Use warm sunlit diatomaceous-earth cream stock (`#efe6d8`), rosy-terracotta sunlit outer edge patina, deep warm umber-charcoal ink (`#28211d`), and terracotta-crimson accent (`#b34237` / `#9a2f26`), paired with the `drafting-mineral` paper grain in `src/printCraft.ts`.
- Redraw the 12-circle star-map mandala and terracotta inner geometry directly on the paper with organic hand-drawn linework and soft pastel mineral washes instead of pasting a circular crop of the full jacket; place 4 sparse seamless white-point-lifted relic cutouts from `public/assets/keisoudo-jacket.jpg` (berries `01`, amber beetle, pink mineral `05`, brass bird) plus the central golden crescent moon and the book's own `00` shell inside circle #8, leaving the remaining rings open behind the typography so all Japanese/English passages, terracotta walk horizon (`00 / END OF SHELL — 散歩へ ゆこうよ`), `Let us go / for a walk.`, and folios stay razor-sharp.

## Unified bright paper color for text pages

- Supersedes the earlier varied/dimmer reading-page base colors (`#ede7da`, `#dfe2de`, `#d7dcda`, `#dad8d0`, `#f3efe6`, `#f0ece3`, `#eee9de`) and P19–20's `#f0ece1` paper base: unify P01–02, P05–06, P11–12, P17–18, P19–20, P23–24, P29–30, and P35–36 to the same bright warm-white paper color (`#fffdf9`, matching P27–28).
- Preserve each chapter's distinct physical paper textures in `src/printCraft.ts` (`laid-cotton`, `recycled-fiber`, `drafting-mineral`, `coarse-industrial`), P19–20's existing 3D material craft in `src/spreadMaterialCraft.ts`, each chapter's deep ink and accent colors, P12's tipped-in cream slips (`#f7f3ea`), covers, chapter opening artwork, other response spreads, and P33–34 Keisoudo epilogue.

## Audience CRT camera monitor

- Show a compact retro CRT TV camera monitor (`src/handViewfinder.ts`) in the top-left corner during hand-gesture mode so visitors can confirm framing and pinch-drag gesture accuracy, dynamically maximized to the exact book-free left or top margin (`118–284px`, computed from the 3D book projection on resize) without obstructing the open spread.
- Use a darkroom low-saturation phosphor CRT look (curved tube mask, horizontal scanlines, subtle glass glare, gentle rolling refresh band, `AV·01` OSD, bottom LED and micro speaker grille) with English status cues (`RAISE HAND`, `PINCH READY`, `DRAG ‹ ›`, `RELEASE →`, `OPEN & PINCH`, `CENTER HAND`) and a 2px drag progress meter.
- Auto-dim to ~42% opacity after 4 seconds without a detected hand (restoring immediately when a hand enters view or on hover) and allow collapsing to a minimal `CRT` pill. Automatically hide whenever the triple-`C` developer diagnostics panel is open, in physical-book mode, or when no camera stream is active.
- Upgrade CRT monitor typography with an authentic phosphor broadcast OSD (`AV·01` + live transport tag `● LIVE` / `AUTO ▶` / `REW ◀◀` + top-right spread counter `CVR` / `01·02` / `END` with subtle RGB chromatic fringe) and a recessed smoked-glass VFD status window using `Syne` uppercase phosphor type.

## Exhibition attract mode

- In hand-gesture/desktop mode, enter automatic book-flipping preview after 2 minutes of inactivity on interior spreads (1 minute on front/back cover), suspended automatically in physical-book mode or while the triple-`C` diagnostics panel is open. Vary preview dwell time by spread type (longer on covers, illustrated spreads, P19–20 lamp cycle and P25–26 reveal; briefer on text-focused reading spreads) and cascade back to the cover after the back cover.
- Wake immediately when a viewer raises a hand steadily (~0.45s confirmation) or interacts via pointer/keyboard, interrupting auto-preview and rapidly cascading pages back to the cover with a brief post-return gesture cooldown. Include kiosk polish (auto-hiding idle cursor, disabled context menu) and triple-`C` diagnostics controls for toggling and testing preview.
