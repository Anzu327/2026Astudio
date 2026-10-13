# CARAPACE

A desktop interactive art book: 24 pages, a front cover and a back cover. Narrative copy and controls are in English; the five Japanese chapter titles are retained. ZUTOMAYO is mentioned only in the introduction.

## Run locally

```sh
npm install
npm run dev -- --host 127.0.0.1 --port 4173
```

Open http://127.0.0.1:4173/ .

## Reading

Click the cover to open. Click a page edge, use the bottom arrows, or press the left/right arrow keys. A short drag returns the page; a committed drag completes the turn. Hold a page edge for continuous reading.

P06 reveals a shell as the repeated words fade. P10 opens when approached slowly. P14 sinks over 20 seconds. P18 gradually brightens and returns to a quiet current. Every page can be turned immediately.

The text edition is available from the top corner. Escape returns to the book. Reduced motion disables the background trail and pronounced page curls. Without WebGL, a static edition remains available. `?mode=flat` explicitly selects that fallback for testing.

## Project files

- `src/content.ts`: all book content, colors, layouts and page interactions.
- `src/painter.ts`: Canvas page typography and illustration layout.
- `src/book.ts`: scene, paper faces and reading controls.
- `src/paperGeometry.ts`: resting wrinkles and tilted cylindrical curls.
- `src/paperMaterial.ts`: fibers, ink sheen and reverse-side show-through.
- `src/Background.tsx`: the pale grid and fading cursor character trail.
- `public/assets/`: final flat print illustrations, grain texture and fonts.
- `docs/`: content manifest, asset prompts, source calibration and visual evidence.

## Verify

```sh
npm run check
npm run test:book
npm run build
npm run test:sites
```

The paper renderer was independently reconstructed after inspecting Paper Mono's publicly delivered renderer and its parameters. Its public grain texture is preserved locally. See `docs/paper-renderer-notes.md` for sources and differences. This project uses the selected flat, hand-drawn screen-print illustrations generated with built-in ImageGen. No live generation, sound, visitor input or deployment is included.
