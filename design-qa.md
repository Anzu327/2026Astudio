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
