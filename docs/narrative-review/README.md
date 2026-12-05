# CARAPACE narrative continuity QA — 2026-10-14

Pre-revision snapshot: `aefd1349f6536dea8b15a3feaad05ad34009eaa9`, message `v1.3`. No tag or push. Final changes remain in the working tree.

## Content and printing

- 36 interior pages; cover/back, order, originalId and 42 unique collage titles preserved.
- P02: 84 English words in three explicitly sourced blocks; MC themes are a qualified paraphrase, not a quotation. P01 unchanged.
- Five original chapter responses: 123, 127, 121, 125 and 102 words; three paragraphs each. First four distributed across both reading pages. Unique translations and all selected Japanese/English counterparts preserved.
- New reading copy uses 36–40px at 1.45 leading. Editorial shortening and reflow resolved overflow without smaller type. Original pages retain their existing typography.
- Full print review: zero paint errors, zero invalid reading regions. Thirteen untouched pages, including cover/back, compare against the frozen v1.3 renderer with zero differences beyond one channel level (1/255). Unchanged P13–14 overprinting can produce sparse one-level rounding differences between Canvas instances; these are reported separately, not hidden. These include P01, P07–08, P13–14, P19–20, P33–36.
- Six new raster fragments are distinct; original raster sources are unchanged. Low-alpha haze is withdrawn through native Canvas spot-ink separation. Reading paper is reserved before decorative printing, without solid panels.

## Name and inner glimpse

`/tests/narrative-effects.html`: all five glimpse states render. Complete reading copy has **zero changed pixels** across quiet, reveal, peak, settled and reduced states; the decorative interior changes. Full Japanese name hit region stays inside the page (x=234–732, y=488–552 on 900×1240 paper).

The printed states and all 36 pages were visually inspected in the browser. Full-scale artwork, native paper margins, the intentional fourth-chapter frame and fifth-chapter jacket grid remain intact.

## Actual book interactions

- WebGL book loads without falling back or producing runtime errors.
- Arrow-key turning, complete name hover/reversal, a non-edge body click staying on the current spread and committed dragging from near the spine were checked in the actual book.
- The interaction harness receives real pointer-down/up coordinates: one outer-edge click advanced one spread; holding for 1.6 seconds advanced through overlapping turns (spread 2 to 13 after settling).
- Fourth-chapter response is entered both forward from spread 12 and backward from spread 14. The pulse resets on entry; it waits for the active/carried turn layers to finish and stops updating after the final print.
- Reduced-motion toggle on spread 13 shows the settled printed current immediately. Its deterministic frame matches the normal settled print.
- Static fallback was opened and navigated to spread 13; both complete Japanese and English page images loaded.
- No new controls, navigation or background changes in the default book UI. Test controls and event readout exist only in the QA harness.

## Automated checks

`npm run check`, `npm run test:book` (20/20), `npm run build`, `npm run test:sites` (4/4) passed. Required client, server and hosting outputs exist. Vite reports its existing large-chunk advisory; no code-splitting changes are included in this artwork revision.

## Evidence

- `print-report.json`: final print-region and preservation report.
- `all-spreads.jpg`: full-book browser contact sheet.
- `prologue-name.jpg`: complete Japanese name on the actual curved page.
- `glimpse-entry.jpg`, `glimpse-live.jpg`: actual book after response-spread entry; deterministic phase comparisons are available in the effects harness.
- `companionship.jpg`: final P31–32 in the book-only experience.

Asset prompts and built-in generation provenance: `../narrative-asset-prompts.md`.
