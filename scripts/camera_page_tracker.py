"""Detect relative page turns from four red pen marks on an open book.

Combines three complementary signals in the book's perspective frame so normal turns,
fast consecutive turns, middle-edge grabs, and oblique overhead cameras all work:
1. Flying red-dot trajectories crossing the spine (handles middle-edge grabs & fast flips).
2. Lightweight horizontal motion-wave direction across the book ROI (handles full-hand
   occlusion and prevents reverse mis-triggers when a page lands).
3. Static four-corner occupancy state machine (reliable fallback and anchor tracking).
"""

import argparse
import asyncio
import json
import math
import os
import re
import sys
import time
from collections import deque
from contextlib import nullcontext
from dataclasses import dataclass, field
from enum import Enum
from itertools import combinations
from pathlib import Path
from typing import Optional


HOST = '127.0.0.1'
PORT = 8765
ORIGINS = ['null', re.compile(r'https?://(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?')]
WINDOW = 'CARAPACE - Red Corner Tracker'
START_FRAMES = 2
CROSS_FRAMES = 2
REARM_FRAMES = 2
SETTLE_FRAMES = 2
MIN_EARLY_TURN_SECONDS = 0.10
MIN_ASSISTED_EARLY_SECONDS = 0.04
MIN_FALLBACK_TURN_SECONDS = 0.22
SAME_DIR_COOLDOWN = 0.25
FLIGHT_SAME_DIR_COOLDOWN = 0.42
OPPOSITE_DIR_COOLDOWN = 0.65
FLIGHT_OPPOSITE_COOLDOWN = 0.75
OCCLUDED_CANCEL_SECONDS = 1.5
MAX_TURN_SECONDS = 4.0
POST_TURN_TIMEOUT_SECONDS = 2.5

FLIGHT_ROI_U = (-0.12, 1.12)
FLIGHT_ROI_V = (-0.45, 1.15)
FLIGHT_TOP_BAND_MAX = 0.28
FLIGHT_BOTTOM_BAND_MIN = 0.72
MOTION_ROI_V = (-0.25, 1.05)

CALIBRATION_PATH = Path(__file__).resolve().parents[1] / '.red_corner_calibration.json'
TRACKBARS = (('Min S', 95, 255), ('Min V', 75, 255), ('Anchor radius px', 30, 150))


class State(Enum):
    IDLE = 'IDLE'
    TURNING_NEXT = 'TURNING_NEXT'
    TURNING_PREV = 'TURNING_PREV'
    POST_NEXT = 'POST_NEXT'
    POST_PREV = 'POST_PREV'


@dataclass(frozen=True)
class FlightSignal:
    direction: str  # 'next' or 'prev'
    crossed_spine: bool
    travel: float
    frames: int


def _solve_linear_system(matrix, rhs):
    n = len(rhs)
    a = [list(row) + [rhs[i]] for i, row in enumerate(matrix)]
    for col in range(n):
        pivot = max(range(col, n), key=lambda r: abs(a[r][col]))
        if abs(a[pivot][col]) < 1e-9:
            return None
        a[col], a[pivot] = a[pivot], a[col]
        scale = a[col][col]
        for j in range(col, n + 1):
            a[col][j] /= scale
        for r in range(n):
            if r == col:
                continue
            factor = a[r][col]
            if factor == 0:
                continue
            for j in range(col, n + 1):
                a[r][j] -= factor * a[col][j]
    return [a[i][n] for i in range(n)]


def _compute_homography(src_points, dst_points):
    rows = []
    rhs = []
    for (x, y), (u, v) in zip(src_points, dst_points):
        rows.append([x, y, 1.0, 0.0, 0.0, 0.0, -u * x, -u * y])
        rhs.append(u)
        rows.append([0.0, 0.0, 0.0, x, y, 1.0, -v * x, -v * y])
        rhs.append(v)
    sol = _solve_linear_system(rows, rhs)
    if sol is None:
        return None
    h0, h1, h2, h3, h4, h5, h6, h7 = sol
    return (
        (h0, h1, h2),
        (h3, h4, h5),
        (h6, h7, 1.0),
    )


def _apply_homography(h, x, y):
    w = h[2][0] * x + h[2][1] * y + h[2][2]
    if abs(w) < 1e-6:
        return None
    return (
        (h[0][0] * x + h[0][1] * y + h[0][2]) / w,
        (h[1][0] * x + h[1][1] * y + h[1][2]) / w,
    )


class BookHomography:
    """Maps image coordinates (x, y) <-> normalized book coordinates (u, v).

    LT -> (0, 0), LB -> (0, 1), RT -> (1, 0), RB -> (1, 1).
    u = 0.5 is the book spine regardless of oblique camera tilt.
    """

    UNIT_CORNERS = ((0.0, 0.0), (0.0, 1.0), (1.0, 0.0), (1.0, 1.0))

    def __init__(self, anchors):
        self.anchors = tuple(tuple(float(c) for c in p) for p in anchors)
        self.img_to_book = _compute_homography(self.anchors, self.UNIT_CORNERS)
        self.book_to_img = _compute_homography(self.UNIT_CORNERS, self.anchors)

    @property
    def valid(self):
        return self.img_to_book is not None and self.book_to_img is not None

    def project(self, x, y):
        if not self.img_to_book:
            return None
        return _apply_homography(self.img_to_book, x, y)

    def unproject(self, u, v):
        if not self.book_to_img:
            return None
        return _apply_homography(self.book_to_img, u, v)

    def in_flight_roi(self, u, v):
        return (
            FLIGHT_ROI_U[0] <= u <= FLIGHT_ROI_U[1]
            and FLIGHT_ROI_V[0] <= v <= FLIGHT_ROI_V[1]
            and (v <= FLIGHT_TOP_BAND_MAX or v >= FLIGHT_BOTTOM_BAND_MIN)
        )

    def flight_polygon(self):
        if not self.valid:
            return None
        u0, u1 = FLIGHT_ROI_U
        v0, v1 = FLIGHT_ROI_V
        pts = [self.unproject(u, v) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
        return pts if all(pts) else None


@dataclass
class _DotTrack:
    start_u: float
    start_v: float
    last_u: float
    last_v: float
    min_u: float
    max_u: float
    started_at: float
    updated_at: float
    frames: int = 1
    consumed: bool = False
    trail: deque = field(default_factory=lambda: deque(maxlen=12))


class FlyingDotTracker:
    """Tracks red dots detached from the 4 resting anchors as they arc across the spine."""

    MAX_MATCH_DIST = 0.68
    TRACK_TTL = 0.24
    SPINE_LEFT = 0.46
    SPINE_RIGHT = 0.54
    MIN_CROSS_TRAVEL = 0.18
    MIN_FLIGHT_TRAVEL = 0.16

    def __init__(self):
        self.tracks: list[_DotTrack] = []

    def reset(self):
        self.tracks.clear()

    def consume_all(self):
        for track in self.tracks:
            track.consumed = True

    def consume_direction(self, direction):
        for track in self.tracks:
            du = track.last_u - track.start_u
            if (direction == 'next' and du < 0) or (direction == 'prev' and du > 0):
                track.consumed = True

    def update(self, observations, now) -> Optional[FlightSignal]:
        """observations: list of ((u, v), (x, y)) for flying red dots inside flight ROI."""
        self.tracks = [t for t in self.tracks if now - t.updated_at <= self.TRACK_TTL]
        used_tracks = set()
        used_obs = set()

        pairs = []
        for ti, track in enumerate(self.tracks):
            limit = 0.16 if track.consumed else self.MAX_MATCH_DIST
            for oi, ((u, v), _xy) in enumerate(observations):
                dist = math.hypot(u - track.last_u, (v - track.last_v) * 0.75)
                if dist <= limit:
                    pairs.append((track.consumed, dist, ti, oi))
        pairs.sort(key=lambda item: (item[0], item[1]))

        for _consumed, _dist, ti, oi in pairs:
            if ti in used_tracks or oi in used_obs:
                continue
            used_tracks.add(ti)
            used_obs.add(oi)
            (u, v), xy = observations[oi]
            track = self.tracks[ti]
            track.last_u = u
            track.last_v = v
            track.min_u = min(track.min_u, u)
            track.max_u = max(track.max_u, u)
            track.updated_at = now
            track.frames += 1
            track.trail.append(xy)

        for oi, ((u, v), xy) in enumerate(observations):
            if oi in used_obs:
                continue
            track = _DotTrack(
                start_u=u, start_v=v, last_u=u, last_v=v,
                min_u=u, max_u=u, started_at=now, updated_at=now,
            )
            track.trail.append(xy)
            self.tracks.append(track)

        best: Optional[FlightSignal] = None
        for track in self.tracks:
            if track.consumed or track.frames < 2:
                continue
            du = track.last_u - track.start_u
            dv = track.last_v - track.start_v
            travel = abs(du)
            if travel < self.MIN_FLIGHT_TRAVEL:
                continue
            # Reject mostly vertical motion (e.g. hand moving up/down without turning).
            if travel < abs(dv) * 0.65:
                continue
            direction = 'next' if du < 0 else 'prev'
            crossed = (
                (direction == 'next' and track.max_u >= self.SPINE_RIGHT and track.last_u <= self.SPINE_LEFT)
                or (direction == 'prev' and track.min_u <= self.SPINE_LEFT and track.last_u >= self.SPINE_RIGHT)
            ) and travel >= self.MIN_CROSS_TRAVEL
            signal = FlightSignal(direction=direction, crossed_spine=crossed, travel=travel, frames=track.frames)
            if best is None or (signal.crossed_spine, signal.travel) > (best.crossed_spine, best.travel):
                best = signal
        return best


class BookMotionAnalyzer:
    """Computes horizontal motion-wave propagation across the book's perspective ROI."""

    GRID_W = 48
    GRID_H = 24
    DIFF_THRESHOLD = 18
    MIN_ENERGY = 0.015
    WINDOW_SECONDS = 0.35
    MIN_SHIFT = 0.16

    def __init__(self):
        self._prev_gray = None
        self._history = deque()  # (time, centroid_u, energy)
        self.last_direction: Optional[str] = None
        self.last_energy: float = 0.0
        self.last_centroid_u: Optional[float] = None

    def reset(self):
        self._prev_gray = None
        self._history.clear()
        self.last_direction = None
        self.last_energy = 0.0
        self.last_centroid_u = None

    def update(self, cv, frame, homography: BookHomography, now):
        import numpy as np

        if not homography.valid:
            self.reset()
            return None, 0.0

        v0, v1 = MOTION_ROI_V
        src_pts = [homography.unproject(u, v) for u, v in ((0.0, v0), (1.0, v0), (1.0, v1), (0.0, v1))]
        if not all(src_pts):
            return None, 0.0
        src = np.array(src_pts, dtype=np.float32)
        dst = np.array(
            ((0, 0), (self.GRID_W - 1, 0), (self.GRID_W - 1, self.GRID_H - 1), (0, self.GRID_H - 1)),
            dtype=np.float32,
        )
        matrix = cv.getPerspectiveTransform(src, dst)
        patch = cv.warpPerspective(frame, matrix, (self.GRID_W, self.GRID_H))
        gray = cv.cvtColor(patch, cv.COLOR_BGR2GRAY)

        if self._prev_gray is None:
            self._prev_gray = gray
            return None, 0.0

        diff = cv.absdiff(gray, self._prev_gray)
        self._prev_gray = gray
        active = np.where(diff >= self.DIFF_THRESHOLD, diff.astype(np.float32), 0.0)
        total = float(active.sum())
        max_possible = float(self.GRID_W * self.GRID_H * 255)
        energy = total / max_possible
        self.last_energy = energy

        while self._history and now - self._history[0][0] > self.WINDOW_SECONDS:
            self._history.popleft()

        if energy >= self.MIN_ENERGY and total > 0:
            col_weights = active.sum(axis=0)
            xs = np.linspace(0.0, 1.0, self.GRID_W, dtype=np.float32)
            centroid_u = float((col_weights * xs).sum() / total)
            self.last_centroid_u = centroid_u
            self._history.append((now, centroid_u, energy))
        else:
            self.last_centroid_u = None

        direction = None
        if len(self._history) >= 2:
            first_u = self._history[0][1]
            last_u = self._history[-1][1]
            du = last_u - first_u
            if abs(du) >= self.MIN_SHIFT:
                if du < 0 and first_u >= 0.48 and last_u <= 0.56:
                    direction = 'next'
                elif du > 0 and first_u <= 0.52 and last_u >= 0.44:
                    direction = 'prev'
        self.last_direction = direction
        return direction, energy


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
    saw_flight: bool = False
    allow_single_side_fallback: bool = True
    last_turn_at: float = -math.inf
    last_turn_dir: Optional[str] = None
    last_trigger: Optional[str] = None
    count: int = 0
    _single_occluded_corner: Optional[int] = None
    _single_occluded_since: Optional[float] = None

    def reset(self, armed=False):
        self.state = State.IDLE
        self.armed = armed
        self.stable_frames = self.start_frames = self.cross_frames = 0
        self.candidate_dir = self.missing_since = None
        self.saw_target_drop = self.saw_full_source_drop = self.saw_flight = False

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
        if trigger in ('EARLY', 'FLIGHT', 'MOTION'):
            self.state = State.POST_NEXT if direction == 'next' else State.POST_PREV
        return direction

    def _cooldown_ok(self, direction, now, is_flight=False):
        if direction == self.last_turn_dir:
            limit = FLIGHT_SAME_DIR_COOLDOWN if (is_flight or self.last_trigger == 'FLIGHT') else SAME_DIR_COOLDOWN
        else:
            limit = FLIGHT_OPPOSITE_COOLDOWN if is_flight else OPPOSITE_DIR_COOLDOWN
        return now - self.last_turn_at >= limit

    def _update_resting_corner(self, occupied, now, motion_energy):
        missing = [i for i, present in enumerate(occupied) if not present]
        if len(missing) == 1 and motion_energy < 0.025:
            idx = missing[0]
            if self._single_occluded_corner != idx:
                self._single_occluded_corner = idx
                self._single_occluded_since = now
        else:
            self._single_occluded_corner = None
            self._single_occluded_since = None

    def update(self, occupied, now, flight: Optional[FlightSignal] = None,
               motion_dir: Optional[str] = None, motion_energy: float = 0.0):
        left, right = sum(occupied[:2]), sum(occupied[2:])
        flat = left == right == 2
        self.stable_frames = self.stable_frames + 1 if flat else 0
        self._update_resting_corner(occupied, now, motion_energy)

        # High-confidence flying red dot crossing the spine triggers immediately across
        # any posture (including middle-edge grabs where underlying dots stay visible).
        if flight is not None and flight.crossed_spine:
            if self._cooldown_ok(flight.direction, now, is_flight=True):
                return self.emit(flight.direction, 'FLIGHT', now)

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

            # Veto landing/retraction occlusions whose motion opposes the apparent corner drop,
            # without emitting a turn from hand motion alone.
            if left < 2 and right == 2 and (motion_dir == 'next' or (flight and flight.direction == 'next')):
                self.candidate_dir = None
                self.start_frames = 0
                return None
            if right < 2 and left == 2 and (motion_dir == 'prev' or (flight and flight.direction == 'prev')):
                self.candidate_dir = None
                self.start_frames = 0
                return None

            # Ignore a stationary hand resting on one corner while reading.
            resting_corner = (
                self._single_occluded_corner is not None
                and self._single_occluded_since is not None
                and now - self._single_occluded_since >= 0.65
            )
            direction = 'next' if left > right else 'prev' if right > left else None
            if resting_corner and motion_dir is None and flight is None:
                self.candidate_dir = None
                self.start_frames = 0
                return None

            if not self.armed or direction is None or not self._cooldown_ok(direction, now, is_flight=False):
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
                cooldown = FLIGHT_SAME_DIR_COOLDOWN if self.last_trigger == 'FLIGHT' else SAME_DIR_COOLDOWN
                starting = visible and source < 2 and since_turn >= cooldown
                self.start_frames = self.start_frames + 1 if starting else 0
                if self.start_frames >= START_FRAMES:
                    self.begin_turn(direction, source, now)
            return None

        elapsed = now - self.turn_started_at
        if elapsed >= MAX_TURN_SECONDS:
            self.reset()
            return None

        if flight is not None and flight.direction == direction:
            self.saw_flight = True

        # A blackout supplies no directional evidence about either page stack.
        if visible:
            self.saw_full_source_drop |= source == 0
            self.saw_target_drop |= target < 2
        self.cross_frames = self.cross_frames + 1 if source == 2 and target < 2 else 0

        if self.cross_frames >= CROSS_FRAMES and elapsed >= MIN_EARLY_TURN_SECONDS:
            return self.emit(direction, 'EARLY', now)
        if self.stable_frames >= SETTLE_FRAMES:
            if (
                self.saw_target_drop
                or (self.saw_flight and elapsed >= MIN_EARLY_TURN_SECONDS)
                or (self.allow_single_side_fallback and self.saw_full_source_drop and elapsed >= MIN_FALLBACK_TURN_SECONDS)
            ):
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


def _strict_red_mask(cv, frame, saturation, value):
    import numpy as np

    hsv = cv.cvtColor(frame, cv.COLOR_BGR2HSV)
    # Keep H <= 6 on the low end + strict BGR red dominance to reject skin/fingertip shadows.
    low_red = cv.inRange(hsv, (0, saturation, value), (6, 255, 255))
    high_red = cv.inRange(hsv, (169, saturation, value), (180, 255, 255))
    mask = cv.bitwise_or(low_red, high_red)
    b = frame[:, :, 0].astype(np.int16)
    g = frame[:, :, 1].astype(np.int16)
    r = frame[:, :, 2].astype(np.int16)
    max_gb = np.maximum(g, b)
    red_ok = (r - max_gb >= 48) & (r * 10 >= max_gb * 19)
    mask[~red_ok] = 0
    return mask


def detect_red_marks(cv, frame, saturation, value, min_area, max_area):
    import numpy as np

    mask = _strict_red_mask(cv, frame, saturation, value)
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


def detect_flight_red_marks(cv, frame, homography: BookHomography, anchors, radius,
                            saturation, value, min_area, max_area):
    """Detect motion-blurred red marks inside the book's arched flight ROI,
    excluding the 4 stationary anchor circles."""
    import numpy as np

    poly = homography.flight_polygon()
    if not poly:
        return []

    height, width = frame.shape[:2]
    xs = [p[0] for p in poly]
    ys = [p[1] for p in poly]
    x0 = max(0, int(math.floor(min(xs))))
    x1 = min(width, int(math.ceil(max(xs))) + 1)
    y0 = max(0, int(math.floor(min(ys))))
    y1 = min(height, int(math.ceil(max(ys))) + 1)
    if x1 - x0 < 8 or y1 - y0 < 8:
        return []

    crop = frame[y0:y1, x0:x1]
    mask = _strict_red_mask(cv, crop, saturation, value)
    kernel = np.ones((2, 2), dtype=np.uint8)
    mask = cv.morphologyEx(mask, cv.MORPH_CLOSE, kernel)

    flight_min_area = max(4, min_area // 2)
    count, _labels, stats, centers = cv.connectedComponentsWithStats(mask, connectivity=8)
    areas = stats[:, cv.CC_STAT_AREA]
    exclude_r2 = (radius * 1.08) ** 2
    observations = []
    for i in range(1, count):
        area = int(areas[i])
        if not (flight_min_area <= area <= max_area):
            continue
        cx = float(centers[i][0]) + x0
        cy = float(centers[i][1]) + y0
        if any((cx - ax) ** 2 + (cy - ay) ** 2 <= exclude_r2 for ax, ay in anchors):
            continue
        uv = homography.project(cx, cy)
        if uv is None or not homography.in_flight_roi(*uv):
            continue
        observations.append((uv, (cx, cy)))
    return observations if len(observations) <= 5 else []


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


def _book_span(anchors):
    lt, lb, rt, rb = anchors
    width = (math.dist(lt, rt) + math.dist(lb, rb)) / 2
    height = (math.dist(lt, lb) + math.dist(rt, rb)) / 2
    return width, height


class CornerAnchors:
    RECENTER_LOST_SECONDS = 0.85
    RECENTER_HOLD_SECONDS = 0.65
    RECENTER_SIZE_TOLERANCE = 0.28
    RECENTER_JITTER_PX = 12.0

    def __init__(self, anchors, reference_pixels):
        self.initial = tuple(tuple(point) for point in anchors)
        self.current = self.initial
        self.reference_pixels = tuple(reference_pixels)
        self.enter_pixels = tuple(max(14, min(40, int(ref * 0.35))) for ref in reference_pixels)
        self.occupied = (False,) * 4
        self.roi_pixels = (0,) * 4
        self.centroids = (None,) * 4
        self.homography = BookHomography(self.current)
        self._lost_since: Optional[float] = None
        self._recenter_candidate = None
        self._recenter_since: Optional[float] = None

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
            self.homography = BookHomography(self.current)

    def try_recenter(self, points, mask, requested_radius, now):
        """Auto-relocate anchors if the physical book was nudged while idle."""
        if sum(self.occupied) >= 3:
            self._lost_since = None
            self._recenter_candidate = None
            self._recenter_since = None
            return False
        if self._lost_since is None:
            self._lost_since = now
            return False
        if now - self._lost_since < self.RECENTER_LOST_SECONDS:
            return False

        candidate = order_corners(points)
        if not candidate:
            self._recenter_candidate = None
            self._recenter_since = None
            return False

        ref_w, ref_h = _book_span(self.initial)
        cand_w, cand_h = _book_span(candidate)
        if (
            ref_w <= 0 or ref_h <= 0
            or abs(cand_w - ref_w) / ref_w > self.RECENTER_SIZE_TOLERANCE
            or abs(cand_h - ref_h) / ref_h > self.RECENTER_SIZE_TOLERANCE
        ):
            self._recenter_candidate = None
            self._recenter_since = None
            return False

        if self._recenter_candidate is None or any(
            math.dist(a, b) > self.RECENTER_JITTER_PX for a, b in zip(self._recenter_candidate, candidate)
        ):
            self._recenter_candidate = candidate
            self._recenter_since = now
            return False

        if now - self._recenter_since < self.RECENTER_HOLD_SECONDS:
            return False

        radius = anchor_radius(candidate, requested_radius)
        refs = tuple(sample_anchor(mask, anchor, radius)[0] for anchor in candidate)
        if min(refs) < 14:
            return False

        self.initial = tuple(tuple(p) for p in candidate)
        self.current = self.initial
        self.reference_pixels = refs
        self.enter_pixels = tuple(max(14, min(40, int(ref * 0.35))) for ref in refs)
        self.homography = BookHomography(self.current)
        self._lost_since = None
        self._recenter_candidate = None
        self._recenter_since = None
        return True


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


def draw_preview(cv, frame, points, corners, radius, tracker, help_text, clients, reverse,
                 flying_tracker: Optional[FlyingDotTracker] = None,
                 motion: Optional[BookMotionAnalyzer] = None,
                 camera_index: int = 0):
    import numpy as np

    anchors = corners.current if corners else None
    if anchors:
        poly = corners.homography.flight_polygon()
        if poly:
            pts = np.array([pixel(p) for p in poly], dtype=np.int32).reshape((-1, 1, 2))
            cv.polylines(frame, [pts], True, (110, 145, 195), 1, cv.LINE_AA)
        top = corners.homography.unproject(0.5, 0.0) or tuple((a + b) / 2 for a, b in zip(anchors[0], anchors[2]))
        bottom = corners.homography.unproject(0.5, 1.0) or tuple((a + b) / 2 for a, b in zip(anchors[1], anchors[3]))
        cv.line(frame, pixel(top), pixel(bottom), (230, 185, 100), 1, cv.LINE_AA)
        for label, anchor, present, pixels in zip(
            ('LT', 'LB', 'RT', 'RB'), anchors, corners.occupied, corners.roi_pixels,
        ):
            color = (65, 220, 65) if present else (55, 65, 250)
            x, y = pixel(anchor)
            cv.circle(frame, (x, y), radius, color, 2, cv.LINE_AA)
            cv.putText(frame, f'{label}: {pixels}', (x + 5, y - 5), cv.FONT_HERSHEY_SIMPLEX, 0.5, color, 1, cv.LINE_AA)

    if flying_tracker:
        for track in flying_tracker.tracks:
            pts = [pixel(p) for p in track.trail]
            for a, b in zip(pts, pts[1:]):
                cv.line(frame, a, b, (255, 215, 70), 2, cv.LINE_AA)
            if pts:
                cv.circle(frame, pts[-1], 6, (255, 215, 70), 2, cv.LINE_AA)

    for point in points:
        cv.circle(frame, pixel(point), 4, (25, 240, 250), -1, cv.LINE_AA)

    state = tracker.state.value if anchors else 'UNCALIBRATED'
    direction = 'REVERSED' if reverse else 'NORMAL'
    motion_label = motion.last_direction if motion and motion.last_direction else '-'
    lines = [
        f'{state}  |  last: {tracker.last_trigger or "-"}  |  turns: {tracker.count}  |  motion: {motion_label}  |  cam: {camera_index}  |  clients: {clients}',
        f'C: calibrate   N: next camera   R: direction ({direction})   Q: quit',
        help_text,
    ]
    for i, line in enumerate(lines):
        origin = (12, 25 + 24 * i)
        cv.putText(frame, line, origin, cv.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 0), 4, cv.LINE_AA)
        cv.putText(frame, line, origin, cv.FONT_HERSHEY_SIMPLEX, 0.55, (245, 245, 245), 1, cv.LINE_AA)


def _configure_stdio():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            try:
                stream.reconfigure(encoding='utf-8', errors='replace')
            except (OSError, ValueError):
                pass


def open_camera(cv, index, backend='auto'):
    if sys.platform == 'win32':
        if backend == 'dshow':
            return cv.VideoCapture(index, cv.CAP_DSHOW)
        if backend == 'msmf':
            return cv.VideoCapture(index, cv.CAP_MSMF)
        cap = cv.VideoCapture(index, cv.CAP_DSHOW)
        if cap.isOpened():
            return cap
        cap.release()
        return cv.VideoCapture(index, cv.CAP_MSMF)
    return cv.VideoCapture(index)


def configure_camera(cv, camera):
    camera.set(cv.CAP_PROP_FOURCC, cv.VideoWriter_fourcc(*'MJPG'))
    camera.set(cv.CAP_PROP_FRAME_WIDTH, 1280)
    camera.set(cv.CAP_PROP_FRAME_HEIGHT, 720)
    camera.set(cv.CAP_PROP_FPS, 60)
    backend = camera.getBackendName()
    exposure_modes = {
        'V4L2': (1,),
        'AVFOUNDATION': (0,),
        'DSHOW': (0.25, 0),
        'MSMF': (0,),
    }.get(backend, (0.25,))
    if not any(camera.set(cv.CAP_PROP_AUTO_EXPOSURE, mode) for mode in exposure_modes):
        print(f'{backend}: could not disable auto exposure; keeping the camera setting.', flush=True)
    if not camera.set(cv.CAP_PROP_AUTO_WB, 0):
        print(f'{backend}: could not disable auto white balance; keeping the camera setting.', flush=True)


def switch_camera(cv, current_index, max_probe=6, backend='auto'):
    logging_mod = getattr(getattr(cv, 'utils', None), 'logging', None)
    prev_level = logging_mod.getLogLevel() if logging_mod and hasattr(logging_mod, 'getLogLevel') else None
    if logging_mod and hasattr(logging_mod, 'setLogLevel'):
        logging_mod.setLogLevel(logging_mod.LOG_LEVEL_SILENT)
    try:
        for offset in range(1, max_probe + 1):
            candidate = (current_index + offset) % max_probe
            cap = open_camera(cv, candidate, backend)
            if cap.isOpened():
                ok, _ = cap.read()
                if ok:
                    configure_camera(cv, cap)
                    return candidate, cap
            cap.release()
        return current_index, None
    finally:
        if prev_level is not None:
            logging_mod.setLogLevel(prev_level)


async def run(camera_index, min_area, reverse=False, on_ready=None, max_area=4000, backend='auto'):
    if sys.platform == 'win32':
        os.environ.setdefault('OPENCV_VIDEOIO_MSMF_ENABLE_HW_TRANSFORMS', '0')
    import cv2 as cv
    from websockets.asyncio.server import broadcast, serve

    async def handle(connection):
        await connection.wait_closed()

    # Start the listener before opening the camera, so port conflicts are
    # reported without taking over the USB feed.
    async with serve(handle, HOST, PORT, origins=ORIGINS, max_size=128, close_timeout=1) as server:
        camera = open_camera(cv, camera_index, backend)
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

            tracker = TurnTracker(allow_single_side_fallback=False)
            flying = FlyingDotTracker()
            motion = BookMotionAnalyzer()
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
                    flying.reset()
                    motion.reset()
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
                now = time.monotonic()
                if corners:
                    radius = anchor_radius(corners.current, requested_radius)
                    occupied = corners.observe(mask, radius)
                    if tracker.state is State.IDLE and corners.try_recenter(points, mask, requested_radius, now):
                        tracker.reset(armed=True)
                        flying.reset()
                        motion.reset()
                        help_text = 'Book moved · auto-recentered anchors'
                        occupied = corners.observe(mask, anchor_radius(corners.current, requested_radius))
                    flight_obs = detect_flight_red_marks(
                        cv, frame, corners.homography, corners.current, radius,
                        sliders['Min S'], sliders['Min V'], min_area, max_area,
                    )
                    flight_signal = flying.update(flight_obs, now)
                    motion_dir, motion_energy = motion.update(cv, frame, corners.homography, now)
                    command = tracker.update(
                        occupied, now, flight=flight_signal,
                        motion_dir=motion_dir, motion_energy=motion_energy,
                    )
                    if tracker.state is State.IDLE:
                        corners.adapt()
                    if command:
                        flying.consume_all()
                        out_command = {'next': 'prev', 'prev': 'next'}[command] if reverse else command
                        broadcast(server.connections, out_command)
                        print(f'{tracker.count}: {out_command} ({tracker.last_trigger}, {len(server.connections)} connected)', flush=True)
                draw_preview(
                    cv, frame, points, corners, radius, tracker, help_text,
                    len(server.connections), reverse, flying, motion, camera_index,
                )
                cv.imshow(WINDOW, frame)
                key = cv.waitKey(1) & 0xFF
                if key in (ord('q'), ord('Q')) or cv.getWindowProperty(WINDOW, cv.WND_PROP_VISIBLE) < 1:
                    break
                if key in (ord('r'), ord('R')):
                    reverse = not reverse
                if key in (ord('n'), ord('N')):
                    camera.release()
                    next_index, next_cam = switch_camera(cv, camera_index, backend=backend)
                    if next_cam is not None:
                        camera_index, camera = next_index, next_cam
                        frame_size = None
                        tracker.reset()
                        flying.reset()
                        motion.reset()
                        help_text = f'Switched to camera {camera_index}. Press C to calibrate.'
                    else:
                        camera = open_camera(cv, camera_index, backend)
                        configure_camera(cv, camera)
                        help_text = f'No other camera found; staying on camera {camera_index}'
                if key in (ord('c'), ord('C')):
                    calibration = order_corners(points)
                    new_corners = CornerAnchors.calibrate(mask, calibration, requested_radius) if calibration else None
                    if new_corners:
                        corners = new_corners
                        tracker.reset()
                        flying.reset()
                        motion.reset()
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
    _configure_stdio()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--camera', type=int, default=0, help='OpenCV camera index (default: 0)')
    parser.add_argument('--min-area', type=int, default=8, help='minimum red blob area in pixels (default: 8)')
    parser.add_argument('--max-area', type=int, default=4000, help='maximum red blob area in pixels (default: 4000)')
    parser.add_argument('--reverse', action='store_true', help='reverse the emitted turn directions for a camera facing the reader')
    parser.add_argument('--open-book', action='store_true', help='open CARAPACE.html in red-corner mode')
    parser.add_argument('--backend', choices=('auto', 'dshow', 'msmf'), default='auto', help='Windows OpenCV camera backend (default: auto)')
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
            asyncio.run(run(args.camera, args.min_area, args.reverse, on_ready, args.max_area, args.backend))
    except KeyboardInterrupt:
        pass
    except ImportError as error:
        parser.exit(1, f'{error}. Install requirements-camera.txt first.\n')
    except (OSError, RuntimeError) as error:
        parser.exit(1, f'{error}\n')


if __name__ == '__main__':
    main()
