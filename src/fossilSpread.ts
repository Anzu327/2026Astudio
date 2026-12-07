import type { Page } from './content';
import type { PrintedRegion } from './editorialPainter';
import './fossilSpread.css';

const WIDTH = 1800;
const HEIGHT = 1240;
const SVG = 'http://www.w3.org/2000/svg';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function element(parent: HTMLElement, tag: string, name: string, text?: string) {
  const node = document.createElement(tag);
  node.className = name;
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
}

function word(parent: HTMLElement, name: string, text: string) {
  const line = element(parent, 'p', name);
  for (const letter of text) element(line, 'span', 'print-glyph', letter);
  return line;
}

function erosionFilter(proof: HTMLElement) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  const filter = document.createElementNS(SVG, 'filter');
  filter.id = 'fossil-ink-erosion';
  filter.setAttribute('color-interpolation-filters', 'sRGB');
  const noise = document.createElementNS(SVG, 'feTurbulence');
  noise.setAttribute('type', 'fractalNoise');
  noise.setAttribute('baseFrequency', '.27 .42');
  noise.setAttribute('numOctaves', '2');
  noise.setAttribute('seed', '31');
  const displace = document.createElementNS(SVG, 'feDisplacementMap');
  displace.setAttribute('in', 'SourceGraphic');
  displace.setAttribute('scale', '3.8');
  displace.setAttribute('xChannelSelector', 'R');
  displace.setAttribute('yChannelSelector', 'G');
  filter.append(noise, displace);
  svg.append(filter);
  proof.append(svg);
  return filter.id;
}

function plate() {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  return canvas.getContext('2d')!;
}

/** Paint the ぐされ (Gusare) cosmic cerulean + electric cyan aurora + lilac prism field across both leaves. */
function paintGusareGround(c: CanvasRenderingContext2D) {
  // Base deep cosmic cerulean stock
  const base = c.createLinearGradient(0, 0, WIDTH, HEIGHT);
  base.addColorStop(0, '#07356e');
  base.addColorStop(0.48, '#084685');
  base.addColorStop(1, '#062b5c');
  c.fillStyle = base;
  c.fillRect(0, 0, WIDTH, HEIGHT);

  // Diagonal Gusare electric-cyan & turquoise aurora ribbon sweeping across the spine
  const aurora = c.createLinearGradient(120, 1220, 1680, 60);
  aurora.addColorStop(0.0, 'rgba(6, 40, 86, 0)');
  aurora.addColorStop(0.24, 'rgba(13, 152, 206, 0.34)');
  aurora.addColorStop(0.42, 'rgba(26, 208, 224, 0.56)');
  aurora.addColorStop(0.54, 'rgba(196, 188, 245, 0.40)');
  aurora.addColorStop(0.68, 'rgba(12, 162, 214, 0.44)');
  aurora.addColorStop(0.86, 'rgba(7, 74, 138, 0.16)');
  aurora.addColorStop(1.0, 'rgba(6, 38, 82, 0)');
  c.fillStyle = aurora;
  c.fillRect(0, 0, WIDTH, HEIGHT);

  // Soft prismatic lilac-cyan halo behind the central gutter collision
  const halo = c.createRadialGradient(940, 490, 40, 940, 490, 640);
  halo.addColorStop(0, 'rgba(218, 212, 255, 0.24)');
  halo.addColorStop(0.45, 'rgba(32, 210, 228, 0.14)');
  halo.addColorStop(1, 'rgba(6, 36, 76, 0)');
  c.fillStyle = halo;
  c.fillRect(0, 0, WIDTH, HEIGHT);

  // Quiet deeper cerulean grounding in bottom corners so complete passages stay razor-sharp
  const leftCalm = c.createRadialGradient(280, 1100, 30, 280, 1100, 460);
  leftCalm.addColorStop(0, 'rgba(5, 28, 62, 0.68)');
  leftCalm.addColorStop(1, 'rgba(5, 28, 62, 0)');
  c.fillStyle = leftCalm;
  c.fillRect(0, 680, 860, 560);

  const rightCalm = c.createRadialGradient(1420, 1080, 30, 1420, 1080, 480);
  rightCalm.addColorStop(0, 'rgba(5, 28, 62, 0.72)');
  rightCalm.addColorStop(1, 'rgba(5, 28, 62, 0)');
  c.fillStyle = rightCalm;
  c.fillRect(920, 680, 880, 560);

  // Cosmic stardust & vintage vinyl jacket flecks from ぐされ
  const rand = mulberry32(3132);
  c.save();
  for (let i = 0; i < 1150; i++) {
    const x = rand() * WIDTH;
    const y = rand() * HEIGHT;
    const r = rand() > 0.94 ? 1.5 + rand() * 1.9 : 0.45 + rand() * 1.1;
    const alpha = rand() > 0.92 ? 0.45 + rand() * 0.4 : 0.10 + rand() * 0.22;
    c.fillStyle = rand() > 0.28
      ? `rgba(244, 249, 255, ${alpha.toFixed(3)})`
      : `rgba(142, 238, 255, ${alpha.toFixed(3)})`;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function print(
  c: CanvasRenderingContext2D,
  node: HTMLElement,
  paper: DOMRect,
  opts: { dx?: number; dy?: number; strokeOnly?: boolean; alpha?: number; color?: string; lineWidth?: number } = {},
) {
  const style = getComputedStyle(node);
  const box = node.getBoundingClientRect();
  const x = box.left - paper.left + (opts.dx ?? 0);
  const y = box.top - paper.top + (opts.dy ?? 0);
  c.save();
  c.translate(x, y);
  c.rotate((parseFloat(style.getPropertyValue('--angle')) || 0) * Math.PI / 180);
  c.scale(parseFloat(style.getPropertyValue('--width')) || 1, 1);
  c.globalAlpha = opts.alpha ?? Number(style.opacity);
  c.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  c.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
  const { actualBoundingBoxAscent, actualBoundingBoxDescent } = c.measureText(node.textContent!);
  const baseline = (box.height + actualBoundingBoxAscent - actualBoundingBoxDescent) / 2;

  if (node.classList.contains('echo-offset')) {
    const cut = new Path2D('M-10 4H560V13H-10ZM-10 21H310L298 28H-10ZM136 33H560V42H136Z');
    c.clip(cut);
  }
  const color = opts.color ?? style.color;
  if (opts.strokeOnly) {
    c.strokeStyle = color;
    c.lineWidth = opts.lineWidth ?? 2.1;
    c.strokeText(node.textContent!, 0, baseline);
  } else {
    c.fillStyle = color;
    c.fillText(node.textContent!, 0, baseline);
  }
  c.restore();
  return { x, y, width: box.width, bottom: y + box.height, size: parseFloat(style.fontSize) };
}

let cached: {
  left: Page;
  right: Page;
  base: HTMLCanvasElement;
  echoLayer: HTMLCanvasElement;
  copyLayer: HTMLCanvasElement;
  regions: PrintedRegion[];
} | undefined;

function compose(left: Page, right: Page, drawFossils: (c: CanvasRenderingContext2D) => void) {
  const proof = document.createElement('article');
  proof.className = 'fossil-proof';
  proof.setAttribute('aria-hidden', 'true');
  proof.style.setProperty('--stock', left.bg);
  proof.style.setProperty('--ink', left.ink);
  proof.style.setProperty('--accent', left.accent ?? left.ink);
  const [, opening, grief, concentration, ending] = left.text.match(/^(.+?)(哀愁)(濃度) (.+)$/)!;
  const [first, second] = right.text.split('\n');
  const filterId = erosionFilter(proof);

  const japanese = element(proof, 'section', 'fossil-japanese');
  japanese.lang = 'ja';
  const openingNode = element(japanese, 'p', 'opening', opening);
  const griefEl = word(japanese, 'grief', grief);
  const concentrationEl = element(japanese, 'p', 'concentration print-glyph', concentration);
  const curl = element(japanese, 'p', 'curl');
  for (const letter of ending) element(curl, 'span', 'print-glyph', letter);

  const english = element(proof, 'section', 'fossil-english');
  english.lang = 'en';
  const somedayEl = word(english, 'someday', 'SOMEDAY');
  const againEl = word(english, 'again', 'AGAIN');

  const whisper = element(
    english,
    'p',
    'whisper',
    'ろんりねす  —  SO MUCH MELANCHOLY  —  またいつかはキミに会いたい  —  ぐされ',
  );

  const echo = element(japanese, 'p', 'echo', left.text);
  const echoOffset = element(japanese, 'p', 'echo echo-offset', left.text);
  echoOffset.setAttribute('aria-hidden', 'true');
  const farewell = element(english, 'p', 'farewell');
  const lines = [
    element(farewell, 'span', '', first),
    element(farewell, 'span', '', second),
  ];
  element(japanese, 'span', 'folio left', String(left.id));
  element(english, 'span', 'folio right', String(right.id));

  document.body.append(proof);
  try {
    const paper = proof.getBoundingClientRect();
    const fossils = plate();
    drawFossils(fossils);

    // Build exaggerated art-book display plate with risograph misregistration & wireframe depth
    const display = plate();

    // Cyan risograph shadow strike behind monumental 哀愁
    for (const node of griefEl.querySelectorAll<HTMLElement>('.print-glyph')) {
      print(display, node, paper, { dx: 11, dy: 8, color: '#2ae6f5', alpha: .42 });
    }
    // Flame-orange misregistered strike behind condensed 濃度
    print(display, concentrationEl, paper, { dx: -9, dy: 7, color: '#ff5a1f', alpha: .55 });

    // Hollow cyan/white wireframe strikes behind SOMEDAY and AGAIN
    for (const node of somedayEl.querySelectorAll<HTMLElement>('.print-glyph')) {
      print(display, node, paper, { dx: -18, dy: 24, strokeOnly: true, color: '#d6cfff', alpha: .48, lineWidth: 1.9 });
    }
    const againGlyphs = Array.from(againEl.querySelectorAll<HTMLElement>('.print-glyph'));
    for (const node of againGlyphs) {
      print(display, node, paper, { dx: 14, dy: -16, strokeOnly: true, color: '#2ae6f5', alpha: .38, lineWidth: 2.0 });
    }

    // Print all primary display glyphs (with the middle 'A' in AGAIN kept as razor-sharp hollow wireframe)
    for (const node of proof.querySelectorAll<HTMLElement>('.print-glyph')) {
      if (node === againGlyphs[2]) {
        print(display, node, paper, { strokeOnly: true, color: '#2ae6f5', alpha: .96, lineWidth: 3.6 });
      } else {
        print(display, node, paper);
      }
    }

    const weathered = plate();
    weathered.filter = `url(#${filterId})`;
    weathered.drawImage(display.canvas, 0, 0);
    weathered.filter = 'none';

    const spread = plate();
    paintGusareGround(spread);

    // Editorial tension grid + Gusare registration crosshairs
    spread.save();
    spread.strokeStyle = 'rgba(244, 248, 252, 0.34)';
    spread.lineWidth = 1.2;
    spread.beginPath();
    spread.moveTo(68, 556);
    spread.lineTo(1732, 556);
    spread.moveTo(1046, 62);
    spread.lineTo(1046, 1148);
    spread.stroke();

    // Flame-orange registration ticks & micro accent bar beside the English farewell
    spread.strokeStyle = '#ff5a1f';
    spread.lineWidth = 2.4;
    spread.beginPath();
    spread.moveTo(1032, 556);
    spread.lineTo(1060, 556);
    spread.moveTo(1046, 542);
    spread.lineTo(1046, 570);
    spread.moveTo(1084, 990);
    spread.lineTo(1168, 990);
    spread.stroke();
    spread.restore();

    // Luminous cyan fossil impressions printed beneath monumental typography
    spread.save();
    spread.globalCompositeOperation = 'screen';
    spread.globalAlpha = .72;
    spread.drawImage(fossils.canvas, 0, 0);
    spread.restore();

    // Primary weathered display layer
    spread.drawImage(weathered.canvas, 0, 0);

    // Subtle iridescent cyan-lilac fossil texture clipped inside display strokes
    fossils.globalCompositeOperation = 'destination-in';
    fossils.drawImage(weathered.canvas, 0, 0);
    spread.save();
    spread.globalCompositeOperation = 'screen';
    spread.globalAlpha = .34;
    spread.drawImage(fossils.canvas, 0, 0);
    spread.restore();

    // Gusare ▲WARNING-inspired flame-orange reverse-print tape strip for 分かち合える
    const openBox = openingNode.getBoundingClientRect();
    spread.save();
    spread.translate(openBox.left - paper.left - 22, openBox.top - paper.top - 12);
    spread.rotate(-4.5 * Math.PI / 180);
    spread.fillStyle = '#061830';
    spread.fillRect(7, 8, openBox.width + 48, openBox.height + 24);
    spread.fillStyle = '#ff5a1f';
    spread.fillRect(0, 0, openBox.width + 48, openBox.height + 24);
    spread.strokeStyle = '#061830';
    spread.lineWidth = 2.2;
    spread.strokeRect(4, 4, openBox.width + 40, openBox.height + 16);
    spread.restore();
    print(spread, openingNode, paper);

    // Cross-gutter whisper line linking both ZUTOMAYO songs
    print(spread, whisper, paper);

    // Dynamic "哀愁濃度" resonance layer: breathing cyan fossil impressions + hollow SOMEDAY + sliced ghost echo
    const echoLayer = plate();
    drawFossils(echoLayer);
    for (const node of somedayEl.querySelectorAll<HTMLElement>('.print-glyph')) {
      print(echoLayer, node, paper, { dx: -24, dy: 30, strokeOnly: true, color: '#2ae6f5', alpha: .62, lineWidth: 2.0 });
    }
    print(echoLayer, echoOffset, paper, { alpha: .85 });

    // Crisp, un-eroded complete passages & folios (kept permanently sharp above the breathing tide)
    const copyLayer = plate();
    print(copyLayer, echoOffset, paper);
    const regions: PrintedRegion[] = [
      { page: left.id, role: 'excerpt', ...print(copyLayer, echo, paper) },
      ...lines.map(line => {
        const region = print(copyLayer, line, paper);
        return { ...region, page: right.id, role: 'translation' as const, x: region.x - WIDTH / 2 };
      }),
    ];
    for (const folio of proof.querySelectorAll<HTMLElement>('.folio')) print(copyLayer, folio, paper);
    return { left, right, base: spread.canvas, echoLayer: echoLayer.canvas, copyLayer: copyLayer.canvas, regions };
  } finally {
    proof.remove();
  }
}

export function paintFossilSpread(
  c: CanvasRenderingContext2D, page: Page, left: Page, right: Page,
  drawFossils: (c: CanvasRenderingContext2D) => void,
  tide = 0,
) {
  if (cached?.left !== left || cached.right !== right) cached = compose(left, right, drawFossils);
  const leafWidth = WIDTH / 2;
  const sx = page.id === left.id ? 0 : leafWidth;
  c.drawImage(cached.base, sx, 0, leafWidth, HEIGHT, 0, 0, leafWidth, HEIGHT);
  if (tide > 0.002) {
    const dx = Math.round(tide * 12);
    const dy = Math.round(tide * 4);
    c.save();
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = 0.48 * tide;
    c.drawImage(cached.echoLayer, sx, 0, leafWidth, HEIGHT, dx, dy, leafWidth, HEIGHT);
    c.restore();
  }
  c.drawImage(cached.copyLayer, sx, 0, leafWidth, HEIGHT, 0, 0, leafWidth, HEIGHT);
  return cached.regions.filter(region => region.page === page.id);
}
