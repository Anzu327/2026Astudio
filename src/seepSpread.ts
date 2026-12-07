import type { Page } from './content';
import type { PrintedRegion } from './editorialPainter';
import './seepSpread.css';

const LEAF = 900;
const WIDTH = LEAF * 2;
const HEIGHT = 1240;
const DISC_X = 730;
const DISC_Y = 243;
const DISC_RADIUS = 357;
const DISC = `M${DISC_X + DISC_RADIUS} ${DISC_Y}A${DISC_RADIUS} ${DISC_RADIUS} 0 1 1 ${DISC_X - DISC_RADIUS} ${DISC_Y}A${DISC_RADIUS} ${DISC_RADIUS} 0 1 1 ${DISC_X + DISC_RADIUS} ${DISC_Y}Z`;

// Shared geometry exported so spreadMaterialCraft.ts builds exact 3D relief/gloss maps for P19–20.
export const SEEP_DISC = { x: DISC_X, y: DISC_Y, r: DISC_RADIUS } as const;
export const SEEP_TAPE_PATH =
  'M774 832L794 851L768 872L788 898L762 924L778 944L1095 966L1442 988L1756 1012L1736 984L1766 962L1744 934L1774 908L1748 886L1432 868L1084 850Z';
export const SEEP_TIDE_PATH =
  'M540 1240L648 1126L786 1038L936 974L1146 936L1392 894L1624 852L1800 806V1240Z';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seepLampSpot(page: Page): [number, number, number] {
  if (page.originalId !== 13 && page.originalId !== 14) return [0, 0, 0];
  const offset = page.originalId === 13 ? 0 : LEAF;
  return [(DISC_X - offset) / LEAF, 1 - DISC_Y / HEIGHT, DISC_RADIUS / LEAF];
}

function addCopy(proof: HTMLElement, name: string, text: string, lang: string) {
  const copy = document.createElement('p');
  copy.className = name;
  copy.dataset.copy = '';
  copy.lang = lang;
  copy.textContent = text;
  proof.append(copy);
  return copy;
}

function printCopy(c: CanvasRenderingContext2D, node: HTMLElement, sheet: DOMRect) {
  const style = getComputedStyle(node);
  const box = node.getBoundingClientRect();
  const size = parseFloat(style.fontSize);
  const step = parseFloat(style.lineHeight);
  const x = box.x - sheet.x;
  const y = box.y - sheet.y;
  c.save();
  c.globalCompositeOperation = style.mixBlendMode as GlobalCompositeOperation;
  c.translate(x, y);
  c.rotate((Number(style.getPropertyValue('--angle')) || 0) * Math.PI / 180);
  c.scale(Number(style.getPropertyValue('--width')) || 1, 1);
  c.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  c.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
  c.fillStyle = style.color;
  c.textBaseline = 'alphabetic';
  const vertical = style.writingMode === 'vertical-rl';
  const lines = vertical ? [...node.textContent!] : node.textContent!.split('\n');
  const spacing = vertical ? size + parseFloat(style.letterSpacing) : step;
  lines.forEach((line, i) => {
    const { fontBoundingBoxAscent, fontBoundingBoxDescent } = c.measureText(line);
    const baseline = (spacing + fontBoundingBoxAscent - fontBoundingBoxDescent) / 2;
    c.fillText(line, 0, baseline + i * spacing);
  });
  c.restore();
  return { size, x, y, width: box.width, bottom: y + box.height };
}

function printShapes(c: CanvasRenderingContext2D, proof: HTMLElement) {
  for (const node of proof.querySelectorAll('svg > path')) {
    const style = getComputedStyle(node);
    const path = new Path2D(node.getAttribute('d')!);
    c.save();
    c.globalAlpha = Number(style.opacity);
    if (style.fill !== 'none') {
      c.fillStyle = style.fill;
      c.fill(path);
    }
    if (style.stroke !== 'none') {
      c.strokeStyle = style.stroke;
      c.lineWidth = parseFloat(style.strokeWidth);
      c.stroke(path);
    }
    c.restore();
  }
}

let cached: ReturnType<typeof compose> | undefined;
let cachedBg: string | undefined;

function compose(left: Page, right: Page) {
  const proof = document.createElement('article');
  proof.className = 'seep-proof';
  proof.setAttribute('aria-hidden', 'true');
  proof.style.setProperty('--stock', left.bg);
  proof.style.setProperty('--ink', left.ink);
  proof.style.setProperty('--acid', left.accent!);
  const scratches = Array.from({ length: 7 }, (_, index) => {
    const y0 = 1004 + index * 22;
    const xStart = 768 + (index % 3) * 44;
    const xMid = 1230 + (index % 2 ? 42 : -36);
    const yMid = y0 + (index % 2 ? -14 : 18);
    const yEnd = y0 - 26 + (index % 3) * 11;
    return `M${xStart} ${y0}L${xMid} ${yMid}L1800 ${yEnd}`;
  }).join(' ');
  proof.innerHTML = `
    <svg viewBox="0 0 1800 1240" width="1800" height="1240" aria-hidden="true">
      <defs>
        <filter id="seep-xerox-grain" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".35 .57" numOctaves="3" seed="19"/>
          <feColorMatrix type="saturate" values="0"/>
          <feComponentTransfer>
            <feFuncR type="linear" slope=".76" intercept=".24"/>
            <feFuncG type="linear" slope=".76" intercept=".24"/>
            <feFuncB type="linear" slope=".76" intercept=".24"/>
          </feComponentTransfer>
        </filter>
        <filter id="seep-ink-edge" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency=".26 .41" numOctaves="2" seed="20"/>
          <feDisplacementMap in="SourceGraphic" scale="4" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
      </defs>
      <path fill="var(--acid)" d="${DISC}"/>
      <path fill="none" stroke="var(--ink)" stroke-width="1.35" opacity=".42" d="${scratches}"/>
      <path fill="none" stroke="var(--ink)" stroke-width="1" opacity=".75"
        d="M335 438V468M320 453H350M1640 173V201M1626 187H1654M67 1175H90M1713 1175H1736"/>
      <rect class="grain" width="1800" height="1240" filter="url(#seep-xerox-grain)"/>
    </svg>`;
  const title = [...left.text.split('\n')[2]];
  const display = [
    addCopy(proof, 'title', title.slice(0, 3).join(''), 'ja'),
    addCopy(proof, 'title-tail', title.slice(3).join(''), 'ja'),
  ];
  const overprint = addCopy(proof, 'title overprint', display[0].textContent!, 'ja');
  const japanese = addCopy(proof, 'japanese', left.text, 'ja');
  const english = addCopy(proof, 'english', right.text.replace('overcoming anything, today', 'overcoming\nanything, today'), 'en');
  const quote = addCopy(proof, 'quote', right.text.slice(right.text.lastIndexOf('today')), 'en');
  const folios = [addCopy(proof, 'folio folio-left', String(left.id), 'ja'),
    addCopy(proof, 'folio folio-right', String(right.id), 'en')];

  document.body.append(proof);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const c = canvas.getContext('2d')!;
    const sheet = proof.getBoundingClientRect();
    c.fillStyle = left.bg;
    c.fillRect(0, 0, WIDTH, HEIGHT);

    // 1. Clean base stock so P19–20 uses the same native 3D paper fiber material as other interior pages.

    // 2. P19 lower-left architectural anchor: monumental edge-bleeding vertical ghost 染まってく
    //    + pressroom ink-density bar (acid yellow / cobalt / carbon black)
    c.save();
    c.fillStyle = left.ink;
    c.globalAlpha = 0.075;
    c.font = '900 162px "Noto Sans JP", sans-serif';
    c.textBaseline = 'top';
    const ghostChars = ['染', 'ま', 'っ', 'て', 'く'];
    ghostChars.forEach((ch, idx) => c.fillText(ch, -38, 560 + idx * 134));
    c.restore();

    c.save();
    const bx = 114, by = 668;
    c.fillStyle = left.ink;
    c.fillRect(bx, by, 18, 12);
    c.fillStyle = left.accent!;
    c.fillRect(bx + 24, by, 18, 12);
    c.fillStyle = '#2830d6';
    c.fillRect(bx + 48, by, 18, 12);
    c.fillStyle = left.ink;
    c.globalAlpha = 0.42;
    c.fillRect(bx, by + 20, 290, 1.5);
    c.globalAlpha = 0.78;
    c.font = '15px Paper, monospace';
    c.letterSpacing = '3px';
    c.textBaseline = 'top';
    c.fillText('03 / SEEP — 染まってく', bx + 78, by - 1);
    c.restore();

    // 3. Cross-gutter halftone ink-seep tide + Risograph acid-yellow & cobalt misregistration
    //    channeling the upper lamp disc's energy across the lower spread.
    const tide = new Path2D(SEEP_TIDE_PATH);
    c.save();
    c.translate(-12, 10);
    c.fillStyle = left.accent!;
    c.globalAlpha = 0.34;
    c.fill(tide);
    c.restore();

    c.save();
    c.clip(tide);
    // Offset cobalt-blue halftone dots (risograph misregistration pass)
    const blueDots = new Path2D();
    for (let y = 805; y < HEIGHT; y += 13) {
      for (let x = 540; x < WIDTH; x += 13) {
        const progress = Math.max(0, Math.min(1, (x - 560) / 1200 * 0.55 + (y - 820) / 420 * 0.65));
        const r = 0.8 + 2.6 * progress;
        const dx = x + (y % 26 ? 6.5 : 0) + 7;
        blueDots.moveTo(dx + r, y - 5);
        blueDots.arc(dx, y - 5, r, 0, Math.PI * 2);
      }
    }
    c.fillStyle = '#2830d6';
    c.globalAlpha = 0.25;
    c.fill(blueDots);

    // Primary carbon-black graduated coarse halftone seepage screen
    const blackDots = new Path2D();
    for (let y = 805; y < HEIGHT; y += 11) {
      for (let x = 540; x < WIDTH; x += 11) {
        const progress = Math.max(0, Math.min(1, (x - 540) / 1240 * 0.52 + (y - 815) / 425 * 0.68));
        const r = 0.9 + 3.1 * progress;
        const dx = x + (y % 22 ? 5.5 : 0);
        blackDots.moveTo(dx + r, y);
        blackDots.arc(dx, y, r, 0, Math.PI * 2);
      }
    }
    c.fillStyle = left.ink;
    c.globalAlpha = 0.38;
    c.fill(blackDots);
    c.restore();

    printShapes(c, proof);

    // 4. Oversized cross-gutter torn black industrial tape biting into P19
    const tape = new Path2D(SEEP_TAPE_PATH);
    c.save();
    c.translate(5, 7);
    c.fillStyle = 'rgba(17, 17, 17, 0.20)';
    c.fill(tape);
    c.restore();

    c.save();
    c.filter = 'url(#seep-ink-edge)';
    c.fillStyle = left.ink;
    c.fill(tape);
    c.restore();

    // Screen the disk before the second ink pass so the dots invert under type.
    const disc = new Path2D(DISC);
    const screen = new Path2D();
    for (let y = 0; y < 601; y += 10) {
      for (let x = 370; x < 1088; x += 10) {
        const radius = 1.1 + 2.5 * (1 - (x - 370) / 718);
        const dot = x + (y % 20 ? 5 : 0);
        screen.moveTo(dot + radius, y);
        screen.arc(dot, y, radius, 0, 2 * Math.PI);
      }
    }
    c.save();
    c.clip(disc);
    c.fillStyle = left.ink;
    c.globalAlpha = .61;
    c.fill(screen);
    c.restore();
    c.save();
    c.filter = 'url(#seep-ink-edge)';
    c.clip(new Path2D(`M0 0H${WIDTH}V${HEIGHT}H0Z ${DISC}`), 'evenodd');
    display.forEach(node => printCopy(c, node, sheet));
    c.restore();
    c.save();
    c.filter = 'url(#seep-ink-edge)';
    c.clip(disc);
    printCopy(c, overprint, sheet);
    c.restore();

    const leftRegion = printCopy(c, japanese, sheet);
    const rightRegion = printCopy(c, english, sheet);
    [quote, ...folios].forEach(node => printCopy(c, node, sheet));

    // Bake the same SVG grain into both leaves so it follows the turn.
    const grain = getComputedStyle(proof.querySelector('.grain')!);
    const stamp = document.createElement('canvas');
    stamp.width = WIDTH;
    stamp.height = HEIGHT;
    const ink = stamp.getContext('2d')!;
    ink.fillRect(0, 0, WIDTH, HEIGHT);
    const grainOpacity = Number(grain.opacity);
    const printGrain = (context: CanvasRenderingContext2D) => {
      if (!(grainOpacity > 0)) return;
      context.save();
      context.globalCompositeOperation = grain.mixBlendMode as GlobalCompositeOperation;
      context.globalAlpha = grainOpacity;
      context.filter = 'url(#seep-xerox-grain)';
      context.drawImage(stamp, 0, 0);
      context.restore();
    };

    // Keep the lit type and its inverted dots as a separate ink pass on the dead plate.
    const off = document.createElement('canvas');
    off.width = WIDTH;
    off.height = HEIGHT;
    const dark = off.getContext('2d')!;
    dark.save();
    dark.clip(disc);
    dark.fillStyle = '#2C3014';
    dark.fillRect(0, 0, WIDTH, HEIGHT);
    dark.fillStyle = left.ink;
    dark.globalAlpha = .61;
    dark.fill(screen);
    printGrain(dark);
    dark.restore();

    // Reuse the grain stamp as a mask once both plates have their paper finish.
    printGrain(c);
    ink.clearRect(0, 0, WIDTH, HEIGHT);
    ink.save();
    ink.clip(disc);
    ink.filter = 'url(#seep-ink-edge)';
    printCopy(ink, display[0], sheet);
    ink.filter = 'none';
    ink.globalCompositeOperation = 'source-in';
    ink.drawImage(canvas, 0, 0);
    ink.restore();
    dark.drawImage(stamp, 0, 0);
    dark.globalCompositeOperation = 'destination-over';
    dark.drawImage(canvas, 0, 0);

    const regions: PrintedRegion[] = [
      { ...leftRegion, page: left.id, role: 'excerpt' },
      { ...rightRegion, page: right.id, role: 'translation', x: rightRegion.x - LEAF },
    ];
    return { canvas, off, regions };
  } finally {
    proof.remove();
  }
}

export function paintSeepSpread(page: Page, canvas: HTMLCanvasElement, left: Page, right: Page, intensity: number) {
  if (!cached || cachedBg !== left.bg) {
    cached = compose(left, right);
    cachedBg = left.bg;
  }
  const c = canvas.getContext('2d')!;
  const offset = page.id === left.id ? 0 : LEAF;
  c.drawImage(intensity === 1 ? cached.canvas : cached.off, offset, 0, LEAF, HEIGHT, 0, 0, LEAF, HEIGHT);
  if (intensity > 0 && intensity < 1) {
    c.save();
    c.globalAlpha = intensity;
    c.drawImage(cached.canvas, offset, 0, LEAF, HEIGHT, 0, 0, LEAF, HEIGHT);
    c.restore();
  }
  return cached.regions.filter(region => region.page === page.id);
}
