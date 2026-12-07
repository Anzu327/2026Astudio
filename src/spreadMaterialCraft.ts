import * as THREE from 'three';
import type { Page } from './content';
import { chapterVisuals } from './chapterVisuals';
import { SEEP_DISC, SEEP_TAPE_PATH, SEEP_TIDE_PATH } from './seepSpread';

const W = 900;
const H = 1240;

const JP = '"Noto Serif JP", serif';
const KAI = 'Kaisei, serif';
const SHIP = 'Shippori, serif';
const EN = 'Bodoni, serif';
const BODY = 'Cormorant, serif';
const MONO = 'Paper, monospace';
const ANTON = 'Anton, sans-serif';
const SYNE = 'Syne, sans-serif';
const PLAY = 'Playfair, serif';
const DELA = '"Dela Gothic", sans-serif';

export const CH3_CRT_SCREEN = { x: 736, y: 46, w: 270, h: 176, r: 34 } as const;

export type SpreadCraftTextures = {
  embossMap?: THREE.DataTexture;
  craftMap: THREE.DataTexture;
  foilColor: string;
  foilHolo?: number;
};

type Assets = Record<string, HTMLImageElement>;
type DisplayOpts = {
  angle?: number;
  scaleX?: number;
  scaleY?: number;
  tracking?: string;
  stroke?: boolean;
  lineWidth?: number;
  fill?: boolean;
};

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function makeCanvas(w = W, h = H) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function drawDisplay(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  opts: DisplayOpts = {},
) {
  c.save();
  c.translate(x, y);
  if (opts.angle) c.rotate((opts.angle * Math.PI) / 180);
  if (opts.scaleX || opts.scaleY) c.scale(opts.scaleX ?? 1, opts.scaleY ?? 1);
  c.font = font;
  c.textBaseline = 'top';
  c.letterSpacing = opts.tracking ?? '0px';
  if (opts.stroke) {
    c.strokeStyle = '#ffffff';
    c.lineWidth = opts.lineWidth ?? 2;
    c.lineJoin = 'round';
    c.strokeText(text, 0, 0);
  }
  if (opts.fill !== false) {
    c.fillStyle = '#ffffff';
    c.fillText(text, 0, 0);
  }
  c.restore();
}

function drawVertical(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  font: string,
  opts: DisplayOpts & { step?: number } = {},
) {
  c.save();
  const step = opts.step ?? size * 1.02;
  let yy = y;
  for (const ch of text) {
    if ('ー―（）「」『』'.includes(ch)) {
      c.save();
      c.translate(x + size * 0.5, yy + size * 0.5);
      c.rotate(Math.PI / 2);
      drawDisplay(c, ch, -size * 0.5, -size * 0.5, `${size}px ${font}`, opts);
      c.restore();
    } else {
      drawDisplay(c, ch, x, yy, `${size}px ${font}`, opts);
    }
    yy += step;
  }
  c.restore();
}

let maskSrcCanvas: HTMLCanvasElement | undefined;
let maskSrcCtx: CanvasRenderingContext2D | null = null;
let maskDstCanvas: HTMLCanvasElement | undefined;
let maskDstCtx: CanvasRenderingContext2D | null = null;

function getMaskScratch() {
  if (!maskSrcCanvas) {
    maskSrcCanvas = makeCanvas();
    maskSrcCtx = maskSrcCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!maskDstCanvas) {
    maskDstCanvas = makeCanvas();
    maskDstCtx = maskDstCanvas.getContext('2d', { willReadFrequently: true });
  }
  return { src: maskSrcCanvas, sc: maskSrcCtx!, dst: maskDstCanvas, dc: maskDstCtx! };
}

function rasterMask(
  offset: number,
  blurPx: number,
  draw: (c: CanvasRenderingContext2D) => void,
): Uint8ClampedArray {
  const { src, sc, dc } = getMaskScratch();
  sc.setTransform(1, 0, 0, 1, 0, 0);
  sc.clearRect(0, 0, W, H);
  sc.save();
  sc.translate(-offset, 0);
  sc.textBaseline = 'top';
  sc.fillStyle = '#ffffff';
  sc.strokeStyle = '#ffffff';
  draw(sc);
  sc.restore();

  if (blurPx <= 0) {
    return sc.getImageData(0, 0, W, H).data;
  }
  dc.setTransform(1, 0, 0, 1, 0, 0);
  dc.clearRect(0, 0, W, H);
  dc.filter = `blur(${blurPx}px)`;
  dc.drawImage(src, 0, 0);
  dc.filter = 'none';
  return dc.getImageData(0, 0, W, H).data;
}

function addHeight(
  height: Float32Array,
  mask: Uint8ClampedArray,
  gain: number,
  mode: 'add' | 'max' | 'min' = 'add',
) {
  for (let i = 0; i < W * H; i++) {
    const a = mask[i * 4 + 3] / 255;
    if (a <= 0.002) continue;
    const v = a * gain;
    if (mode === 'max') {
      if (v > height[i]) height[i] = v;
    } else if (mode === 'min') {
      if (v < height[i]) height[i] = v;
    } else {
      height[i] += v;
    }
  }
}

function addChannel(
  target: Float32Array,
  mask: Uint8ClampedArray,
  gain: number,
  mode: 'max' | 'add' = 'max',
) {
  for (let i = 0; i < W * H; i++) {
    const a = mask[i * 4 + 3] / 255;
    if (a <= 0.002) continue;
    const v = a * gain;
    if (mode === 'max') {
      if (v > target[i]) target[i] = v;
    } else {
      target[i] = clamp(target[i] + v, 0, 1);
    }
  }
}

function buildDataTexture(data: Uint8Array): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.flipY = true;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function finalizeTextures(
  height: Float32Array,
  burnish: Float32Array,
  spotGloss: Float32Array,
  foilMetal: Float32Array,
  velvetMatte: Float32Array,
  cavityAo: Float32Array,
  slopeGain: number,
  foilColor: string,
): SpreadCraftTextures {
  const normalData = new Uint8Array(W * H * 4);
  const craftData = new Uint8Array(W * H * 4);

  for (let y = 0; y < H; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < H - 1 ? y + 1 : H - 1;
    for (let x = 0; x < W; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < W - 1 ? x + 1 : W - 1;
      const p = y * W + x;
      const o = p * 4;

      const dx = (height[y * W + xp] - height[y * W + xm]) * 0.5;
      const dy = (height[yp * W + x] - height[ym * W + x]) * 0.5;
      const nxRaw = -dx * slopeGain;
      const nyRaw = dy * slopeGain;
      const nzRaw = 1;
      const inv = 1 / Math.hypot(nxRaw, nyRaw, nzRaw);

      normalData[o] = Math.round((nxRaw * inv * 0.5 + 0.5) * 255);
      normalData[o + 1] = Math.round((nyRaw * inv * 0.5 + 0.5) * 255);
      normalData[o + 2] = Math.round((nzRaw * inv * 0.5 + 0.5) * 255);
      normalData[o + 3] = Math.round(clamp(burnish[p], 0, 1) * 255);

      craftData[o] = Math.round(clamp(spotGloss[p], 0, 1) * 255);
      craftData[o + 1] = Math.round(clamp(foilMetal[p], 0, 1) * 255);
      craftData[o + 2] = Math.round(clamp(velvetMatte[p], 0, 1) * 255);
      craftData[o + 3] = Math.round(clamp(cavityAo[p], 0, 1) * 255);
    }
  }

  return {
    embossMap: buildDataTexture(normalData),
    craftMap: buildDataTexture(craftData),
    foilColor,
  };
}

/**
 * P09-10 (Ch.02 THE CARAPACE):
 * - Multi-level blind emboss & engraving relief on the mountain/shell & spiral ribbon
 * - Letterpress deboss on left display collage (`上辺の私自身`) & `02` stamp
 * - Crisp raised hard-ink emboss on `A HARD` & satin raised ink on giant right `S`
 * - Tip-in washi tape strip with physical paper-thickness lip & micro-shadow
 * - Spot Gloss UV on lower water droplets & wave foam crests
 * - Subtle warm-silver metallic foil on the `02` outline stamp
 */
function buildCarapaceCraft(offset: number, assets: Assets): SpreadCraftTextures {
  const n = W * H;
  const height = new Float32Array(n);
  const burnish = new Float32Array(n);
  const spotGloss = new Float32Array(n);
  const foilMetal = new Float32Array(n);
  const velvetMatte = new Float32Array(n);
  const cavityAo = new Float32Array(n);

  // 1. Sample central mountain & shell artwork at exact painter coordinates (-80, -20, 1960, 1300)
  const artImg = assets[chapterVisuals[1].openingAsset!];
  if (artImg) {
    const artCanvas = makeCanvas();
    const ac = artCanvas.getContext('2d')!;
    ac.save();
    ac.translate(-offset, 0);
    ac.drawImage(artImg, -80, -20, 1960, 1300);
    ac.restore();
    const px = ac.getImageData(0, 0, W, H).data;

    // Build broad mountain/shell relief mask + fine engraving ridge mask + water/droplet UV mask
    const bodyCanvas = makeCanvas();
    const bc = bodyCanvas.getContext('2d')!;
    const bodyImg = bc.createImageData(W, H);

    const ridgeCanvas = makeCanvas();
    const rc = ridgeCanvas.getContext('2d')!;
    const ridgeImg = rc.createImageData(W, H);

    const wetCanvas = makeCanvas();
    const wc = wetCanvas.getContext('2d')!;
    const wetImg = wc.createImageData(W, H);

    for (let y = 0; y < H; y++) {
      // Keep bottom reading copy completely flat & matte
      const readingFade = 1 - smoothstep(955, 1025, y);
      if (readingFade <= 0.001) continue;
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const o = i * 4;
        const a = px[o + 3] / 255;
        if (a < 0.65) continue;
        const r = px[o];
        const g = px[o + 1];
        const b = px[o + 2];
        const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const gx = x + offset;

        // Broad sculpted island & mountain mass (exclude floating flat clouds in upper-right sky)
        const inMountainMass = gx > 110 && gx < 1640 && y > 40 && y < 980;
        if (inMountainMass) {
          // Stronger lift near the upper central peaks & spiral ribbon
          const peakBoost = 0.65 + 0.35 * (1 - smoothstep(120, 820, y));
          bodyImg.data[o + 3] = Math.round(255 * readingFade * peakBoost);

          // Engraving ink ridges & bright spiral ribbon highlights
          const inkStrength = luma < 0.42 ? (0.42 - luma) / 0.42 : luma > 0.72 ? (luma - 0.72) / 0.28 : 0;
          ridgeImg.data[o + 3] = Math.round(255 * readingFade * clamp(inkStrength * 1.15, 0, 1));
        }

        // Water droplets, flowing teal currents, and lower shell wave crests -> Spot Gloss UV
        const isTealWater = g > r + 14 && b > r + 10 && y > 620 && y < 1005;
        const isWaveFoam = luma > 0.78 && y > 690 && y < 950 && gx > 140 && gx < 1560;
        if (isTealWater || isWaveFoam) {
          wetImg.data[o + 3] = Math.round(255 * readingFade * (isTealWater ? 0.95 : 0.72));
        }
      }
    }

    bc.putImageData(bodyImg, 0, 0);
    rc.putImageData(ridgeImg, 0, 0);
    wc.putImageData(wetImg, 0, 0);

    const blurDraw = (src: HTMLCanvasElement, radius: number) => {
      const dst = makeCanvas();
      const dc = dst.getContext('2d')!;
      dc.filter = `blur(${radius}px)`;
      dc.drawImage(src, 0, 0);
      dc.filter = 'none';
      return dc.getImageData(0, 0, W, H).data;
    };

    const bodyBlur = blurDraw(bodyCanvas, 12);
    const ridgeBlur = blurDraw(ridgeCanvas, 1.8);
    const wetBlur = blurDraw(wetCanvas, 2.0);

    addHeight(height, bodyBlur, 2.1, 'add');
    addHeight(height, ridgeBlur, 1.5, 'add');
    addChannel(burnish, ridgeBlur, 0.26, 'max');
    addHeight(height, wetBlur, 1.4, 'add');
    addChannel(spotGloss, wetBlur, 0.84, 'max');
  }

  // 2. Left collage Japanese display + 02 crimson stamp -> Refined cotton-paper Letterpress Deboss
  const debossMask = rasterMask(offset, 2.0, c => {
    drawDisplay(c, '02', 46, 18, `italic 900 128px ${PLAY}`, { angle: -8 });
    drawDisplay(c, '上', -16, 172, `252px ${DELA}`, { angle: -7 });
    drawDisplay(c, '辺', 196, 224, `196px ${SHIP}`, { angle: 11 });
    drawDisplay(c, 'の', 368, 184, `142px ${KAI}`, { angle: -15 });
    drawDisplay(c, '私', 52, 468, `248px ${DELA}`, { angle: -10 });
    drawDisplay(c, '自', 274, 430, `222px ${SHIP}`, { angle: 8 });
    drawDisplay(c, '身', 454, 474, `205px ${DELA}`, { angle: -12 });
  });
  const debossCore = rasterMask(offset, 0.8, c => {
    drawDisplay(c, '02', 46, 18, `italic 900 128px ${PLAY}`, { angle: -8 });
    drawDisplay(c, '上', -16, 172, `252px ${DELA}`, { angle: -7 });
    drawDisplay(c, '辺', 196, 224, `196px ${SHIP}`, { angle: 11 });
    drawDisplay(c, 'の', 368, 184, `142px ${KAI}`, { angle: -15 });
    drawDisplay(c, '私', 52, 468, `248px ${DELA}`, { angle: -10 });
    drawDisplay(c, '自', 274, 430, `222px ${SHIP}`, { angle: 8 });
    drawDisplay(c, '身', 454, 474, `205px ${DELA}`, { angle: -12 });
  });
  addHeight(height, debossMask, -2.0, 'add');
  addChannel(cavityAo, debossCore, 0.14, 'max');
  addChannel(burnish, debossCore, 0.14, 'max');

  // Subtle warm-silver metallic foil on the thin `02` outline stamp
  const foilStamp = rasterMask(offset, 0.8, c => {
    drawDisplay(c, '02', 58, 26, `128px ${ANTON}`, { stroke: true, lineWidth: 3.4, fill: false, angle: -8 });
  });
  addHeight(height, foilStamp, 1.0, 'add');
  addChannel(foilMetal, foilStamp, 0.82, 'max');

  // 3. Right "A HARD" -> Crisp raised emboss (contrasts physically with debossed left & wet lower right)
  const hardMask = rasterMask(offset, 1.8, c => {
    drawDisplay(c, 'A', 1148, 38, `182px ${EN}`, { angle: -10 });
    drawDisplay(c, 'HARD', 1268, 94, `800 116px ${SYNE}`, { angle: 6, tracking: '-6px' });
  });
  const hardCore = rasterMask(offset, 0.6, c => {
    drawDisplay(c, 'A', 1148, 38, `182px ${EN}`, { angle: -10 });
    drawDisplay(c, 'HARD', 1268, 94, `800 116px ${SYNE}`, { angle: 6, tracking: '-6px' });
  });
  addHeight(height, hardMask, 2.7, 'add');
  addChannel(burnish, hardCore, 0.42, 'max');

  // Giant bleeding black serif S -> Raised glossy-satin screen ink
  const bigSMask = rasterMask(offset, 2.0, c => {
    drawDisplay(c, 'S', 1515, 610, `italic 900 390px ${PLAY}`, { angle: -6 });
  });
  const bigSCore = rasterMask(offset, 0.6, c => {
    drawDisplay(c, 'S', 1515, 610, `italic 900 390px ${PLAY}`, { angle: -6 });
  });
  addHeight(height, bigSMask, 2.2, 'add');
  addChannel(spotGloss, bigSCore, 0.56, 'max');

  // 4. Lower-left Tip-in Washi Tape Strip (exact match to painter.ts 5b: translate(310, 800), rotate(22deg), 430x78)
  const tapeStep = rasterMask(offset, 1.2, c => {
    c.save();
    c.translate(310, 800);
    c.rotate((22 * Math.PI) / 180);
    c.fillRect(0, 0, 430, 78);
    c.restore();
  });
  const tapeShadow = rasterMask(offset, 2.8, c => {
    c.save();
    c.translate(314, 805);
    c.rotate((22 * Math.PI) / 180);
    c.fillRect(0, 0, 430, 78);
    c.restore();
  });
  for (let i = 0; i < n; i++) {
    const inside = tapeStep[i * 4 + 3] / 255;
    const lip = tapeShadow[i * 4 + 3] / 255;
    if (inside > 0.02) {
      height[i] = Math.max(height[i], 3.2 * inside);
      spotGloss[i] = Math.max(spotGloss[i], 0.34 * inside);
      burnish[i] = Math.max(burnish[i], 0.24 * inside);
    }
    const edgeDrop = Math.max(0, lip - inside);
    if (edgeDrop > 0.02) {
      cavityAo[i] = Math.max(cavityAo[i], edgeDrop * 0.52);
    }
  }

  return finalizeTextures(height, burnish, spotGloss, foilMetal, velvetMatte, cavityAo, 0.54, '#e8d8bc');
}

/**
 * P15-16 (Ch.03 INWARD DESCENT):
 * - Deep light-absorbing dyed-navy cotton velvet stock (`velvetMatte`)
 * - True convex curved glass dome (`Spot Gloss UV` + spherical normal) over the CRT television screen
 * - Lavender-silver cold metallic foil + raised emboss on the chain links wrapping the refrigerator
 * - Enamel satin relief on the refrigerator housing vs soft matte-satin organic seaweed/roots
 * - Thick opaque screen-print white ink relief on `奥底`, `に眠るルーツ`, solid `ROOTS`
 * - Lavender-silver cold foil & subtle deboss on `I LIVED`, `03`, and structural hairline
 * - Subtle hidden gloss UV ghost echo on the secondary `ROOTS` outline
 */
function buildDescentCraft(offset: number, assets: Assets): SpreadCraftTextures {
  const n = W * H;
  const height = new Float32Array(n);
  const burnish = new Float32Array(n);
  const spotGloss = new Float32Array(n);
  const foilMetal = new Float32Array(n);
  const velvetMatte = new Float32Array(n);
  const cavityAo = new Float32Array(n);

  // Base ultra-matte velvet navy paper across the entire spread
  velvetMatte.fill(0.84);

  // 1. Sample refrigerator, CRT, chain & seaweed artwork at (-80, -95, 1950, 1300)
  const artImg = assets[chapterVisuals[2].openingAsset!];
  if (artImg) {
    const artCanvas = makeCanvas();
    const ac = artCanvas.getContext('2d')!;
    ac.save();
    ac.translate(-offset, 0);
    ac.drawImage(artImg, -80, -95, 1950, 1300);
    ac.restore();
    const px = ac.getImageData(0, 0, W, H).data;

    const chainCanvas = makeCanvas();
    const cc = chainCanvas.getContext('2d')!;
    const chainImg = cc.createImageData(W, H);

    const fridgeCanvas = makeCanvas();
    const fc = fridgeCanvas.getContext('2d')!;
    const fridgeImg = fc.createImageData(W, H);

    const rootsCanvas = makeCanvas();
    const rc = rootsCanvas.getContext('2d')!;
    const rootsImg = rc.createImageData(W, H);

    for (let y = 0; y < H; y++) {
      const readingFade = 1 - smoothstep(955, 1020, y);
      if (readingFade <= 0.001) continue;
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const o = i * 4;
        const a = px[o + 3] / 255;
        if (a < 0.65) continue;
        const r = px[o];
        const g = px[o + 1];
        const b = px[o + 2];
        const gx = x + offset;

        // Lavender/violet metallic chain wrapping the refrigerator torso (smooth elliptical falloff)
        const isLavender = b > g + 8 && r > g + 2 && b > 125;
        const cx = (gx - 900) / 235;
        const cy = (y - 475) / 165;
        const chainZone = 1 - smoothstep(0.72, 1.05, Math.hypot(cx, cy));
        if (isLavender && chainZone > 0.05) {
          chainImg.data[o + 3] = Math.round(255 * readingFade * chainZone);
          if (chainZone > 0.6) continue;
        }

        // Pale painted-enamel refrigerator body & CRT housing
        const isPaleEnamel = r > 155 && g > 170 && b > 168 && gx > 670 && gx < 1120 && y > 40 && y < 920;
        if (isPaleEnamel) {
          fridgeImg.data[o + 3] = Math.round(255 * readingFade);
          continue;
        }

        // Organic seaweed & roots
        rootsImg.data[o + 3] = Math.round(255 * readingFade);
      }
    }

    cc.putImageData(chainImg, 0, 0);
    fc.putImageData(fridgeImg, 0, 0);
    rc.putImageData(rootsImg, 0, 0);

    const blurDraw = (src: HTMLCanvasElement, radius: number) => {
      const dst = makeCanvas();
      const dc = dst.getContext('2d')!;
      dc.filter = `blur(${radius}px)`;
      dc.drawImage(src, 0, 0);
      dc.filter = 'none';
      return dc.getImageData(0, 0, W, H).data;
    };

    const chainSoft = blurDraw(chainCanvas, 3.0);
    const chainCore = blurDraw(chainCanvas, 0.8);
    const fridgeSoft = blurDraw(fridgeCanvas, 4.0);
    const rootsSoft = blurDraw(rootsCanvas, 4.5);

    // Enamel refrigerator housing: gentle emboss + satin sheen
    addHeight(height, fridgeSoft, 3.0, 'add');
    addChannel(spotGloss, fridgeSoft, 0.28, 'max');
    for (let i = 0; i < n; i++) {
      const fa = fridgeSoft[i * 4 + 3] / 255;
      if (fa > 0.05) velvetMatte[i] *= 1 - fa * 0.85;
    }

    // Seaweed / roots: subtle soft organic emboss, mostly matte-satin
    addHeight(height, rootsSoft, 2.2, 'add');
    addChannel(spotGloss, rootsSoft, 0.14, 'max');

    // Lavender-silver cold foil chain links: strong raised emboss + metallic foil
    addHeight(height, chainSoft, 6.2, 'add');
    addChannel(foilMetal, chainCore, 0.9, 'max');
    addChannel(burnish, chainSoft, 0.58, 'max');
  }

  // 2. Convex CRT Glass Dome (aligned to exact teal glass bezel in album-opening-03-calm)
  const { x: sx, y: sy, w: sw, h: sh, r: sr } = CH3_CRT_SCREEN;
  const scx = sx + sw * 0.5;
  const scy = sy + sh * 0.5;
  const screenMask = rasterMask(offset, 2.0, c => {
    c.beginPath();
    c.roundRect(sx + 2, sy + 2, sw - 4, sh - 4, sr);
    c.fill();
  });
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const maskA = screenMask[i * 4 + 3] / 255;
      if (maskA <= 0.01) continue;
      const gx = x + offset;
      const nx = (gx - scx) / (sw * 0.52);
      const ny = (y - scy) / (sh * 0.54);
      const r2 = nx * nx + ny * ny;
      const dome = Math.sqrt(Math.max(0, 1 - Math.min(1, r2)));
      // True convex curved glass surface rising smoothly from the TV bezel
      height[i] = Math.max(height[i], (0.8 + dome * 8.5) * maskA);
      spotGloss[i] = Math.max(spotGloss[i], 0.94 * maskA);
      velvetMatte[i] *= 1 - maskA;
    }
  }

  // 3. Thick Opaque Screen-Print White Ink (`奥底`, `に眠るルーツ`, solid `ROOTS`)
  const whiteInkSoft = rasterMask(offset, 1.8, c => {
    drawDisplay(c, 'ROOTS', 1092, 136, `292px ${ANTON}`, { tracking: '4px' });
    drawDisplay(c, '奥底', -12, 142, `226px ${DELA}`, { tracking: '-10px' });
    drawVertical(c, 'に眠る', 84, 424, 86, SHIP, { step: 92 });
    drawVertical(c, 'ルーツ', 218, 538, 116, KAI, { step: 126, scaleY: 1.12 });
  });
  const whiteInkCore = rasterMask(offset, 0.5, c => {
    drawDisplay(c, 'ROOTS', 1092, 136, `292px ${ANTON}`, { tracking: '4px' });
    drawDisplay(c, '奥底', -12, 142, `226px ${DELA}`, { tracking: '-10px' });
    drawVertical(c, 'に眠る', 84, 424, 86, SHIP, { step: 92 });
    drawVertical(c, 'ルーツ', 218, 538, 116, KAI, { step: 126, scaleY: 1.12 });
  });
  addHeight(height, whiteInkSoft, 3.8, 'add');
  addChannel(burnish, whiteInkCore, 0.44, 'max');
  addChannel(spotGloss, whiteInkCore, 0.24, 'max');

  // 4. Hidden Ghost UV + fine deboss on secondary `ROOTS` echo outline
  const ghostEcho = rasterMask(offset, 1.2, c => {
    drawDisplay(c, 'ROOTS', 1092, 194, `292px ${ANTON}`, {
      stroke: true,
      lineWidth: 3.4,
      fill: false,
      tracking: '4px',
    });
  });
  addHeight(height, ghostEcho, -1.8, 'add');
  addChannel(spotGloss, ghostEcho, 0.56, 'max');

  // 5. Lavender-silver Cold Foil + subtle deboss on `I LIVED`, `03`, and structural hairlines
  const foilSoft = rasterMask(offset, 1.8, c => {
    drawDisplay(c, '03', 60, 34, `78px ${EN}`);
    drawDisplay(c, 'INWARD DESCENT', 162, 56, `20px ${MONO}`, { tracking: '6px' });
    drawDisplay(c, 'I LIVED', 1165, 768, `italic 900 140px ${PLAY}`, { tracking: '-2px' });
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(68, 128);
    c.lineTo(68, 990);
    c.moveTo(60, 390);
    c.lineTo(76, 390);
    c.moveTo(60, 740);
    c.lineTo(76, 740);
    c.moveTo(1170, 948);
    c.lineTo(1715, 948);
    c.stroke();
  });
  const foilCore = rasterMask(offset, 0.5, c => {
    drawDisplay(c, '03', 60, 34, `78px ${EN}`);
    drawDisplay(c, 'INWARD DESCENT', 162, 56, `20px ${MONO}`, { tracking: '6px' });
    drawDisplay(c, 'I LIVED', 1165, 768, `italic 900 140px ${PLAY}`, { tracking: '-2px' });
    c.lineWidth = 2.0;
    c.beginPath();
    c.moveTo(68, 128);
    c.lineTo(68, 990);
    c.moveTo(1170, 948);
    c.lineTo(1715, 948);
    c.stroke();
  });
  addHeight(height, foilSoft, -2.4, 'add');
  addChannel(foilMetal, foilCore, 0.86, 'max');
  addChannel(cavityAo, foilCore, 0.24, 'max');

  return finalizeTextures(height, burnish, spotGloss, foilMetal, velvetMatte, cavityAo, 0.95, '#cfc0f4');
}

/**
 * Builds a 100% flat (zero-bump) optical craft texture with no normal perturbation.
 */
function finalizeFlatCraft(
  spotGloss: Float32Array,
  foilMetal: Float32Array,
  velvetMatte: Float32Array,
  foilColor: string,
  foilHolo = 0,
): SpreadCraftTextures {
  const craftData = new Uint8Array(W * H * 4);
  for (let p = 0; p < W * H; p++) {
    const o = p * 4;
    craftData[o] = Math.round(clamp(spotGloss[p], 0, 1) * 255);
    craftData[o + 1] = Math.round(clamp(foilMetal[p], 0, 1) * 255);
    craftData[o + 2] = Math.round(clamp(velvetMatte[p], 0, 1) * 255);
    craftData[o + 3] = 0;
  }
  return {
    embossMap: undefined,
    craftMap: buildDataTexture(craftData),
    foilColor,
    foilHolo,
  };
}

/**
 * P03-04 (Ch.01 ENDLESS MOTION / 秒針を噛む) — Plan 1A (Zero-Bump Flat Hot Foil):
 * - 100% flat paper surface (no normal/height relief, zero bumps or blisters)
 * - Ultra-matte velvet deep-navy cotton stock (`velvetMatte`)
 * - Pure flat champagne-gold hot foil (`#ebd7a2`) on lunar phases, crescent moon,
 *   star orbits, `針`, `STOP`, and horological ticker rails
 * - Matte cream display letters (`01`, `秒`, `を噛む`, `WILL`, `NOT`, `.`) cleanly
 *   masked out of the foil layer so they stay dry and crisp on top
 */
function buildMotionCraft(offset: number, assets: Assets): SpreadCraftTextures {
  const n = W * H;
  const spotGloss = new Float32Array(n);
  const foilMetal = new Float32Array(n);
  const velvetMatte = new Float32Array(n);

  velvetMatte.fill(0.88);

  // 1. Flat champagne-gold hot foil on lunar phases & star orbit engraving (`separator-01.png`)
  const lunarImg = assets[chapterVisuals[0].separatorAsset];
  if (lunarImg) {
    const artCanvas = makeCanvas();
    const ac = artCanvas.getContext('2d')!;
    ac.save();
    ac.translate(-offset, 0);
    ac.drawImage(lunarImg, 0, 0, 1800, 1240);
    ac.restore();
    const px = ac.getImageData(0, 0, W, H).data;

    for (let y = 0; y < H; y++) {
      // Keep bottom reading passages completely matte
      const readingFade = 1 - smoothstep(985, 1035, y);
      if (readingFade <= 0.001) continue;
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const o = i * 4;
        const a = px[o + 3] / 255;
        if (a < 0.22) continue;
        const luma = (0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2]) / 255;
        const ink = clamp(a * (1 - smoothstep(0.84, 0.98, luma)), 0, 1);
        if (ink > 0.08) {
          foilMetal[i] = Math.max(foilMetal[i], ink * readingFade * 0.9);
        }
      }
    }
  }

  // 2. Mask out foreground matte cream display letters so gold foil never glints over them
  const matteCreamMask = rasterMask(offset, 0.4, c => {
    drawDisplay(c, '01', 370, 44, `168px ${ANTON}`);
    drawDisplay(c, '秒', -48, 16, `336px ${DELA}`);
    drawVertical(c, 'を噛む', 68, 676, 124, KAI, { step: 128 });
    drawDisplay(c, 'WILL', 965, 48, `246px ${ANTON}`, { scaleX: 1.06, angle: -1.5 });
    drawDisplay(c, 'NOT', 808, 278, `338px ${ANTON}`);
    drawDisplay(c, '.', 1622, 612, `290px ${ANTON}`);
  });
  for (let i = 0; i < n; i++) {
    const cover = matteCreamMask[i * 4 + 3] / 255;
    if (cover > 0.02) {
      foilMetal[i] *= 1 - cover;
    }
  }

  // 3. Flat champagne-gold hot foil on `針`, `STOP`, horological rails & index cue
  const goldMask = rasterMask(offset, 0.4, c => {
    drawDisplay(c, '針', 8, 358, `298px ${SHIP}`);
    drawDisplay(c, 'STOP', 938, 618, `italic 900 264px ${PLAY}`, { tracking: '-6px' });
    drawDisplay(c, 'ENDLESS', 558, 64, `25px ${MONO}`, { tracking: '7px' });
    drawDisplay(c, '秒針を噛む', 558, 136, `24px ${JP}`);
    c.lineWidth = 2.0;
    c.beginPath();
    c.moveTo(270, 554);
    c.lineTo(1760, 554);
    c.moveTo(270, 592);
    c.lineTo(1760, 592);
    c.moveTo(558, 176);
    c.lineTo(820, 176);
    c.stroke();
  });
  addChannel(foilMetal, goldMask, 0.9, 'max');

  return finalizeFlatCraft(spotGloss, foilMetal, velvetMatte, '#ebd7a2', 0);
}

/**
 * P21-22 (Ch.04 INNER THUNDER / 低血ボルト) — Plan 2A (Zero-Bump Holo Foil + Flat UV Scanlines):
 * - 100% flat paper surface (no normal/height relief, zero bumps or blisters on dithered art)
 * - Dry matte lavender card stock & crisp flat pixel chassis
 * - Flat holographic iridescent cold foil (`foilHolo: 1`, green ↔ violet ↔ cyan angle shift)
 *   on electronic telemetry accents (`04` badge, `IN THIS`, retro-OS title bar, `OS 2.0 // FAITH.LOG`)
 * - Pure flat hidden horizontal UV scanline grating across the tilted green CRT screen quad
 */
function buildThunderCraft(offset: number): SpreadCraftTextures {
  const n = W * H;
  const spotGloss = new Float32Array(n);
  const foilMetal = new Float32Array(n);
  const velvetMatte = new Float32Array(n);

  // Dry matte lavender card stock across the spread
  velvetMatte.fill(0.58);

  // 1. Flat hidden horizontal UV scanline grating across the tilted green CRT screen quad
  const crtQuad: [number, number][] = [
    [1422, 444],
    [1786, 362],
    [1790, 772],
    [1422, 892],
  ];
  const crtMask = rasterMask(offset, 1.0, c => {
    c.beginPath();
    c.moveTo(crtQuad[0][0], crtQuad[0][1]);
    c.lineTo(crtQuad[1][0], crtQuad[1][1]);
    c.lineTo(crtQuad[2][0], crtQuad[2][1]);
    c.lineTo(crtQuad[3][0], crtQuad[3][1]);
    c.closePath();
    c.fill();
  });
  for (let y = 0; y < H; y++) {
    // Crisp flat 5px CRT raster scanline gloss modulation (zero height!)
    const scanStripe = y % 5 < 2 ? 0.82 : 0.24;
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const maskA = crtMask[i * 4 + 3] / 255;
      if (maskA <= 0.01) continue;
      spotGloss[i] = Math.max(spotGloss[i], scanStripe * maskA);
      velvetMatte[i] *= 1 - maskA;
    }
  }

  // 2. Flat holographic iridescent cold foil on telemetry badges & retro-OS chrome
  const holoMask = rasterMask(offset, 0.4, c => {
    // `04` badge plate & numerals
    c.fillRect(58, 38, 116, 96);
    // `IN THIS` reverse-print telemetry bar
    c.fillRect(1015, 256, 375, 54);
    // Retro-OS window title bar (above the flat Japanese passage)
    c.fillRect(52, 928, 784, 30);
    // Right leaf telemetry tag
    c.fillRect(1564, 974, 172, 20);
  });
  addChannel(foilMetal, holoMask, 0.88, 'max');

  // Subtle flat satin sheen on the retro-OS border rule
  const ruleMask = rasterMask(offset, 0.4, c => {
    c.lineWidth = 2.4;
    c.strokeRect(52, 928, 784, 208);
    c.beginPath();
    c.moveTo(192, 126);
    c.lineTo(495, 126);
    c.stroke();
  });
  addChannel(foilMetal, ruleMask, 0.72, 'max');

  return finalizeFlatCraft(spotGloss, foilMetal, velvetMatte, '#c8f0b8', 1);
}

/**
 * P27-28 (Ch.05 ON YOUR SIDE / ろんりねす):
 * - Mounted photographic print panels (`Spot Gloss UV` + crisp physical paper-step edge & micro-shadow)
 * - Pure matte cotton white gutters & reading margins contrasting with coated photo plates
 * - Special tactile blind-emboss + subtle slate-silver sheen on the unique hinge cell (0,0)
 * - Quiet, restrained editorial letterpress deboss on `05`, `ON YOUR SIDE`, and top headline
 */
function buildCompanionsCraft(offset: number): SpreadCraftTextures {
  const n = W * H;
  const height = new Float32Array(n);
  const burnish = new Float32Array(n);
  const spotGloss = new Float32Array(n);
  const foilMetal = new Float32Array(n);
  const velvetMatte = new Float32Array(n);
  const cavityAo = new Float32Array(n);

  // Helper to draw all mounted glossy jacket photo panels (excluding cell 0,0 which has custom hinge treatment)
  const drawPhotoPanels = (c: CanvasRenderingContext2D, dx = 0, dy = 0) => {
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        if (row === 0 && col === 0) continue;
        c.fillRect(530 + col * 100 + dx, 80 + row * 100 + dy, 68, 68);
      }
    }
    c.fillRect(830 + dx, 80 + dy, 900, 560);
    c.fillRect(525 + dx, 375 + dy, 275, 265);
    c.fillRect(525 + dx, 670 + dy, 575, 505);
    c.fillRect(1130 + dx, 670 + dy, 600, 505);
  };

  // 1. Mounted glossy photo-print plates (paper step + contact shadow lip + silky semi-gloss photo coat)
  const photoStep = rasterMask(offset, 1.3, c => drawPhotoPanels(c, 0, 0));
  const photoShadow = rasterMask(offset, 2.8, c => drawPhotoPanels(c, 3, 4));
  for (let i = 0; i < n; i++) {
    const inside = photoStep[i * 4 + 3] / 255;
    const lip = photoShadow[i * 4 + 3] / 255;
    if (inside > 0.02) {
      height[i] = Math.max(height[i], 2.8 * inside);
      spotGloss[i] = Math.max(spotGloss[i], 0.54 * inside);
      burnish[i] = Math.max(burnish[i], 0.28 * inside);
    }
    const edgeDrop = Math.max(0, lip - inside);
    if (edgeDrop > 0.02) {
      cavityAo[i] = Math.max(cavityAo[i], edgeDrop * 0.42);
    }
  }

  // 2. Unique shell-contact hinge cell (0,0) at (530, 80, 68x68) -> deeper blind emboss + cool silver sheen
  const hingeStep = rasterMask(offset, 1.4, c => c.fillRect(530, 80, 68, 68));
  const hingeShadow = rasterMask(offset, 2.8, c => c.fillRect(533, 84, 68, 68));
  for (let i = 0; i < n; i++) {
    const inside = hingeStep[i * 4 + 3] / 255;
    const lip = hingeShadow[i * 4 + 3] / 255;
    if (inside > 0.02) {
      height[i] = Math.max(height[i], 3.6 * inside);
      foilMetal[i] = Math.max(foilMetal[i], 0.48 * inside);
      spotGloss[i] = Math.max(spotGloss[i], 0.34 * inside);
    }
    const edgeDrop = Math.max(0, lip - inside);
    if (edgeDrop > 0.02) {
      cavityAo[i] = Math.max(cavityAo[i], edgeDrop * 0.46);
    }
  }

  // 3. Restrained editorial letterpress deboss on `05`, `QUIET COMPANIONSHIP`, and top headline
  const typeSoft = rasterMask(offset, 1.4, c => {
    drawDisplay(c, '05', 65, 110, `104px ${BODY}`);
    drawDisplay(c, 'QUIET', 215, 123, `38px ${BODY}`);
    drawDisplay(c, 'COMPANIONSHIP', 215, 170, `38px ${BODY}`);
    drawDisplay(c, '寂しさが 心地いい　すぐ 二人ぼっち', 60, 8, `400 54px ${JP}`);
    drawDisplay(c, 'Loneliness feels comfortable.', 1000, 17, `400 40px ${BODY}`);
  });
  const typeCore = rasterMask(offset, 0.5, c => {
    drawDisplay(c, '05', 65, 110, `104px ${BODY}`);
    drawDisplay(c, '寂しさが 心地いい　すぐ 二人ぼっち', 60, 8, `400 54px ${JP}`);
  });
  addHeight(height, typeSoft, -1.5, 'add');
  addChannel(cavityAo, typeCore, 0.14, 'max');

  return finalizeTextures(height, burnish, spotGloss, foilMetal, velvetMatte, cavityAo, 0.56, '#c6daf0');
}

/**
 * P19-20 (Ch.03 response — 染み込みたい / industrial lamp spread):
 * - Bare paper stock stays completely neutral (matching all other interior pages' native paper fiber material).
 * - Special craft areas keep their full original tactile finish untouched:
 *   - Raised physical gaffer-tape relief + satin vinyl sheen on `today takes on colour.`.
 *   - Raised thick silkscreen ink relief + satin catchlight on monumental `染み込` / `みたい`.
 *   - Debossed press rim + fluorescent halftone micro-sheen on the circular industrial lamp disc.
 *   - Subtle raised halftone screen tooth on the lower ink-seep tide.
 */
function buildSeepNewsprintCraft(offset: number): SpreadCraftTextures {
  const n = W * H;
  const height = new Float32Array(n);
  const burnish = new Float32Array(n);
  const spotGloss = new Float32Array(n);
  const foilMetal = new Float32Array(n);
  const velvetMatte = new Float32Array(n);
  const cavityAo = new Float32Array(n);

  // Build all special craft masks first so bare paper outside them remains untouched.
  const discRim = rasterMask(offset, 2.2, c => {
    c.lineWidth = 7;
    c.beginPath();
    c.arc(SEEP_DISC.x, SEEP_DISC.y, SEEP_DISC.r, 0, Math.PI * 2);
    c.stroke();
  });
  const discFill = rasterMask(offset, 1.0, c => {
    c.beginPath();
    c.arc(SEEP_DISC.x, SEEP_DISC.y, SEEP_DISC.r, 0, Math.PI * 2);
    c.fill();
  });
  const tideMask = rasterMask(offset, 2.0, c => {
    c.fill(new Path2D(SEEP_TIDE_PATH));
  });
  const drawSeepDisplay = (c: CanvasRenderingContext2D) => {
    c.save();
    c.translate(-117, -80.6);
    c.rotate((-3 * Math.PI) / 180);
    c.scale(0.83, 1);
    c.font = '900 604.8px "Noto Sans JP", sans-serif';
    c.letterSpacing = '-33.3px';
    c.textBaseline = 'alphabetic';
    const m = c.measureText('染み込');
    const baseline = (604.8 * 0.82 + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
    c.fillText('染み込', 0, baseline);
    c.restore();

    c.save();
    c.translate(1378.8, 54.6);
    c.font = '900 156.6px "Noto Sans JP", sans-serif';
    c.textBaseline = 'alphabetic';
    const step = 156.6 * 0.87;
    ['み', 'た', 'い'].forEach((ch, i) => {
      const vm = c.measureText(ch);
      const vb = (step + vm.fontBoundingBoxAscent - vm.fontBoundingBoxDescent) / 2;
      c.fillText(ch, 0, vb + i * step);
    });
    c.restore();
  };
  const displaySoft = rasterMask(offset, 1.5, drawSeepDisplay);
  const displayCore = rasterMask(offset, 0.5, drawSeepDisplay);
  const tapePath = new Path2D(SEEP_TAPE_PATH);
  const tapeLip = rasterMask(offset, 2.0, c => {
    c.fill(tapePath);
  });
  const tapeCore = rasterMask(offset, 0.5, c => {
    c.fill(tapePath);
  });
  const tapeEdgeAo = rasterMask(offset, 2.8, c => {
    c.lineWidth = 6;
    c.stroke(tapePath);
  });

  // 1. Apply original textured relief & matte base ONLY inside the special craft regions;
  //    leave bare paper completely neutral (height = 0, velvetMatte = 0) like other interior pages.
  let s = (19201 + offset * 13) >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let y = 0; y < H; y++) {
    const waveY = Math.sin((y / H) * Math.PI * 7.5) * 0.10;
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const o = i * 4 + 3;
      const waveX = Math.cos(((x + offset) / 1800) * Math.PI * 9.0) * 0.08;
      const grit = (rand() - 0.5) * 0.34;
      const craftPresence =
        Math.max(discFill[o], discRim[o], tideMask[o], displaySoft[o], tapeLip[o]) / 255;
      if (craftPresence > 0.005) {
        height[i] = (waveX + waveY + grit) * craftPresence;
        velvetMatte[i] = 0.94 * craftPresence;
      }
    }
  }

  // 2. Industrial lamp disc: debossed circular press rim + fluorescent screen sheen
  addHeight(height, discRim, -1.25, 'add');
  addChannel(cavityAo, discRim, 0.22, 'max');
  addChannel(spotGloss, discFill, 0.36, 'max');
  addChannel(foilMetal, discFill, 0.14, 'max');
  for (let i = 0; i < n; i++) {
    const a = discFill[i * 4 + 3] / 255;
    if (a > 0.05) velvetMatte[i] = velvetMatte[i] * (1 - a * 0.55);
  }

  // 3. Lower halftone ink-seep tide: subtle silkscreen ink tooth
  addHeight(height, tideMask, 0.35, 'add');
  addChannel(spotGloss, tideMask, 0.24, 'max');
  for (let i = 0; i < n; i++) {
    const a = tideMask[i * 4 + 3] / 255;
    if (a > 0.05) velvetMatte[i] = velvetMatte[i] * (1 - a * 0.35);
  }

  // 4. Monumental silkscreen display type (染み込 + みたい): exact-aligned raised thick ink + satin sheen
  addHeight(height, displaySoft, 0.78, 'add');
  addChannel(spotGloss, displayCore, 0.48, 'max');
  addChannel(burnish, displayCore, 0.32, 'max');
  for (let i = 0; i < n; i++) {
    const a = displayCore[i * 4 + 3] / 255;
    if (a > 0.05) velvetMatte[i] = velvetMatte[i] * (1 - a * 0.72);
  }

  // 5. Cross-gutter torn black industrial tape: physical paper/vinyl lip + strong satin contrast
  addHeight(height, tapeLip, 1.35, 'add');
  addChannel(spotGloss, tapeCore, 0.74, 'max');
  addChannel(burnish, tapeCore, 0.40, 'max');
  addChannel(cavityAo, tapeEdgeAo, 0.20, 'max');
  for (let i = 0; i < n; i++) {
    const a = tapeCore[i * 4 + 3] / 255;
    if (a > 0.05) velvetMatte[i] = velvetMatte[i] * (1 - a * 0.88);
  }

  return finalizeTextures(height, burnish, spotGloss, foilMetal, velvetMatte, cavityAo, 0.54, '#d9ff00');
}

/**
 * Generates physical tactile material maps (emboss/deboss normal, spot gloss UV,
 * cold metallic foil, velvet matte stock, cavity AO) for supported large spreads.
 */
export function buildSpreadMaterialCraft(
  page: Page,
  assets: Assets,
): SpreadCraftTextures | undefined {
  const offset = page.id % 2 === 1 ? 0 : W;
  if (page.originalId === 13 || page.originalId === 14) {
    return buildSeepNewsprintCraft(offset);
  }
  if (!page.chapterOpening) return undefined;
  if (page.chapterNumber === 1) {
    return buildMotionCraft(offset, assets);
  }
  if (page.chapterNumber === 2) {
    return buildCarapaceCraft(offset, assets);
  }
  if (page.chapterNumber === 3) {
    return buildDescentCraft(offset, assets);
  }
  if (page.chapterNumber === 4) {
    return buildThunderCraft(offset);
  }
  if (page.chapterNumber === 5) {
    return buildCompanionsCraft(offset);
  }
  return undefined;
}
