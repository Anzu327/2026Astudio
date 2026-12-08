import {PAGE_HEIGHT, PAGE_WIDTH} from './paperGeometry';
import type {ExhibitionPhase} from './exhibitionMode';

type Landmark = {x: number; y: number};

export type ViewfinderState = 'idle' | 'ready' | 'warn' | 'pinch' | 'drag' | 'commit' | 'preview' | 'returning';

export type ViewfinderDragInfo = {
  anchorX: number;
  anchorY: number;
  direction?: -1 | 1;
  progress: number;
  readyToCommit: boolean;
};

export type ViewfinderFrame = {
  bitmap?: ImageBitmap;
  video?: HTMLVideoElement;
  hand?: Landmark[];
  pinching?: boolean;
  drag?: ViewfinderDragInfo;
  swipeDirection?: -1 | 1;
  time: number;
};

const CHAINS = [
  [0, 1, 2, 3, 4],
  [0, 5, 6, 7, 8],
  [5, 9, 10, 11, 12],
  [9, 13, 14, 15, 16],
  [13, 17, 18, 19, 20],
  [5, 9, 13, 17, 0],
];

const DIM_DELAY_MS = 4000;
const CANVAS_W = 360;
const CANVAS_H = 270;
const EDGE_MARGIN = 0.085;
const BOOK_FOV_RAD = (40 * Math.PI) / 180;
const BOOK_OCCUPANCY = 0.88;
const BOOK_CAMERA_OFFSET_Z = 0.18;
const BOOK_PAGE_LIFT_Z = 0.095;
const TV_EDGE_MARGIN = 12;
const TV_BOOK_GAP = 10;
const TV_MIN_WIDTH = 118;
const TV_MAX_WIDTH = 284;
// Approximate vertical chrome outside the 4:3 screen (chassis padding + bezel + progress + chin + feet)
const TV_CHROME_H = 36;
const TV_CHROME_W = 22;

function computeMaxBookSafeWidth(vw: number, vh: number): number {
  if (vw <= 0 || vh <= 0) return 176;
  const aspect = vw / vh;
  const tanHalf = Math.tan(BOOK_FOV_RAD / 2);
  const cameraZ = Math.max(
    PAGE_HEIGHT / (2 * tanHalf * BOOK_OCCUPANCY),
    PAGE_WIDTH / (tanHalf * aspect * BOOK_OCCUPANCY),
  ) + BOOK_CAMERA_OFFSET_Z;
  const dist = Math.max(0.5, cameraZ - BOOK_PAGE_LIFT_Z);
  const visH = 2 * dist * tanHalf;
  const visW = visH * aspect;
  const bookW = ((2 * PAGE_WIDTH) / visW) * vw;
  const bookH = (PAGE_HEIGHT / visH) * vh;
  const leftMargin = (vw - bookW) / 2;
  const topMargin = (vh - bookH) / 2;

  // Either fit cleanly in the left gutter beside the open spread, or in the top gutter above it.
  const maxWidthLeft = leftMargin - TV_EDGE_MARGIN - TV_BOOK_GAP;
  const maxHeightTop = topMargin - TV_EDGE_MARGIN - TV_BOOK_GAP;
  const maxWidthTop = ((maxHeightTop - TV_CHROME_H) / 0.75) + TV_CHROME_W;
  const best = Math.max(maxWidthLeft, maxWidthTop);
  return Math.round(Math.max(TV_MIN_WIDTH, Math.min(TV_MAX_WIDTH, best)));
}

function isClosedFist(points: Landmark[], aspect: number): boolean {
  const wrist = points[0];
  const dist = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, (a.y - b.y) / aspect);
  let curled = 0;
  for (const [mcp, pip, tip] of [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]] as const) {
    const mcpDist = dist(wrist, points[mcp]);
    const pipDist = dist(wrist, points[pip]);
    const tipDist = dist(wrist, points[tip]);
    const isIndex = mcp === 5;
    const pipLimit = isIndex ? 0.80 : 0.85;
    const mcpLimit = isIndex ? 0.90 : 1.05;
    if (pipDist > 0 && tipDist < pipDist * pipLimit && (mcpDist <= 0 || tipDist <= mcpDist * mcpLimit)) curled++;
  }
  return curled === 4;
}

function isNearEdge(points: Landmark[]): boolean {
  const palm = points[9];
  const thumb = points[4];
  const index = points[8];
  const cx = (palm.x + thumb.x + index.x) / 3;
  const cy = (palm.y + thumb.y + index.y) / 3;
  return cx < EDGE_MARGIN || cx > 1 - EDGE_MARGIN || cy < EDGE_MARGIN || cy > 1 - EDGE_MARGIN;
}

export function createHandViewfinder() {
  const root = document.createElement('aside');
  root.className = 'hand-viewfinder';
  root.setAttribute('aria-label', 'Hand gesture CRT monitor');
  root.dataset.state = 'idle';
  root.dataset.dim = 'false';
  root.hidden = true;

  // Retro CRT TV shell
  const chassis = document.createElement('div');
  chassis.className = 'hand-viewfinder__chassis';

  const bezel = document.createElement('div');
  bezel.className = 'hand-viewfinder__bezel';

  const screen = document.createElement('div');
  screen.className = 'hand-viewfinder__screen';

  const canvas = document.createElement('canvas');
  canvas.className = 'hand-viewfinder__canvas';
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  // Pre-cache static CRT gradients once instead of reallocating them on every camera frame.
  let bloomGrad: CanvasGradient | undefined;
  let vignetteGrad: CanvasGradient | undefined;
  if (ctx) {
    bloomGrad = ctx.createRadialGradient(CANVAS_W * 0.5, CANVAS_H * 0.46, 8, CANVAS_W * 0.5, CANVAS_H * 0.5, CANVAS_W * 0.58);
    bloomGrad.addColorStop(0, 'rgba(205, 232, 224, 0.085)');
    bloomGrad.addColorStop(0.55, 'rgba(185, 162, 207, 0.025)');
    bloomGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    vignetteGrad = ctx.createRadialGradient(CANVAS_W * 0.5, CANVAS_H * 0.5, CANVAS_H * 0.22, CANVAS_W * 0.5, CANVAS_H * 0.5, CANVAS_W * 0.64);
    vignetteGrad.addColorStop(0, 'rgba(6, 11, 9, 0)');
    vignetteGrad.addColorStop(0.68, 'rgba(6, 11, 9, 0.26)');
    vignetteGrad.addColorStop(1, 'rgba(3, 6, 5, 0.82)');
  }

  // Subtle CRT scanlines + RGB phosphor grille + curved glass reflections
  const glass = document.createElement('div');
  glass.className = 'hand-viewfinder__glass';
  glass.setAttribute('aria-hidden', 'true');

  // Dedicated convex glass specular dome reflection layer
  const glare = document.createElement('div');
  glare.className = 'hand-viewfinder__glare';
  glare.setAttribute('aria-hidden', 'true');

  // Vintage CRT broadcast OSD: channel + live transport mode (top-left) & spread counter (top-right)
  const osd = document.createElement('div');
  osd.className = 'hand-viewfinder__osd';
  osd.setAttribute('aria-hidden', 'true');
  const osdCh = document.createElement('span');
  osdCh.className = 'hand-viewfinder__osd-ch';
  osdCh.textContent = 'AV·01';
  const osdMode = document.createElement('span');
  osdMode.className = 'hand-viewfinder__osd-mode';
  osdMode.textContent = '● LIVE';
  osd.append(osdCh, osdMode);

  const osdPage = document.createElement('span');
  osdPage.className = 'hand-viewfinder__osd-page';
  osdPage.setAttribute('aria-hidden', 'true');
  osdPage.textContent = 'CVR';

  const minimizeBtn = document.createElement('button');
  minimizeBtn.type = 'button';
  minimizeBtn.className = 'hand-viewfinder__minimize';
  minimizeBtn.setAttribute('aria-label', 'Minimize TV preview');
  minimizeBtn.title = 'Minimize monitor';
  minimizeBtn.innerHTML = '<svg width="9" height="9" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M2 5h6" stroke="currentColor" stroke-width="1.35" stroke-linecap="square"/></svg>';

  screen.append(canvas, glass, glare, osd, osdPage, minimizeBtn);
  bezel.append(screen);

  // Phosphor drag-progress meter tucked directly beneath the tube
  const progressTrack = document.createElement('div');
  progressTrack.className = 'hand-viewfinder__progress';
  progressTrack.setAttribute('aria-hidden', 'true');
  const progressFill = document.createElement('span');
  progressFill.className = 'hand-viewfinder__progress-fill';
  progressTrack.append(progressFill);

  // Vintage TV lower control deck: recessed smoked-glass VFD readout + tactile micro-dial & speaker vents
  const chin = document.createElement('div');
  chin.className = 'hand-viewfinder__chin';

  const statusWrap = document.createElement('div');
  statusWrap.className = 'hand-viewfinder__status';
  const led = document.createElement('span');
  led.className = 'hand-viewfinder__led';
  led.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.className = 'hand-viewfinder__label';
  label.textContent = 'RAISE HAND';
  statusWrap.append(led, label);

  const controlsRight = document.createElement('div');
  controlsRight.className = 'hand-viewfinder__hardware';
  controlsRight.setAttribute('aria-hidden', 'true');

  const dial = document.createElement('span');
  dial.className = 'hand-viewfinder__dial';

  const grille = document.createElement('div');
  grille.className = 'hand-viewfinder__grille';
  for (let i = 0; i < 4; i++) {
    grille.append(document.createElement('span'));
  }

  controlsRight.append(dial, grille);
  chin.append(statusWrap, controlsRight);
  chassis.append(bezel, progressTrack, chin);

  // Tiny rubber feet under the mini CRT television
  const feet = document.createElement('div');
  feet.className = 'hand-viewfinder__feet';
  feet.setAttribute('aria-hidden', 'true');
  feet.append(document.createElement('span'), document.createElement('span'));

  // Collapsed pill
  const pill = document.createElement('button');
  pill.type = 'button';
  pill.className = 'hand-viewfinder__pill';
  pill.setAttribute('aria-label', 'Show camera monitor');
  pill.title = 'Show camera monitor';
  const pillDot = document.createElement('span');
  pillDot.className = 'hand-viewfinder__led';
  pillDot.setAttribute('aria-hidden', 'true');
  const pillText = document.createElement('span');
  pillText.textContent = 'CRT';
  pill.append(pillDot, pillText);

  root.append(chassis, feet, pill);
  document.body.append(root);

  let mode: 'hand' | 'paper' = 'hand';
  let active = false;
  let debugOpen = false;
  let collapsed = false;
  let hovered = false;
  let lastHandAt = performance.now();
  let dimTimer = 0;
  let currentLabel = 'RAISE HAND';
  let currentState: ViewfinderState = 'idle';
  let exhibitionPhase: ExhibitionPhase = 'active';
  let currentOsdMode = '● LIVE';

  function syncOsdMode() {
    const next = exhibitionPhase === 'preview'
      ? 'AUTO ▶'
      : exhibitionPhase === 'returning'
        ? 'REW ◀◀'
        : '● LIVE';
    if (currentOsdMode !== next) {
      currentOsdMode = next;
      osdMode.textContent = next;
    }
    root.dataset.exhibit = exhibitionPhase;
  }

  function updateLayoutSize() {
    const width = computeMaxBookSafeWidth(window.innerWidth, window.innerHeight);
    root.style.setProperty('--vf-width', `${width}px`);
    root.dataset.size = width >= 205 ? 'lg' : width >= 152 ? 'md' : 'sm';
  }
  updateLayoutSize();
  window.addEventListener('resize', updateLayoutSize);
  let swipeFlash: {dir: -1 | 1; until: number} | undefined;

  function shouldShow(): boolean {
    return active && mode === 'hand' && !debugOpen;
  }

  function syncVisibility() {
    const visible = shouldShow();
    root.hidden = !visible;
    root.classList.toggle('is-collapsed', collapsed);
    if (!visible) {
      clearTimeout(dimTimer);
      dimTimer = 0;
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    } else {
      scheduleDimCheck();
    }
  }

  function updateDim(now = performance.now()) {
    const shouldDim = !hovered && exhibitionPhase === 'active' && currentState === 'idle' && (now - lastHandAt >= DIM_DELAY_MS);
    root.dataset.dim = shouldDim ? 'true' : 'false';
  }

  function scheduleDimCheck() {
    clearTimeout(dimTimer);
    if (!shouldShow() || hovered || currentState !== 'idle') return;
    const remaining = Math.max(0, DIM_DELAY_MS - (performance.now() - lastHandAt));
    if (remaining === 0) {
      updateDim();
      return;
    }
    dimTimer = window.setTimeout(() => {
      dimTimer = 0;
      updateDim();
    }, remaining + 40);
  }

  minimizeBtn.addEventListener('click', event => {
    event.stopPropagation();
    collapsed = true;
    syncVisibility();
  });

  pill.addEventListener('click', event => {
    event.stopPropagation();
    collapsed = false;
    lastHandAt = performance.now();
    updateDim();
    syncVisibility();
  });

  root.addEventListener('pointerenter', () => {
    hovered = true;
    updateDim();
  });

  root.addEventListener('pointerleave', () => {
    hovered = false;
    scheduleDimCheck();
  });

  function setStatus(state: ViewfinderState, text: string, progress = 0) {
    if (currentState !== state) {
      currentState = state;
      root.dataset.state = state;
    }
    if (currentLabel !== text) {
      currentLabel = text;
      label.textContent = text;
    }
    const clamped = Math.max(0, Math.min(1, progress));
    progressFill.style.transform = `scaleX(${clamped.toFixed(3)})`;
  }

  function drawScene(frame: ViewfinderFrame, state: ViewfinderState) {
    const source = frame.bitmap ?? (frame.video && frame.video.readyState >= 2 ? frame.video : undefined);
    if (!ctx || !source) return;
    const w = canvas.width;
    const h = canvas.height;
    const {hand, pinching, drag, time} = frame;

    ctx.save();
    // Mirrored vintage CRT phosphor video pass (tone filter handled on GPU via CSS)
    ctx.setTransform(-1, 0, 0, 1, w, 0);
    ctx.drawImage(source, 0, 0, w, h);
    ctx.restore();

    // Phosphor tube tint + subtle glass depth glow
    ctx.fillStyle = 'rgba(15, 34, 28, 0.22)';
    ctx.fillRect(0, 0, w, h);

    // Subtle phosphor center bloom (gives CRT tube luminous depth behind the glass)
    if (bloomGrad) {
      ctx.fillStyle = bloomGrad;
      ctx.fillRect(0, 0, w, h);
    }

    // Gentle rolling CRT refresh band
    const bandY = ((time * 0.022) % (h + 56)) - 28;
    const band = ctx.createLinearGradient(0, bandY - 22, 0, bandY + 22);
    band.addColorStop(0, 'rgba(200, 235, 222, 0)');
    band.addColorStop(0.5, 'rgba(200, 235, 222, 0.055)');
    band.addColorStop(1, 'rgba(200, 235, 222, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, bandY - 22, w, 44);

    // Thick curved CRT corner tube vignette
    if (vignetteGrad) {
      ctx.fillStyle = vignetteGrad;
      ctx.fillRect(0, 0, w, h);
    }

    // Subtle phosphor framing corners inside the tube
    const padX = 16;
    const padY = 16;
    const tick = 8;
    ctx.save();
    ctx.strokeStyle = state === 'commit'
      ? 'rgba(166, 240, 209, 0.78)'
      : state === 'pinch' || state === 'drag'
        ? 'rgba(255, 226, 160, 0.76)'
        : state === 'returning'
          ? 'rgba(166, 240, 209, 0.72)'
          : state === 'preview'
            ? 'rgba(185, 162, 207, 0.56)'
            : state === 'warn'
              ? 'rgba(229, 169, 137, 0.72)'
              : state === 'ready'
                ? 'rgba(185, 162, 207, 0.68)'
                : 'rgba(185, 162, 207, 0.30)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    // Top-left (offset below AV·01)
    ctx.moveTo(padX, padY + tick + 12); ctx.lineTo(padX, padY + 12); ctx.lineTo(padX + tick, padY + 12);
    // Top-right
    ctx.moveTo(w - padX - tick, padY); ctx.lineTo(w - padX, padY); ctx.lineTo(w - padX, padY + tick);
    // Bottom-left
    ctx.moveTo(padX, h - padY - tick); ctx.lineTo(padX, h - padY); ctx.lineTo(padX + tick, h - padY);
    // Bottom-right
    ctx.moveTo(w - padX - tick, h - padY); ctx.lineTo(w - padX, h - padY); ctx.lineTo(w - padX, h - padY - tick);
    ctx.stroke();
    ctx.restore();

    if (!hand || hand.length < 21) return;

    // Mirror X for all landmark overlays so they match the mirrored CRT video
    const mx = (nx: number) => (1 - nx) * w;
    const my = (ny: number) => ny * h;

    // Phosphor oscilloscope-style hand skeleton
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = state === 'commit'
      ? 'rgba(166, 240, 209, 0.56)'
      : state === 'pinch' || state === 'drag'
        ? 'rgba(255, 226, 160, 0.44)'
        : state === 'warn'
          ? 'rgba(229, 169, 137, 0.55)'
          : 'rgba(185, 162, 207, 0.54)';
    ctx.lineWidth = 1.3;
    for (const chain of CHAINS) {
      ctx.beginPath();
      chain.forEach((idx, i) => {
        const px = mx(hand[idx].x);
        const py = my(hand[idx].y);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    const tx = mx(hand[4].x);
    const ty = my(hand[4].y);
    const ix = mx(hand[8].x);
    const iy = my(hand[8].y);
    const midX = (tx + ix) * 0.5;
    const midY = (ty + iy) * 0.5;

    if (pinching) {
      const accent = state === 'commit' ? '#A6F0D1' : '#FFE2A0';
      const glow = state === 'commit' ? 'rgba(166, 240, 209, 0.30)' : 'rgba(255, 226, 160, 0.28)';

      if (drag && drag.progress > 0.02) {
        const ax = drag.anchorX * w;
        const ay = my(drag.anchorY);
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(midX, midY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(232, 233, 216, 0.72)';
        ctx.beginPath();
        ctx.arc(ax, ay, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(255, 226, 160, 0.8)';
        ctx.font = '12px BackgroundPaper, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('‹', midX - 19, midY);
        ctx.fillText('›', midX + 19, midY);
      }

      // Phosphor focal glow
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(midX, midY, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(midX, midY, 7.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(midX, midY, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const gap = Math.hypot(tx - ix, ty - iy);
      const close = gap < 32;
      const tipColor = state === 'warn' ? '#E5A989' : close ? '#FFE2A0' : '#E8E9D8';
      const ringHalo = state === 'warn'
        ? 'rgba(229, 169, 137, 0.24)'
        : close
          ? 'rgba(255, 226, 160, 0.26)'
          : 'rgba(185, 162, 207, 0.28)';

      ctx.save();
      ctx.strokeStyle = close ? 'rgba(255, 226, 160, 0.78)' : 'rgba(185, 162, 207, 0.62)';
      ctx.lineWidth = 1.15;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(ix, iy);
      ctx.stroke();
      ctx.restore();

      for (const [px, py] of [[tx, ty], [ix, iy]]) {
        ctx.fillStyle = ringHalo;
        ctx.beginPath();
        ctx.arc(px, py, 8.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = tipColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px, py, 4.8, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  return {
    get wantsFrame() {
      return shouldShow() && !collapsed;
    },
    setMode(next: 'hand' | 'paper') {
      mode = next;
      syncVisibility();
    },
    setActive(next: boolean) {
      if (active === next) return;
      active = next;
      if (next) lastHandAt = performance.now();
      syncVisibility();
    },
    setDebugOpen(open: boolean) {
      if (debugOpen === open) return;
      debugOpen = open;
      syncVisibility();
    },
    setExhibitionPhase(phase: ExhibitionPhase) {
      if (exhibitionPhase === phase) return;
      exhibitionPhase = phase;
      syncOsdMode();
      if (phase === 'returning') {
        setStatus('returning', 'TO COVER ◀◀', 1);
      } else if (phase === 'preview') {
        setStatus('preview', 'RAISE HAND', 0);
      } else if (currentState === 'preview' || currentState === 'returning') {
        setStatus('idle', 'RAISE HAND', 0);
      }
      updateDim();
      if (phase === 'active') scheduleDimCheck();
    },
    setSpread(index: number, totalSpreads: number) {
      let text = 'CVR';
      if (index >= totalSpreads) {
        text = 'END';
      } else if (index > 0) {
        const leftPage = String((index - 1) * 2 + 1).padStart(2, '0');
        const rightPage = String((index - 1) * 2 + 2).padStart(2, '0');
        text = `${leftPage}·${rightPage}`;
      }
      if (osdPage.textContent !== text) osdPage.textContent = text;
    },
    update(frame: ViewfinderFrame) {
      if (!shouldShow()) return;
      const {hand, pinching, drag, swipeDirection, time} = frame;
      const sourceW = frame.bitmap?.width ?? frame.video?.videoWidth ?? CANVAS_W;
      const sourceH = frame.bitmap?.height ?? frame.video?.videoHeight ?? CANVAS_H;
      const aspect = sourceH > 0 ? sourceW / sourceH : CANVAS_W / CANVAS_H;

      if (swipeDirection) {
        swipeFlash = {dir: swipeDirection, until: time + 650};
        lastHandAt = time;
      }

      let nextState: ViewfinderState = 'idle';
      let nextLabel = 'RAISE HAND';
      let progress = 0;

      if (exhibitionPhase === 'returning') {
        nextState = 'returning';
        nextLabel = 'TO COVER ◀◀';
        progress = 1;
      } else if (exhibitionPhase === 'preview') {
        nextState = 'preview';
        nextLabel = hand && hand.length >= 21 ? 'WAKING…' : 'RAISE HAND';
        progress = hand && hand.length >= 21 ? 0.55 : 0;
      } else if (swipeFlash && time < swipeFlash.until) {
        lastHandAt = time;
        nextState = 'commit';
        nextLabel = swipeFlash.dir > 0 ? 'NEXT →' : '← PREV';
        progress = 1;
      } else if (hand && hand.length >= 21) {
        swipeFlash = undefined;
        lastHandAt = time;
        if (pinching) {
          if (drag && drag.direction !== undefined && drag.progress > 0.02) {
            progress = drag.progress;
            if (drag.readyToCommit) {
              nextState = 'commit';
              nextLabel = drag.direction > 0 ? 'RELEASE ↵' : '↵ RELEASE';
            } else {
              nextState = 'drag';
              nextLabel = drag.direction > 0 ? 'NEXT →' : '← PREV';
            }
          } else {
            nextState = 'pinch';
            nextLabel = 'SLIDE ‹ ›';
          }
        } else if (isClosedFist(hand, aspect)) {
          nextState = 'warn';
          nextLabel = 'OPEN PALM';
        } else if (isNearEdge(hand)) {
          nextState = 'warn';
          nextLabel = 'CENTER HAND';
        } else {
          nextState = 'ready';
          nextLabel = 'PINCH · TURN';
        }
      } else if (collapsed && pinching) {
        lastHandAt = time;
        nextState = drag?.readyToCommit ? 'commit' : 'pinch';
      }

      setStatus(nextState, nextLabel, progress);
      updateDim(time);
      if (nextState === 'idle') scheduleDimCheck();
      if (!collapsed && (frame.bitmap || (frame.video && frame.video.readyState >= 2))) drawScene(frame, nextState);
    },
    destroy() {
      clearTimeout(dimTimer);
      window.removeEventListener('resize', updateLayoutSize);
      root.remove();
    },
  };
}
