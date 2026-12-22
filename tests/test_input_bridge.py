import unittest

from input_bridge import WindowsInput, controller_inputs


class RecordingInput(WindowsInput):
    def __init__(self):
        self.keys = set()
        self.mouse_buttons = set()
        self.events = []

    def _key(self, key, pressed):
        self.events.append(("key", key, pressed))

    def _mouse_button(self, button, pressed):
        self.events.append(("mouse", button, pressed))


class ControllerInputTests(unittest.TestCase):
    def test_left_stick_and_face_buttons_map_to_game_keys(self):
        keys, mouse, delta = controller_inputs({
            "leftX": 0.8,
            "leftY": 0.7,
            "buttons": {"A": True, "DPAD_LEFT": True},
        })

        self.assertEqual(keys, {"W", "D", "SPACE", "LEFT"})
        self.assertEqual(mouse, set())
        self.assertEqual(delta, (0, 0))

    def test_right_stick_and_triggers_map_to_mouse(self):
        keys, mouse, delta = controller_inputs({
            "rightX": 0.5,
            "rightY": -0.5,
            "leftTrigger": 1,
            "rightTrigger": 1,
        })

        self.assertEqual(keys, set())
        self.assertEqual(mouse, {"LEFT", "RIGHT"})
        self.assertEqual(delta, (6, 6))

    def test_rejects_out_of_range_axis(self):
        with self.assertRaisesRegex(ValueError, "leftX"):
            controller_inputs({"leftX": 2})

    def test_release_all_releases_held_keys_and_mouse_buttons(self):
        output = RecordingInput()
        output.apply({"W"}, {"LEFT"}, (0, 0))
        output.release_all()

        self.assertEqual(output.events, [
            ("key", "W", True),
            ("mouse", "LEFT", True),
            ("key", "W", False),
            ("mouse", "LEFT", False),
        ])


if __name__ == "__main__":
    unittest.main()
