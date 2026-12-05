"""Detect relative page turns from four red pen marks on a fixed, open book."""

import argparse
import asyncio
import json
import math
import re
import time
from typing import Optional
from contextlib import nullcontext
from dataclasses import dataclass
from enum import Enum
from itertools import combinations
from pathlib import Path


HOST = '127.0.0.1'
PORT = 8765
ORIGINS = ['null', re.compile(r'https?://(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?')]
WINDOW = 'CARAPACE - Red Corner Tracker'
START_FRAMES = 2
CROSS_FRAMES = 2
REARM_FRAMES = 2
SETTLE_FRAMES = 2
MIN_EARLY_TURN_SECONDS = 0.10
MIN_FALLBACK_TURN_SECONDS = 0.22
SAME_DIR_COOLDOWN = 0.25
OPPOSITE_DIR_COOLDOWN = 0.65
OCCLUDED_CANCEL_SECONDS = 1.5
MAX_TURN_SECONDS = 4.0
POST_TURN_TIMEOUT_SECONDS = 2.5

CALIBRATION_PATH = Path(__file__).resolve().parents[1] / '.red_corner_calibration.json'
TRACKBARS = (('Min S', 95, 255), ('Min V', 75, 255), ('Anchor radius px', 38, 150))


class State(Enum):
    IDLE = 'IDLE'
    TURNING_NEXT = 'TURNING_NEXT'
    TURNING_PREV = 'TURNING_PREV'
    POST_NEXT = 'POST_NEXT'
    POST_PREV = 'POST_PREV'


@dataclass
class TurnTracker:
    state: State = State.IDLE
    armed: bool = False
    stable_frames: int = 0
    start_frames: int = 0
    cross_frames: int = 0
    candidate_dir: Optional[str] = None
    missing_since: Optional[float] = None
    turn_started_at: float = 0.0
    saw_target_drop: bool = False
    saw_full_source_drop: bool = False
    last_turn_at: float = -math.inf
    last_turn_dir: Optional[str] = None
    last_trigger: Optional[str] = None
    count: int = 0

    def reset(self, armed=False):
        self.state = State.IDLE
        self.armed = armed
        self.stable_frames = self.start_frames = self.cross_frames = 0
        self.candidate_dir = self.missing_since = None
        self.saw_target_drop = self.saw_full_source_drop = False

    def begin_turn(self, direction, source, now):
        self.reset()
        self.state = State.TURNING_NEXT if direction == 'next' else State.TURNING_PREV
        self.turn_started_at = now
        self.saw_full_source_drop = source == 0

    def emit(self, direction, trigger, now):
        self.last_turn_at = now
        self.last_turn_dir = direction
        self.last_trigger = trigger
        self.count += 1
        self.reset(armed=trigger == 'SETTLE')
        if trigger == 'EARLY':
            self.state = State.POST_NEXT if direction == 'next' else State.POST_PREV
        return direction

    def update(self, occupied, now):
        left, right = sum(occupied[:2]), sum(occupied[2:])
        flat = left == right == 2
        self.stable_frames = self.stable_frames + 1 if flat else 0

        if left == right == 0 and self.missing_since is None:
            self.missing_since = now
        if self.missing_since is not None and now - self.missing_since >= OCCLUDED_CANCEL_SECONDS:
            self.reset()
            return None

        visible = left + right > 0
        if visible:
            self.missing_since = None

        if self.state is State.IDLE:
            if self.stable_frames >= REARM_FRAMES:
                self.armed = True
            direction = 'next' if left > right else 'prev' if right > left else None
            cooldown = SAME_DIR_COOLDOWN if direction == self.last_turn_dir else OPPOSITE_DIR_COOLDOWN
            if not self.armed or direction is None or now - self.last_turn_at < cooldown:
                self.candidate_dir = None
                self.start_frames = 0
                return None
            self.start_frames = self.start_frames + 1 if direction == self.candidate_dir else 1
            self.candidate_dir = direction
            if self.start_frames >= START_FRAMES:
                self.begin_turn(direction, min(left, right), now)
            return None

        next_turn = self.state in (State.TURNING_NEXT, State.POST_NEXT)
        direction = 'next' if next_turn else 'prev'
        source, target = (right, left) if next_turn else (left, right)
        if self.state in (State.POST_NEXT, State.POST_PREV):
            since_turn = now - self.last_turn_at
            if since_turn >= POST_TURN_TIMEOUT_SECONDS:
                self.reset()
            elif self.stable_frames >= REARM_FRAMES:
                self.reset(armed=True)
            else:
                starting = visible and source < 2 and since_turn >= SAME_DIR_COOLDOWN
                self.start_frames = self.start_frames + 1 if starting else 0
                if self.start_frames >= START_FRAMES:
                    self.begin_turn(direction, source, now)
            return None

        elapsed = now - self.turn_started_at
        if elapsed >= MAX_TURN_SECONDS:
            self.reset()
            return None

        # A blackout supplies no directional evidence about either page stack.
        if visible:
            self.saw_full_source_drop |= source == 0
            self.saw_target_drop |= target < 2
        self.cross_frames = self.cross_frames + 1 if source == 2 and target < 2 else 0
        if self.cross_frames >= CROSS_FRAMES and elapsed >= MIN_EARLY_TURN_SECONDS:
            return self.emit(direction, 'EARLY', now)
        if self.stable_frames >= SETTLE_FRAMES:
            if self.saw_target_drop or (self.saw_full_source_drop and elapsed >= MIN_FALLBACK_TURN_SECONDS):
                return self.emit(direction, 'SETTLE', now)
            self.reset(armed=True)
        return None


def order_corners(points):
    if not 4 <= len(points) <= 12:
        return None

    best = None
    best_score = 0
    for candidate in combinations(sorted(points), 4):
        left = sorted(candidate[:2], key=lambda point: point[1])
        right = sorted(candidate[2:], key=lambda point: point[1])
        if left[1][1] - left[0][1] < 4 or right[1][1] - right[0][1] < 4:
            continue
        if min(p[0] for p in right) - max(p[0] for p in left) < 4:
            continue
        lt, lb = left
        rt, rb = right
        loop = (lt, rt, rb, lb)
        edges = [(b[0] - a[0], b[1] - a[1]) for a, b in zip(loop, loop[1:] + loop[:1])]
        if any(a[0] * b[1] <= a[1] * b[0] for a, b in zip(edges, edges[1:] + edges[:1])):
            continue

        top, right_edge, bottom, left_edge = edges
        width = (top[0] - bottom[0]) / 2
        height = (right_edge[1] - left_edge[1]) / 2
        spine_drift = abs(right_edge[0] - left_edge[0]) / 2
        if spine_drift > height * 0.45 or not 0.55 <= width / height <= 3.5:
            continue

        area = sum(a[0] * b[1] - a[1] * b[0] for a, b in zip(loop, loop[1:] + loop[:1])) / 2
        skew = (
            (abs(top[1]) + abs(bottom[1])) / width
            + (abs(left_edge[0]) + abs(right_edge[0])) / height
            + abs(top[0] + bottom[0]) / width
            + abs(left_edge[1] + right_edge[1]) / height
        )
        score = area / (1 + 2 * skew) ** 2
        if score > best_score:
            best_score = score
            best = (lt, lb, rt, rb)
    return best


def anchor_radius(anchors, requested):
    separation = min(math.dist(a, b) for i, a in enumerate(anchors) for b in anchors[i + 1:])
    return min(requested, max(1, int(separation * 0.45)))


def detect_red_marks(cv, frame, saturation, value, min_area, max_area):
    import numpy as np

    hsv = cv.cvtColor(frame, cv.COLOR_BGR2HSV)
    low_red = cv.inRange(hsv, (0, saturation, value), (10, 255, 255))
    high_red = cv.inRange(hsv, (170, saturation, value), (180, 255, 255))
    mask = cv.bitwise_or(low_red, high_red)
    kernel = np.ones((3, 3), dtype=np.uint8)
    mask = cv.morphologyEx(mask, cv.MORPH_OPEN, kernel)
    mask = cv.morphologyEx(mask, cv.MORPH_CLOSE, kernel)
    count, labels, stats, centers = cv.connectedComponentsWithStats(mask, connectivity=8)
    areas = stats[:, cv.CC_STAT_AREA]
    oversized = areas > max_area
    oversized[0] = False
    if oversized.any():
        mask[oversized[labels]] = 0
    points = [tuple(centers[i]) for i in range(1, count) if min_area <= areas[i] <= max_area]
    return mask, points


def sample_anchor(mask, anchor, radius):
    import numpy as np

    x, y = pixel(anchor)
    height, width = mask.shape
    x0, x1 = max(0, x - radius), min(width, x + radius + 1)
    y0, y1 = max(0, y - radius), min(height, y + radius + 1)
    rows, cols = np.ogrid[y0:y1, x0:x1]
    roi = (mask[y0:y1, x0:x1] != 0) & ((cols - x)**2 + (rows - y)**2 <= radius**2)
    ys, xs = np.nonzero(roi)
    return len(xs), (x0 + xs.mean(), y0 + ys.mean()) if len(xs) else None


class CornerAnchors:
    def __init__(self, anchors, reference_pixels):
        self.initial = tuple(tuple(point) for point in anchors)
        self.current = self.initial
        self.reference_pixels = tuple(reference_pixels)
        self.enter_pixels = tuple(max(14, min(40, int(ref * 0.35))) for ref in reference_pixels)
        self.occupied = (False,) * 4
        self.roi_pixels = (0,) * 4
        self.centroids = (None,) * 4

    @classmethod
    def calibrate(cls, mask, anchors, requested_radius):
        radius = anchor_radius(anchors, requested_radius)
        refs = tuple(sample_anchor(mask, anchor, radius)[0] for anchor in anchors)
        return cls(anchors, refs) if min(refs) >= 14 else None

    def observe(self, mask, radius):
        self.roi_pixels, self.centroids = zip(*(sample_anchor(mask, a, radius) for a in self.current))
        self.occupied = tuple(
            count >= (max(7, enter // 2) if present else enter)
            for count, enter, present in zip(self.roi_pixels, self.enter_pixels, self.occupied)
        )
        return self.occupied

    def adapt(self):
        if all(self.occupied):
            self.current = tuple(
                tuple(base + max(-45, min(45, (pos - base) + (observed - pos) * 0.04))
                      for base, pos, observed in zip(initial, current, centroid))
                for initial, current, centroid in zip(self.initial, self.current, self.centroids)
            )


def save_calibration(path, corners, size, sliders):
    path.write_text(json.dumps({
        'anchors': corners.initial, 'size': size, 'sliders': sliders,
        'reference_pixels': corners.reference_pixels,
    }, indent=2) + '\n', encoding='utf-8')


def load_calibration(path, size):
    try:
        data = json.loads(path.read_text(encoding='utf-8'))
        if data['size'] != list(size):
            return None
        anchors, references, sliders = data['anchors'], data['reference_pixels'], data['sliders']
        width, height = size
        if len(anchors) != 4 or any(
            len(point) != 2 or not (0 <= point[0] < width and 0 <= point[1] < height) for point in anchors
        ):
            return None
        if order_corners(anchors) != tuple(anchors):
            return None
        if len(references) != 4 or any(type(ref) is not int or ref < 14 for ref in references):
            return None
        if any(type(sliders[label]) is not int or not 0 <= sliders[label] <= limit
               for label, _, limit in TRACKBARS):
            return None
        return CornerAnchors(anchors, references), sliders
    except (OSError, ValueError, KeyError, TypeError, IndexError):
        return None


def pixel(point):
    return tuple(round(coordinate) for coordinate in point)


def draw_preview(cv, frame, points, corners, radius, tracker, help_text, clients, reverse):
    anchors = corners.current if corners else None
    if anchors:
        top = tuple((a + b) / 2 for a, b in zip(anchors[0], anchors[2]))
        bottom = tuple((a + b) / 2 for a, b in zip(anchors[1], anchors[3]))
        cv.line(frame, pixel(top), pixel(bottom), (230, 185, 100), 1, cv.LINE_AA)
        for label, anchor, present, pixels in zip(
            ('LT', 'LB', 'RT', 'RB'), anchors, corners.occupied, corners.roi_pixels,
        ):
            color = (65, 220, 65) if present else (55, 65, 250)
            x, y = pixel(anchor)
            cv.circle(frame, (x, y), radius, color, 2, cv.LINE_AA)
            cv.putText(frame, f'{label}: {pixels}', (x + 5, y - 5), cv.FONT_HERSHEY_SIMPLEX, 0.5, color, 1, cv.LINE_AA)
    for point in points:
        cv.circle(frame, pixel(point), 4, (25, 240, 250), -1, cv.LINE_AA)
    state = tracker.state.value if anchors else 'UNCALIBRATED'
    direction = 'REVERSED' if reverse else 'NORMAL'
    lines = [
        f'{state}  |  last: {tracker.last_trigger or "-"}  |  turns: {tracker.count}  |  detected: {len(points)}  |  clients: {clients}',
        f'C: calibrate   R: direction ({direction})   Q: quit',
        help_text,
    ]
    for i, line in enumerate(lines):
        origin = (12, 25 + 24 * i)
        cv.putText(frame, line, origin, cv.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 0), 4, cv.LINE_AA)
        cv.putText(frame, line, origin, cv.FONT_HERSHEY_SIMPLEX, 0.55, (245, 245, 245), 1, cv.LINE_AA)


def configure_camera(cv, camera):
    camera.set(cv.CAP_PROP_FRAME_WIDTH, 1280)
    camera.set(cv.CAP_PROP_FRAME_HEIGHT, 720)
    camera.set(cv.CAP_PROP_FPS, 30)
    backend = camera.getBackendName()
    exposure_mode = {'V4L2': 1, 'AVFOUNDATION': 0, 'DSHOW': 0, 'MSMF': 0}.get(backend, 0.25)
    for label, prop, value in (
        ('auto exposure', cv.CAP_PROP_AUTO_EXPOSURE, exposure_mode),
        ('auto white balance', cv.CAP_PROP_AUTO_WB, 0),
    ):
        if not camera.set(prop, value):
            print(f'{backend}: could not disable {label}; keeping the camera setting.', flush=True)


async def run(camera_index, min_area, reverse=False, on_ready=None, max_area=4000):
    import cv2 as cv
    from websockets.asyncio.server import broadcast, serve

    async def handle(connection):
        await connection.wait_closed()

    # Start the listener before opening the camera, so port conflicts are
    # reported without taking over the USB feed.
    async with serve(handle, HOST, PORT, origins=ORIGINS, max_size=128, close_timeout=1) as server:
        camera = cv.VideoCapture(camera_index)
        window_created = False
        try:
            if not camera.isOpened():
                raise RuntimeError(f'Could not open camera {camera_index}. Check the index, permissions and other apps.')
            configure_camera(cv, camera)
            cv.namedWindow(WINDOW, cv.WINDOW_NORMAL)
            window_created = True
            cv.resizeWindow(WINDOW, 960, 580)
            for label, default, maximum in TRACKBARS:
                cv.createTrackbar(label, WINDOW, default, maximum, lambda _value: None)
            print(f'Listening on ws://{HOST}:{PORT}. Focus the camera window and press C to calibrate.', flush=True)
            if on_ready:
                on_ready()

            tracker = TurnTracker()
            corners = None
            frame_size = None
            help_text = 'Show four red pen marks on the flat book'
            while True:
                ok, frame = camera.read()
                if not ok:
                    raise RuntimeError('Camera stopped delivering frames.')
                size = (frame.shape[1], frame.shape[0])
                if size != frame_size:
                    frame_size = size
                    saved = load_calibration(CALIBRATION_PATH, size)
                    tracker.reset()
                    corners = None
                    help_text = 'Show four red pen marks on the flat book'
                    if saved:
                        corners, sliders = saved
                        for label, position in sliders.items():
                            cv.setTrackbarPos(label, WINDOW, position)
                        help_text = 'Saved calibration loaded. Press C if the book moved.'
                sliders = {label: cv.getTrackbarPos(label, WINDOW) for label, _, _ in TRACKBARS}
                mask, points = detect_red_marks(cv, frame, sliders['Min S'], sliders['Min V'], min_area, max_area)
                requested_radius = max(1, sliders['Anchor radius px'])
                radius = requested_radius
                if corners:
                    radius = anchor_radius(corners.current, requested_radius)
                    occupied = corners.observe(mask, radius)
                    command = tracker.update(occupied, time.monotonic())
                    if tracker.state is State.IDLE:
                        corners.adapt()
                    if command:
                        if reverse:
                            command = {'next': 'prev', 'prev': 'next'}[command]
                        broadcast(server.connections, command)
                        print(f'{tracker.count}: {command} ({tracker.last_trigger}, {len(server.connections)} connected)', flush=True)
                draw_preview(cv, frame, points, corners, radius, tracker, help_text, len(server.connections), reverse)
                cv.imshow(WINDOW, frame)
                key = cv.waitKey(1) & 0xFF
                if key in (ord('q'), ord('Q')) or cv.getWindowProperty(WINDOW, cv.WND_PROP_VISIBLE) < 1:
                    break
                if key in (ord('r'), ord('R')):
                    reverse = not reverse
                if key in (ord('c'), ord('C')):
                    calibration = order_corners(points)
                    new_corners = CornerAnchors.calibrate(mask, calibration, requested_radius) if calibration else None
                    if new_corners:
                        corners = new_corners
                        tracker.reset()
                        try:
                            save_calibration(CALIBRATION_PATH, corners, size, sliders)
                            help_text = 'Calibration saved'
                        except OSError as error:
                            help_text = 'Calibrated for this session only'
                            print(f'Could not save calibration: {error}', flush=True)
                    else:
                        help_text = 'Need four clear corner marks with the spine upright'
                        print(f'Calibration rejected: {len(points)} red candidates', flush=True)
                await asyncio.sleep(0)
        finally:
            camera.release()
            if window_created:
                cv.destroyAllWindows()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--camera', type=int, default=0, help='OpenCV camera index (default: 0)')
    parser.add_argument('--min-area', type=int, default=8, help='minimum red blob area in pixels (default: 8)')
    parser.add_argument('--max-area', type=int, default=4000, help='maximum red blob area in pixels (default: 4000)')
    parser.add_argument('--reverse', action='store_true', help='reverse the emitted turn directions for a camera facing the reader')
    parser.add_argument('--open-book', action='store_true', help='open CARAPACE.html in red-corner mode')
    args = parser.parse_args()
    if args.camera < 0 or not 1 <= args.min_area <= args.max_area:
        parser.error('camera index must be nonnegative and areas must satisfy 1 <= min-area <= max-area')
    try:
        if args.open_book:
            from local_red_corner_book import local_book
            book_session = local_book()
        else:
            book_session = nullcontext()
        with book_session as on_ready:
            asyncio.run(run(args.camera, args.min_area, args.reverse, on_ready, args.max_area))
    except KeyboardInterrupt:
        pass
    except ImportError as error:
        parser.exit(1, f'{error}. Install requirements-camera.txt first.\n')
    except (OSError, RuntimeError) as error:
        parser.exit(1, f'{error}\n')


if __name__ == '__main__':
    main()
