import ctypes
import math
import sys
from ctypes import wintypes


KEY_CODES = {
    "W": 0x57,
    "A": 0x41,
    "S": 0x53,
    "D": 0x44,
    "SPACE": 0x20,
    "E": 0x45,
    "R": 0x52,
    "Q": 0x51,
    "ESC": 0x1B,
    "ENTER": 0x0D,
    "UP": 0x26,
    "DOWN": 0x28,
    "LEFT": 0x25,
    "RIGHT": 0x27,
}
BUTTON_KEYS = {
    "A": "SPACE",
    "B": "E",
    "X": "R",
    "Y": "Q",
    "SELECT": "ESC",
    "START": "ENTER",
    "DPAD_UP": "UP",
    "DPAD_DOWN": "DOWN",
    "DPAD_LEFT": "LEFT",
    "DPAD_RIGHT": "RIGHT",
}


def _number(state, name, minimum, maximum):
    value = state.get(name, 0)
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} must be a number")
    if value < minimum or value > maximum or not math.isfinite(value):
        raise ValueError(f"{name} is outside its valid range")
    return float(value)


def controller_inputs(state):
    if not isinstance(state, dict):
        raise ValueError("controller state must be an object")

    left_x = _number(state, "leftX", -1, 1)
    left_y = _number(state, "leftY", -1, 1)
    right_x = _number(state, "rightX", -1, 1)
    right_y = _number(state, "rightY", -1, 1)
    left_trigger = _number(state, "leftTrigger", 0, 1)
    right_trigger = _number(state, "rightTrigger", 0, 1)
    buttons = state.get("buttons", {})
    if not isinstance(buttons, dict):
        raise ValueError("buttons must be an object")

    keys = set()
    if left_y > 0.35:
        keys.add("W")
    if left_y < -0.35:
        keys.add("S")
    if left_x < -0.35:
        keys.add("A")
    if left_x > 0.35:
        keys.add("D")

    for button, key in BUTTON_KEYS.items():
        if buttons.get(button) is True:
            keys.add(key)

    mouse_buttons = set()
    if left_trigger > 0:
        mouse_buttons.add("RIGHT")
    if right_trigger > 0:
        mouse_buttons.add("LEFT")

    mouse_delta = (round(right_x * 12), round(-right_y * 12))
    return keys, mouse_buttons, mouse_delta


ULONG_PTR = ctypes.c_ulonglong if ctypes.sizeof(ctypes.c_void_p) == 8 else ctypes.c_ulong


class MOUSEINPUT(ctypes.Structure):
    _fields_ = [
        ("dx", wintypes.LONG),
        ("dy", wintypes.LONG),
        ("mouseData", wintypes.DWORD),
        ("dwFlags", wintypes.DWORD),
        ("time", wintypes.DWORD),
        ("dwExtraInfo", ULONG_PTR),
    ]


class KEYBDINPUT(ctypes.Structure):
    _fields_ = [
        ("wVk", wintypes.WORD),
        ("wScan", wintypes.WORD),
        ("dwFlags", wintypes.DWORD),
        ("time", wintypes.DWORD),
        ("dwExtraInfo", ULONG_PTR),
    ]


class INPUT_UNION(ctypes.Union):
    _fields_ = [("mi", MOUSEINPUT), ("ki", KEYBDINPUT)]


class INPUT(ctypes.Structure):
    _anonymous_ = ("data",)
    _fields_ = [("type", wintypes.DWORD), ("data", INPUT_UNION)]


class WindowsInput:
    INPUT_MOUSE = 0
    INPUT_KEYBOARD = 1
    KEYEVENTF_KEYUP = 0x0002
    MOUSEEVENTF_MOVE = 0x0001
    MOUSE_BUTTON_FLAGS = {
        ("LEFT", True): 0x0002,
        ("LEFT", False): 0x0004,
        ("RIGHT", True): 0x0008,
        ("RIGHT", False): 0x0010,
    }

    def __init__(self):
        if sys.platform != "win32":
            raise RuntimeError("AirPad keyboard/mouse output is supported on Windows only")
        self._send_input = ctypes.windll.user32.SendInput
        self._send_input.argtypes = (wintypes.UINT, ctypes.POINTER(INPUT), ctypes.c_int)
        self._send_input.restype = wintypes.UINT
        self.keys = set()
        self.mouse_buttons = set()

    def _send(self, event):
        if self._send_input(1, ctypes.byref(event), ctypes.sizeof(INPUT)) != 1:
            raise ctypes.WinError()

    def _key(self, name, pressed):
        event = INPUT(type=self.INPUT_KEYBOARD)
        event.ki = KEYBDINPUT(
            wVk=KEY_CODES[name],
            wScan=0,
            dwFlags=0 if pressed else self.KEYEVENTF_KEYUP,
            time=0,
            dwExtraInfo=0,
        )
        self._send(event)

    def _mouse_button(self, name, pressed):
        event = INPUT(type=self.INPUT_MOUSE)
        event.mi = MOUSEINPUT(
            dx=0,
            dy=0,
            mouseData=0,
            dwFlags=self.MOUSE_BUTTON_FLAGS[(name, pressed)],
            time=0,
            dwExtraInfo=0,
        )
        self._send(event)

    def apply(self, keys, mouse_buttons, mouse_delta):
        for key in self.keys - keys:
            self._key(key, False)
            self.keys.remove(key)
        for key in keys - self.keys:
            self._key(key, True)
            self.keys.add(key)
        for button in self.mouse_buttons - mouse_buttons:
            self._mouse_button(button, False)
            self.mouse_buttons.remove(button)
        for button in mouse_buttons - self.mouse_buttons:
            self._mouse_button(button, True)
            self.mouse_buttons.add(button)

        dx, dy = mouse_delta
        if dx or dy:
            event = INPUT(type=self.INPUT_MOUSE)
            event.mi = MOUSEINPUT(
                dx=dx,
                dy=dy,
                mouseData=0,
                dwFlags=self.MOUSEEVENTF_MOVE,
                time=0,
                dwExtraInfo=0,
            )
            self._send(event)

    def release_all(self):
        self.apply(set(), set(), (0, 0))
