import type {MarkerPair, Point} from './physicalPage.ts';

type Vector = [number, number, number];
type Projection = (across: number, lift: number, along: number) => Point | undefined;
type ImageSize = {width: number; height: number};

export function createPaperPerspective({width, height}: ImageSize, [left, right]: readonly [MarkerPair, MarkerPair]):
  Projection | undefined {
  const [a, b, c, d] = [left[0], right[0], right[1], left[1]]
    .map(p => ({x: p.x * width, y: p.y * height}));
  const bx = b.x - c.x, by = b.y - c.y, dx = d.x - c.x, dy = d.y - c.y;
  const px = a.x - b.x + c.x - d.x, py = a.y - b.y + c.y - d.y;
  const det = bx * dy - by * dx;
  if (Math.abs(det) < 1) return;
  // Four resting corners define a homography from the book plane.
  const g = (px * dy - py * dx) / det, h = (bx * py - by * px) / det;
  const horizontal: Vector = [b.x - a.x + g * b.x, b.y - a.y + g * b.y, g];
  const spine: Vector = [d.x - a.x + h * d.x, d.y - a.y + h * d.y, h];
  const cx = width / 2, cy = height / 2;
  const center = ([x, y, w]: Vector): Vector => [x - cx * w, y - cy * w, w];
  const [hx, hy, hw] = center(horizontal), [sx, sy, sw] = center(spine);
  // Orthogonal edges supply a focal estimate when both vanishing points are
  // well enough constrained. A nearly affine view leaves it underdetermined.
  const squareFocal = -(hx * sx + hy * sy) / (hw * sw);
  const estimate = Math.sqrt(squareFocal);
  const focal = estimate >= width * .52 && estimate <= width * 2.5 ? estimate : width;
  const areaNormal: Vector = [hy * sw / focal - hw * sy / focal,
    hw * sx / focal - hx * sw / focal, (hx * sy - hy * sx) / (focal * focal)];
  const length = Math.hypot(...areaNormal);
  if (length < 1e-5) return;
  const sign = areaNormal[2] > 0 ? -1 : 1;
  const scale = sign * Math.hypot(hx / focal, hy / focal, hw) / (2 * length);
  const [nx, ny, nz] = areaNormal;
  const up: Vector = [(nx * focal + nz * cx) * scale, (ny * focal + nz * cy) * scale, nz * scale];

  return (across, lift, along) => {
    const u = (across + 1) / 2;
    const w = 1 + horizontal[2] * u + spine[2] * along + up[2] * lift;
    if (w <= .35) return;
    return {
      x: (a.x + horizontal[0] * u + spine[0] * along + up[0] * lift) / w,
      y: (a.y + horizontal[1] * u + spine[1] * along + up[1] * lift) / w,
    };
  };
}
