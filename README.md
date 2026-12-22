# AirPad Controller

AirPad is a phone-first controller for sending input from a phone to Windows over your local Wi-Fi. Its current desktop bridge translates the phone controls into keyboard and mouse input for games that accept those inputs.

![AirPad controller interface in phone landscape](screenshots/controller.png)

*AirPad phone controller interface.*

## Public UI preview

The static interface is published at <https://sukuna07pro.github.io/airpad-controller/>. GitHub Pages is a visual preview only; use the local PC server below to send input.

## Current status

- The local server accepts input only from one phone paired with the code printed in its terminal.
- Left stick maps to WASD; right stick moves the mouse.
- A/B/X/Y map to Space/E/R/Q; D-pad maps to arrow keys; Select/Start map to Escape/Enter; LT/RT map to right/left mouse buttons.
- Windows receives normal synthetic keyboard and mouse events. Games must support keyboard/mouse input and accept Windows' input injection.
- A native Xbox/HID virtual gamepad, Bluetooth mode, game rumble, and per-profile remapping are not implemented.

## Run locally on Windows

Requirements: Python 3.10 or newer.

```powershell
py -m pip install -r requirements.txt
py server.py
```

Find the PC's Wi-Fi IPv4 address with `ipconfig`, then open `http://YOUR-PC-IP:3000` on a phone connected to the same Wi-Fi. Allow Python through Windows Firewall on the appropriate network if prompted.

The server terminal prints an 8-character pairing code. On the phone, open Settings, enter that code, and tap **Connect phone**. Keep the game focused on the PC while playing. Disconnect from the phone when finished.

The bridge runs only while `py server.py` is running. Closing its terminal or shutting down the PC stops it. Publishing this source to GitHub does not host or run the bridge. Keeping it running after sign-out or reboot will require installing a Windows service/startup task; remote access will need a separate secure hosting/relay design.

Some games ignore synthetic input, require elevated permissions, use exclusive/raw input, or prohibit input injection in their anti-cheat rules. Use AirPad only with games that permit it; this bridge is not a way to bypass anti-cheat. Because input goes to the currently focused app, avoid typing or switching apps while connected.

## PWA and fullscreen

The manifest requests fullscreen display when installed. Browser installation and fullscreen support vary by device. Browsers commonly require HTTPS for service workers and installable PWAs; plain HTTP on a local IP may limit those features.

## Security and network notes

- The local server listens on all network interfaces at port 3000 so a phone on the LAN can reach it.
- Pairing uses a random code generated at each server start. Use it only on a trusted local network; do not expose or port-forward the server to the public internet.
- The connection has no TLS. Do not use it on untrusted Wi-Fi.
- Standard browser Bluetooth cannot register this page as a general-purpose Windows HID controller.

## GitHub Pages deployment

Pushes to `main` deploy the `public/` folder as a static UI preview using the workflow in `.github/workflows/pages.yml`. The Python bridge and future Windows HID driver are not hosted by GitHub Pages.
