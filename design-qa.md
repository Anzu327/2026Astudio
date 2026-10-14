# Background fluid revision QA — 2026-10-14

final result: passed

Scope: only the ambient background; book content and composition are outside this revision.

Source: https://paper.design/mono, public runtime chunk `1071ugktmtf1w.js`.
Source visual truth: docs/background-review/source.png.
Implementation: http://127.0.0.1:5173/; docs/background-review/implementation.png.
Full-view comparison: docs/background-review/comparison.jpg, opened and inspected together.

Source capture is 1265×712; local preview is 657×798. Browser viewport override is unavailable. Captures are retained at native density without rescaling. Compare character/grid anatomy at native pixels, not overall book proportions or exact fluid silhouettes: stages, colors, vocabulary and simulation ages intentionally differ. This is a scoped adaptation of the actual simulation, not a pixel-identical copy of the entire reference website.

## Findings and fixes

- Initial character strokes were too heavy because the book's font registration did not expose the source variable weight range. Replaced the background font with the official Paper Mono variable font, separately registered as BackgroundPaper with weights 100–800. Post-fix browser computed style confirms weight 100; screenshot shows hairline strokes.
- Removed the stationary stamp/opacity approximation. The reference shaders and controller now perform pressure projection, velocity and dye advection, fixed 60Hz steps, brightness-ranked glyph selection, pointer injection and two idle flow paths. Reference numeric parameters retained.
- No remaining actionable P0/P1/P2 findings for this scoped background adaptation.

## Required fidelity surfaces

- Typography: source variable Paper Mono, weight 100, 19.802px, cell clipping, centered alignment. A focused region is visible at native pixels in the comparison; fine strokes inspected against the original.
- Spacing: source 12×24px ASCII cells; original local subtle grid retained. Full viewport canvas replaces the source section as requested.
- Colors: approved lavender #B9A2CF and dark local ground; source uses pale blue on ivory. These are intentional user-directed differences.
- Assets: official variable font stored locally with existing PaperMono-OFL.txt. No replacement artwork.
- Content: source `*·-zap` vocabulary adapted to `*·-zutomayo`; all interior book copy unchanged.

## Runtime checks

Browser: automatic flow visible without input; drag through exposed margins produces a fluid trail; trail evolves after input stops. ArrowRight opens the prologue (data-spread=1); no background input consumes book events. Browser warning/error logs empty. Reduced motion is supported by source controller; no manual OS setting change was made for this check. TypeScript and production build pass; all 16 book model tests pass.

## Limits

Different viewport proportions and replacement glyph coverage naturally change fluid composition and brightness-to-character results. No claim of pixel-identical frames. Mobile reproduction excluded by project instructions. Existing unrelated working-tree edits preserved.
