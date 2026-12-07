import './visionWorkerRuntime';
import {FilesetResolver, HandLandmarker} from '@mediapipe/tasks-vision';
import {createHandPinch, createPinchHandSelector} from './handPinch';
import {createHandSwipe} from './handSwipe';
import {createHandPageTracker} from './handPage';
import {bookPaperFrame, createBookRegionTracker, type BookRegion} from './bookRegion';
import {createPaperTurnEvidence} from './paperTurnEvidence';
import {createPaperHandSelection} from './paperHandSelection';
import {createPageSurfaceTracker} from './pageSurface';
import {createPageAutoCalibrator} from './pageAutoCalibration';
import type {PaperMethod} from './handCameraDebug';
import {findPageMarkers} from './physicalPage';
import {createPageEdgeScanner, pageLuma, type EdgeCalibration} from './pageEdge';
import {createBookHomography, createRedCornerTracker, defaultRedCornerSettings} from './redCornerTracker';
import type {Point} from './physicalPage';

const scope = self as unknown as {
  onmessage: (event: MessageEvent) => void;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};
const swipe = createHandSwipe();
let swipeSuppressUntil = -Infinity;
let pinchAnchorX: number | undefined;
let pinchLastX: number | undefined;
let pinch: ReturnType<typeof createHandPinch>;
const pinchHandSelector = createPinchHandSelector();
const handPage = createHandPageTracker();
const bookLocator = createBookRegionTracker();
const paperEvidence = createPaperTurnEvidence();
let bookRegion: BookRegion | undefined;
let bookCanvas: OffscreenCanvasRenderingContext2D | null = null;
let lastBookScan = -Infinity;
const handSelection = createPaperHandSelection();
let turnDirection: -1 | 1 | undefined;
let detector: HandLandmarker;
let paperMethod: PaperMethod;
let autoCalibrate = createPageAutoCalibrator();
let trackSurface = createPageSurfaceTracker();
let edgeGeneration = 0;
let scanEdge: ReturnType<typeof createPageEdgeScanner> | undefined;
let paperCanvas: OffscreenCanvasRenderingContext2D | null = null;
let redCorners = createRedCornerTracker();
let calibrateRedCorners: boolean | Point[] = false;
let redSettings = defaultRedCornerSettings;
let editingRedCorners = false;
let lastRedAnchors: Point[] = [];
let prevBookPatch: Uint8Array | undefined;
const bookMotionHistory: {time: number; u: number}[] = [];

function sampleBookMotion(image: ImageData, anchors: Point[], time: number): {motionDir?: -1 | 1; motionEnergy: number} {
  const homography = createBookHomography(anchors);
  if (!homography) {
    prevBookPatch = undefined;
    bookMotionHistory.length = 0;
    return {motionEnergy: 0};
  }
  const gw = 32, gh = 16;
  const patch = new Uint8Array(gw * gh);
  const {data, width, height} = image;
  for (let row = 0; row < gh; row++) {
    const v = -0.25 + (row / (gh - 1)) * 1.3;
    for (let col = 0; col < gw; col++) {
      const u = col / (gw - 1);
      const pt = homography.unproject({x: u, y: v});
      if (!pt) continue;
      const px = Math.round(pt.x * width);
      const py = Math.round(pt.y * height);
      if (px < 0 || px >= width || py < 0 || py >= height) continue;
      const idx = (py * width + px) * 4;
      patch[row * gw + col] = Math.round(data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114);
    }
  }
  if (!prevBookPatch) {
    prevBookPatch = patch;
    return {motionEnergy: 0};
  }
  let total = 0, weightedU = 0;
  for (let row = 0; row < gh; row++) {
    for (let col = 0; col < gw; col++) {
      const i = row * gw + col;
      const diff = Math.abs(patch[i] - prevBookPatch[i]);
      if (diff >= 18) {
        total += diff;
        weightedU += diff * (col / (gw - 1));
      }
    }
  }
  prevBookPatch = patch;
  const energy = total / (gw * gh * 255);
  while (bookMotionHistory.length && time - bookMotionHistory[0].time > 350) bookMotionHistory.shift();
  if (energy >= 0.015 && total > 0) bookMotionHistory.push({time, u: weightedU / total});
  let motionDir: -1 | 1 | undefined;
  if (bookMotionHistory.length >= 2) {
    const firstU = bookMotionHistory[0].u;
    const lastU = bookMotionHistory[bookMotionHistory.length - 1].u;
    const du = lastU - firstU;
    if (Math.abs(du) >= 0.16) {
      if (du < 0 && firstU >= 0.48 && lastU <= 0.56) motionDir = 1;
      else if (du > 0 && firstU <= 0.52 && lastU >= 0.44) motionDir = -1;
    }
  }
  return {motionDir, motionEnergy: energy};
}

scope.onmessage = async ({data}) => {
  try {
    if (data.type === 'reset-pinch') {
      pinch?.reset();
      pinchHandSelector.reset();
      pinchAnchorX = pinchLastX = undefined;
      swipe.reset();
      return;
    }
    if (data.type === 'red-corner-calibration') {
      calibrateRedCorners = data.points ?? true;
      return;
    }
    if (data.type === 'red-corner-settings') {
      redSettings = data.settings;
      redCorners.resetTracking();
      return;
    }
    if (data.type === 'red-corner-editing') {
      editingRedCorners = data.editing;
      redCorners.resetTracking();
      return;
    }
    if (data.type === 'edge-calibration') {
      edgeGeneration = data.generation;
      scanEdge = data.calibration ? createPageEdgeScanner(data.calibration as EdgeCalibration) : undefined;
      autoCalibrate = createPageAutoCalibrator();
      trackSurface = createPageSurfaceTracker();
      return;
    }
    if (data.type === 'init') {
      if (data.mode === 'paper') paperMethod = data.paperMethod;
      if (paperMethod === 'red-corners-browser') {
        redCorners = createRedCornerTracker(data.redAnchors);
        lastRedAnchors = data.redAnchors ?? [];
        prevBookPatch = undefined;
        bookMotionHistory.length = 0;
        redSettings = data.redSettings;
        editingRedCorners = data.editingRedCorners;
      }
      if (data.mode === 'paper' && paperMethod !== 'hand-track') {
        paperCanvas = new OffscreenCanvas(1, 1).getContext('2d', {willReadFrequently: true});
        if (!paperCanvas) throw new Error('Paper tracking canvas unavailable');
        scope.postMessage({type: 'ready'});
        return;
      }
      const handTrack = paperMethod === 'hand-track';
      pinch = createHandPinch(handTrack);
      if (handTrack) {
        bookCanvas = new OffscreenCanvas(160, 120).getContext('2d', {willReadFrequently: true});
        if (!bookCanvas) throw new Error('Book location canvas unavailable');
      }
      const asset = (path: string) => data.embedded?.[path] ?? data.base + path;
      const simd = await FilesetResolver.isSimdSupported();
      const runtime = 'mediapipe/vision_wasm' + (simd ? '' : '_nosimd') + '_internal';
      const files = {wasmLoaderPath: asset(runtime + '.js'), wasmBinaryPath: asset(runtime + '.wasm')};
      const commonOptions = {
        canvas: new OffscreenCanvas(640, 480),
        runningMode: 'VIDEO' as const,
        numHands: 2,
        minHandDetectionConfidence: handTrack ? .40 : .34,
        minHandPresenceConfidence: .32,
        minTrackingConfidence: handTrack ? .45 : .28,
      };
      const modelAssetPath = asset('models/hand_landmarker.task');
      // Run MediaPipe on CPU (XNNPACK SIMD WASM) in the dedicated worker thread
      // so hand tracking never contends with Three.js WebGL page rendering on the GPU.
      detector = await HandLandmarker.createFromOptions(files, {
        ...commonOptions,
        baseOptions: {modelAssetPath, delegate: 'CPU'},
      });
      scope.postMessage({type: 'ready'});
      return;
    }
    const bitmap: ImageBitmap = data.bitmap;
    let transferred = false;
    try {
      if (paperCanvas) {
        const {width, height} = bitmap;
        if (paperCanvas.canvas.width !== width || paperCanvas.canvas.height !== height) {
          paperCanvas.canvas.width = width;
          paperCanvas.canvas.height = height;
        }
        let tracking = {};
        if (paperMethod !== 'edge-manual' || scanEdge) {
          paperCanvas.drawImage(bitmap, 0, 0);
          const image = paperCanvas.getImageData(0, 0, width, height);
          if (paperMethod === 'red-corners-browser') {
            const markers = findPageMarkers(image, 'red', redSettings.minS, redSettings.minV);
            const {motionDir, motionEnergy} = lastRedAnchors.length === 4 && !editingRedCorners
              ? sampleBookMotion(image, lastRedAnchors, data.time)
              : {motionDir: undefined, motionEnergy: 0};
            const red = redCorners.sample(markers, data.time, calibrateRedCorners, {
              width, height, radius: redSettings.radius, editing: editingRedCorners,
              flightMarkers: markers, motionDir, motionEnergy, allowSingleSideFallback: false,
            });
            lastRedAnchors = red.anchors;
            tracking = {red, markers, calibrationAttempt: Boolean(calibrateRedCorners), manualCalibration: Array.isArray(calibrateRedCorners)};
            calibrateRedCorners = false;
          } else if (paperMethod === 'marker') {
            tracking = {markers: findPageMarkers(image)};
          } else if (paperMethod === 'surface') {
            tracking = {surface: trackSurface(pageLuma(image), data.time, data.canPinch)};
          } else if (scanEdge) {
            const edge = scanEdge(pageLuma(image));
            tracking = {edge, edgeInvalidSize: !edge};
          } else {
            const auto = autoCalibrate(pageLuma(image), data.time);
            tracking = {auto};
          }
        }
        const frame = {type: 'frame', paper: true, edgeGeneration, ...tracking, time: data.time};
        if (data.diagnostics) {
          scope.postMessage({...frame, bitmap}, [bitmap]);
          transferred = true;
        } else {
          scope.postMessage(frame);
        }
        return;
      }
      const {landmarks, handedness} = detector.detectForVideo(bitmap, data.time);
      const aspect = bitmap.width / bitmap.height;
      const handTrack = paperMethod === 'hand-track';
      const wasFollowing = handPage.active;
      const locating = !wasFollowing && data.time - lastBookScan >= 130;
      let bookFrame;
      if (bookCanvas && (locating || wasFollowing)) {
        const width = bookCanvas.canvas.width, height = Math.round(width / aspect);
        if (height !== bookCanvas.canvas.height) bookCanvas.canvas.height = height;
        bookCanvas.drawImage(bitmap, 0, 0, width, height);
        bookFrame = bookPaperFrame(bookCanvas.getImageData(0, 0, width, height));
        if (locating) {
          bookRegion = bookLocator.sample(bookFrame, data.time);
          lastBookScan = data.time;
        }
      }
      const candidates = landmarks.map((points, index) => ({
        points,
        side: handedness[index]?.[0]?.categoryName,
      }));
      const selection = handTrack ? handSelection.select(candidates, bookRegion, wasFollowing) : undefined;
      if (selection?.switched) {
        pinch = createHandPinch(true);
        handPage.resetHand();
      }
      const selectedPinchHand = handTrack ? undefined : pinchHandSelector.select(candidates, aspect, data.time, pinch.pinching);
      if (!handTrack && pinchHandSelector.switched && !pinch.pinching) {
        pinch.reset();
        swipe.reset();
      }
      const hand = handTrack ? selection?.hand?.points : selectedPinchHand?.points;
      const otherHands = landmarks.filter(points => points !== hand);
      if (bookFrame && !wasFollowing) paperEvidence.observeRest(bookFrame, bookRegion, hand ?? [], otherHands);
      const enabled = data.canPinch && (!handTrack || paperEvidence.ready);
      let grip = pinch.sample(hand, data.time, aspect, enabled);
      if (!handTrack && (pinch.pinching || grip)) {
        // Keep palm motion updated during pinch drags so momentum is ready if blur drops the grip.
        swipe.observe(hand, data.time, aspect);
      }
      if (grip?.kind === 'grab') {
        pinchAnchorX = grip.anchorX ?? grip.x;
        pinchLastX = grip.x;
      } else if (grip?.kind === 'move') {
        pinchLastX = grip.x;
      } else if (grip?.kind === 'release' || grip?.kind === 'cancel') {
        const motion = !handTrack ? swipe.getMotion(data.time) : {speed: 0};
        if (motion.dir !== undefined && motion.speed > 0) {
          grip = {...grip, assistDir: motion.dir, assistVel: motion.speed};
        }
        swipeSuppressUntil = data.time + 600;
        const endX = grip.kind === 'release' && grip.x !== undefined ? grip.x : pinchLastX;
        const travelDir = pinchAnchorX !== undefined && endX !== undefined && Math.abs(endX - pinchAnchorX) >= .02
          ? (endX < pinchAnchorX ? 1 : -1)
          : motion.dir;
        if (travelDir !== undefined) {
          swipe.suppressReturn(travelDir, data.time);
        }
        pinchAnchorX = pinchLastX = undefined;
      }
      const swipeEnabled = !handTrack && Boolean(data.canSwipe) && !pinch.pinching && !grip && data.time >= swipeSuppressUntil;
      const direction = !handTrack && !pinch.pinching && !grip
        ? swipe.sample(hand, data.time, aspect, swipeEnabled)
        : undefined;
      if (direction) {
        pinch.reset();
        pinchAnchorX = pinchLastX = undefined;
      }
      const handTurn = handTrack ? handPage.sample(grip, selection?.hand?.center, data.time, enabled, bookRegion) : undefined;
      if (bookFrame && (wasFollowing || handPage.active)) paperEvidence.observeTurn(bookFrame, hand ?? [], otherHands);
      const paperConfirmed = paperEvidence.confirmed;
      const paperUnconfirmed = handTurn?.kind === 'land' && handTurn.complete && !paperConfirmed;
      const paperHand = paperEvidence.resolve(handTurn);
      if (paperHand?.kind === 'track') turnDirection = paperHand.direction;
      if (paperHand?.kind === 'land' && paperHand.complete && turnDirection) handPage.completed(turnDirection, data.time);
      if (wasFollowing && !handPage.active) {
        paperEvidence.resetTurn();
        turnDirection = undefined;
      }
      const frame = {
        type: 'frame',
        direction,
        grip: handTrack ? undefined : grip,
        pinching: pinch.pinching,
        paperHand,
        paperConfirmed,
        paperUnconfirmed,
        time: data.time,
      };
      if (data.diagnostics) {
        scope.postMessage({...frame, bitmap, hand, otherHands, bookRegion, paperReady: paperEvidence.ready}, [bitmap]);
        transferred = true;
      } else if (data.wantHand) {
        scope.postMessage({...frame, hand});
      } else {
        scope.postMessage(frame);
      }
    } finally {
      if (!transferred) bitmap.close();
    }
  } catch (error) {
    scope.postMessage({type: 'error', message: String(error)});
  }
};
