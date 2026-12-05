import './visionWorkerRuntime';
import {FilesetResolver, HandLandmarker} from '@mediapipe/tasks-vision';
import {createHandPinch} from './handPinch';
import {createHandPageTracker} from './handPage';
import {bookPaperFrame, createBookRegionTracker, type BookRegion} from './bookRegion';
import {createPaperTurnEvidence} from './paperTurnEvidence';
import {createPaperHandSelection} from './paperHandSelection';
import {createHandSwipe} from './handSwipe';
import {createPageSurfaceTracker} from './pageSurface';
import {createPageAutoCalibrator} from './pageAutoCalibration';
import type {PaperMethod} from './handCameraDebug';
import {findPageMarkers} from './physicalPage';
import {createPageEdgeScanner, pageLuma, type EdgeCalibration} from './pageEdge';
import {createRedCornerTracker, defaultRedCornerSettings} from './redCornerTracker';
import type {Point} from './physicalPage';

const scope = self as unknown as {
  onmessage: (event: MessageEvent) => void;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};
const swipe = createHandSwipe();
let pinch: ReturnType<typeof createHandPinch>;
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

scope.onmessage = async ({data}) => {
  try {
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
      detector = await HandLandmarker.createFromOptions(files, {
        canvas: new OffscreenCanvas(320, 240),
        baseOptions: {modelAssetPath: asset('models/hand_landmarker.task'), delegate: 'CPU'},
        runningMode: 'VIDEO',
        numHands: handTrack ? 2 : 1,
        minHandDetectionConfidence: handTrack ? .40 : .55,
        minHandPresenceConfidence: handTrack ? .40 : .5,
        minTrackingConfidence: .5,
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
            const red = redCorners.sample(markers, data.time, calibrateRedCorners, {
              width, height, radius: redSettings.radius, editing: editingRedCorners,
            });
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
      const selection = handTrack ? handSelection.select(landmarks.map((points, index) => ({
        points,
        side: handedness[index]?.[0]?.categoryName,
      })), bookRegion, wasFollowing) : undefined;
      if (selection?.switched) {
        pinch = createHandPinch(true);
        handPage.resetHand();
      }
      const hand = handTrack ? selection?.hand?.points : landmarks[0];
      const otherHands = handTrack ? landmarks.filter(points => points !== hand) : [];
      if (bookFrame && !wasFollowing) paperEvidence.observeRest(bookFrame, bookRegion, hand ?? [], otherHands);
      const enabled = data.canPinch && (!handTrack || paperEvidence.ready);
      const grip = pinch.sample(hand, data.time, aspect, enabled);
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
      const direction = handTrack ? undefined :
        swipe.sample(hand, data.time, aspect, data.canSwipe && !pinch.blocksSwipe(data.time));
      const frame = {type: 'frame', grip: handTrack ? undefined : grip, direction, paperHand, paperConfirmed, paperUnconfirmed, time: data.time};
      if (data.diagnostics) {
        scope.postMessage({...frame, bitmap, hand, otherHands, bookRegion, paperReady: paperEvidence.ready, pinching: pinch.pinching}, [bitmap]);
        transferred = true;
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
