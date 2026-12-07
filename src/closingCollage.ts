import { closingSongTitles, type Page } from './content';
import { H, W } from './editorialPainter';

const faces = ['Kaisei, serif', 'Shippori, serif', '"Zen Old", serif', '"Noto Serif JP", serif', 'Bodoni, serif'];

type TitleFrame = readonly [index: number, x: number, y: number, width: number, height: number, face: number];

const leftHorizontal: TitleFrame[] = [
  [0, 40, 36, 638, 118, 0],
  [4, 44, 164, 625, 96, 2],
  [9, 47, 272, 614, 77, 1],
  [1, 211, 386, 635, 83, 0],
  [8, 227, 482, 615, 78, 3],
  [10, 200, 573, 646, 91, 1],
  [2, 43, 695, 624, 71, 2],
  [11, 45, 778, 617, 66, 3],
  [12, 40, 852, 608, 106, 4],
  [15, 195, 986, 605, 48, 2],
  [16, 195, 1043, 642, 46, 3],
  [17, 195, 1098, 621, 49, 0],
  [18, 195, 1155, 614, 53, 4],
];
const leftVertical: TitleFrame[] = [
  [7, 708, 58, 57, 122, 0],
  [6, 794, 48, 60, 282, 1],
  [3, 43, 391, 68, 270, 2],
  [14, 121, 397, 64, 259, 0],
  [5, 685, 705, 62, 233, 2],
  [13, 779, 701, 65, 250, 0],
  [23, 43, 993, 57, 116, 0],
  [28, 114, 999, 59, 197, 1],
];
const rightTop: TitleFrame[] = [
  [19, 49, 33, 627, 91, 0],
  [20, 51, 133, 631, 90, 3],
  [21, 55, 233, 626, 78, 2],
];
const rightTopVertical: TitleFrame[] = [
  [25, 706, 38, 62, 256, 1],
  [27, 789, 47, 59, 243, 2],
];
const rightBottom: TitleFrame[] = [
  [22, 48, 546, 626, 69, 2],
  [24, 48, 625, 630, 73, 3],
  [31, 52, 713, 622, 69, 0],
  [35, 54, 795, 619, 70, 2],
  [37, 46, 877, 623, 81, 1],
  [38, 203, 978, 643, 50, 0],
  [39, 203, 1035, 643, 52, 2],
  [40, 204, 1094, 641, 49, 3],
  [41, 203, 1152, 639, 55, 1],
];
const rightRail: TitleFrame[] = [
  [29, 722, 532, 64, 194, 3],
  [30, 795, 531, 64, 204, 0],
  [32, 719, 752, 65, 202, 2],
  [33, 793, 751, 64, 203, 1],
];
const rightBottomVertical: TitleFrame[] = [
  [34, 44, 978, 63, 222, 0],
  [36, 118, 983, 60, 209, 1],
];
const crossingTitle: TitleFrame = [26, 44, 350, 812, 157, 0];

const framesByPage = [
  [...leftHorizontal, ...leftVertical],
  [...rightTop, ...rightTopVertical, crossingTitle, ...rightBottom, ...rightRail, ...rightBottomVertical],
];
export const closingCollageTitles = framesByPage.map(frames => frames.map(([i]) => closingSongTitles[i]));

type AlbumInfo = { name: string; year: string; ink: string; darkInk: string };
const ALBUMS: readonly AlbumInfo[] = [
  { name: '正しい偽りからの起床', year: '2018', ink: '#18346e', darkInk: '#a8c4ff' },
  { name: '今は今で誓いは笑みで', year: '2019', ink: '#6e2845', darkInk: '#f4a8c0' },
  { name: '潜潜話', year: '2019', ink: '#6b3e26', darkInk: '#f2c49b' },
  { name: '朗らかな皮膚とて不服', year: '2020', ink: '#4e2d6e', darkInk: '#cbe9b8' },
  { name: 'ぐされ', year: '2021', ink: '#1a5370', darkInk: '#9cd6f0' },
  { name: '伸び仕草懲りて暇乞い', year: '2022', ink: '#3d4f24', darkInk: '#c9e69a' },
  { name: '沈香学', year: '2023', ink: '#11585c', darkInk: '#9ce6e0' },
  { name: 'PROLOGUE / EPILOGUE', year: 'CARAPACE', ink: '#5b3963', darkInk: '#d8b8e8' },
];

// Official album era for each of the 42 closingSongTitles indices.
const SONG_ALBUM: readonly number[] = [
  0, 6, 4, 3, 7, 7, 4, 6, 5, 3,
  1, 0, 3, 5, 6, 2, 2, 0, 0, 2,
  1, 0, 2, 0, 2, 4, 4, 4, 3, 3,
  4, 4, 4, 6, 6, 6, 6, 6, 5, 6,
  5, 6,
];

export function collageSongAt(isLeft: boolean, u: number, v: number): number {
  const x = u * W;
  const y = (1 - v) * H;
  const pad = 3;
  for (const [index, fx, fy, fw, fh] of framesByPage[isLeft ? 0 : 1]) {
    if (x >= fx - pad && x <= fx + fw + pad && y >= fy - pad && y <= fy + fh + pad) return index;
  }
  return -1;
}

type FocusState = { song: number; albumId: number; album: AlbumInfo; e: number };

function drawFrame(
  c: CanvasRenderingContext2D,
  frame: TitleFrame,
  isVertical: boolean,
  baseColor: string,
  onDark: boolean,
  focus?: FocusState,
) {
  const [idx, x, y, w, h] = frame;
  c.save();
  if (focus) {
    const isActive = idx === focus.song;
    const isSibling = !isActive && SONG_ALBUM[idx] === focus.albumId;
    const albumColor = onDark ? focus.album.darkInk : focus.album.ink;
    if (isActive || isSibling) {
      if (focus.e < 0.999) {
        c.globalAlpha = 1 - focus.e;
        c.fillStyle = baseColor;
        if (isVertical) vertical(c, frame);
        else horizontal(c, frame);
      }
      c.globalAlpha = (isActive ? 1 : 0.88) * focus.e;
      c.fillStyle = albumColor;
      if (isVertical) vertical(c, frame);
      else horizontal(c, frame);
    } else {
      c.globalAlpha = 1 - 0.82 * focus.e;
      c.fillStyle = baseColor;
      if (isVertical) vertical(c, frame);
      else horizontal(c, frame);
    }
  } else {
    c.fillStyle = baseColor;
    if (isVertical) vertical(c, frame);
    else horizontal(c, frame);
  }
  if (focus && idx === focus.song) {
    const color = onDark ? focus.album.darkInk : focus.album.ink;
    const bx = x - 8, by = y - 6, bw = w + 16, bh = h + 12, tick = 14;
    c.strokeStyle = color;
    c.globalAlpha = 0.92 * focus.e;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(bx, by + tick); c.lineTo(bx, by); c.lineTo(bx + tick, by);
    c.moveTo(bx + bw - tick, by); c.lineTo(bx + bw, by); c.lineTo(bx + bw, by + tick);
    c.moveTo(bx, by + bh - tick); c.lineTo(bx, by + bh); c.lineTo(bx + tick, by + bh);
    c.moveTo(bx + bw - tick, by + bh); c.lineTo(bx + bw, by + bh); c.lineTo(bx + bw, by + bh - tick);
    c.stroke();
  }
  c.restore();
}

type GlyphBox = { left: number; width: number; ascent: number; height: number };
const glyphBoxCache = new Map<string, GlyphBox>();

function measureGlyphBox(c: CanvasRenderingContext2D, title: string): GlyphBox {
  const key = `${c.font}|${title}`;
  let box = glyphBoxCache.get(key);
  if (!box) {
    const m = c.measureText(title);
    box = {
      left: m.actualBoundingBoxLeft,
      width: Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight),
      ascent: m.actualBoundingBoxAscent,
      height: Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
    };
    glyphBoxCache.set(key, box);
  }
  return box;
}

function fitted(c: CanvasRenderingContext2D, title: string, x: number, y: number, width: number, height: number, center = false) {
  const m = measureGlyphBox(c, title);
  const widthFit = width / m.width;
  const heightFit = height / m.height;
  const sx = Math.min(widthFit, heightFit * 1.42);
  const sy = Math.min(heightFit, widthFit * 1.6);
  const glyphWidth = m.width * sx;
  const glyphHeight = m.height * sy;
  c.save();
  c.translate(x + (center ? (width - glyphWidth) / 2 : 0), y + (height - glyphHeight) / 2);
  c.scale(sx, sy);
  c.fillText(title, m.left, m.ascent);
  c.restore();
}

function horizontal(c: CanvasRenderingContext2D, [index, x, y, width, height, face]: TitleFrame) {
  c.font = `100px ${faces[face]}`;
  fitted(c, closingSongTitles[index], x, y, width, height);
}

function vertical(c: CanvasRenderingContext2D, [index, x, y, width, height, face]: TitleFrame) {
  c.font = `100px ${faces[face]}`;
  const glyphs = Array.from(closingSongTitles[index]);
  const pitch = height / glyphs.length;
  glyphs.forEach((glyph, i) => {
    c.save();
    const top = y + i * pitch;
    if (glyph === 'ー') {
      c.translate(x + width / 2, top + pitch / 2);
      c.rotate(Math.PI / 2);
      fitted(c, glyph, -pitch / 2 + 2.5, -width / 2, pitch - 5, width, true);
    } else fitted(c, glyph, x, top, width, pitch - 5, true);
    c.restore();
  });
}

function leftPage(c: CanvasRenderingContext2D, page: Page, focus?: FocusState) {
  const divider = 434;
  const spineTowerX = 682;
  const footAnchorW = 189;
  const footAnchorY = 967;

  // Cross-gutter dark charcoal tower locking seamlessly into P36's y=0..434 ink field,
  // paired with a full-bleed lower-left charcoal anchor for diagonal architectural balance.
  c.fillRect(spineTowerX, 0, W - spineTowerX, divider);
  c.fillRect(0, footAnchorY, footAnchorW, H - footAnchorY);

  c.strokeStyle = page.ink;
  c.globalAlpha = focus ? 0.52 * (1 - 0.55 * focus.e) : .52;
  c.lineWidth = 1;
  c.strokeRect(668, 691, 96, 259);
  c.globalAlpha = focus ? 1 - 0.65 * focus.e : 1;
  c.fillRect(43, 363, spineTowerX - 43, 5);
  c.fillRect(41, 678, 164, 4);
  c.fillRect(683, 968, 171, 5);
  c.globalAlpha = 1;

  // Horizontal titles: frame index 1 ("上辺の私自身なんだよ") slices right across the
  // corner of the spine charcoal tower, echoing P36's hard-cut split on "正しくなれない".
  for (const frame of leftHorizontal) {
    if (frame[0] === 1) {
      c.save();
      c.beginPath();
      c.rect(0, 0, W, H);
      c.rect(spineTowerX, 0, W - spineTowerX, divider);
      c.clip('evenodd');
      drawFrame(c, frame, false, page.ink, false, focus);
      c.restore();

      c.save();
      c.beginPath();
      c.rect(spineTowerX, 0, W - spineTowerX, divider);
      c.clip();
      drawFrame(c, frame, false, page.bg, true, focus);
      c.restore();
    } else {
      drawFrame(c, frame, false, page.ink, false, focus);
    }
  }

  leftVertical.forEach(frame => {
    const onDark = frame[0] === 6 || frame[0] === 7 || frame[0] === 23 || frame[0] === 28;
    drawFrame(c, frame, true, onDark ? page.bg : page.ink, onDark, focus);
  });

  if (focus) {
    const count = SONG_ALBUM.filter(a => a === focus.albumId).length;
    c.save();
    c.fillStyle = focus.album.ink;
    c.globalAlpha = 0.9 * focus.e;
    c.font = '14px Paper, monospace';
    c.textBaseline = 'alphabetic';
    c.fillText(`${focus.album.name}  ·  ${focus.album.year}  ·  ${count} TRACKS`, footAnchorW + 14, H - 14);
    c.restore();
  }
}

function rightPage(c: CanvasRenderingContext2D, page: Page, focus?: FocusState) {
  const divider = 434;
  c.fillRect(0, 0, W, divider);
  c.fillRect(698, 507, W - 698, 458);

  rightTop.forEach(frame => drawFrame(c, frame, false, page.bg, true, focus));
  rightTopVertical.forEach(frame => drawFrame(c, frame, true, page.bg, true, focus));
  rightRail.forEach(frame => drawFrame(c, frame, true, page.bg, true, focus));

  // The same title spans the two print fields. Two complementary clips
  // produce a single continuous impression, including at the hard edge.
  for (const [top, bottom, color, onDark] of [[0, divider, page.bg, true], [divider, H, page.ink, false]] as const) {
    c.save();
    c.beginPath();
    c.rect(0, top, W, bottom - top);
    c.clip();
    drawFrame(c, crossingTitle, false, color, onDark, focus);
    c.restore();
  }

  c.fillStyle = page.ink;
  c.globalAlpha = focus ? 1 - 0.65 * focus.e : 1;
  c.fillRect(48, 526, 626, 2);
  c.fillRect(43, 965, 638, 2);
  c.fillRect(191, 983, 1, 221);
  c.globalAlpha = 1;
  rightBottom.forEach(frame => drawFrame(c, frame, false, page.ink, false, focus));
  rightBottomVertical.forEach(frame => drawFrame(c, frame, true, page.ink, false, focus));

  if (focus) {
    c.save();
    c.fillStyle = focus.album.ink;
    c.globalAlpha = 0.85 * focus.e;
    c.font = '14px Paper, monospace';
    c.textAlign = 'right';
    c.textBaseline = 'alphabetic';
    c.fillText(`${String(focus.song + 1).padStart(2, '0')} / ${closingSongTitles.length}  ·  ${closingSongTitles[focus.song]}`, W - 40, H - 14);
    c.restore();
  }
}

export function paintClosingCollage(c: CanvasRenderingContext2D, page: Page, activeSong = -1, reveal = 0) {
  const e = activeSong >= 0 && reveal > 0.002 ? reveal * reveal * (3 - 2 * reveal) : 0;
  const focus: FocusState | undefined = e > 0
    ? { song: activeSong, albumId: SONG_ALBUM[activeSong], album: ALBUMS[SONG_ALBUM[activeSong]], e }
    : undefined;
  c.save();
  c.textBaseline = 'alphabetic';
  c.fillStyle = page.ink;
  if (page.id % 2) leftPage(c, page, focus);
  else rightPage(c, page, focus);
  c.restore();
}
