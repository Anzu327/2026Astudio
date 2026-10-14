# Album-informed visual edition — 2026-10-14

Pre-revision snapshot: `74aa279` (`v2.0`). This commit preserves the complete 46-page additive edition before palette and illustration changes; no tag or push was created.

## Coverage and sources

| Chapter | Pages | Standard-edition first-release album | Accepted art |
| --- | --- | --- | --- |
| 秒針を噛む | 03–10 | [正しい偽りからの起床](https://zutomayo.net/release/5/) | lunar.png: lunar growth spiral |
| 上辺の私自身なんだよ | 11–18 | [沈香学](https://zutomayo.net/release/29/) | shelter.png: mountain ridges growing from a shell |
| 奥底に眠るルーツ | 19–26 | [ぐされ](https://zutomayo.net/release/16/) | chainroots.png: shell seams opening into chain roots |
| 低血ボルト | 27–34 | [朗らかな皮膚とて不服](https://zutomayo.net/release/11/) | current.png: pixel currents growing along shell ribs |
| ろんりねす | 35–42 | [ぐされ](https://zutomayo.net/release/16/) | companions.png: paired shell growth rings opening into links |

The palette values in `src/chapterVisuals.ts` are print adaptations of the visible official jackets, rather than claims of exact pixel sampling. Third and fifth chapters share the same album family with different color proportions and distinct illustrations.

## Assets

All final images were made with the built-in image_gen tool and saved inside the project. Original source images remain intact. Prompts are recorded in [album-illustration-prompts.md](album-illustration-prompts.md).

- `public/assets/lunar.png`
- `public/assets/shelter.png`
- `public/assets/chainroots.png`
- `public/assets/current.png` (accepted second edit removes clock mechanisms)
- `public/assets/companions.png`
- `public/assets/lunar-ground.png` (P09–10, 6% opacity)
- `public/assets/companions-ground.png` (P41–42, 8% opacity)

Only original illustrated spreads use the five chapter images. No illustrations were added to the inserted separator or reading pages. The two subordinate backgrounds occur on nonconsecutive response spreads; key passages retain opaque reading regions. The framed image and alternating glyph composition remains at P33–34, the single-ink overprint at P13–14, and pale repeated-word print at P37–38.

## Verification

- All 46 interior print canvases rendered with actual local fonts and images: zero paint errors, zero invalid reading regions. All 23 spreads inspected in overview and individually.
- Six original pages outside chapter ranges compared pixel-for-pixel with v1.0 above the unchanged numbering area: zero differences. Content-model checks verify both covers and every page outside P03–42 exactly against the v2.0 snapshot.
- Content tests preserve every page's full text, language, font/layout selection, order, selected passages and reflections. Only authorized chapter colors differ. Chapter body ink/paper contrast is at least 4.5:1.
- Actual WebGL book traversed sequentially from cover to back cover; near-spine drag, outer-edge click and reverse turn from the back cover passed. All five chapter illustrations inspected in their printed context.
- `npm run check`, `npm run test:book` (16 tests), `npm run test:sites` (4 tests), and `npm run build` passed. Sites outputs remain `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.
- Vite's existing Three.js bundle-size advisory remains.

Local preview: `http://127.0.0.1:5173/`. Print inspection: `/tests/page-review.html` after `node scripts/prepare-book-review.mjs`.

## Later chapter-opening enhancement

Five separators now use distinct raster elements, and P29–30 has a separate pixel-current field plus stepped letter rims. This supersedes the earlier separator-without-imagery description above. Prose reading pages remain image-free. New assets/prompts: `docs/chapter-opening-assets.md`. Before/current normalized comparison: `docs/separator-before-after.jpg`; detailed Product Design QA: root `design-qa.md`.

The current workspace also contains the separately authorized neutral, dense title-collage revision recorded in AGENTS.md. The current outside-chapter pixel check therefore compares the four prologue/epilogue pages and does not treat P45–46 as unchanged.
