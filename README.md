# CARAPACE

A desktop interactive art book with 36 interior pages, a front cover and a back cover. Japanese excerpts and direct English translations accompany five original English reflections. The introduction distinguishes the MC's interpreted themes from the author's shell response.

## Run locally

```sh
npm install
npm run dev -- --host 127.0.0.1 --port 4173
```

## Offline copy

Run `npm run build:offline` to generate `CARAPACE.html` in the project folder, then double-click the file to open the standalone desktop book. Images, fonts, styles and scripts are embedded. The generated file can be copied by itself and does not require a server or internet connection.

## GitHub Pages

Set the repository's Pages source to GitHub Actions. The Pages workflow builds and publishes `dist/client` on pushes to `main` and can also be run manually.

## Full edition on Windows

With Python 3 installed, double-click **Start Full Edition.cmd**. It serves the production build at `http://127.0.0.1:43983/` and opens the default browser. Keep the command window open while reading. For transfer, keep the launcher, `scripts/launch_full_edition.py` and the full `dist/client` directory in the same relative locations. No npm packages need to be installed on the Windows machine to run an existing build. On the development machine, regenerate the production files with `npm run build`.

## Reading the book

The default interface is the book alone. Click the cover to open; drag anywhere on a printed page, click an outer edge, or use the left/right arrow keys. Hold an outer edge for overlapping continuous turns. No masthead, reader toolbar, or separate text mode.

The book requests camera access when it opens. After allowing it, pinch your thumb and index finger together anywhere in view. Pull left to turn forward or right to turn back. Keep pinching to stop mid-turn or pull the page back. Open your fingers to let the page settle toward the nearer side. You can also sweep an open palm left or right for a full turn. Briefly lower your hand between sweeps. Reduced-motion mode supports the open-palm sweep. The browser processes frames locally using the bundled hand model. Camera access pauses when you leave the tab. If the browser blocks camera access, the mouse and keyboard controls remain available.

Press `C` three times within one second to open the upper-left camera panel. Select **手势翻页** (hand gestures) or **实体书翻页** (physical book) and choose the camera source. Press `C` three more times to hide the panel while keeping the selected mode active.

### Physical book setup

1. Set the book on a matte dark surface in even light. Fix the camera above the book, angled slightly toward the reader. Keep the spine roughly vertical and leave room above the book for the lifted sheet.
2. Select **实体书翻页** → **无标记 · 单目曲面追踪**. Start with both pages flat and wait for the yellow outline. Align the digital spread with the physical book, then turn one sheet at a time. This mode uses the flat spread as its reference.
3. The yellow line shows the fitted outline. While the book is flat, diagnostics report the available feature points on each side and show whether the tracker is waiting for a lift, confirming direction, or preparing to rearm. Mint dots show the paper features that the tracker can still match across frames. Distinct corners spread across the leaf are more informative than straight parallel rules. A brief obstruction holds the last estimate. Sustained loss returns the electronic page to its starting side. If the book or camera moves, place the book flat and press **重新校准**.
4. This experimental mode uses a flat-spread perspective estimate and bidirectional optical flow to compare paper material points over time. It fits a spine-bound curved sheet and reacquires the opposite face only when the new points also move with the observed paper. When the moving sheet loses its features, a contour can also start a turn if the visible paper surface supports it and the outline advances away from the resting side in successive frames. The estimated turn angle drives the digital page, and landing requires recent evidence near the resting side. This adapts the [BFS-Solo approach](https://ishikawa-vision.org/vision/MonoBFS/index-e.html) to continuous interaction. It does not recover absolute page numbers.

**无标记 · 自动识别纸边** remains available. After two edges appear, use about 3–4 seconds to turn a sheet fully and let it rest. For **无标记 · 手动校准纸边**, use **定格画面** to select the outside corners of the same leaf flat left, upright and flat right. For **色标 · 跟踪两个色点**, put two removable magenta tabs along the sheet's outside edge and use **采集姿态** for the three poses.

### Four red corner marks in the browser

Open the Pages URL with `?camera=red-corners` and allow camera access. It opens the four-red-corner calibration panel. From the standard book URL, press `C` three times and select **实体书翻页** → **色标 · 四角红点（浏览器）**. Connect a USB camera if needed and select it from **摄像头来源**. With the book flat, the spine near vertical and the four outer red pen marks in view, click **校准四个红点**. Align the electronic book with the physical spread before turning. Use **反转翻页方向** if the physical direction and electronic direction differ. Tracking runs in the browser's local Worker.

Each circle shows the detection range and matched red pixel count. Use **手动调整四角** to drag an existing corner, or click the four red marks in the order shown if automatic calibration missed them. **应用四角** checks all four marks before resuming page turns. The three sliders adjust minimum saturation, minimum brightness and detection radius in preview pixels.

### Local OpenCV alternative

Double-click **Start Red Corner Camera.command** on macOS or **Start Red Corner Camera.cmd** on Windows. These launchers use Python 3 to start OpenCV and open the standalone book with the red-corner mode selected. The first run creates a local environment and installs OpenCV and websockets, so it needs internet access. Later launches can run offline. The launchers start in the reversed direction for the front-camera setup. Press `R` in OpenCV if your camera shows the pages in reading order. To move the setup, keep the launcher, `CARAPACE.html`, `requirements-camera.txt` and both red-corner Python scripts in their original folder structure. Create the virtual environment anew on the destination computer.

In the local book, press `C` three times and select **实体书翻页** → **色标 · 四角红点（OpenCV）**. This releases the browser camera. For a dedicated local preview with this method already selected, open `http://127.0.0.1:4173/?camera=red-corners`.

In a separate terminal, run:

```sh
python3 -m venv .venv-camera
.venv-camera/bin/python -m pip install -r requirements-camera.txt
.venv-camera/bin/python scripts/camera_page_tracker.py
```

On Windows, the virtual environment executable is `.venv-camera\Scripts\python.exe`. The program opens camera index `0`; use `--camera 1` if the USB feed appears on index 1. It tries to disable automatic exposure and white balance when the camera backend supports them.

Use a thick red pen to mark the four outer corners of each spread. Keep the camera and book fixed, with the spine roughly upright in the OpenCV preview. Flatten the book and press `C` in OpenCV. The tracker can choose the four corners among up to 12 red candidates. It saves the calibration and sliders to `.red_corner_calibration.json` and reloads them at the same resolution. Recalibrate after moving the camera or book. Adjust `Min S`, `Min V` and `Anchor radius px` in the preview. Use `--min-area` for unusually small marks or `--max-area` to filter large red patches. Press `R` or launch with `--reverse` if the preview shows the pages in reverse order.

Turn a right page left for the next spread, or a left page right for the previous spread. The preview shows the tracker state, the red-pixel count at each corner, and whether the last turn fired at the spine (`EARLY`) or when the book flattened (`SETTLE`). The tracker can detect another turn in the same direction before the previous page lies flat. Press `Q` to close the tracker and release the USB camera.

The tracker sends plain-text `next` and `prev` over `ws://127.0.0.1:8765`. The local preview and `CARAPACE.html` both support the bridge. The digital book can animate up to three overlapping turns and buffer up to two more. Manual input or hiding the tab clears buffered turns. The browser diagnostics show whether a command was animated, queued, or stopped at a cover.

## Project files

- `src/content.ts`: all book content, colors, layouts and page interactions.
- `src/painter.ts`: Canvas page typography and illustration layout.
- `src/book.ts`: scene, paper faces and reading controls.
- `src/handCamera.ts`, `src/handCamera.worker.ts`, `src/handSwipe.ts`, `src/handPinch.ts`: local hand tracking, mirrored swipe detection and continuous pinch dragging.
- `src/pageSurface.ts`: markerless monocular fitting of a curved physical sheet.
- `src/paperGeometry.ts`: resting wrinkles and tilted cylindrical curls.
- `src/paperMaterial.ts`: fibers, ink sheen and reverse-side show-through.
- `src/Background.tsx`: the dark grid and lavender Paper Mono fluid character field.
- `public/assets/`: final flat print illustrations, grain texture and fonts.
- `docs/`: content manifest, asset prompts, source calibration and visual evidence.

## Verify

```sh
npm run check
npm run test:book
npm run build
npm run test:sites
```

The paper renderer was independently reconstructed after inspecting Paper Mono's publicly delivered renderer and its parameters. Its public grain texture is preserved locally. See `docs/paper-renderer-notes.md` for sources and differences. This project uses the selected flat, hand-drawn screen-print illustrations generated with built-in ImageGen.

The hand tracker uses the MediaPipe Tasks Vision 0.10.32 runtime and the bundled [Hand Landmarker FP16 v1 model](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task).

For the current print comparison, run `node scripts/prepare-book-review.mjs` and open `/tests/page-review.html`. `/tests/narrative-effects.html` checks the complete Japanese name and the unchanged reading pixels across the glimpse states. See `docs/narrative-review/README.md` for the current evidence and saved pre-revision commit.
