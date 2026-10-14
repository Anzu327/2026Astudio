# CARAPACE portrait-poster cover revision

Source: https://cdn.art-mate.net/uploads/artmate/202512/20251217_152254_Y4QdvQVBnG_p.jpg
Saved original: references/zutomayo-hk-2026-portrait.jpg

The two local art plates were edited with ImageGen from the selected poster. Forest imagery was reconstructed during editing and is not pixel-identical to the source. Cemetery content was replaced with shell, seaweed, roots and inner water. Original Hong Kong lower decorative glyphs were removed in a second edit. All event title, date, price and sponsor lettering was removed. Live Canvas type uses the existing Bodoni font with a lavender/deep-purple offset impression.

## Validation

- TypeScript check passed.
- Production build passed; Sites client/server/hosting outputs present.
- Book model: 16/16 passed. Existing v2 preservation test now allows cover/back art and palette changes while preserving all other metadata and epilogue pages.
- Sites worker: 4/4 passed.
- All 46 interior page canvases compared pixel-for-pixel against the working painter captured immediately before this change: no changed pixels, no paint errors. Interior content source before the cover records is byte-identical.
- Browser comparison: original poster, new cover and back printed side by side, with complete titles and information.
- Desktop live book: cover edge click to prologue, near-spine drag to next spread, reverse arrow, forward arrows through final cover, and back-cover edge click to P45–46 verified.
- Front and back reviewed in the actual curved-page renderer. Existing UI and motion code unchanged.

Development preview: http://127.0.0.1:5174/
Session-local print comparison: http://127.0.0.1:5174/qa/cover-review.html

## Follow-up refinement

User feedback: lower the top-heavy composition, mildly blur print typography, and replace disturbing realistic shell collage with the earlier gentle screen-print illustration.

- Title moved from y39 to y79, size 147 to 132; subtitle y181 to y216. Bottom information moved down to maintain balance.
- Live typography now uses a deterministic small missing-ink pattern, 0.8px blur and slightly reduced ink opacity.
- Central plate edited with original shell.png and shelter.png as visual references: flat lavender/ivory shell, hand hatching, botanical fronds and ribbon current. Realistic porous/fragmented surfaces removed; ring composition lowered.
- Back typography receives the same print finish and lower placement.
