/// <reference types="vite/client" />
import HandWorker from './handCamera.worker?worker&inline';
import {HAND_PINCH_LOSS_MS, PINCH_LOSS_MS, pinchDragDirection, pinchDragProgress, type PinchEvent} from './handPinch';
import {createHandCameraDebug, type CameraMode, type PaperMethod} from './handCameraDebug';
import {createHandViewfinder, type ViewfinderDragInfo} from './handViewfinder';
import type {ExhibitionPhase} from './exhibitionMode';
import {calibratePageGeometry, createPhysicalPageTracker, type Marker, type MarkerPair, type PageTurnEvent} from './physicalPage';

import type {createPageSurfaceTracker} from './pageSurface';
import {createPageEdgeTracker, type EdgeCalibration, type LumaFrame} from './pageEdge';
import {connectRedCornerTracker, redCornerOutcomes, supportsRedCornerBridge, type RedCornerTurnResult} from './redCornerBridge';
import {defaultRedCornerSettings, type createRedCornerTracker} from './redCornerTracker';

type CameraAssets = Record<string, string>;
const reconnectDelays = [500, 1000, 2000, 4000];
const videoStallMs = 2500;
const stableCaptureMs = 10000;
declare global {
  interface Window {
    __carapaceCameraAssets?: CameraAssets;
  }
}

type CameraControls = {
  onSwipe: (direction: -1 | 1, time: number) => void;
  onRedCornerTurn: (direction: -1 | 1) => RedCornerTurnResult;
  onPinch: (event: PinchEvent, time: number) => boolean | void;
  canSwipe: () => boolean;
  canPinch: () => boolean;
  onPaper: (event: PageTurnEvent, time: number, animateLanding?: boolean) => void;
  canPaper: () => boolean;
  onHandPresence?: (present: boolean, time: number) => void;
  onModeChange?: (mode: CameraMode) => void;
  onDebugVisibilityChange?: (visible: boolean) => void;
  onExhibitionToggle?: (enabled: boolean) => void;
  onExhibitionTestPreview?: () => void;
};

export type HandCameraHandle = {
  stop: () => void;
  setExhibitionPhase: (phase: ExhibitionPhase) => void;
  setSpread: (index: number, totalSpreads: number) => void;
  setExhibitionInfo: (enabled: boolean, statusText: string) => void;
};

export function startHandCamera({
  onSwipe, onRedCornerTurn, onPinch, canSwipe, canPinch, onPaper, canPaper,
  onHandPresence, onModeChange, onDebugVisibilityChange, onExhibitionToggle, onExhibitionTestPreview,
}: CameraControls): HandCameraHandle {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  const frameInterval = 1000 / 30;
  let worker: Worker | null = null;
  let stream: MediaStream | null = null;
  let timer = 0, pinchTimer = 0, lastVideoTime = -1, frameCallback = 0;
  let reconnectTimer = 0, reconnectAttempts = 0;
  let pending = false, destroyed = false, failed = false, pageHidden = false;
  let captureVersion = 0;
  const cameraRequest = new URLSearchParams(location.search).get('camera');
  const startWithRedCorners = cameraRequest === 'red-corners' || cameraRequest === 'red-corners-browser';
  let mode: CameraMode = startWithRedCorners ? 'paper' : 'hand', deviceId = '';
  let paperMethod: PaperMethod = startWithRedCorners
    ? (cameraRequest === 'red-corners' && supportsRedCornerBridge() ? 'red-corners' : 'red-corners-browser')
    : 'surface';
  let stopRedCorners: (() => void) | undefined;
  const usesRedCorners = () => mode === 'paper' && paperMethod === 'red-corners';
  const usesBrowserRedCorners = () => mode === 'paper' && paperMethod === 'red-corners-browser';
  let redAnchors: Marker[] = [];
  let redSettings = defaultRedCornerSettings;
  let editingRedCorners = false;
  let reverseRedDirection = true;
  let redTurnMessage = {text: '', until: 0};
  const tracksHandPage = () => mode === 'paper' && paperMethod === 'hand-track';
  let edgeGeneration = 0;
  const pageTracker = createPhysicalPageTracker();
  const edgeTracker = createPageEdgeTracker();
  const flatFrames: LumaFrame[] = [];
  const poses: MarkerPair[] = [];
  let pagePath: MarkerPair[] | undefined;
  let hinge: MarkerPair | undefined;
  let latestMarkers: Marker[] = [], markersTime = -Infinity;
  let paperStatus = '等待摄像头画面';
  let paperUnconfirmedUntil = 0;
  let guides: readonly MarkerPair[] | undefined;
  const poseNames = ['把要翻的纸页放平在左侧', '把同一页竖起至约 90°', '把同一页放平在右侧'];
  const active = () => !destroyed && !failed && !pageHidden && !document.hidden;
  const viewfinder = createHandViewfinder();
  let viewfinderDrag: (ViewfinderDragInfo & {palm: number}) | undefined;

  const debug = createHandCameraDebug({
    changeMode(next) {
      if (next === mode) return;
      mode = next;
      debug.setMode(next);
      viewfinder.setMode(next);
      onModeChange?.(next);
      restartMode();
    },
    changePaperMethod(next) {
      if (next === paperMethod) return;
      paperMethod = next;
      debug.setPaperMethod(next);
      resetCalibration();
      restartMode();
    },
    captureEdgePose(pair, frame) {
      if (flatFrames.length && (flatFrames[0].width !== frame.width || flatFrames[0].height !== frame.height)) {
        resetCalibration();
        updateCalibration('画面尺寸变了，请重新校准。');
        return;
      }
      if (poses.length !== 1) flatFrames.push(frame);
      savePose(pair);
    },
    changeDevice(next) {
      if (!supported || next === deviceId) return;
      deviceId = next;
      clearReconnect(true);
      stop();
      resetCalibration();
      failed = false;
      void start();
    },
    changeRedDirection(reverse) {
      reverseRedDirection = reverse;
    },
    changeRedSettings(settings) {
      redSettings = settings;
      worker?.postMessage({type: 'red-corner-settings', settings});
    },
    editRedCorners(editing) {
      editingRedCorners = editing;
      redTurnMessage = {text: '', until: 0};
      worker?.postMessage({type: 'red-corner-editing', editing});
    },
    saveRedCorners(points) {
      if (!worker) return false;
      worker.postMessage({type: 'red-corner-calibration', points});
      return true;
    },
    calibrate() {
      if (usesBrowserRedCorners()) {
        if (worker) worker.postMessage({type: 'red-corner-calibration'});
        else updateCalibration('请先允许摄像头访问并等待预览画面。');
        return;
      }
      if (pagePath || mode !== 'paper') return;
      if (paperMethod === 'edge' || paperMethod === 'surface' || tracksHandPage() || usesRedCorners()) return;
      if (paperMethod === 'edge-manual') {
        if (!debug.freezeEdgePose()) updateCalibration('请等预览画面出现。');
        return;
      }
      if (performance.now() - markersTime > 500 || latestMarkers.length !== 2) {
        updateCalibration('请让画面里只出现两个洋红色标记。');
        return;
      }
      const [top, bottom] = [...latestMarkers].sort((a, b) => a.y - b.y);
      if (bottom.y - top.y < .15) {
        updateCalibration('请拉开两个标记的上下间距。');
        return;
      }
      savePose([top, bottom]);
    },
    resetCalibration,
    onVisibilityChange(visible) {
      viewfinder.setDebugOpen(visible);
      onDebugVisibilityChange?.(visible);
    },
    changeExhibitionEnabled(enabled) {
      onExhibitionToggle?.(enabled);
    },
    startExhibitionPreview() {
      onExhibitionTestPreview?.();
    },
  });
  debug.setPaperMethod(paperMethod);
  debug.setMode(mode);
  viewfinder.setMode(mode);
  onModeChange?.(mode);
  const supported = isSecureContext && typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function';

  function restartMode() {
    clearReconnect(true);
    stopRedCorners?.();
    stopRedCorners = undefined;
    if (usesRedCorners()) stop();
    else stopWorker();
    failed = false;
    updateCalibration();
    if (active() && stream) startWorker();
    else void start();
  }

  function sendEdgeCalibration() {
    if (mode === 'paper' && !usesBrowserRedCorners() && (paperMethod !== 'marker' && paperMethod !== 'hand-track') && worker) {
      worker?.postMessage({
        type: 'edge-calibration',
        generation: ++edgeGeneration,
        calibration: pagePath ? {path: pagePath, hinge, flatFrames} : undefined,
      });
    }
  }

  function savePose(pair: MarkerPair) {
    poses.push(pair);
    if (poses.length === 3) {
      const geometry = calibratePageGeometry(poses);
      if (!geometry) {
        resetCalibration();
        updateCalibration('校准失败。请固定摄像头，保持书脊在画面中大致竖直。');
        return;
      }
      ({path: pagePath, hinge} = geometry);
      pageTracker.configure(pagePath);
      edgeTracker.reset();
      sendEdgeCalibration();
    }
    updateCalibration();
  }

  function updateCalibration(message = '') {
    if (usesBrowserRedCorners()) {
      debug.setCalibration(message || (redAnchors.length
        ? '校准完成。将实体书与电子书对齐到同一跨页。移动书或摄像头后请重新校准。'
        : '固定摄像头。平放书本，让书脊大致竖直，并让四个外角的红点入镜，再点校准。'), !!redAnchors.length);
      return;
    }
    if (usesRedCorners()) {
      debug.setCalibration('摄像头由 Python 管理。平放书本，让四个红点完整入镜，在 OpenCV 窗口按 C 校准，按 Q 退出。');
      return;
    }
    if (paperMethod === 'surface') {
      debug.setCalibration('固定摄像头，让书和抬起的纸页完整入镜。书平放、出现黄色框后，将两本书对齐。浅绿点是跟到的纸面特征。移动书或镜头后请重新校准。');
      return;
    }
    if (paperMethod === 'hand-track') {
      debug.setCalibration('无需校准。等预览框出书页，从书页或读者侧虚线区域起手。系统会结合手势和纸页动作。');
      return;
    }
    if (pagePath) {
      debug.setCalibration('校准完成。让实体书和电子书对齐到同一跨页。移动书或摄像头后，请重新校准。', true);
      return;
    }
    if (paperMethod === 'edge') {
      debug.setCalibration(message || '固定书和摄像头，露出左右两侧纸边。等预览标出两条边后，用约 3–4 秒翻过一整页并放平。');
      return;
    }
    const setup = poses.length === 0
      ? paperMethod === 'edge-manual'
        ? '白纸下垫哑光深色桌垫，固定书和摄像头。每次定格后，在预览里点纸页远离书脊的两个角。'
        : '只留一张带两个洋红色标记的纸入镜，标记沿纸页外缘上下分开。'
      : '';
    debug.setCalibration(`${message}${setup}${poses.length + 1}/3 · ${poseNames[poses.length]}`);
  }

  function cancelPaper() {
    pageTracker.reset();
    edgeTracker.reset();
    guides = undefined;
    paperStatus = '等待摄像头画面';
    paperUnconfirmedUntil = 0;
    onPaper({kind: 'cancel'}, performance.now());
  }

  function resetCalibration() {
    redAnchors = [];
    redTurnMessage = {text: '', until: 0};
    poses.length = 0;
    flatFrames.length = 0;
    debug.clearFrozen();
    pagePath = hinge = undefined;
    pageTracker.configure();
    sendEdgeCalibration();
    cancelPaper();
    updateCalibration();
  }

  function cancelPinch() {
    clearTimeout(pinchTimer);
    pinchTimer = 0;
    viewfinderDrag = undefined;
    worker?.postMessage({type: 'reset-pinch'});
    onPinch({kind: 'cancel'}, performance.now());
  }

  function handleHandPage(event: PageTurnEvent, time: number) {
    clearTimeout(pinchTimer);
    pinchTimer = 0;
    onPaper(event, time, true);
    paperStatus = event.kind === 'track' ? `翻页进度 · ${Math.round(event.progress * 100)}%`
      : event.kind === 'cancel' ? '跟踪丢失 · 已退回'
      : event.complete ? '已翻页' : '已退回';
    if (event.kind === 'track') {
      pinchTimer = window.setTimeout(() => {
        pinchTimer = 0;
        onPaper({kind: 'cancel'}, performance.now());
        paperStatus = '跟踪丢失 · 已退回';
      }, Math.max(0, time + PINCH_LOSS_MS + frameInterval - performance.now()));
    }
  }

  function stopWorker() {
    clearTimeout(timer);
    if (frameCallback) video.cancelVideoFrameCallback(frameCallback);
    frameCallback = 0;
    if (pinchTimer) cancelPinch();
    viewfinderDrag = undefined;
    worker?.terminate();
    worker = null;
    lastVideoTime = -1;
    latestMarkers = [];
    markersTime = -Infinity;
    cancelPaper();
  }

  function stop() {
    ++captureVersion;
    stopWorker();
    viewfinder.setActive(false);
    video.pause();
    video.srcObject = null;
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    if (!destroyed && !failed) debug.setStatus('摄像头已暂停');
  }

  function clearReconnect(resetAttempts = false) {
    clearTimeout(reconnectTimer);
    reconnectTimer = 0;
    if (resetAttempts) reconnectAttempts = 0;
  }

  function recover(message: string, retryable = true) {
    failed = !retryable || reconnectAttempts >= reconnectDelays.length;
    stop();
    if (failed) {
      debug.setStatus(retryable ? `${message} · 重连失败，请重新选择摄像头或刷新页面` : message);
      return;
    }
    if (!active()) return;
    debug.setStatus(`${message} · 正在重连（${reconnectAttempts + 1}/${reconnectDelays.length}）`);
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = 0;
      void start();
    }, reconnectDelays[reconnectAttempts++]);
  }

  function startWorker() {
    if (worker) return;
    debug.setStatus(mode === 'paper' ? '正在启动实体书跟踪' : '正在启动手势跟踪');
    const current = new HandWorker();
    worker = current;
    const watchFrames = typeof video.requestVideoFrameCallback === 'function';
    let presentedFrame = 0;
    let waitingForFrame = false;
    const watchFrame = (_now: number, metadata: VideoFrameCallbackMetadata) => {
      if (worker !== current) return;
      presentedFrame = metadata.presentedFrames;
      frameCallback = video.requestVideoFrameCallback(watchFrame);
      if (waitingForFrame && presentedFrame !== lastVideoTime) {
        waitingForFrame = false;
        clearTimeout(timer);
        void tick();
      }
    };
    if (watchFrames) frameCallback = video.requestVideoFrameCallback(watchFrame);
    let lastCaptureAt = performance.now();
    let lastHandSeenAt = performance.now();
    let firstProcessedAt: number | undefined;
    const schedule = (delay: number) => {
      clearTimeout(timer);
      timer = window.setTimeout(tick, delay);
    };
    const tick = async () => {
      if (worker !== current) return;
      waitingForFrame = false;
      const frameTime = watchFrames ? presentedFrame : video.currentTime;
      if (video.readyState < 2 || (watchFrames && presentedFrame === 0) || frameTime === lastVideoTime) {
        const stalledFor = performance.now() - lastCaptureAt;
        if (stalledFor > videoStallMs) {recover('摄像头画面没有更新'); return;}
        if (mode === 'paper' && stalledFor > 550 && Number.isFinite(markersTime)) {
          cancelPaper();
          paperStatus = '摄像头画面暂停 · 已停止跟踪';
          debug.setStatus(paperStatus);
          latestMarkers = [];
          markersTime = -Infinity;
        }
        if (watchFrames) {
          waitingForFrame = true;
          schedule(120);
        } else {
          schedule(8);
        }
        return;
      }
      lastVideoTime = frameTime;
      const time = performance.now();
      lastCaptureAt = time;
      const swipeEnabled = mode === 'hand' && canSwipe();
      const pinchEnabled = mode === 'paper' ? canPaper() : canPinch();
      try {
        const vw = video.videoWidth || 640;
        const vh = video.videoHeight || 360;
        timer = window.setTimeout(() => recover('读取摄像头画面超时'), 5000);
        const bitmap = vw > 640
          ? await createImageBitmap(video, {resizeWidth: 640, resizeHeight: Math.round(640 * vh / vw)})
          : await createImageBitmap(video);
        if (worker !== current) {bitmap.close(); return;}
        const wantHand = !debug.visible && viewfinder.wantsFrame;
        try {current.postMessage({type: 'frame', bitmap, time, diagnostics: debug.visible, wantHand, canSwipe: swipeEnabled, canPinch: pinchEnabled}, [bitmap]);}
        catch (error) {bitmap.close(); throw error;}
        clearTimeout(timer);
        timer = window.setTimeout(() => recover('摄像头追踪处理超时'), 5000);
      } catch {
        if (worker === current) recover('读取摄像头画面失败');
      }
    };

    current.onerror = () => {if (worker === current) recover('摄像头追踪程序中断');};
    current.onmessage = ({data}) => {
      if (worker !== current) {data.bitmap?.close(); return;}
      clearTimeout(timer);
      if (data.type === 'ready') debug.setStatus('等待摄像头画面');
      if (data.type === 'error') {recover('摄像头追踪程序出错'); return;}
      if (data.type === 'frame' && reconnectAttempts) {
        const now = performance.now();
        firstProcessedAt ??= now;
        if (now - firstProcessedAt >= stableCaptureMs) reconnectAttempts = 0;
      }
      const elapsed = performance.now() - data.time;
      const gripStaleMs = Math.max(HAND_PINCH_LOSS_MS + 200, 750);
      const watchdogMs = HAND_PINCH_LOSS_MS + 250;
      if (data.grip && (elapsed < gripStaleMs || data.grip.kind === 'release' || data.grip.kind === 'cancel')) {
        const grip: PinchEvent = data.grip;
        clearTimeout(pinchTimer);
        pinchTimer = 0;
        const accepted = onPinch(grip, data.time);
        if ((grip.kind === 'grab' || grip.kind === 'move') && accepted === false) {
          viewfinderDrag = undefined;
          current.postMessage({type: 'reset-pinch'});
        } else if (grip.kind === 'grab') {
          viewfinderDrag = {
            anchorX: grip.x,
            anchorY: grip.y,
            palm: grip.palm,
            progress: 0,
            readyToCommit: false,
          };
          pinchTimer = window.setTimeout(cancelPinch, Math.max(0, watchdogMs - elapsed));
        } else if (grip.kind === 'move') {
          if (viewfinderDrag) {
            viewfinderDrag.palm = grip.palm;
            const dx = grip.x - viewfinderDrag.anchorX;
            const dy = grip.y - viewfinderDrag.anchorY;
            if (viewfinderDrag.direction === undefined || viewfinderDrag.progress < 0.08) {
              const nextDir = pinchDragDirection(dx, dy, grip.palm);
              if (nextDir !== undefined) viewfinderDrag.direction = nextDir;
            }
            if (viewfinderDrag.direction !== undefined) {
              const progress = pinchDragProgress(dx, viewfinderDrag.direction, grip.palm);
              viewfinderDrag.progress = progress;
              viewfinderDrag.readyToCommit = progress >= 0.22;
            }
          }
          pinchTimer = window.setTimeout(cancelPinch, Math.max(0, watchdogMs - elapsed));
        } else {
          viewfinderDrag = undefined;
        }
      } else if (data.type === 'frame' && !data.pinching && pinchTimer && !tracksHandPage()) {
        clearTimeout(pinchTimer);
        pinchTimer = 0;
        viewfinderDrag = undefined;
      } else if (data.type === 'frame' && !data.pinching) {
        viewfinderDrag = undefined;
      }
      if (data.direction && elapsed < 400) {
        onSwipe(data.direction, data.time);
      }
      if (data.paperHand && elapsed < PINCH_LOSS_MS) {
        handleHandPage(data.paperHand, data.time);
        paperUnconfirmedUntil = data.paperUnconfirmed ? performance.now() + 1000 : 0;
      }
      if (usesBrowserRedCorners() && data.red) {
        const red: ReturnType<ReturnType<typeof createRedCornerTracker>['sample']> = data.red;
        redAnchors = red.anchors;
        if (data.calibrationAttempt) {
          if (data.manualCalibration) debug.finishRedCalibration(red.calibrationSucceeded);
          updateCalibration(red.calibrationSucceeded ? '' : '四个范围内需要各有一个红点。请调整位置、阈值或半径后重试。');
        }
        if (red.direction && elapsed < 350 && !editingRedCorners) {
          const direction = reverseRedDirection ? -red.direction as -1 | 1 : red.direction;
          redTurnMessage = {text: redCornerOutcomes[onRedCornerTurn(direction)], until: performance.now() + 900};
        }
        paperStatus = editingRedCorners ? '正在调整四角 · 翻页已暂停'
          : performance.now() < redTurnMessage.until ? redTurnMessage.text
          : red.ready ? `红点 ${red.occupied.filter(Boolean).length}/4 · ${red.phase === 'turn' ? '正在识别翻页' : '等待翻页'}`
            : '等待校准四个红点';
      } else if (data.paper && (elapsed < 350 || data.auto?.calibration) &&
          (paperMethod === 'marker' || data.edgeGeneration === edgeGeneration)) {
        latestMarkers = data.markers ?? [];
        markersTime = data.time;
        if (paperMethod === 'surface') {
          const surface: ReturnType<ReturnType<typeof createPageSurfaceTracker>> | undefined = data.surface;
          if (surface) {
            if (surface.event && (surface.event.kind !== 'track' || canPaper())) onPaper(surface.event, data.time, true);
            if (surface.event?.kind === 'track') {
              paperStatus = `翻页进度 ${Math.round(surface.event.progress * 100)}% · ${surface.points?.length ? `纸面点 ${surface.points.length}` : '纸页轮廓'}`;
            } else if (surface.status !== 'tracking') {
              paperStatus = {
                settling: '请将书页平放 · 正在等画面稳定',
                locating: '未定位平放书页 · 请让全书入镜并使用深色哑光桌垫',
                ready: surface.counts ? `等待翻页 · 纸面点 左 ${surface.counts[0]} / 右 ${surface.counts[1]}` : '等待翻页',
                arming: '看到纸页抬起 · 正在确认方向',
                unsupported: '画面有变化 · 尚未确认是纸页在翻动',
                rearming: '等待书页放平 · 正在准备下一次翻页',
                busy: '电子书正在完成动作 · 请等书页停稳',
                occluded: '暂时看不到纸页 · 保持当前进度',
                landed: '已翻页',
                returned: '纸页已回到原侧',
                lost: '跟踪丢失 · 电子页已退回',
                moved: '两侧书页同时移位 · 请放平书页并重新校准',
              }[surface.status];
            }
          }
        } else if (!pagePath) {
          if (paperMethod === 'edge') {
            const learned: EdgeCalibration | undefined = data.auto?.calibration;
            if (learned) {
              ({path: pagePath, hinge} = learned);
              flatFrames.push(...learned.flatFrames);
              edgeTracker.reset();
              sendEdgeCalibration();
              updateCalibration();
              paperStatus = '自动校准完成 · 等待翻页';
              guides = undefined;
            } else if (data.auto) {
              guides = data.auto.guides;
              paperStatus = {
                steady: '正在等待画面稳定 · 请暂时保持书和摄像头静止',
                flat: '未找到两侧纸边 · 请露出书页外缘，或在书下垫深色哑光纸',
                ready: '已找到书页 · 请慢慢翻过一整页',
                turning: '正在识别 · 请将这一页翻到另一边放平',
                retry: '本次未完成 · 请将书页放平，再慢慢翻一整页',
              }[data.auto.status as 'steady' | 'flat' | 'ready' | 'turning' | 'retry'];
            }
          } else {
            paperStatus = paperMethod === 'edge-manual' ? '等待校准纸边' : `识别到 ${latestMarkers.length} 个色标（需要 2 个）`;
          }
        } else {
          if (paperMethod !== 'marker' && data.edgeInvalidSize) {
            resetCalibration();
            updateCalibration('画面尺寸变了，请重新校准。');
          }
          const enabled = canPaper();
          const event = paperMethod !== 'marker'
            ? data.edge && edgeTracker.sample(data.edge, data.time, enabled)
            : pageTracker.sample(latestMarkers, data.time, enabled);
          if (event) {
            onPaper(event, data.time);
            if (event.kind === 'track' && pagePath) {
              const angle = event.direction > 0 ? 1 - event.progress : event.progress;
              guides = [pagePath[Math.round(angle * (pagePath.length - 1))]];
              paperStatus = `翻页进度 · ${Math.round(event.progress * 100)}%`;
            } else {
              guides = undefined;
              paperStatus = event.kind === 'land' ? '等待翻页' : '跟踪丢失 · 电子页已退回';
            }
          } else if (!guides && !paperStatus.startsWith('跟踪丢失') && !paperStatus.startsWith('自动校准完成')) {
            paperStatus = '等待翻页';
          } else if (!enabled) {
            guides = undefined;
          }
        }
      }
      if (data.type === 'frame' && mode === 'hand') {
        onHandPresence?.(!!(data.hand && data.hand.length >= 21), data.time ?? performance.now());
      }
      if (data.type === 'frame' && (data.hand || data.pinching || data.grip || data.direction)) {
        lastHandSeenAt = performance.now();
      }
      const idleHand = mode === 'hand' && !debug.visible && performance.now() - lastHandSeenAt > 1500;
      const targetInterval = idleHand ? 83 : frameInterval;
      if (data.type === 'frame' && idleHand) {
        schedule(Math.max(4, targetInterval - elapsed));
      } else if (data.type === 'frame' && watchFrames) {
        if (presentedFrame !== lastVideoTime) {
          schedule(0);
        } else {
          waitingForFrame = true;
          schedule(120);
        }
      } else {
        schedule(data.type === 'frame' ? Math.max(4, targetInterval - elapsed) : 0);
      }
      if (data.type === 'frame' && mode === 'hand') {
        viewfinder.setActive(true);
      }
      if (data.bitmap) {
        try {
          if (debug.visible) {
            const gesture = data.direction === 1 ? '向左挥手' : data.direction === -1 ? '向右挥手' :
              data.grip?.kind === 'release' ? '已松开捏合' : data.grip?.kind === 'cancel' ? '捏合跟踪丢失' : undefined;
            const handPageStatus = performance.now() < paperUnconfirmedUntil ? '未确认纸页移动 · 已退回' :
              paperStatus.startsWith('翻页进度') ? `${paperStatus} · ${data.paperConfirmed ? '已看到纸页移动' : '等待纸页动作'}` :
              !data.bookRegion ? '正在找书 · 请让平放的书页完整入镜' :
              !data.paperReady ? '等待纸页放平 · 正在准备下一次翻页' :
              data.hand ? '已定位书页 · 请从框内开始翻页' : '已定位书页 · 等待手入镜';
            debug.draw({bitmap: data.bitmap, hand: data.hand, pinching: data.pinching, gesture,
              markers: data.markers, redCorners: data.red, guides,
              outlines: mode === 'paper' && paperMethod === 'surface' && data.edgeGeneration === edgeGeneration ? data.surface?.outlines : undefined,
              paperPoints: mode === 'paper' && paperMethod === 'surface' && data.edgeGeneration === edgeGeneration ? data.surface?.points : undefined,
              bookRegion: data.bookRegion, otherHands: data.otherHands,
              paperStatus: tracksHandPage() ? handPageStatus : mode === 'paper' ? paperStatus : undefined});
          } else if (mode === 'hand') {
            viewfinder.update({
              video,
              hand: data.hand,
              pinching: data.pinching,
              drag: viewfinderDrag,
              swipeDirection: data.direction,
              time: data.time,
            });
          }
        } finally {
          data.bitmap.close();
        }
      } else if (data.type === 'frame' && mode === 'hand' && !debug.visible) {
        viewfinder.update({
          video,
          hand: data.hand,
          pinching: data.pinching,
          drag: viewfinderDrag,
          swipeDirection: data.direction,
          time: data.time,
        });
      }
    };
    current.postMessage({
      type: 'init', mode, paperMethod,
      base: new URL(import.meta.env.BASE_URL, document.baseURI).href,
      embedded: window.__carapaceCameraAssets,
      redAnchors,
      redSettings,
      editingRedCorners,
    });
    sendEdgeCalibration();
    timer = window.setTimeout(() => recover('摄像头追踪启动超时'), 30000);
  }

  async function start() {
    if (usesRedCorners()) {
      if (active() && !stopRedCorners) stopRedCorners = connectRedCornerTracker(onRedCornerTurn, debug.setStatus);
      return;
    }
    if (!supported) {
      debug.setStatus('此浏览器无法使用摄像头');
      return;
    }
    if (!active() || pending || stream || reconnectTimer) return;
    pending = true;
    const version = captureVersion;
    debug.setStatus('等待摄像头');
    let next: MediaStream | undefined;
    try {
      next = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          ...(deviceId ? {deviceId: {exact: deviceId}} : {facingMode: {ideal: 'user'}}),
          width: {ideal: 640}, height: {ideal: 360}, frameRate: {ideal: 30},
        },
      });
      if (!active() || version !== captureVersion) {next.getTracks().forEach(track => track.stop()); return;}
      stream = next;
      const track = next.getVideoTracks()[0];
      track.addEventListener('ended', () => {
        if (stream === next) recover('摄像头视频流已断开');
      }, {once: true});
      if (track.readyState === 'ended') {
        recover('摄像头视频流已断开');
        return;
      }
      video.srcObject = next;
      void video.play().catch(() => {
        if (stream === next) recover('无法播放摄像头画面');
      });
      startWorker();
      void navigator.mediaDevices.enumerateDevices().then(devices => {
        if (!destroyed && stream === next) debug.setDevices(devices.filter(d => d.kind === 'videoinput'), deviceId);
      }).catch(() => {});
    } catch (error) {
      if (active() && version === captureVersion && (!next || stream === next)) {
        const name = error instanceof DOMException ? error.name : '';
        recover(name === 'NotAllowedError' ? '摄像头权限被拒绝' :
          name === 'NotFoundError' || name === 'OverconstrainedError' ? '找不到所选摄像头' : '无法打开摄像头',
        name !== 'NotAllowedError' && name !== 'SecurityError');
      }
    } finally {
      pending = false;
      // Hiding the tab can interrupt play; restart if it has since been restored.
      if (version !== captureVersion) void start();
    }
  }

  const pause = () => {
    clearReconnect();
    stopRedCorners?.();
    stopRedCorners = undefined;
    stop();
  };
  const visibility = () => {if (document.hidden) pause(); else void start();};
  const hide = () => {pageHidden = true; pause();};
  const show = () => {pageHidden = false; void start();};
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pagehide', hide);
  window.addEventListener('pageshow', show);
  updateCalibration();
  if (startWithRedCorners && usesBrowserRedCorners()) debug.show();
  void start();

  return {
    stop() {
      destroyed = true;
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', show);
      pause();
      debug.destroy();
      viewfinder.destroy();
    },
    setExhibitionPhase(phase) {
      viewfinder.setExhibitionPhase(phase);
    },
    setSpread(index, totalSpreads) {
      viewfinder.setSpread(index, totalSpreads);
    },
    setExhibitionInfo(enabled, statusText) {
      debug.setExhibitionInfo(enabled, statusText);
    },
  };
}
