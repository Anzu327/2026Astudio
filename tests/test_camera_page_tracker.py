import tempfile
import unittest
from pathlib import Path

import cv2 as cv
import numpy as np

from scripts.camera_page_tracker import (
    TRACKBARS, BookHomography, CornerAnchors, FlyingDotTracker, State,
    TurnTracker, detect_red_marks, load_calibration, order_corners, save_calibration,
)


FLAT = (True, True, True, True)
RIGHT_ONE = (True, True, False, True)
RIGHT_GONE = (True, True, False, False)
LEFT_ONE = (False, True, True, True)
LEFT_GONE = (False, False, True, True)
BOTH_ONE = (False, True, False, True)
BLACKOUT = (False, False, False, False)


class RedCornerTurnTests(unittest.TestCase):
    def setUp(self):
        self.tracker = TurnTracker()
        self.commands = []
        self.frames(FLAT, 0.0)
        self.assertFalse(self.tracker.armed)
        self.frames(FLAT, 0.03)
        self.assertTrue(self.tracker.armed)

    def frames(self, occupied, *times):
        for now in times:
            command = self.tracker.update(occupied, now)
            if command:
                self.commands.append(command)

    def turn_next(self, start=0.10):
        self.frames(RIGHT_GONE, start, start + 0.03)
        self.frames(LEFT_ONE, start + 0.12)
        self.assertIs(self.tracker.state, State.TURNING_NEXT)
        self.frames(LEFT_ONE, start + 0.16)
        self.assertIs(self.tracker.state, State.POST_NEXT)

    def test_single_frame_flicker_and_short_one_corner_obstruction_are_silent(self):
        self.frames(RIGHT_ONE, 0.10)
        self.frames(FLAT, 0.13)
        self.frames(LEFT_ONE, 0.16)
        self.frames(RIGHT_ONE, 0.19)
        self.assertIs(self.tracker.state, State.IDLE)
        self.frames(RIGHT_ONE, 0.22)
        self.assertIs(self.tracker.state, State.TURNING_NEXT)
        self.frames(FLAT, 0.25, 0.28)
        self.assertEqual(self.commands, [])
        self.assertIs(self.tracker.state, State.IDLE)
        self.assertTrue(self.tracker.armed)

    def test_crossing_requires_two_consecutive_frames_and_minimum_elapsed_time(self):
        self.frames(RIGHT_GONE, 0.10, 0.13)
        self.frames(LEFT_ONE, 0.16, 0.19)
        self.assertEqual(self.commands, [])
        self.frames(RIGHT_ONE, 0.22)
        self.frames(LEFT_ONE, 0.25)
        self.assertEqual(self.commands, [])
        self.frames(LEFT_ONE, 0.28)
        self.assertEqual(self.commands, ['next'])
        self.assertEqual(self.tracker.last_trigger, 'EARLY')
        self.frames(LEFT_GONE, 0.31, 0.34, 0.37)
        self.frames(FLAT, 0.40, 0.43)
        self.assertEqual(self.commands, ['next'])
        self.assertTrue(self.tracker.armed)

    def test_settle_fallback_with_target_drop_but_no_crossing(self):
        self.frames(RIGHT_ONE, 0.10, 0.13)
        self.frames(BOTH_ONE, 0.16, 0.19)
        self.frames(FLAT, 0.22)
        self.assertEqual(self.commands, [])
        self.frames(FLAT, 0.25, 0.28, 0.31)
        self.assertEqual(self.commands, ['next'])
        self.assertEqual(self.tracker.last_trigger, 'SETTLE')
        self.assertTrue(self.tracker.armed)

    def test_settle_fallback_with_full_source_drop_requires_time(self):
        self.frames(RIGHT_GONE, 0.10, 0.13)
        self.frames(FLAT, 0.16, 0.19)
        self.assertEqual(self.commands, [])
        self.frames(RIGHT_GONE, 0.22, 0.25, 0.46)
        self.frames(FLAT, 0.49, 0.52)
        self.assertEqual(self.commands, ['next'])

    def test_three_rapid_turns_without_landing_between_them(self):
        self.turn_next()
        self.frames(BOTH_ONE, 0.30, 0.35)
        self.assertIs(self.tracker.state, State.POST_NEXT)
        self.frames(BOTH_ONE, 0.53, 0.56)
        self.assertIs(self.tracker.state, State.TURNING_NEXT)
        self.frames(LEFT_ONE, 0.67, 0.70)
        self.frames(RIGHT_GONE, 0.97, 1.00)
        self.frames(LEFT_GONE, 1.11, 1.14)
        self.frames(FLAT, 1.20, 1.23)
        self.assertEqual(self.commands, ['next', 'next', 'next'])
        self.assertTrue(self.tracker.armed)

    def test_reverse_is_suppressed_during_cooldown_and_works_afterwards(self):
        self.turn_next()
        self.frames(FLAT, 0.29, 0.32)
        self.frames(LEFT_GONE, 0.35, 0.50, 0.85, 0.88)
        self.frames(FLAT, 0.90, 0.93)
        self.assertEqual(self.commands, ['next'])
        self.frames(LEFT_GONE, 0.95, 0.98)
        self.assertIs(self.tracker.state, State.TURNING_PREV)
        self.frames(RIGHT_ONE, 1.10, 1.13)
        self.assertEqual(self.commands, ['next', 'prev'])
        self.assertIs(self.tracker.state, State.POST_PREV)

    def test_brief_blackout_is_not_directional_evidence(self):
        self.frames(RIGHT_ONE, 0.10, 0.13)
        self.frames(BLACKOUT, 0.16, 0.19)
        self.frames(FLAT, 0.22, 0.25)
        self.assertEqual(self.commands, [])

    def test_sustained_blackout_and_turn_timeout_disarm(self):
        self.frames(RIGHT_ONE, 0.10, 0.13)
        self.frames(BLACKOUT, 0.16)
        self.frames(FLAT, 1.70)  # The first returning frame is already too late.
        self.assertIs(self.tracker.state, State.IDLE)
        self.assertFalse(self.tracker.armed)
        self.frames(RIGHT_ONE, 1.73, 1.76)
        self.assertIs(self.tracker.state, State.IDLE)
        self.frames(FLAT, 1.79, 1.82)
        self.frames(RIGHT_ONE, 1.85, 1.88)
        self.frames(BOTH_ONE, 5.90)
        self.assertFalse(self.tracker.armed)
        self.assertIs(self.tracker.state, State.IDLE)
        self.assertEqual(self.commands, [])

    def test_post_turn_timeout_requires_fresh_rearming(self):
        self.turn_next()
        self.frames(LEFT_ONE, 2.80)
        self.assertIs(self.tracker.state, State.IDLE)
        self.assertFalse(self.tracker.armed)
        self.assertEqual(self.commands, ['next'])

    def test_middle_edge_grab_triggers_from_flying_dot_even_when_all_four_corners_stay_lit(self):
        flying = FlyingDotTracker()
        # Oblique trapezoid (side-overhead camera)
        trapezoid = ((120, 90), (80, 320), (420, 105), (470, 330))
        homography = BookHomography(trapezoid)
        self.assertTrue(homography.valid)
        # Flying red dot arcs above the top edge (v = -0.25) from right to left across spine
        for t, (u, v) in ((0.10, (0.88, -0.05)), (0.14, (0.62, -0.25)), (0.18, (0.34, -0.10))):
            xy = homography.unproject(u, v)
            self.assertTrue(homography.in_flight_roi(u, v))
            signal = flying.update([((u, v), xy)], t)
            cmd = self.tracker.update(FLAT, t, flight=signal)
            if cmd:
                flying.consume_direction(cmd)
                self.commands.append(cmd)
        self.assertEqual(self.commands, ['next'])
        self.assertEqual(self.tracker.last_trigger, 'FLIGHT')

    def test_rapid_consecutive_flight_turns_without_flat_settle(self):
        flying = FlyingDotTracker()
        # Same page's second dot 180ms later must NOT double-trigger; next page 450ms later DOES trigger.
        seq = [
            (0.10, (0.85, 0.05)), (0.14, (0.35, -0.15)),
            (0.28, (0.86, 0.90)), (0.32, (0.32, 0.88)),  # 2nd dot of same page -> suppressed
            (0.55, (0.86, 0.05)), (0.60, (0.32, -0.18)),  # next page -> triggers
        ]
        for t, uv in seq:
            signal = flying.update([(uv, (uv[0] * 400, uv[1] * 300))], t)
            cmd = self.tracker.update(RIGHT_ONE, t, flight=signal)
            if cmd:
                flying.consume_all()
                self.commands.append(cmd)
        self.assertEqual(self.commands, ['next', 'next'])

    def test_landing_occlusion_and_hand_retraction_never_reverse(self):
        # Middle-edge grab where right stayed 2 and landing covered left, while motion swept right->left ('next'):
        # vetoed so it must NOT enter TURNING_PREV or emit 'prev'.
        cmd = self.tracker.update(LEFT_ONE, 0.20, motion_dir='next', motion_energy=0.08)
        self.assertIsNone(cmd)
        self.assertIs(self.tracker.state, State.IDLE)
        # Hand retracting left->right after a real turn must never emit 'prev' from motion alone.
        self.turn_next(start=0.30)
        self.frames(FLAT, 0.55, 0.58)
        retract = self.tracker.update(RIGHT_ONE, 0.95, motion_dir='prev', motion_energy=0.08)
        self.assertIsNone(retract)
        self.assertEqual(self.commands, ['next'])

    def test_waving_hand_over_one_side_without_crossing_never_turns(self):
        strict = TurnTracker(allow_single_side_fallback=False)
        emitted = []
        # Covering right two circles for 300ms and lifting without crossing to left must NOT turn
        for occ, t in (
            (FLAT, 0.00), (FLAT, 0.03),
            (RIGHT_GONE, 0.10), (RIGHT_GONE, 0.14), (RIGHT_GONE, 0.42),
            (FLAT, 0.46), (FLAT, 0.50),
        ):
            cmd = strict.update(occ, t)
            if cmd:
                emitted.append(cmd)
        self.assertEqual(emitted, [])
        # A real page turn that crosses from right to left still works even without a flying dot
        for occ, t in (
            (RIGHT_GONE, 0.60), (RIGHT_GONE, 0.64),
            (LEFT_ONE, 0.76), (LEFT_ONE, 0.80),
        ):
            cmd = strict.update(occ, t)
            if cmd:
                emitted.append(cmd)
        self.assertEqual(emitted, ['next'])


class RedCornerVisionTests(unittest.TestCase):
    anchors = ((55, 60), (57, 180), (260, 65), (252, 185))

    def test_calibration_with_internal_and_external_distractors(self):
        points = [*self.anchors, (100, 90), (150, 105), (240, 165), (310, 140), (8, 145), (147, 13)]
        self.assertEqual(order_corners(list(reversed(points))), self.anchors)
        self.assertIsNone(order_corners([(10, 10), (20, 20), (30, 30), (40, 40)]))

    def test_mask_filters_noise_skin_like_color_and_oversized_components(self):
        hsv = np.zeros((220, 340, 3), dtype=np.uint8)
        cv.circle(hsv, (55, 60), 5, (3, 235, 200), -1)
        cv.circle(hsv, (57, 180), 5, (177, 240, 210), -1)
        hsv[60, 55] = (0, 0, 255)
        hsv[90, 90] = (0, 255, 255)
        hsv[110:130, 110:130] = (8, 75, 225)
        hsv[70:145, 230:310] = (4, 240, 215)
        mask, points = detect_red_marks(cv, cv.cvtColor(hsv, cv.COLOR_HSV2BGR), 95, 75, 8, 4000)
        self.assertEqual(points, [(55.0, 60.0), (57.0, 180.0)])
        self.assertEqual(mask[60, 55], 255)
        self.assertEqual(mask[90, 90] + mask[119, 119] + mask[100, 250], 0)

    def test_roi_pixel_hysteresis_and_bounded_idle_adaptation(self):
        mask = np.zeros((300, 370), dtype=np.uint8)
        for x, y in self.anchors:
            mask[y:y+10, x:x+10] = 255
        corners = CornerAnchors.calibrate(mask, self.anchors, 38)
        self.assertEqual(corners.enter_pixels, (35,) * 4)
        self.assertEqual(corners.observe(mask, 38), FLAT)
        x, y = self.anchors[0]
        mask[y:y+10, x:x+10] = 0
        mask[y:y+4, x:x+6] = 255  # Between enter (35) and exit (17).
        self.assertEqual(corners.observe(mask, 38), FLAT)
        mask[y:y+4, x:x+6] = 0
        mask[y:y+3, x:x+5] = 255
        self.assertFalse(corners.observe(mask, 38)[0])
        mask[y:y+4, x:x+6] = 255
        self.assertFalse(corners.observe(mask, 38)[0])
        corners.adapt()
        self.assertEqual(corners.current, self.anchors)
        for offset in range(12, 86, 4):
            for _ in range(16):
                mask.fill(0)
                for x, y in self.anchors:
                    cv.circle(mask, (x + offset, y), 6, 255, -1)
                corners.observe(mask, 38)
                corners.adapt()
        for initial, current in zip(self.anchors, corners.current):
            self.assertAlmostEqual(current[0] - initial[0], 45)
            self.assertAlmostEqual(current[1], initial[1])

    def test_saved_calibration_requires_matching_resolution(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / '.red_corner_calibration.json'
            corners = CornerAnchors(self.anchors, (30, 55, 91, 134))
            sliders = {label: default for label, default, _ in TRACKBARS}
            save_calibration(path, corners, (340, 280), sliders)
            resumed, loaded_sliders = load_calibration(path, (340, 280))
            self.assertEqual(resumed.initial, self.anchors)
            self.assertEqual(resumed.reference_pixels, corners.reference_pixels)
            self.assertEqual(loaded_sliders, sliders)
            self.assertIsNone(load_calibration(path, (680, 560)))
            path.write_text('{')
            self.assertIsNone(load_calibration(path, (340, 280)))

    def test_auto_recenter_follows_nudged_book_while_idle(self):
        mask = np.zeros((320, 420), dtype=np.uint8)
        for x, y in self.anchors:
            cv.circle(mask, (x, y), 6, 255, -1)
        corners = CornerAnchors.calibrate(mask, self.anchors, 30)
        self.assertIsNotNone(corners)
        # Shift book 60px right (beyond the 30px anchor radius)
        shifted = tuple((x + 60, y) for x, y in self.anchors)
        mask.fill(0)
        for x, y in shifted:
            cv.circle(mask, (x, y), 6, 255, -1)
        corners.observe(mask, 30)
        self.assertEqual(corners.occupied, (False, False, False, False))
        self.assertFalse(corners.try_recenter(list(shifted), mask, 30, 1.0))
        self.assertFalse(corners.try_recenter(list(shifted), mask, 30, 1.9))
        self.assertTrue(corners.try_recenter(list(shifted), mask, 30, 2.6))
        for actual, expected in zip(corners.current, shifted):
            self.assertAlmostEqual(actual[0], expected[0], delta=1.5)
            self.assertAlmostEqual(actual[1], expected[1], delta=1.5)


if __name__ == '__main__':
    unittest.main()
