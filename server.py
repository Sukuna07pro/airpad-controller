import asyncio
import hmac
import secrets
import time
from pathlib import Path

from aiohttp import web
import socketio

from input_bridge import WindowsInput, controller_inputs

PAIRING_CODE = secrets.token_hex(4)
keyboard = WindowsInput()
active_phone = None
input_faulted = False
last_state_at = 0

sio = socketio.AsyncServer(async_mode="aiohttp", cors_allowed_origins="*")
app = web.Application()
sio.attach(app)


async def index(request):
    return web.FileResponse(Path(__file__).parent / "public" / "index.html")

app.router.add_get("/", index)
app.router.add_static("/static/", Path(__file__).parent / "public", show_index=False)
app.router.add_static("/", Path(__file__).parent / "public", show_index=False)


@sio.event
async def connect(sid, environ, auth):
    global active_phone, input_faulted, last_state_at
    code = auth.get("code", "") if isinstance(auth, dict) else ""
    if not isinstance(code, str) or not hmac.compare_digest(code.lower(), PAIRING_CODE):
        return False
    if active_phone is not None:
        return False
    active_phone = sid
    input_faulted = False
    last_state_at = time.monotonic()
    print(f"Phone connected: {sid}")
    await sio.emit("bridge_status", {
        "connected": True,
        "message": "Phone linked — keyboard/mouse mode",
    }, to=sid)
    asyncio.create_task(release_stale_inputs(sid))


async def release_stale_inputs(sid):
    while active_phone == sid:
        await asyncio.sleep(0.25)
        if (keyboard.keys or keyboard.mouse_buttons) and time.monotonic() - last_state_at > 0.5:
            try:
                keyboard.release_all()
                print("Released controls after phone input stopped.")
            except OSError as error:
                print(f"Could not release stale Windows input: {error}")


@sio.event
async def disconnect(sid):
    global active_phone, input_faulted
    if sid == active_phone:
        try:
            keyboard.release_all()
        except OSError as error:
            print(f"Could not release Windows input on disconnect: {error}")
        active_phone = None
        input_faulted = False
        print(f"Phone disconnected: {sid}")


@sio.event
async def controller_state(sid, data):
    global input_faulted, last_state_at
    if sid != active_phone or input_faulted:
        return
    try:
        keyboard.apply(*controller_inputs(data))
        last_state_at = time.monotonic()
    except ValueError as error:
        input_faulted = True
        try:
            keyboard.release_all()
        except OSError as release_error:
            print(f"Could not release Windows input: {release_error}")
        await sio.emit("bridge_status", {
            "connected": False,
            "message": f"Invalid controller input: {error}",
        }, to=sid)
    except OSError as error:
        input_faulted = True
        print(f"Windows input failed: {error}")
        try:
            keyboard.release_all()
        except OSError as release_error:
            print(f"Could not release Windows input: {release_error}")
        await sio.emit("bridge_status", {
            "connected": False,
            "message": "Windows blocked keyboard/mouse input.",
        }, to=sid)


def main():
    print("AirPad keyboard/mouse bridge")
    print(f"Pairing code: {PAIRING_CODE}")
    print("Enter this code in AirPad Settings on a phone on the same Wi-Fi.")
    print("Keep the server running while playing; Ctrl+C stops the bridge.")
    web.run_app(app, host="0.0.0.0", port=3000)


if __name__ == "__main__":
    main()
