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
