import { type Page, type TextBlock } from './content';
import type { PrintedRegion } from './editorialPainter';
import './textPageLayouts.css';

const SVG = 'http://www.w3.org/2000/svg';
const pilotLayouts = {
  'chapter-1-passage': 'split',
  'chapter-2-reflection': 'fracture',
  'chapter-3-passage': 'atlas',
} as const;

function append(parent: HTMLElement, tag: string, className: string, text?: string) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
}

function ink(node: HTMLElement, role?: TextBlock['role']) {
  node.dataset.ink = '';
  if (role) node.dataset.readingRole = role;
  return node;
}

function svgElement<K extends keyof SVGElementTagNameMap>(
  parent: Element,
  tag: K,
  attributes: Record<string, string>,
) {
  const element = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  parent.append(element);
  return element;
}

function plate(proof: HTMLElement) {
  return svgElement(proof, 'svg', { viewBox: '0 0 900 1240', width: '900', height: '1240' });
}

function split(proof: HTMLElement, page: Page, body: TextBlock) {
  const svg = plate(proof);
  const shell = 'M0 0H742L612 324H653L550 574H495L381 849H425L284 1240H0Z';
  // The two parentheses share the same ink mask. An even-odd clip yields
  // the exact inverse at the shell boundary, including the two small steps.
  const brackets = 'M369 250C232 355 209 557 291 714L343 744C251 533 299 375 415 230Z ' +
    'M492 235C769 225 853 436 754 616C689 732 562 807 404 850L382 823C528 755 622 669 667 580C748 419 679 302 470 252Z';
  svgElement(svg, 'path', { d: shell, fill: page.ink });
  const defs = svgElement(svg, 'defs', {});
  const inner = svgElement(defs, 'clipPath', { id: 'carapace-shell-ink' });
  svgElement(inner, 'path', { d: shell });
  const outer = svgElement(defs, 'clipPath', { id: 'carapace-shell-paper' });
  svgElement(outer, 'path', { d: 'M0 0H900V1240H0Z ' + shell, 'clip-rule': 'evenodd' });
  svgElement(svg, 'path', { d: brackets, fill: page.ink, 'clip-path': 'url(#carapace-shell-paper)' });
  svgElement(svg, 'path', { d: brackets, fill: page.bg, 'clip-path': 'url(#carapace-shell-ink)' });
  svgElement(svg, 'path', {
    d: 'M58 63H238M58 58V68M238 58V68M612 338H900M451 841H900M451 835V847M831 835V847M451 1158H831',
    fill: 'none', stroke: page.accent ?? page.ink, 'stroke-width': '1.5',
  });

  const [lead, reply] = page.cue!.split('\n');
  ink(append(proof, 'p', 'cue-lead', lead), 'original');
  ink(append(proof, 'p', 'cue-reply', reply), 'original');
  const [first, second] = body.text.split(/(?<=the same unfinished thought\.) /);
  ink(append(proof, 'p', 'turned-reading', first), body.role);
  ink(append(proof, 'p', 'archive', second), body.role);
}

function redacted(parent: HTMLElement, text: string, phrase: string) {
  const start = text.indexOf(phrase);
  if (start < 0) {
    ink(append(parent, 'span', '', text));
    return;
  }
  ink(append(parent, 'span', '', text.slice(0, start)));
  ink(append(parent, 'mark', '', phrase));
  ink(append(parent, 'span', '', text.slice(start + phrase.length)));
}

function fracture(proof: HTMLElement, page: Page, body: TextBlock) {
  const svg = plate(proof);
  const path = (d: string, fill: string, opacity = '1') =>
    svgElement(svg, 'path', { d, fill, opacity });
  path('M0 91L636 30L661 173L623 180L657 215L477 241L0 214Z', page.ink);
  path('M718 0H900V144L790 118L749 78Z', page.ink, '.14');
  path('M817 133L871 172L775 358L751 344L644 512L680 526L525 756L477 749L334 954L290 949L85 1240H0L282 873L305 891L457 672L489 678L592 521L571 504L714 291L737 301Z', page.ink, '.15');
  path('M817 357L900 314V720L813 690L802 551Z', page.ink, '.09');
  // Tipped-in soft warm-cream archival paper slips over clean white cotton stock
  const slipPaper = '#f7f3ea';
  const slips = [
    ['M50 267L710 217L768 401L718 490L25 509Z', 'M54 272L714 222L772 406L722 495L29 514Z'],
    ['M158 496L743 527L729 688L150 707L130 620Z', 'M162 501L747 532L733 693L154 712L134 625Z'],
    ['M36 701L762 674L786 743L776 897L49 926Z', 'M40 706L766 679L790 748L780 902L53 931Z'],
    ['M177 907L869 930L881 1109L780 1166L145 1150Z', 'M181 912L873 935L885 1114L784 1171L149 1155Z'],
  ];
  for (const [slip, shadow] of slips) {
    path(shadow, page.ink, '.11');
    svgElement(svg, 'path', {
      d: slip,
      fill: slipPaper,
      stroke: 'rgba(22, 35, 38, 0.18)',
      'stroke-width': '.9',
    });
  }
  path('M48 492L239 474L242 494L48 512ZM617 700L724 702L723 720L616 719ZM719 1144L859 1135L850 1156L719 1168Z', page.ink, '.13');
  path('M724 476L765 489L718 555L684 534Z M112 606L161 588L143 655L86 679Z', page.ink, '.12');
  path('M42 1110L122 1101L82 1167L41 1172Z M490 1156L548 1156L467 1240H410Z', page.accent ?? page.ink, '.20');

  ink(append(proof, 'p', 'fragment-title', 'A boundary'));
  ink(append(proof, 'p', 'fragment-side', 'SHELTER'));
  const [first, second] = body.text.split('\n\n');
  const fragments = [
    ...first.split(/(?<=at once\.) /),
    ...second.split(/(?<=It can settle\.) /),
  ];
  const highlights = ['without disappearing', 'does not make', 'defend itself', 'descend within it'];
  fragments.forEach((fragment, i) => {
    const slip = append(proof, 'p', `slip slip-${i + 1}`);
    slip.dataset.readingRole = body.role;
    redacted(slip, fragment, highlights[i]);
  });
}

function atlas(proof: HTMLElement, page: Page, body: TextBlock) {
  const svg = plate(proof);
  const defs = svgElement(svg, 'defs', {});
  svgElement(defs, 'path', {
    id: 'carapace-atlas-poem',
    d: 'M70 351C216 138 515 96 862 337',
  });
  const deboss = svgElement(svg, 'g', {
    fill: 'none', stroke: '#ffffff', 'stroke-width': '1.0', opacity: '.38',
  });
  const contours = svgElement(svg, 'g', {
    fill: 'none', stroke: page.ink, 'stroke-width': '.8', opacity: '.42',
  });
  for (let i = 0; i < 12; i++) {
    const inset = i * 22;
    const d = `M${893 - inset * .32} ${406 + inset * .68} C${737 + inset * .38} ${374 + inset * .69} ${542 + inset} ${458 + inset * .71} ${431 + inset} ${613 + inset * .19} C${382 + inset} ${711 + inset * .14} ${433 + inset} ${873 - inset * .43} ${590 + inset * .51} ${961 - inset * .65} C${732 + inset * .34} ${1047 - inset * .79} ${822 + inset * .22} ${1003 - inset * .74} ${900 - inset * .15} ${963 - inset * .63}`;
    const dShift = `M${894.4 - inset * .32} ${407.4 + inset * .68} C${738.4 + inset * .38} ${375.4 + inset * .69} ${543.4 + inset} ${459.4 + inset * .71} ${432.4 + inset} ${614.4 + inset * .19} C${383.4 + inset} ${712.4 + inset * .14} ${434.4 + inset} ${874.4 - inset * .43} ${591.4 + inset * .51} ${962.4 - inset * .65} C${733.4 + inset * .34} ${1048.4 - inset * .79} ${823.4 + inset * .22} ${1004.4 - inset * .74} ${901.4 - inset * .15} ${964.4 - inset * .63}`;
    svgElement(deboss, 'path', { d: dShift });
    svgElement(contours, 'path', { d });
  }
  svgElement(contours, 'path', {
    d: 'M52 367H102M77 342V392M788 538H818M803 523V553M819 824H849M834 809V839M567 1098H837M567 1090V1106M635 1094V1102M702 1090V1106M769 1094V1102M837 1090V1106',
  });
  const text = svgElement(svg, 'text', { class: 'curve-type', 'data-reading-role': 'original' });
  const poem = svgElement(text, 'textPath', { href: '#carapace-atlas-poem', startOffset: '3%' });
  poem.textContent = page.cue!.replace('\n', ' ');

  const flow = append(proof, 'div', 'flow');
  append(flow, 'span', 'contour-void');
  ink(append(flow, 'p', '', body.text), body.role);
}

const templates = { split, fracture, atlas };

function canvasFont(c: CanvasRenderingContext2D, style: CSSStyleDeclaration) {
  c.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  c.textBaseline = 'alphabetic';
  c.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
}

function rotation(node: Element, paper: DOMRect) {
  const anchor = node.closest('p') ?? node;
  const angle = parseFloat(getComputedStyle(anchor).getPropertyValue('--ink-angle')) || 0;
  const box = anchor.getBoundingClientRect();
  return new DOMMatrix()
    .translate(box.x - paper.x, box.y - paper.y)
    .rotate(angle)
    .translate(paper.x - box.x, paper.y - box.y);
}

function drawInk(c: CanvasRenderingContext2D, node: HTMLElement, paper: DOMRect) {
  const value = node.firstChild;
  if (!(value instanceof Text)) return;
  const style = getComputedStyle(node);
  const range = document.createRange();

  c.save();
  const {a, b, c: skew, d, e, f} = rotation(node, paper);
  c.transform(a, b, skew, d, e, f);
  canvasFont(c, style);
  const ascent = c.measureText('H').fontBoundingBoxAscent;
  if (style.backgroundColor !== 'rgba(0, 0, 0, 0)') {
    for (const box of node.getClientRects()) {
      c.fillStyle = style.backgroundColor;
      c.fillRect(box.x - paper.x, box.y - paper.y, box.width, box.height);
    }
  }
  c.fillStyle = style.color;

  // Use the browser's line wrapping, including float exclusion and inline
  // redactions, then draw each continuous run with its native glyph spacing.
  const lines: {start: number; end: number; box: DOMRect}[] = [];
  for (const token of value.data.matchAll(/\S+/g)) {
    const start = token.index!;
    const end = start + token[0].length;
    range.setStart(value, start);
    range.setEnd(value, end);
    const box = range.getBoundingClientRect();
    const line = lines.at(-1);
    if (line && Math.abs(line.box.y - box.y) < 0.5) line.end = end;
    else lines.push({ start, end, box });
  }
  for (const { start, end, box } of lines) {
    c.fillText(value.data.slice(start, end), box.x - paper.x, box.y - paper.y + ascent);
  }
  c.restore();
}

function drawVectors(c: CanvasRenderingContext2D, proof: HTMLElement) {
  for (const path of proof.querySelectorAll('svg path')) {
    if (path.closest('defs')) continue;
    const style = getComputedStyle(path);
    c.save();
    c.globalAlpha = Number(style.opacity) * Number(path.closest('g')?.getAttribute('opacity') ?? 1);
    const clipId = path.getAttribute('clip-path')?.match(/^url\(#(.+)\)$/)?.[1];
    if (clipId) {
      const clip = proof.querySelector(`[id="${clipId}"] path`)!;
      c.clip(new Path2D(clip.getAttribute('d')!), clip.getAttribute('clip-rule') === 'evenodd' ? 'evenodd' : 'nonzero');
    }
    const outline = new Path2D(path.getAttribute('d')!);
    if (style.fill !== 'none') {
      c.fillStyle = style.fill;
      c.fill(outline);
    }
    if (style.stroke !== 'none') {
      c.strokeStyle = style.stroke;
      c.lineWidth = parseFloat(style.strokeWidth);
      c.stroke(outline);
    }
    c.restore();
  }
  for (const text of proof.querySelectorAll<SVGTextElement>('svg text')) {
    const style = getComputedStyle(text);
    c.save();
    canvasFont(c, style);
    c.fillStyle = style.fill;
    const glyphs = Array.from(text.textContent ?? '');
    for (let i = 0; i < text.getNumberOfChars(); i++) {
      const point = text.getStartPositionOfChar(i);
      c.save();
      c.translate(point.x, point.y);
      c.rotate(text.getRotationOfChar(i) * Math.PI / 180);
      c.fillText(glyphs[i], 0, 0);
      c.restore();
    }
    c.restore();
  }
}

function readingRegion(node: HTMLElement | SVGTextElement, page: Page, paper: DOMRect): PrintedRegion {
  let corners: DOMPoint[];
  if (node instanceof SVGTextElement) {
    // The browser's element box can include the tangent envelope of the entire
    // path. The extents of the individual glyphs describe the printed passage.
    corners = Array.from({ length: node.getNumberOfChars() }, (_, i) => node.getExtentOfChar(i))
      .flatMap(box => [new DOMPoint(box.x, box.y), new DOMPoint(box.x + box.width, box.y + box.height)]);
  } else {
    const matrix = rotation(node, paper);
    const box = node.getBoundingClientRect();
    corners = [
      [box.left, box.top], [box.right, box.top],
      [box.left, box.bottom], [box.right, box.bottom],
    ].map(([x, y]) => matrix.transformPoint({x: x - paper.x, y: y - paper.y}));
  }
  const x = Math.min(...corners.map(point => point.x));
  return {
    page: page.id,
    role: node.dataset.readingRole as TextBlock['role'],
    size: parseFloat(getComputedStyle(node).fontSize),
    x,
    y: Math.min(...corners.map(point => point.y)),
    width: Math.max(...corners.map(point => point.x)) - x,
    bottom: Math.max(...corners.map(point => point.y)),
  };
}

export const REDACTION_COUNT = 4;

type RedactionMark = {
  rects: { x: number; y: number; width: number; height: number }[];
  runs: { text: string; x: number; y: number }[];
  font: string;
  letterSpacing: string;
  ink: string;
  paper: string;
  accent: string;
};

let fractureCache: {
  base: HTMLCanvasElement;
  marks: RedactionMark[];
  regions: PrintedRegion[];
} | undefined;

export function redactionIndexAt(u: number, v: number): number {
  if (!fractureCache) return -1;
  const x = u * 900;
  const y = (1 - v) * 1240;
  const padX = 10;
  const padY = 8;
  for (let i = 0; i < fractureCache.marks.length; i++) {
    for (const r of fractureCache.marks[i].rects) {
      if (x >= r.x - padX && x <= r.x + r.width + padX && y >= r.y - padY && y <= r.y + r.height + padY) {
        return i;
      }
    }
  }
  return -1;
}

function captureMark(c: CanvasRenderingContext2D, node: HTMLElement, paper: DOMRect, page: Page): RedactionMark | undefined {
  const value = node.firstChild;
  if (!(value instanceof Text)) return;
  const style = getComputedStyle(node);
  const range = document.createRange();
  canvasFont(c, style);
  const font = c.font;
  const letterSpacing = c.letterSpacing;
  const ascent = c.measureText('H').fontBoundingBoxAscent;
  const rects = Array.from(node.getClientRects(), box => ({
    x: box.x - paper.x,
    y: box.y - paper.y,
    width: box.width,
    height: box.height,
  }));
  const lines: { start: number; end: number; box: DOMRect }[] = [];
  for (const token of value.data.matchAll(/\S+/g)) {
    const start = token.index!;
    const end = start + token[0].length;
    range.setStart(value, start);
    range.setEnd(value, end);
    const box = range.getBoundingClientRect();
    const line = lines.at(-1);
    if (line && Math.abs(line.box.y - box.y) < 0.5) line.end = end;
    else lines.push({ start, end, box });
  }
  const runs = lines.map(({ start, end, box }) => ({
    text: value.data.slice(start, end),
    x: box.x - paper.x,
    y: box.y - paper.y + ascent,
  }));
  return {
    rects,
    runs,
    font,
    letterSpacing,
    ink: page.ink,
    paper: page.bg,
    accent: page.accent ?? page.ink,
  };
}

function drawRedactionMark(c: CanvasRenderingContext2D, mark: RedactionMark, reveal: number) {
  const p = Math.max(0, Math.min(1, reveal));
  const e = p * p * (3 - 2 * p);
  c.save();
  c.font = mark.font;
  c.textBaseline = 'alphabetic';
  c.letterSpacing = mark.letterSpacing;
  for (const r of mark.rects) {
    const splitX = r.x + r.width * e;
    if (e > 0.001) {
      c.save();
      c.beginPath();
      c.rect(r.x - 1, r.y - 2, splitX - r.x + 1, r.height + 4);
      c.clip();
      c.fillStyle = mark.accent;
      c.globalAlpha = 0.65 * e;
      c.fillRect(r.x, r.y + r.height - 2.5, r.width, 1.8);
      c.globalAlpha = 1;
      c.fillStyle = mark.ink;
      for (const run of mark.runs) c.fillText(run.text, run.x, run.y);
      c.restore();
    }
    if (e < 0.999) {
      c.save();
      c.beginPath();
      c.rect(splitX, r.y - 2, r.x + r.width - splitX + 1, r.height + 4);
      c.clip();
      c.fillStyle = mark.ink;
      c.fillRect(r.x, r.y, r.width, r.height);
      c.fillStyle = mark.paper;
      for (const run of mark.runs) c.fillText(run.text, run.x, run.y);
      c.restore();
    }
  }
  c.restore();
}

export function paintTextPage(page: Page, canvas: HTMLCanvasElement, redactions?: readonly number[]): PrintedRegion[] | undefined {
  const layout = pilotLayouts[page.key as keyof typeof pilotLayouts];
  if (!layout) return;
  if (layout === 'fracture' && fractureCache) {
    const c = canvas.getContext('2d')!;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.drawImage(fractureCache.base, 0, 0);
    fractureCache.marks.forEach((mark, i) => drawRedactionMark(c, mark, redactions?.[i] ?? 0));
    c.restore();
    return fractureCache.regions;
  }
  const body = page.blocks!.find(block => block.role === 'original')!;
  const proof = document.createElement('article');
  proof.className = `text-page-proof text-page-${layout}`;
  proof.lang = page.lang;
  proof.setAttribute('aria-hidden', 'true');
  proof.style.setProperty('--page-paper', page.bg);
  proof.style.setProperty('--page-ink', page.ink);
  templates[layout](proof, page, body);
  ink(append(proof, 'span', 'folio', String(page.id).padStart(2, '0')));

  // Keep the SVG and CSS proof attached while measuring. Rasterize it into
  // the common sheet texture so the artwork deforms with the turning page.
  document.body.append(proof);
  try {
    const paper = proof.getBoundingClientRect();
    const regions = Array.from(proof.querySelectorAll<HTMLElement | SVGTextElement>('[data-reading-role]'),
      node => readingRegion(node, page, paper));
    if (layout === 'fracture') {
      const base = document.createElement('canvas');
      base.width = canvas.width;
      base.height = canvas.height;
      const bc = base.getContext('2d')!;
      bc.fillStyle = page.bg;
      bc.fillRect(0, 0, base.width, base.height);
      // Continuing right curve of P11's monumental 1180px Playfair '?' emerging across the spine.
      bc.save();
      bc.fillStyle = page.ink;
      bc.globalAlpha = .16;
      bc.font = 'italic 900 1180px Playfair, serif';
      bc.textBaseline = 'top';
      bc.fillText('?', -352, -136);
      bc.restore();
      drawVectors(bc, proof);
      const marks: RedactionMark[] = [];
      for (const node of proof.querySelectorAll<HTMLElement>('[data-ink]')) {
        if (node.tagName === 'MARK') {
          const captured = captureMark(bc, node, paper, page);
          if (captured) marks.push(captured);
        } else {
          drawInk(bc, node, paper);
        }
      }
      fractureCache = { base, marks, regions };
      const c = canvas.getContext('2d')!;
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      c.drawImage(base, 0, 0);
      marks.forEach((mark, i) => drawRedactionMark(c, mark, redactions?.[i] ?? 0));
      c.restore();
      return regions;
    }
    const c = canvas.getContext('2d')!;
    c.save();
    try {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = page.bg;
      c.fillRect(0, 0, canvas.width, canvas.height);
      drawVectors(c, proof);
      for (const node of proof.querySelectorAll<HTMLElement>('[data-ink]')) drawInk(c, node, paper);
    } finally {
      c.restore();
    }
    return regions;
  } finally {
    proof.remove();
  }
}
