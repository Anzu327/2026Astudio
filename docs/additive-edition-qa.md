# CARAPACE additive edition — 2026-10-14

Baseline: local commit `9ab880c`, message and tag `v1.0` (26 interior pages).
Current edition: 46 interior pages. Only the 20 inserted pages use the new editorial renderer. All original pages retain their source text, palette, artwork, and composition; physical page numbers change.

## Page order

| Chapter | New separator | Original opening | New reading | Original response |
| --- | --- | --- | --- | --- |
| 秒針を噛む | 03–04 | 05–06 | 07–08 | 09–10 |
| 上辺の私自身なんだよ | 11–12 | 13–14 | 15–16 | 17–18 |
| 奥底に眠るルーツ | 19–20 | 21–22 | 23–24 | 25–26 |
| 低血ボルト | 27–28 | 29–30 | 31–32 | 33–34 |
| ろんりねす | 35–36 | 37–38 | 39–40 | 41–42 |

Prologue: 01–02. Original epilogue: 43–44. Original 15-title collage: 45–46.

## Verified in the in-app browser

- All 46 print canvases rendered with the real local fonts and images: zero paint errors and zero out-of-bounds reading regions.
- All 26 original print canvases compared against the tagged v1.0 renderer: zero differing pixels above the bottom 65 pixels reserved for page numbering. The source/model test separately verifies complete original page data.
- The complete 23-spread print contact sheet was visually inspected. Third-chapter translation placement was adjusted before the final successful check.
- WebGL book navigated sequentially through every spread from the cover to the back cover (indices 0–24).
- Back-cover reverse turn, near-spine page dragging, outer-edge clicking, and return from the back cover to the front cover passed.
- A 1.8-second hold at the outer edge advanced through multiple spreads; release restored normal navigation.
- Reduced-motion forward and reverse turns passed in the separate test harness using the public BookHandle.setReduced API.

## Automated checks

- `npm run check`: passed.
- `npm run test:book`: 14 tests passed, including exact baseline content retention, inserted chapter structure, complete paired passages, and original reflection lengths.
- `npm run test:sites`: 4 tests passed.
- `npm run build`: passed and produced dist/client/index.html, dist/server/index.js, and dist/.openai/hosting.json. Vite retains the bundle-size advisory for the Three.js application.

Recreate browser pixel-comparison inputs with `node scripts/prepare-book-review.mjs`; the local review surface is `/tests/page-review.html`. Motion harness: `/tests/book-interactions.html`. Neither adds controls to the production book.
