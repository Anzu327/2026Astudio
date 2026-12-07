import type { Page } from './content';
import { H, W } from './editorialPainter';

// Deterministic PRNG so every page's paper fibers and ink tooth stay identical across frames.
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return 0.5;
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

type TextStockKind = 'laid-cotton' | 'recycled-fiber' | 'drafting-mineral' | 'coarse-industrial';

const cottonLightPlates = new Map<number, HTMLCanvasElement>();
const cottonDarkPlates = new Map<number, HTMLCanvasElement>();
const richStockPlates = new Map<string, HTMLCanvasElement>();
const grainTiles = new Map<string, HTMLCanvasElement>();
const inkToothPlates = new Map<string, HTMLCanvasElement>();
let halftonePlate: HTMLCanvasElement | undefined;

function textStockKind(pageId: number): TextStockKind | undefined {
  if (pageId === 2 || pageId === 5 || pageId === 6 || pageId === 29 || pageId === 30 || pageId === 35 || pageId === 36) {
    return 'laid-cotton';
  }
  if (pageId === 11 || pageId === 12) return 'recycled-fiber';
  if (pageId === 17 || pageId === 18 || pageId === 33 || pageId === 34) return 'drafting-mineral';
  if (pageId === 23 || pageId === 24) return 'coarse-industrial';
  return undefined;
}

/** Fast tileable monochrome paper-tooth noise for rich tactile grain. */
function getGrainTile(seed: number, strength: number, coarse: boolean): HTMLCanvasElement {
  const key = `${seed}:${strength}:${coarse ? 1 : 0}`;
  const existing = grainTiles.get(key);
  if (existing) return existing;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d')!;
  const img = c.createImageData(size, size);
  const data = img.data;
  const rand = mulberry32(seed);

  if (coarse) {
    // Dual-scale industrial board grain: 2x2 coarse pulp clusters + 1px fine grit
    const grid = new Float32Array((size / 2) * (size / 2));
    for (let i = 0; i < grid.length; i++) grid[i] = (rand() - 0.5) * 2;
    for (let y = 0; y < size; y++) {
      const gy = (y >> 1) * (size >> 1);
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const coarseVal = grid[gy + (x >> 1)];
        const fineVal = (rand() - 0.5) * 2;
        const n = coarseVal * 0.55 + fineVal * 0.45;
        const dark = n < 0;
        data[idx] = dark ? 34 : 252;
        data[idx + 1] = dark ? 30 : 249;
        data[idx + 2] = dark ? 24 : 240;
        data[idx + 3] = Math.min(255, Math.round(Math.abs(n) * strength * 255));
      }
    }
  } else {
    for (let i = 0; i < size * size; i++) {
      const idx = i * 4;
      const n = (rand() - 0.5) * 2;
      const dark = n < 0;
      data[idx] = dark ? 42 : 254;
      data[idx + 1] = dark ? 37 : 251;
      data[idx + 2] = dark ? 31 : 244;
      data[idx + 3] = Math.min(255, Math.round(Math.abs(n) * strength * 255));
    }
  }
  c.putImageData(img, 0, 0);
  grainTiles.set(key, canvas);
  return canvas;
}

/** Rich, chapter-differentiated physical art-book paper stock plates for text-only pages. */
function getRichTextStockPlate(kind: TextStockKind, variant: number): HTMLCanvasElement {
  const key = `${kind}:${variant}`;
  const existing = richStockPlates.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  const seedBase = kind === 'laid-cotton' ? 3109 : kind === 'recycled-fiber' ? 5417 : kind === 'drafting-mineral' ? 7621 : 9833;
  const rand = mulberry32(seedBase + variant * 6133);

  // 1. Tactile micro-tooth grain across the entire sheet (lightweight so #fffdf9 stays bright)
  const grainStrength =
    kind === 'coarse-industrial' ? 0.056 :
    kind === 'recycled-fiber' ? 0.046 :
    kind === 'drafting-mineral' ? 0.048 : 0.040;
  const tile = getGrainTile(seedBase + variant * 97, grainStrength, kind === 'coarse-industrial');
  const pattern = c.createPattern(tile, 'repeat');
  if (pattern) {
    c.fillStyle = pattern;
    c.fillRect(0, 0, W, H);
  }

  // 2. Subtle organic pulp variation without graying the bright stock
  const mottleCount = kind === 'coarse-industrial' ? 18 : 14;
  for (let i = 0; i < mottleCount; i++) {
    const cx = rand() * W;
    const cy = rand() * H;
    const r = 110 + rand() * 270;
    const grad = c.createRadialGradient(cx, cy, 0, cx, cy, r);
    const warm = rand() > 0.48;
    const alpha = kind === 'coarse-industrial' ? 0.011 : kind === 'recycled-fiber' ? 0.009 : 0.008;
    grad.addColorStop(0, warm ? `rgba(122, 98, 66, ${alpha})` : `rgba(24, 26, 28, ${(alpha * 0.8).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = grad;
    c.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  // 3. Stock-specific structural weave / lines
  if (kind === 'laid-cotton') {
    // Distinct horizontal laid wire ridges + paired subtle light ridge
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(54, 44, 32, 0.034)';
    c.beginPath();
    for (let y = 2; y < H; y += 5) {
      c.moveTo(0, y + 0.5);
      c.lineTo(W, y + 0.5);
    }
    c.stroke();

    c.strokeStyle = 'rgba(255, 252, 244, 0.05)';
    c.beginPath();
    for (let y = 3; y < H; y += 5) {
      c.moveTo(0, y + 0.5);
      c.lineTo(W, y + 0.5);
    }
    c.stroke();

    // Vertical chain lines
    c.strokeStyle = 'rgba(54, 44, 32, 0.042)';
    c.beginPath();
    for (let x = 56 + variant * 17; x < W; x += 92) {
      c.moveTo(x + 0.5, 0);
      c.lineTo(x + 0.5, H);
    }
    c.stroke();
  } else if (kind === 'drafting-mineral') {
    // Velvety subtle diagonal felt-press weave
    c.strokeStyle = 'rgba(22, 38, 46, 0.022)';
    c.lineWidth = 0.9;
    c.beginPath();
    for (let d = -H; d < W + H; d += 10) {
      c.moveTo(d, 0);
      c.lineTo(d + H * 0.35, H);
    }
    c.stroke();
  } else if (kind === 'coarse-industrial') {
    // Subtle vertical press-roller density bands
    for (let x = 0; x < W; x += 44) {
      const bandAlpha = 0.005 + rand() * 0.010;
      c.fillStyle = rand() > 0.5 ? `rgba(24, 22, 20, ${bandAlpha.toFixed(3)})` : `rgba(116, 98, 72, ${bandAlpha.toFixed(3)})`;
      c.fillRect(x, 0, 22 + rand() * 28, H);
    }
  }

  // 4. Organic pulp fibers
  const fiberCount =
    kind === 'recycled-fiber' ? 1200 :
    kind === 'coarse-industrial' ? 1050 :
    kind === 'laid-cotton' ? 860 : 640;
  c.lineCap = 'round';
  for (let i = 0; i < fiberCount; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const len = kind === 'recycled-fiber' ? 5 + rand() * 19 : 4 + rand() * 14;
    const ang = rand() * Math.PI * 2;
    const bend = (rand() - 0.5) * (kind === 'recycled-fiber' ? 9 : 6);
    const mx = x + Math.cos(ang) * len * 0.5 - Math.sin(ang) * bend;
    const my = y + Math.sin(ang) * len * 0.5 + Math.cos(ang) * bend;
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;

    c.lineWidth = (kind === 'coarse-industrial' ? 0.58 : 0.45) + rand() * 0.78;
    const tone = rand();
    if (tone < 0.42) {
      c.strokeStyle = `rgba(52, 44, 34, ${(0.036 + rand() * 0.062).toFixed(3)})`;
    } else if (tone < 0.78) {
      c.strokeStyle = `rgba(136, 108, 70, ${(0.038 + rand() * 0.060).toFixed(3)})`;
    } else {
      c.strokeStyle = `rgba(255, 252, 245, ${(0.05 + rand() * 0.07).toFixed(3)})`;
    }
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(mx, my, ex, ey);
    c.stroke();
  }

  // 5. Natural unbleached pulp specks, botanical chaff & mineral flecks
  const speckCount =
    kind === 'recycled-fiber' ? 2400 :
    kind === 'coarse-industrial' ? 2100 :
    kind === 'drafting-mineral' ? 1900 : 1600;
  for (let i = 0; i < speckCount; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const big = kind === 'recycled-fiber' && rand() < 0.06;
    const w = big ? 2.2 + rand() * 2.4 : 0.75 + rand() * 1.8;
    const h = big ? 1.4 + rand() * 1.9 : 0.75 + rand() * 1.6;
    const tone = rand();
    if (tone < 0.48) {
      c.fillStyle = `rgba(42, 36, 28, ${(0.032 + rand() * 0.070).toFixed(3)})`;
    } else if (tone < 0.84) {
      c.fillStyle = `rgba(128, 98, 60, ${(0.032 + rand() * 0.062).toFixed(3)})`;
    } else {
      c.fillStyle = `rgba(255, 253, 246, ${(0.05 + rand() * 0.08).toFixed(3)})`;
    }
    c.fillRect(x, y, w, h);
  }

  richStockPlates.set(key, canvas);
  return canvas;
}

/**
 * Uncoated cotton/laid art-book stock plate: horizontal laid wire lines,
 * vertical chain lines, organic short pulp fibers, and natural flecks.
 */
function getCottonPlate(variant: number, darkStock: boolean): HTMLCanvasElement {
  const cache = darkStock ? cottonDarkPlates : cottonLightPlates;
  const existing = cache.get(variant);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  const rand = mulberry32(1907 + variant * 7919 + (darkStock ? 313 : 0));

  // 1. Subtle laid-paper horizontal wire lines & sparse vertical chain lines
  c.strokeStyle = darkStock ? 'rgba(244, 238, 224, 0.032)' : 'rgba(54, 46, 36, 0.028)';
  c.lineWidth = 1;
  c.beginPath();
  for (let y = 2; y < H; y += 6) {
    c.moveTo(0, y + 0.5);
    c.lineTo(W, y + 0.5);
  }
  c.stroke();

  c.strokeStyle = darkStock ? 'rgba(244, 238, 224, 0.045)' : 'rgba(54, 46, 36, 0.038)';
  c.beginPath();
  for (let x = 58 + variant * 17; x < W; x += 96) {
    c.moveTo(x + 0.5, 0);
    c.lineTo(x + 0.5, H);
  }
  c.stroke();

  // 2. Soft press-roller tonal mottle across the sheet
  for (let i = 0; i < 24; i++) {
    const cx = rand() * W;
    const cy = rand() * H;
    const r = 110 + rand() * 240;
    const grad = c.createRadialGradient(cx, cy, 0, cx, cy, r);
    const warm = rand() > 0.5;
    const shade = darkStock
      ? (warm ? 'rgba(255, 248, 232, 0.024)' : 'rgba(0, 0, 0, 0.045)')
      : (warm ? 'rgba(130, 108, 76, 0.028)' : 'rgba(28, 24, 20, 0.022)');
    grad.addColorStop(0, shade);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = grad;
    c.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  // 3. Organic short cotton/linen pulp fibers
  c.lineCap = 'round';
  for (let i = 0; i < 620; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const len = 4 + rand() * 14;
    const ang = rand() * Math.PI * 2;
    const bend = (rand() - 0.5) * 6;
    const mx = x + Math.cos(ang) * len * 0.5 - Math.sin(ang) * bend;
    const my = y + Math.sin(ang) * len * 0.5 + Math.cos(ang) * bend;
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;

    c.lineWidth = 0.45 + rand() * 0.65;
    if (darkStock) {
      c.strokeStyle = rand() > 0.35
        ? `rgba(242, 236, 220, ${(0.045 + rand() * 0.065).toFixed(3)})`
        : `rgba(12, 10, 8, ${(0.07 + rand() * 0.08).toFixed(3)})`;
    } else {
      c.strokeStyle = rand() > 0.3
        ? `rgba(68, 56, 44, ${(0.045 + rand() * 0.07).toFixed(3)})`
        : `rgba(148, 122, 84, ${(0.055 + rand() * 0.075).toFixed(3)})`;
    }
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(mx, my, ex, ey);
    c.stroke();
  }

  // 4. Natural unbleached pulp specks & mineral flecks
  for (let i = 0; i < 1400; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const w = 0.7 + rand() * 1.8;
    const h = 0.7 + rand() * 1.6;
    if (darkStock) {
      c.fillStyle = rand() > 0.45
        ? `rgba(240, 232, 214, ${(0.03 + rand() * 0.06).toFixed(3)})`
        : `rgba(8, 8, 10, ${(0.06 + rand() * 0.09).toFixed(3)})`;
    } else {
      c.fillStyle = rand() > 0.4
        ? `rgba(48, 42, 34, ${(0.04 + rand() * 0.085).toFixed(3)})`
        : `rgba(136, 106, 68, ${(0.045 + rand() * 0.07).toFixed(3)})`;
    }
    c.fillRect(x, y, w, h);
  }

  cache.set(variant, canvas);
  return canvas;
}

/**
 * Ink starvation & paper-tooth plate tinted to a page's own paper stock (`page.bg`).
 * Invisible on blank stock; on heavy solid ink it reveals fine uncoated paper pores
 * and letterpress/screenprint tooth with zero per-frame pixel scanning.
 */
function getInkToothPlate(bgHex: string, variant: number): HTMLCanvasElement {
  const key = `${bgHex.toLowerCase()}:${variant}`;
  const existing = inkToothPlates.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  const rand = mulberry32(4391 + variant * 3571);
  c.fillStyle = bgHex;

  // Fine stochastic pinholes & screenprint tooth
  for (let i = 0; i < 9500; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const s = rand() < 0.78 ? 1.0 + rand() * 1.1 : 1.8 + rand() * 1.9;
    c.globalAlpha = 0.10 + rand() * 0.24;
    c.fillRect(x, y, s, s * (0.7 + rand() * 0.6));
  }

  // Sparse micro-fibers breaking across solid ink fields
  c.strokeStyle = bgHex;
  c.lineCap = 'round';
  for (let i = 0; i < 240; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const len = 3 + rand() * 10;
    const ang = rand() * Math.PI * 2;
    c.lineWidth = 0.55 + rand() * 0.65;
    c.globalAlpha = 0.14 + rand() * 0.22;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    c.stroke();
  }

  inkToothPlates.set(key, canvas);
  return canvas;
}

/** Crisp 45-degree offset halftone dot screen cached once. */
function getHalftonePlate(): HTMLCanvasElement {
  if (halftonePlate) return halftonePlate;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  const pitch = 5;
  c.fillStyle = 'rgba(18, 22, 28, 0.34)';
  for (let y = 0; y < H; y += pitch) {
    const rowShift = (Math.floor(y / pitch) % 2) * (pitch * 0.5);
    for (let x = 0; x < W; x += pitch) {
      c.beginPath();
      c.arc(x + rowShift, y, 1.05, 0, Math.PI * 2);
      c.fill();
    }
  }
  halftonePlate = canvas;
  return canvas;
}

/**
 * Offset photogravure / halftone print finish for photographic plates (P27–28 jacket grid).
 * Converts glossy digital imagery into uncoated art-book offset printing.
 */
export function applyJacketOffsetPrint(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  c.save();
  // 1. Subtle warm uncoated paper absorption so highlights take the ivory stock tone
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = 'rgba(247, 243, 232, 0.92)';
  c.fillRect(x, y, w, h);

  // 2. Crisp 45-degree offset halftone dot screen tiled across the photographic spread
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 0.34;
  const screen = getHalftonePlate();
  for (let tx = Math.floor(x / W) * W; tx < x + w; tx += W) {
    c.drawImage(screen, tx, 0);
  }

  // 3. Soften the bottom-right commercial WARNING sticker on the source jacket so it
  //    settles into the blue-cyanotype editorial atmosphere without breaking the photo.
  c.globalCompositeOperation = 'color';
  c.fillStyle = '#2465ad';
  c.globalAlpha = 0.72;
  c.fillRect(1560, 1132, 175, 48);
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = 'rgba(28, 62, 108, 0.36)';
  c.globalAlpha = 1;
  c.fillRect(1560, 1132, 175, 48);
  c.restore();
}

/** Subtle blind letterpress / intaglio plate-mark debossed into quiet paper margins. */
function drawBlindPlateMark(c: CanvasRenderingContext2D, darkStock: boolean) {
  const padX = 34;
  const padY = 32;
  const pw = W - padX * 2;
  const ph = H - padY * 2;
  c.save();
  c.lineWidth = 1.2;
  // Upper-left recessed shadow edge of the metal plate impression
  c.strokeStyle = darkStock ? 'rgba(0, 0, 0, 0.36)' : 'rgba(32, 28, 22, 0.14)';
  c.beginPath();
  c.moveTo(padX, padY + ph);
  c.lineTo(padX, padY);
  c.lineTo(padX + pw, padY);
  c.stroke();

  // Lower-right bevel highlight catching side raking light
  c.strokeStyle = darkStock ? 'rgba(255, 250, 236, 0.11)' : 'rgba(255, 253, 248, 0.58)';
  c.beginPath();
  c.moveTo(padX + pw, padY);
  c.lineTo(padX + pw, padY + ph);
  c.lineTo(padX, padY + ph);
  c.stroke();
  c.restore();
}

/** Delicate independent-press registration crosshairs & trim ticks near outer bleed. */
function drawPressRegistrationMarks(c: CanvasRenderingContext2D, page: Page) {
  const isLeft = page.id % 2 === 1;
  const outerX = isLeft ? 20 : W - 20;
  const ink = page.ink;
  const accent = page.accent ?? page.ink;

  const crosshair = (cx: number, cy: number, color: string, alpha: number) => {
    c.save();
    c.strokeStyle = color;
    c.globalAlpha = alpha;
    c.lineWidth = 0.85;
    c.beginPath();
    c.arc(cx, cy, 4.5, 0, Math.PI * 2);
    c.moveTo(cx - 9, cy);
    c.lineTo(cx + 9, cy);
    c.moveTo(cx, cy - 9);
    c.lineTo(cx, cy + 9);
    c.stroke();
    c.restore();
  };

  // Top & mid-side registration targets (strictly clear of folios at bottom corners)
  crosshair(outerX, 24, ink, 0.34);
  crosshair(outerX + (isLeft ? 1.2 : -1.2), 25.1, accent, 0.24);
  crosshair(outerX, H * 0.5, ink, 0.28);

  // Micro press-check ink density bar tucked along the outer vertical trim
  const barX = isLeft ? 12 : W - 18;
  const barY = H * 0.5 + 34;
  c.save();
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 === 0 ? ink : accent;
    c.globalAlpha = 0.12 + i * 0.08;
    c.fillRect(barX, barY + i * 11, 5, 7);
  }
  c.restore();
}

/** Subtle spine-fold crease shadow and binding tooth along the inner gutter edge. */
function drawGutterBinding(c: CanvasRenderingContext2D, page: Page, darkStock: boolean) {
  const isLeft = page.id % 2 === 1;
  const span = 52;
  const x0 = isLeft ? W - span : 0;
  const grad = c.createLinearGradient(
    isLeft ? W - span : span,
    0,
    isLeft ? W : 0,
    0,
  );
  const maxAlpha = darkStock ? 0.26 : 0.13;
  grad.addColorStop(0, 'rgba(14, 12, 10, 0)');
  grad.addColorStop(0.65, `rgba(14, 12, 10, ${(maxAlpha * 0.32).toFixed(3)})`);
  grad.addColorStop(1, `rgba(14, 12, 10, ${maxAlpha.toFixed(3)})`);

  c.save();
  c.fillStyle = grad;
  c.fillRect(x0, 0, span, H);

  // Subtle folded-paper hinge highlight just beside the gutter shadow
  const hingeX = isLeft ? W - 11.5 : 11.5;
  c.strokeStyle = darkStock ? 'rgba(255, 250, 238, 0.055)' : 'rgba(255, 253, 246, 0.28)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(hingeX, 0);
  c.lineTo(hingeX, H);
  c.stroke();
  c.restore();
}

const PLATE_MARK_PAGES = new Set([1, 2, 11, 18, 29, 30, 33, 34]);
const REGISTRATION_PAGES = new Set([5, 6, 7, 8, 12, 17, 23, 24, 35, 36]);
const HEAVY_TOOTH_PAGES = new Set([5, 6, 7, 8, 11, 12, 23, 24, 35, 36]);

const craftOverlayCache = new Map<string, HTMLCanvasElement>();

function getCraftOverlayPlate(page: Page, darkStock: boolean, variant: number, richKind: TextStockKind | undefined): HTMLCanvasElement {
  const key = `${page.id}:${page.bg}:${darkStock ? 1 : 0}:${richKind ?? ''}`;
  const existing = craftOverlayCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;

  // Fold source-over layers into one cached composite so animated repaints do a single blit.
  if (richKind && !darkStock) {
    c.globalAlpha = 0.96;
    c.drawImage(getRichTextStockPlate(richKind, variant), 0, 0);
  } else if (darkStock) {
    c.globalAlpha = 0.92;
    c.drawImage(getCottonPlate(variant, true), 0, 0);
  }

  c.globalAlpha = richKind === 'coarse-industrial' ? 0.68 : HEAVY_TOOTH_PAGES.has(page.id) ? 0.60 : 0.36;
  c.drawImage(getInkToothPlate(page.bg, variant), 0, 0);

  if (page.id === 7 || page.id === 8) {
    c.globalAlpha = 0.22;
    c.drawImage(getHalftonePlate(), 0, 0);
  }
  c.globalAlpha = 1;

  if (PLATE_MARK_PAGES.has(page.id)) {
    drawBlindPlateMark(c, darkStock);
  }
  if (REGISTRATION_PAGES.has(page.id)) {
    drawPressRegistrationMarks(c, page);
  }
  drawGutterBinding(c, page, darkStock);

  craftOverlayCache.set(key, canvas);
  return canvas;
}

/**
 * Applies physical printmaking craft to every painted interior leaf:
 * cotton/laid stock fibers, ink-starvation paper tooth, spine binding crease,
 * blind letterpress plate-marks, and pressroom registration artifacts.
 */
export function applyPrintCraft(c: CanvasRenderingContext2D, page: Page) {
  if (page.kind === 'cover' || page.kind === 'back') return;

  const isNewsprint = page.originalId === 13 || page.originalId === 14;
  const darkStock = hexLuminance(page.bg) < 0.36;
  const variant = page.id % 4;

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);

  // P19–20 already bakes heavy SVG newsprint grain and uses dual lamp textures;
  // keep it subtle so the lamp shader alignment stays razor-exact.
  if (isNewsprint) {
    drawGutterBinding(c, page, false);
    c.restore();
    return;
  }

  const richKind = textStockKind(page.id);
  // Light non-rich pages keep their multiply cotton fiber pass before the source-over craft overlay.
  if (!richKind && !darkStock) {
    const cotton = getCottonPlate(variant, false);
    c.globalCompositeOperation = 'multiply';
    c.globalAlpha = 0.88;
    c.drawImage(cotton, 0, 0);
  }

  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.drawImage(getCraftOverlayPlate(page, darkStock, variant, richKind), 0, 0);

  c.restore();
}
