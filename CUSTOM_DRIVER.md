# AirPad Windows Input

The current local bridge has a working keyboard/mouse mode: phone input is translated to Windows `SendInput` events. It supports games that accept keyboard and mouse controls, but it does not appear to Windows as a physical or virtual gamepad.

## Future native gamepad mode

The desktop controller must expose a real HID gamepad to Windows. This project intentionally does not depend on ViGEm or another virtual-gamepad package.

## System boundary

1. Phone PWA sends normalized JSON controller state to the LAN bridge.
2. LAN bridge sends state through a local IPC interface.
3. AirPad Windows service converts state into HID reports.
4. AirPad HID miniport driver publishes the virtual gamepad.
5. Games read the resulting Windows HID device.

## Recommended implementation

- Visual Studio 2022
- Windows Driver Kit
- UMDF 2 HID miniport driver
- A signed or test-signed AirPad INF package
- C# or C++ Windows service for LAN and IPC
- Win32 pairing setup and profile management

## Initial HID report layout

- Left stick X: signed 16-bit
- Left stick Y: signed 16-bit
- Right stick X: signed 16-bit
- Right stick Y: signed 16-bit
- Left trigger: unsigned 8-bit
- Right trigger: unsigned 8-bit
- A, B, X, Y
- LB, RB
- LT, RT
- Back, Start
- D-pad: 4-way hat switch

## Why this is separate from the PWA

A browser cannot install a kernel driver or register itself as a real HID gamepad. The custom driver and Windows service must run as native software on the gaming PC.
