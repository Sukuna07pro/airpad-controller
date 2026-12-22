# AirPad Controller

AirPad is a phone-first controller interface prototype for Windows gaming. The project is under active development and does **not yet send input to games**.

![AirPad controller interface in phone landscape](screenshots/controller.png)

*Phone-first controller UI preview; the Windows game-input driver is not implemented yet.*

## Public UI preview

The static interface is published at <https://sukuna07pro.github.io/airpad-controller/>. This is a visual preview only; it does not connect to a Windows PC or control games.

## Current status

### Available

- Phone-friendly controller interface served from a Windows PC over Wi-Fi
- Dual virtual sticks, face buttons, D-pad and shoulder controls
- Story, FPS and racing layout selections
- Sensitivity and dead-zone controls
- Browser vibration feedback where supported
- Fullscreen control and a PWA manifest

### Not implemented yet

- Custom Windows HID/virtual-gamepad driver and native bridge
- Game input: games cannot currently read the phone's controller state
- Bluetooth controller mode
- Game rumble or DualSense-style adaptive haptics
- Actual per-profile button remapping (the profile cards currently select UI presets)

## Run locally on Windows

Requirements: Python 3.10 or newer.

```powershell
py -m pip install -r requirements.txt
py server.py
```

Find the PC's Wi-Fi IPv4 address with `ipconfig`, then open `http://YOUR-PC-IP:3000` on a phone connected to the same Wi-Fi. Allow Python through Windows Firewall on the appropriate network if prompted.

The bridge runs only while `py server.py` is running. Closing its terminal or shutting down the PC stops it. Publishing this source to GitHub does not host or run the bridge. Keeping it running after sign-out or reboot will require installing a Windows service/startup task; remote access will need a separate secure hosting/relay design.

## PWA and fullscreen

The manifest requests fullscreen display when installed. Browser installation and fullscreen support vary by device. Browsers commonly require HTTPS for service workers and installable PWAs; plain HTTP on a local IP may limit those features.

## Security and network notes

- The local server listens on all network interfaces at port 3000 so a phone on the LAN can reach it.
- It has no authentication or TLS. Use it only on a trusted local network; do not expose or port-forward it to the public internet.
- Standard browser Bluetooth cannot register this page as a general-purpose Windows HID controller.

## GitHub Pages deployment

Pushes to `main` deploy the `public/` folder as a static UI preview using the workflow in `.github/workflows/pages.yml`. The Python bridge and future Windows HID driver are not hosted by GitHub Pages.
