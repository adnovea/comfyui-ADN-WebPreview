# Any Web Preview (ADN)

**Node ID:** `ADN_Any_Web_Preview_Node` 
**Category:** `ADN/Media web`

## Overview

The **Any Web Preview (ADN)** node runs a lightweight, built-in HTTP and WebSocket server inside ComfyUI to stream any connected output (`IMAGE`, `VIDEO`, `AUDIO`, `MASK`, `STRING`, `JSON`, `LATENT`, etc.) in real time to the external **ADN Media Viewer** in a web browser without saving permanent files to disk.
Depending on the detected runtime type:

* **Images & Masks** are encoded in RAM as compressed **WebP**.
* **Videos** are encoded frame-by-frame in RAM as **WebP** with cross-browser play/pause (`▶`/`⏸`) and rewind (`⏮`) controls (paused by default).
* **Audio** is encoded in RAM as **MP3** (with automatic **WAV** fallback) with an HTML5 audio player.
* **Text, JSON & ComfyUI Objects** are formatted and displayed with line/character counters and a one-click clipboard copy button.

---

## Parameters

### Required Inputs

* **`any_input`** (`*` — Wildcard) : Any ComfyUI output (`IMAGE`, `VIDEO`, `AUDIO`, `MASK`, `STRING`, `DICT`, `LIST`, `LATENT`, etc.) to inspect, encode in RAM, and broadcast live to the external web viewer.
* **`port`** (`INT` — default: `8101`, min: `1024`, max: `65535`) : The local TCP port used by the HTTP/WebSocket server (accessible at `http://<server-ip>:<port>`).
* **`quality`** (`INT` — default: `85`, min: `10`, max: `100`) : Compression quality applied to WebP images/videos and MP3 audio encoding before streaming over WebSocket.
* **`allow_lan`** (`BOOLEAN` — default: `True`) : Enables access to the web viewer from other devices on the local network (`0.0.0.0`). When disabled (`False`), access is restricted to the local machine only (`127.0.0.1`).

### Optional Inputs

* **`file_name`** (`STRING`, forceInput) : Optional filename displayed beneath the card in **Grid** mode and in the toolbar in **Fullscreen** mode. Left hidden if empty.
* **`metadata_json`** (`STRING`, forceInput) : Optional JSON metadata dictionary displayed in a hover tooltip after 1 second in **Grid** mode.

---

## Quick Usage

1. Set the desired **`port`** (default `8101`) and click the **Launch Web Viewer** button on the node (or open `http://<server-ip>:8101` manually).
2. Connect any output in your workflow to **`any_input`** (and optionally link **`file_name`** and **`metadata_json`**).
3. On each execution, the media or text payload is immediately pushed to the connected web browser via WebSocket.

---

## Media Viewer Features

### Toolbar Controls

* **Collapsible Toolbar**: Click the top-left icon [<] to hide the upper navigation bar and expand the viewer to 100% of the browser window (leaving only a floating restore button).
* **Grid / Fullscreen Mode**: Switch between a multi-item responsive gallery (**Grid**) and a focused single-item view (**Fullscreen**) with mouse-wheel zoom, click-and-drag panning, and keyboard arrow navigation (`←` / `→` / `Esc`).
* **History Retention**: Choose to keep all received items, limit the gallery to the last **50** or **20** items, or keep only the latest item (**None**).
* **Clear**: Immediately hide all items currently displayed in the viewer. Press F5 to restore all items.
* **Item Counter**: Displays the total number of items currently displayed in the viewer (plus active zoom percentage and filename in Fullscreen mode).
* **Multilingual Interface (15 Languages)**: Automatic browser language detection with a manual selector supporting:
  * English (`en`), Français (`fr`), Deutsch (`de`), Español (`es`), Italiano (`it`), Português (`pt`), 简体中文 (`zh`), 繁體中文 (`zh-TW`), हिन्दी (`hi`), Bahasa Indonesia (`id`), العربية (`ar`), বাংলা (`bn`), 日本語 (`ja`), 한국어 (`ko`), اردو (`ur`).
* **About / Help (`?`)**: Opens an information modal displaying viewer version, release date, credits, and project repository link.
* **Connection Status**: Real-time WebSocket indicator showing `Connected`, `Disconnected`, or `Reconnecting...` with automatic reconnection.

### Media Cards & Interactive Inspection

* **Individual Card Management**: Each card features a close button (`✕`) in the top-right corner to dismiss it from the current view without deleting the underlying data; refreshing the browser (`F5`) restores all previously closed cards from the active session.
* **Text, JSON & ComfyUI Objects**: Displays line and character counts (`#index (TYPE • X L • Y C)`), formatted monospace text, and a one-click clipboard copy button located in the top-right corner of the card with visual confirmation.
* **Audio (`MP3` / `WAV`)**: Displays duration (`#index (Xs)`) along with an integrated HTML5 audio player (and embedded cover art thumbnail when available).
* **Video (`WebP`)**: Displays duration (`#index (Xs)`) with a frame-accurate control bar (Play/Pause `▶`/`⏸`, timeline seek scrubber, elapsed/total time counter, and audio mute/volume controls — paused by default).
* **Images & Masks (`WebP`)**: Displays resolution dimensions (`#index (WxH)`) and optional filename captions beneath each card in Grid mode.
* **Hover Metadata Tooltip**: Hovering the mouse pointer over any card for 1 second in Grid mode displays a floating pop-up with all embedded `metadata_json` key-value pairs (including thumbnail previews).
