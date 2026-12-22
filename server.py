import asyncio
from pathlib import Path

from aiohttp import web
import socketio

sio = socketio.AsyncServer(async_mode="aiohttp", cors_allowed_origins="*")
app = web.Application()
sio.attach(app)


async def index(request):
    return web.FileResponse(Path(__file__).parent / "public" / "index.html")

app.router.add_get("/", index)
app.router.add_static("/static/", Path(__file__).parent / "public", show_index=False)
app.router.add_static("/", Path(__file__).parent / "public", show_index=False)


@sio.event
async def connect(sid, environ):
    print(f"Phone connected: {sid}")


@sio.event
async def disconnect(sid):
    print(f"Phone disconnected: {sid}")


@sio.event
async def controller_state(sid, data):
    await sio.emit("bridge_status", {
        "connected": False,
        "message": "Waiting for custom Windows HID bridge.",
    }, to=sid)


def main():
    web.run_app(app, host="0.0.0.0", port=3000)


if __name__ == "__main__":
    main()
