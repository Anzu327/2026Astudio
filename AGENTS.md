# Prototype Instructions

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
