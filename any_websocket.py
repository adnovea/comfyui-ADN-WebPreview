"""
================================================================================
Module Name   : Universal Any Web Preview (ADN)
Author        : ADN
Version       : 1.0.0
Date          : December 2026
Environment   : ComfyUI (Custom Nodes)
Dependencies  : os, io, json, time, wave, base64, asyncio, threading, torch,
                numpy, Pillow (PIL), aiohttp, server (optional: soundfile)

Description :
    Universal ComfyUI custom node that accepts ANY input type (IMAGE, VIDEO,
    AUDIO, MASK, STRING, JSON, LATENT, CONDITIONING, etc.), encodes media in
    RAM using compressed WebP and MP3 formats, and broadcasts them in real time
    to a unified external web browser viewer via WebSocket on port 8101.

Included Nodes :
    - Any Web Preview (ADN) : Universal real-time web preview streamer.
================================================================================
"""

import os                               # File path operations and directory resolution
import io                               # In-memory binary stream buffers (BytesIO)
import json                             # JSON serialization for WebSocket payloads and metadata
import time                             # Unix timestamps for broadcast payload tracking
import wave                             # Standard library WAV audio encoding fallback
import base64                           # Base64 encoding for binary media transport over JSON
import asyncio                          # Asynchronous event loop for aiohttp and WebSockets
import threading                        # Background daemon thread execution for the web server
import torch                            # PyTorch tensor inspection for IMAGE, MASK, and LATENT types
import numpy as np                      # Tensor-to-array conversion and pixel/audio clamping
from PIL import Image                   # Image and animated WebP frame encoding in memory
from aiohttp import web                 # Lightweight HTTP and WebSocket server framework
from server import PromptServer         # Registering ComfyUI custom API routes

try:
    import soundfile as sf              # High-efficiency MP3 / audio encoding via libsndfile
    HAS_SOUNDFILE = True
except ImportError:
    HAS_SOUNDFILE = False

# Expose the 'web' folder so ComfyUI loads the frontend node extension
WEB_DIRECTORY = "./web"
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
WEB_DIR_PATH = os.path.join(CURRENT_DIR, "web_viewer")

# Global registry to track active HTTP/WebSocket servers by port
ACTIVE_SERVERS = {}
SERVER_LOCK = threading.Lock()

# ==============================================================================
# UNIVERSAL COMFYUI WILDCARD TYPE PROXY
# ==============================================================================
class AlwaysEqualProxy(str):
    """Wildcard type proxy that matches any ComfyUI socket type."""

    def __eq__(self, _):
        return True

    def __ne__(self, _):
        return False

ANY_TYPE = AlwaysEqualProxy("*")

# ==============================================================================
# STANDALONE HTTP & WEBSOCKET UNIVERSAL MEDIA SERVER
# ==============================================================================
class AnyPortWebServer:
    """
    Manages a standalone aiohttp HTTP and WebSocket server on a dedicated port
    inside a background daemon thread for universal media and text streams.
    """

    def __init__(self, host: str, port: int):
        """
        Initializes the server parameters and starts the background thread.

        Args:
            host (str): Bind IP address ('127.0.0.1' or '0.0.0.0').
            port (int): TCP port number to listen on.
        """
        self.host = host
        self.port = port
        self.clients = set()
        self.last_payloads = {
            "image": None,
            "audio": None,
            "video": None,
            "text": None,
        }
        self.loop = asyncio.new_event_loop()
        self.start_error = None
        self.started_event = threading.Event()

        self.thread = threading.Thread(target=self._run_event_loop, daemon=True)
        self.thread.start()
        self.started_event.wait(timeout=5.0)

        if self.start_error is not None:
            raise self.start_error

    def _run_event_loop(self):
        """
        Configures routes, starts the TCP site, and runs the asyncio event loop forever.
        """
        asyncio.set_event_loop(self.loop)
        app = web.Application()
        app.router.add_get("/", self._handle_index)
        app.router.add_get("/any_web_viewer.js", self._handle_js)
        app.router.add_get("/locales/{filename}", self._handle_locale)
        app.router.add_get("/ws", self._handle_websocket)

        try:
            runner = web.AppRunner(app)
            self.loop.run_until_complete(runner.setup())
            site = web.TCPSite(runner, self.host, self.port)
            self.loop.run_until_complete(site.start())
        except Exception as e:
            self.start_error = e
            self.started_event.set()
            return

        self.started_event.set()
        self.loop.run_forever()

    async def _handle_index(self, request: web.Request) -> web.Response:
        """
        Serves the main HTML universal web viewer page from disk.
        """
        html_path = os.path.join(WEB_DIR_PATH, "any_web_viewer.html")
        if not os.path.isfile(html_path):
            return web.Response(text="Any web viewer HTML file not found.", status=404)
        return web.FileResponse(html_path)

    async def _handle_js(self, request: web.Request) -> web.Response:
        """
        Serves the standalone JavaScript logic for the universal web viewer page.
        """
        js_path = os.path.join(WEB_DIR_PATH, "any_web_viewer.js")
        if not os.path.isfile(js_path):
            return web.Response(text="Any web viewer JS file not found.", status=404)
        return web.FileResponse(js_path)

    async def _handle_locale(self, request: web.Request) -> web.Response:
        """
        Serves JSON translation files from web_viewer/locales/.
        """
        filename = os.path.basename(request.match_info.get("filename", ""))
        if not filename.endswith(".json"):
            return web.Response(text="Invalid locale file.", status=400)

        locale_path = os.path.join(WEB_DIR_PATH, "locales", filename)
        if not os.path.isfile(locale_path):
            return web.Response(text="Locale file not found.", status=404)
        return web.FileResponse(locale_path)

    async def _handle_websocket(self, request: web.Request) -> web.WebSocketResponse:
        """
        Handles incoming WebSocket connections, registers clients, and pushes cached media.
        """
        ws = web.WebSocketResponse()
        await ws.prepare(request)
        self.clients.add(ws)

        for cached_payload in self.last_payloads.values():
            if cached_payload:
                try:
                    await ws.send_str(cached_payload)
                except Exception:
                    pass

        try:
            async for _ in ws:
                pass
        finally:
            self.clients.discard(ws)

        return ws

    async def _safe_send(self, ws: web.WebSocketResponse, payload_str: str):
        """
        Safely sends a string message to a single WebSocket client.
        """
        try:
            if not ws.closed:
                await ws.send_str(payload_str)
        except Exception:
            self.clients.discard(ws)

    def broadcast(self, payload_str: str, media_kind: str = "image"):
        """
        Thread-safe method to broadcast a JSON payload to all connected clients.
        """
        if media_kind in self.last_payloads:
            self.last_payloads[media_kind] = payload_str

        for ws in list(self.clients):
            asyncio.run_coroutine_threadsafe(self._safe_send(ws, payload_str), self.loop)

def ensure_any_server_running(host: str, port: int) -> AnyPortWebServer:
    """
    Retrieves an existing AnyPortWebServer instance for the given port or starts a new one.
    """
    with SERVER_LOCK:
        if port not in ACTIVE_SERVERS:
            ACTIVE_SERVERS[port] = AnyPortWebServer(host, port)
        return ACTIVE_SERVERS[port]

@PromptServer.instance.routes.post("/adn/any_start_port")
async def api_any_start_port(request: web.Request) -> web.Response:
    """
    ComfyUI API endpoint triggered by the node button to initialize the port
    before workflow execution begins.
    """
    data = await request.json()
    port = int(data.get("port", 8101))
    allow_lan = bool(data.get("allow_lan", True))
    host = "0.0.0.0" if allow_lan else "127.0.0.1"

    try:
        ensure_any_server_running(host, port)
        return web.json_response({"status": "ok", "port": port})
    except Exception as e:
        return web.json_response({"status": "error", "message": str(e)}, status=500)

# ==============================================================================
# UNIVERSAL ANY WEB PREVIEW NODE CLASS (IMAGE, VIDEO, AUDIO, MASK, TEXT, OBJECT)
# ==============================================================================
class Any_Web_Preview_Node:
    """
    ComfyUI Custom Node that accepts ANY input type, encodes visual/audio data
    in RAM (WebP / MP3) or formats text/structured objects, and broadcasts them
    to the external web viewer via WebSocket on port 8101.
    """

    DESCRIPTION = "Universal real-time web preview for images, videos, audio, masks, text, JSON, and ComfyUI objects without saving permanent files."

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "any_input": (ANY_TYPE,),
                "port": ("INT", {"default": 8101, "min": 1024, "max": 65535}),
                "quality": ("INT", {"default": 85, "min": 10, "max": 100}),
                "allow_lan": ("BOOLEAN", {"default": True}),
            },
            "optional": {
                "file_name": ("STRING", {"forceInput": True}),
                "metadata_json": ("STRING", {"forceInput": True}),
            },
        }

    RETURN_TYPES = ()
    FUNCTION = "send_any"
    OUTPUT_NODE = True
    CATEGORY = "ADN/Media web"

    @staticmethod
    def _sanitize_filename(raw_value) -> str:
        if raw_value is None:
            return ""
        text = str(raw_value).strip()
        if text in ("", "None", "null", "undefined"):
            return ""
        return os.path.basename(text)

    @staticmethod
    def _parse_metadata_json(raw_value) -> dict:
        if not raw_value or not isinstance(raw_value, str) or not raw_value.strip():
            return {}
        try:
            parsed = json.loads(raw_value)
            return parsed if isinstance(parsed, dict) else {}
        except Exception:
            return {}

    @staticmethod
    def _encode_pil_webp(pil_img: Image.Image, quality: int) -> str:
        buffer = io.BytesIO()
        pil_img.save(buffer, format="WEBP", quality=quality)
        return base64.b64encode(buffer.getvalue()).decode("utf-8")

    @staticmethod
    def _encode_audio_mp3(wav_np: np.ndarray, sample_rate: int, quality: int) -> tuple[str, str]:
        pcm_float = np.clip(wav_np.T, -1.0, 1.0)
        buffer = io.BytesIO()

        if HAS_SOUNDFILE:
            try:
                compression_level = max(0.0, min(1.0, 1.0 - (quality / 100.0)))
                sf.write(buffer, pcm_float, sample_rate, format="MP3", compression_level=compression_level)
                return base64.b64encode(buffer.getvalue()).decode("utf-8"), "audio/mpeg"
            except Exception:
                buffer = io.BytesIO()

        pcm_int16 = (pcm_float * 32767.0).astype(np.int16)
        channels = pcm_int16.shape[1] if pcm_int16.ndim == 2 else 1
        with wave.open(buffer, "wb") as wf:
            wf.setnchannels(channels)
            wf.setsampwidth(2)
            wf.setframerate(sample_rate)
            wf.writeframes(pcm_int16.tobytes())
        return base64.b64encode(buffer.getvalue()).decode("utf-8"), "audio/wav"

    @staticmethod
    def _inspect_object(obj, depth: int = 0):
        if depth > 3:
            return f"<{type(obj).__name__}>"
        if isinstance(obj, torch.Tensor):
            return f"Tensor(shape={list(obj.shape)}, dtype={obj.dtype}, device={obj.device})"
        if isinstance(obj, np.ndarray):
            return f"ndarray(shape={list(obj.shape)}, dtype={obj.dtype})"
        if isinstance(obj, dict):
            return {str(k): Any_Web_Preview_Node._inspect_object(v, depth + 1) for k, v in obj.items()}
        if isinstance(obj, (list, tuple)):
            return [Any_Web_Preview_Node._inspect_object(v, depth + 1) for v in obj[:20]]
        if isinstance(obj, (str, int, float, bool)) or obj is None:
            return obj
        return f"<{type(obj).__name__}> {str(obj)[:300]}"

    def send_any(self, any_input, port: int, quality: int, allow_lan: bool, file_name=None, metadata_json=None):
        """
        Inspects the runtime type of any_input and broadcasts the corresponding
        WebP, MP3/WAV, or Text/JSON payload to connected web clients.
        """
        host = "0.0.0.0" if allow_lan else "127.0.0.1"
        server = ensure_any_server_running(host, port)

        raw_fn = file_name[0] if isinstance(file_name, (list, tuple)) and file_name else file_name
        default_filename = self._sanitize_filename(raw_fn)

        raw_meta = metadata_json[0] if isinstance(metadata_json, (list, tuple)) and metadata_json else metadata_json
        default_metadata = self._parse_metadata_json(raw_meta)

        # 1. VIDEO input (ComfyUI VideoInput object with .get_components())
        if hasattr(any_input, "get_components") and callable(any_input.get_components):
            components = any_input.get_components()
            frames_tensor = components.images
            fps = float(components.frame_rate) if components.frame_rate else 24.0
            frame_count = frames_tensor.shape[0]
            if frame_count == 0:
                return ()

            frames_b64 = []
            width, height = 0, 0
            for idx in range(frame_count):
                img_np = np.clip(255.0 * frames_tensor[idx].cpu().numpy(), 0, 255).astype(np.uint8)
                pil_img = Image.fromarray(img_np)
                if idx == 0:
                    width, height = pil_img.size
                frames_b64.append(self._encode_pil_webp(pil_img, quality))

            # Extract and encode embedded audio track if available
            video_audio = None
            raw_audio = getattr(components, "audio", None)
            if raw_audio is None and hasattr(any_input, "get_audio") and callable(any_input.get_audio):
                raw_audio = any_input.get_audio()

            if isinstance(raw_audio, dict) and "waveform" in raw_audio and "sample_rate" in raw_audio:
                waveform = raw_audio["waveform"]
                sample_rate = int(raw_audio["sample_rate"])
                if waveform is not None and waveform.numel() > 0 and sample_rate > 0:
                    if waveform.ndim == 3:
                        waveform = waveform[0]
                    elif waveform.ndim == 1:
                        waveform = waveform.unsqueeze(0)
                    wav_np = waveform.detach().cpu().float().numpy()
                    channels = wav_np.shape[0]
                    b64_str, mime_type = self._encode_audio_mp3(wav_np, sample_rate, quality)
                    video_audio = {
                        "b64": b64_str,
                        "mime": mime_type,
                        "sample_rate": sample_rate,
                        "channels": channels,
                    }

            payload = json.dumps({
                "timestamp": time.time(),
                "videos": [{
                    "type": "video",
                    "mime": "image/webp",
                    "frames_b64": frames_b64,
                    "audio": video_audio,
                    "w": width,
                    "h": height,
                    "fps": round(fps, 2),
                    "duration": round(frame_count / fps, 2),
                    "filename": default_filename,
                    "metadata": default_metadata,
                }],
            })
            server.broadcast(payload, media_kind="video")
            return ()

        # 2. AUDIO input (dict with 'waveform' and 'sample_rate')
        if isinstance(any_input, dict) and "waveform" in any_input and "sample_rate" in any_input:
            waveform = any_input["waveform"]
            sample_rate = int(any_input["sample_rate"])
            if waveform.ndim == 2:
                waveform = waveform.unsqueeze(0)

            encoded_audios = []
            for idx in range(waveform.shape[0]):
                wav_np = waveform[idx].detach().cpu().float().numpy()
                channels, num_samples = wav_np.shape[0], wav_np.shape[1]
                duration_sec = round(num_samples / float(sample_rate), 3) if sample_rate > 0 else 0.0
                b64_str, mime_type = self._encode_audio_mp3(wav_np, sample_rate, quality)

                encoded_audios.append({
                    "type": "audio",
                    "b64": b64_str,
                    "mime": mime_type,
                    "duration": duration_sec,
                    "sample_rate": sample_rate,
                    "channels": channels,
                    "filename": default_filename,
                    "metadata": default_metadata,
                })

            payload = json.dumps({"timestamp": time.time(), "audios": encoded_audios})
            server.broadcast(payload, media_kind="audio")
            return ()

        # 3. IMAGE [B, H, W, C] or MASK [B, H, W] / [H, W] Tensor
        if isinstance(any_input, torch.Tensor):
            tensor = any_input.detach().cpu().float()
            # IMAGE batch [B, H, W, C]
            if tensor.ndim == 4 and tensor.shape[-1] in (1, 3, 4):
                encoded_images = []
                for idx in range(tensor.shape[0]):
                    arr = np.clip(255.0 * tensor[idx].numpy(), 0, 255).astype(np.uint8)
                    if arr.shape[-1] == 1:
                        arr = arr[:, :, 0]
                    pil_img = Image.fromarray(arr)
                    w, h = pil_img.size
                    encoded_images.append({
                        "type": "image",
                        "mime": "image/webp",
                        "b64": self._encode_pil_webp(pil_img, quality),
                        "w": w,
                        "h": h,
                        "filename": default_filename,
                        "metadata": default_metadata,
                    })
                payload = json.dumps({"timestamp": time.time(), "images": encoded_images})
                server.broadcast(payload, media_kind="image")
                return ()

            # MASK batch [B, H, W] or single 2D mask [H, W]
            if tensor.ndim in (2, 3):
                batch_mask = tensor.unsqueeze(0) if tensor.ndim == 2 else tensor
                encoded_masks = []
                for idx in range(batch_mask.shape[0]):
                    arr = np.clip(255.0 * batch_mask[idx].numpy(), 0, 255).astype(np.uint8)
                    pil_img = Image.fromarray(arr, mode="L")
                    w, h = pil_img.size
                    encoded_masks.append({
                        "type": "image",
                        "mime": "image/webp",
                        "b64": self._encode_pil_webp(pil_img, quality),
                        "w": w,
                        "h": h,
                        "filename": default_filename or "mask.webp",
                        "metadata": default_metadata,
                    })
                payload = json.dumps({"timestamp": time.time(), "images": encoded_masks})
                server.broadcast(payload, media_kind="image")
                return ()

        # 4. TEXT, JSON, or COMFYUI OBJECT fallback
        if isinstance(any_input, str):
            text_content = any_input
            data_label = "TEXT"
        else:
            inspected = self._inspect_object(any_input)
            text_content = json.dumps(inspected, indent=2, ensure_ascii=False)
            data_label = type(any_input).__name__

        lines_count = len(text_content.splitlines()) if text_content else 0
        chars_count = len(text_content)

        payload = json.dumps({
            "timestamp": time.time(),
            "texts": [{
                "type": "text",
                "data_type": data_label,
                "content": text_content,
                "lines": lines_count,
                "chars": chars_count,
                "filename": default_filename,
                "metadata": default_metadata,
            }],
        })
        server.broadcast(payload, media_kind="text")
        return ()

# ==============================================================================
# COMFYUI NODE REGISTRATION MAPPINGS
# ==============================================================================
NODE_CLASS_MAPPINGS = {
    "ADN_Any_Web_Preview_Node": Any_Web_Preview_Node,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "ADN_Any_Web_Preview_Node": "Any Web Preview (ADN)",
}
