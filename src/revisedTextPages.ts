import type { Page, TextBlock } from './content';
import { H, W, paragraph, type PrintedRegion } from './editorialPainter';
import { paintPrologueIntroduction } from './nameMorph';

const BODY = 'Cormorant, serif';
const MONO = 'Paper, monospace';
const SANS = '"Noto Sans JP", sans-serif';
const MINCHO = '"Noto Serif JP", serif';
const ANTON = 'Anton, sans-serif';
const SYNE = 'Syne, sans-serif';
const PLAY = 'Playfair, serif';

function type(c: CanvasRenderingContext2D, text: string, x: number, y: number, font: string) {
  c.font = font;
  c.fillText(text, x, y);
}

function rule(c: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number, opacity: number) {
  c.save();
  c.globalAlpha = opacity;
  c.fillRect(x, y, dx, dy);
  c.restore();
}

function printed(page: Page, role: TextBlock['role'], size: number, x: number, y: number, width: number, bottom: number): PrintedRegion {
  if (x < 64 || x + width > W - 64 || y < 60 || bottom > H - 74) {
    throw new Error(`P${page.id} ${role} exceeds the paper margins: (${x}, ${y}) to (${x + width}, ${bottom})`);
  }
  return { page: page.id, role, size, x, y, width, bottom };
}

function reading(c: CanvasRenderingContext2D, page: Page, text: string, role: TextBlock['role'],
  x: number, y: number, width: number, size = 40, font = BODY) {
  return printed(page, role, size, x, y, width, paragraph(c, text, x, y, width, size, font, 1.45));
}

function introduction(c: CanvasRenderingContext2D, page: Page, morph: number) {
  const left = 72, right = 828;
  c.save();
  c.globalAlpha = .24;
  for (let x = left; x <= right; x += 54) {
    for (let y = 55; y <= 109; y += 27) c.fillRect(x, y, 2, 2);
  }
  for (let y = 271; y <= 1108; y += 27) {
    c.fillRect(left, y, 2, 2);
    c.fillRect(left + 27, y, 2, 2);
    c.fillRect(right, y, 2, 2);
  }
  c.restore();

  // Monumental quiet ghost 殻 continuing across the spine from P01 into P02's lower-left edge.
  c.save();
  c.globalAlpha = .05;
  c.font = `540px Shippori, serif`;
  c.fillText('殻', -260, 735);
  c.restore();

  type(c, 'CARAPACE', 118, 83, '103px Bodoni, serif');
  type(c, 'A boundary. A beginning.', 174, 179, `39px ${BODY}`);
  // Cross-gutter horizon hairline extending from the spine (x = 0) to match P01's y = 237 line.
  rule(c, 0, 237, right, 1, .42);

  let y = 253;
  const starts = [118, 166, 118];
  const regions = page.blocks!.map((block, index) => {
    const x = starts[index], width = 824 - x;
    type(c, String(index + 1).padStart(2, '0'), left + 10, y + 13, `19px ${MONO}`);
    rule(c, 108, y + 21, 4, 1, .48);
    const bottom = paintPrologueIntroduction(c, block.text, morph, y, x, width);
    const region = printed(page, block.role, 40, x, y, width, bottom);
    y = bottom + 18;
    return region;
  });
  rule(c, left, 1171, right - left, 1, .42);
  type(c, '01 / INNER WORLDS', left, 1193, `18px ${MONO}`);
  return regions;
}

function motion(c: CanvasRenderingContext2D, page: Page) {
  // P06 — Kinetic hard brake echoing P05's diagonal ink field across the spine.
  const [first, second] = page.blocks![0].text.split('\n\n');
  // Upper-left diagonal ink wedge answering P05's angled black plate
  c.save();
  c.fill(new Path2D('M0 0H210L0 265Z'));
  c.fillStyle = page.bg;
  type(c, 'MOVING', 28, 36, `19px ${MONO}`);
  c.restore();

  // Monumental condensed STOP + razor brake wall + oversized bleeding PING past right trim
  c.save();
  c.font = `224px ${ANTON}`;
  c.fillText('STOP', 162, 42);
  // Hard vertical brake wall slicing the word in two
  c.fillRect(548, 0, 12, 338);
  // Oversized PING surging straight off the right paper trim (bleed as kinetic force)
  c.strokeStyle = page.ink;
  c.lineWidth = 2.6;
  c.font = `224px ${ANTON}`;
  c.strokeText('PING', 572, 108);
  c.globalAlpha = .16;
  c.fillText('PING', 586, 118);
  c.restore();

  // Full-bleed cross-gutter kinetic brake bar smashing from spine (x = 0) to outer trim
  c.fillRect(0, 338, W, 10);
  const upper = reading(c, page, first, 'original', 76, 386, 685, 39);

  // Catch P05's y = 841 hairline across the spine on P06's left edge
  rule(c, 0, 841, 176, 1.5, .45);

  // Asymmetric horological tick divider between paragraphs
  const lowerBeam = Math.max(735, upper.bottom + 36);
  rule(c, 76, lowerBeam, 756, 1.5, .45);
  c.fillRect(198, lowerBeam - 3, 210, 7);
  type(c, '00:00 — STILL', 428, lowerBeam - 11, `17px ${MONO}`);
  const lower = reading(c, page, second, 'original', 198, lowerBeam + 42, 630, 39);
  return [upper, lower];
}

function boundary(c: CanvasRenderingContext2D, page: Page) {
  // P11 — Monumental high-contrast serif question mark bleeding across the spine into P12.
  c.save();
  // Hollow serif echo behind the main glyph for letterpress depth
  c.strokeStyle = page.ink;
  c.lineWidth = 2.4;
  c.globalAlpha = .24;
  c.font = `italic 900 1180px ${PLAY}`;
  c.strokeText('?', 564, -124);
  // Solid sculptural Playfair serif question mark sliced by the book gutter
  c.globalAlpha = .92;
  c.fillStyle = page.ink;
  c.fillText('?', 548, -136);
  c.restore();

  // Sharp architectural boundary index at upper-left
  type(c, '内 / 外', 78, 72, '34px Shippori, serif');
  c.save();
  c.letterSpacing = '5px';
  type(c, '02 · BOUNDARY', 206, 86, `17px ${MONO}`);
  c.restore();
  rule(c, 78, 126, 360, 1.5, .55);
  rule(c, 78, 126, 1.5, 42, .55);

  const cue = reading(c, page, page.cue!, 'original', 84, 174, 420, 40, `italic ${BODY}`);
  const [body, translation] = page.blocks!;
  const inside = reading(c, page, body.text, body.role, 84, 344, 460, 39);
  const outsideY = Math.max(935, inside.bottom + 72);
  // Broken-boundary hairline extending straight into the spine
  rule(c, 84, outsideY - 36, 118, 2, .72);
  rule(c, 224, outsideY - 36, W - 224, 1, .38);
  const outside = reading(c, page, translation.text, translation.role, 168, outsideY, 595, 40, `italic ${BODY}`);
  return [cue, inside, outside];
}

function roots(c: CanvasRenderingContext2D, page: Page) {
  // P18 — Subsurface gravity & top-heavy negative space: everything sinks toward the lower half.
  const [first, second] = page.blocks![0].text.split('\n\n');

  // Continue P17's 12 concentric shell contour rings seamlessly across the spine onto P18,
  // with matching blind-deboss bevel highlight on the mineral paper.
  c.save();
  c.lineWidth = 1.2;
  for (let i = 0; i < 12; i++) {
    const inset = i * 22;
    const topY = 406 + inset * .68;
    const botY = 963 - inset * .63;
    const bulge = Math.max(26, 218 - inset * .76);
    c.strokeStyle = '#ffffff';
    c.globalAlpha = .34;
    c.beginPath();
    c.moveTo(1.4, topY + 1.4);
    c.bezierCurveTo(bulge + 1.4, topY + 59.4, bulge * 1.05 + 1.4, botY - 56.6, 1.4, botY + 1.4);
    c.stroke();
    c.strokeStyle = page.ink;
    c.globalAlpha = .26;
    c.beginPath();
    c.moveTo(0, topY);
    c.bezierCurveTo(bulge, topY + 58, bulge * 1.05, botY - 58, 0, botY);
    c.stroke();
  }
  c.restore();

  // Monumental vertical ghost DESCENT plunging down the right edge and bleeding off bottom
  c.save();
  c.translate(888, 120);
  c.rotate(Math.PI / 2);
  c.globalAlpha = .095;
  c.font = `italic 900 264px ${PLAY}`;
  c.fillText('DESCENT', 0, 0);
  c.restore();

  // Three staggered vertical plumb-lines dropping from the very top trim into the depth
  rule(c, 82, 0, 1.5, 1140, .42);
  rule(c, 134, 0, 1, 418, .28);
  rule(c, 772, 0, 1, 260, .24);
  for (const ty of [86, 172, 258, 344, 418, 782]) {
    rule(c, 74, ty, 16, 1.2, ty === 418 || ty === 782 ? .68 : .35);
  }

  // Suspended micro-index high in the open upper quiet space
  c.save();
  c.letterSpacing = '7px';
  type(c, '03 · BELOW THE SURFACE', 152, 58, `16px ${MONO}`);
  c.restore();
  type(c, 'small', 152, 118, `italic 400 48px ${PLAY}`);
  // Long delicate drop-line suspending ROOT deep below the upper void
  rule(c, 222, 182, 1.2, 82, .48);

  // Heavy sculptural serif ROOT sunken into the middle-left with hollow letterpress echo
  c.save();
  c.strokeStyle = page.ink;
  c.lineWidth = 1.8;
  c.globalAlpha = .28;
  c.font = `italic 900 206px ${PLAY}`;
  c.letterSpacing = '-6px';
  c.strokeText('root', 148, 246);
  c.globalAlpha = .94;
  c.fillText('root', 136, 236);
  c.restore();

  rule(c, 82, 424, 690, 1.5, .52);

  // Sunken two-paragraph gravity anchored lower on the sheet (comfortably inside bottom margin)
  const upper = reading(c, page, first, 'original', 118, 448, 650, 38);
  const lowerY = Math.max(778, upper.bottom + 36);
  rule(c, 118, lowerY + 20, 62, 2, .72);
  const lower = reading(c, page, second, 'original', 200, lowerY, 615, 38);
  return [upper, lower];
}

function current(c: CanvasRenderingContext2D, page: Page) {
  // P23 — Brutalist stepped fault + cross-gutter diagonal slash answering P24 across the spine.
  const fault = 'M0 0H468V282H566V458H474V622H386V694H0Z';
  c.fill(new Path2D(fault));

  // Tail of P24's -5.5° diagonal accent slash bursting backward across the spine into P23
  c.save();
  c.translate(W, 166);
  c.rotate(-5.5 * Math.PI / 180);
  c.fillStyle = page.accent!;
  c.globalAlpha = .24;
  c.fillRect(-356, -68, 410, 128);
  c.fillStyle = page.ink;
  c.globalAlpha = .45;
  c.fillRect(-356, 72, 410, 2);
  c.restore();

  const display = () => {
    c.save();
    c.letterSpacing = '2px';
    type(c, 'INNER', 66, 178, `232px ${ANTON}`);
    // CURRENT surges boldly straight into the spine edge for physical gutter bleed
    type(c, 'CURRENT', 136, 404, `224px ${ANTON}`);
    c.restore();
  };
  // Positive ink outside the fault
  c.save();
  c.clip(new Path2D(`M0 0H${W}V${H}H0Z ${fault}`), 'evenodd');
  display();
  // Crisp hollow echo on CURRENT outside the fault
  c.strokeStyle = page.ink;
  c.lineWidth = 1.6;
  c.globalAlpha = .34;
  c.font = `224px ${ANTON}`;
  c.letterSpacing = '2px';
  c.strokeText('CURRENT', 150, 414);
  c.restore();

  // Reversed paper ink inside the fault
  c.save();
  c.clip(new Path2D(fault));
  c.fillStyle = page.bg;
  display();
  const cue = reading(c, page, page.cue!, 'original', 72, 62, 360, 38, `italic ${BODY}`);
  c.restore();

  // Telemetry fault index on upper-right quiet space
  c.save();
  c.letterSpacing = '5px';
  type(c, '04 · FAULT', 612, 74, `17px ${MONO}`);
  c.restore();
  rule(c, 612, 108, 210, 1.5, .52);
  rule(c, 612, 342, 210, 1.5, .58);
  rule(c, 611, 333, 1.5, 19, .58);
  // Horizontal fault horizon shooting all the way across the spine into P24 (y = 728)
  rule(c, 96, 728, W - 96, 1.5, .52);

  const body = page.blocks![0];
  return [cue, reading(c, page, body.text, body.role, 96, 756, 726, 39)];
}

function archive(c: CanvasRenderingContext2D, page: Page) {
  // P24 — Sharp architectural diagonal slash + crisp extended reverse-print archive band.
  const [first, second] = page.blocks![0].text.split('\n\n');
  const reverse = 'silence was never the whole story.';
  const [before, after] = first.split(reverse).map(part => part.trim());

  // Architectural diagonal accent band bleeding cleanly across the top
  c.save();
  c.translate(0, 166);
  c.rotate(-5.5 * Math.PI / 180);
  c.fillStyle = page.accent!;
  c.fillRect(-60, -68, 1040, 128);
  c.fillStyle = page.bg;
  c.letterSpacing = '-2px';
  type(c, first.slice(0, first.indexOf('.') + 1), 62, -56, `italic 900 94px ${PLAY}`);
  c.fillStyle = page.ink;
  c.globalAlpha = .45;
  c.fillRect(-60, 72, 1040, 2);
  c.restore();

  const upper = reading(c, page, before, 'original', 96, 286, 698, 39);
  const band = upper.bottom + 10;
  c.font = `italic 39px ${BODY}`;
  const end = Math.max(664, 146 + c.measureText(reverse).width + 82);
  const tip = Math.min(W - 24, end + 38);
  // Razor-sharp bevelled reverse-print archive bar extending cleanly past the phrase
  c.fill(new Path2D(`M52 ${band}H${tip}L${tip - 24} ${band + 56}H68Z`));
  c.save();
  c.fillStyle = page.bg;
  const reversed = reading(c, page, reverse, 'original', 112, band + 1, end - 140, 39, `italic ${BODY}`);
  c.restore();

  const middle = reading(c, page, after, 'original', 96, band + 68, 698, 39);
  // Catch P23's y = 728 fault horizon across the spine on P24's left edge
  rule(c, 0, 728, 86, 1.5, .48);
  const lowerY = Math.max(792, middle.bottom + 46);
  rule(c, 96, lowerY - 26, 560, 1.5, .42);
  c.save();
  c.letterSpacing = '5px';
  type(c, 'ARCHIVE / 04', 672, lowerY - 35, `15px ${MONO}`);
  c.restore();
  const lower = reading(c, page, second, 'original', 152, lowerY, 674, 39);
  return [upper, reversed, middle, lower];
}

function sharedRecord(c: CanvasRenderingContext2D, page: Page) {
  // P29 — Left half of the ALONE / TOGETHER cross-gutter duet:
  // Poetic islands drifting progressively closer to the book spine instead of a rigid table.
  c.save();
  c.globalAlpha = .085;
  c.font = `italic 900 250px ${PLAY}`;
  c.letterSpacing = '-6px';
  c.fillText('ALONE', 332, 924);
  c.restore();

  // Cross-gutter horizon thread meeting P30 at exact y = 516 across the spine
  rule(c, 92, 516, W - 92, 1.8, .56);
  rule(c, 92, 509, 1.5, 14, .65);

  type(c, 'Alone', 92, 52, `italic 900 84px ${PLAY}`);
  c.save();
  c.letterSpacing = '6px';
  type(c, '— TOWARD THE SPINE', 352, 88, `16px ${MONO}`);
  c.restore();

  const cue = reading(c, page, page.cue!, 'original', 98, 158, 520, 39, `italic ${BODY}`);
  const blocks = page.blocks!;
  const groups = [blocks.slice(0, 2), blocks.slice(2, 4), blocks.slice(4, 5), blocks.slice(5)];
  // Progressive inward pull toward the gutter (right edge)
  const anchors = [
    { x: 118, y: 292 },
    { x: 224, y: 544 },
    { x: 164, y: 842 },
    { x: 468, y: 1032 },
  ];

  const records = groups.flatMap((group, index) => {
    let y = anchors[index].y;
    const x = anchors[index].x;
    // Delicate poetic tick mark beside each floating fragment
    rule(c, x - 28, y + 18, 16, 1.4, .52);
    return group.map(block => {
      const japanese = block.lang === 'ja';
      const start = x + (japanese ? 0 : 18);
      const region = reading(c, page, block.text, block.role, start, y, 832 - start, 38, japanese ? MINCHO : BODY);
      y = region.bottom + 8;
      return region;
    });
  });
  return [cue, ...records];
}

function impressions(c: CanvasRenderingContext2D, page: Page) {
  // P30 — Right half of the ALONE / TOGETHER cross-gutter duet:
  // Answers P29 across the exact y = 516 spine horizon, leaning inward from the gutter.
  c.save();
  c.globalAlpha = .085;
  c.font = `italic 900 220px ${PLAY}`;
  c.letterSpacing = '-6px';
  c.fillText('TOGETHER', -48, 948);
  c.restore();

  const [first, second, third] = page.blocks![0].text.split('\n\n');
  type(c, 'Together', 68, 52, `italic 900 84px ${PLAY}`);
  rule(c, 0, 152, 668, 1.4, .38);

  const upper = reading(c, page, first, 'original', 76, 182, 660, 38);
  // Exact cross-gutter horizon continuation from P29 (y = 516)
  rule(c, 0, 516, 742, 1.8, .56);
  rule(c, 742, 509, 1.5, 14, .65);

  const middleY = Math.max(upper.bottom + 42, 536);
  const middle = reading(c, page, second, 'original', 156, middleY, 636, 38);
  const lower = reading(c, page, third, 'original', 76, Math.max(822, middle.bottom + 42), 680, 38);

  // Paired shell-impression arcs answering each other across the spread
  c.save();
  c.strokeStyle = page.accent!;
  c.lineWidth = 1.1;
  c.globalAlpha = .72;
  for (let i = 0; i < 6; i++) {
    const n = i * 11;
    c.beginPath();
    c.moveTo(696 + n, 94 - n * .45);
    c.quadraticCurveTo(772 + n * .55, 128, 814 + n * .24, 202 + n);
    c.stroke();
    c.beginPath();
    c.moveTo(42 + n * .58, middleY - 10 + n);
    c.quadraticCurveTo(38 + n * .62, middleY + 112, 98 + n, middleY + 166 - n * .58);
    c.stroke();
  }
  c.restore();
  return [upper, middle, lower];
}

const layouts: Record<string, (c: CanvasRenderingContext2D, page: Page, morph: number) => PrintedRegion[]> = {
  'original-2': introduction,
  'chapter-1-reflection': motion,
  'chapter-2-passage': boundary,
  'chapter-3-reflection': roots,
  'chapter-4-passage': current,
  'chapter-4-reflection': archive,
  'chapter-5-passage': sharedRecord,
  'chapter-5-reflection': impressions,
};

export function paintRevisedTextPage(page: Page, canvas: HTMLCanvasElement, morph: number) {
  const layout = page.key && layouts[page.key];
  if (!layout) return;

  const c = canvas.getContext('2d')!;
  c.save();
  try {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.textBaseline = 'top';
    c.fillStyle = page.bg;
    c.fillRect(0, 0, W, H);
    c.fillStyle = page.ink;
    const regions = layout(c, page, morph);
    const folio = String(page.id).padStart(2, '0');
    type(c, folio, page.id % 2 ? 47 : W - 70, H - 47, `18px ${MONO}`);
    return regions;
  } finally {
    c.restore();
  }
}
