# ComfyUI ADN Web Preview

A standalone custom node for **ComfyUI** designed for real-time remote previewing of **any data type** (`IMAGE`, `VIDEO`, `AUDIO`, `MASK`, `STRING`, `JSON`, `LATENT`, `CONDITIONING`, etc.) in an external web browser over HTTP and WebSocket without saving permanent files.

---

## Overview

**ComfyUI ADN Any Web Preview** starts a lightweight, built-in HTTP and WebSocket server inside ComfyUI to broadcast outputs in real time to a second monitor, tablet, or any workstation on your local network:

* **Universal Wildcard Input (`*`)**: Automatically inspects incoming data types and adapts the rendering format in memory (RAM).
* **Compressed Media Streaming**: Encodes images, masks, and frame-by-frame videos in **WebP**, and audio streams in **MP3** (with automatic `WAV` fallback).
* **Interactive Web Viewer**: Includes a responsive, multilingual (*15 languages*) Grid and Fullscreen viewer with zoom/pan, frame-accurate video playback controls, audio player, one-click clipboard copy for text/JSON, collapsible toolbar, filename captions, and hover metadata inspection.

<br>

<p align="center">
<img src="./docs/remote%20display.jpg?raw=true" width="500" />
</p>

* *Ideal for dual-display setups or remote tablets, allowing real-time monitoring of any ComfyUI workflow output.*

---

## Media Viewer Features

### Toolbar Controls

* **Collapsible Toolbar**: Click the top-left icon [<] to hide the upper navigation bar and expand the viewer to 100% of the browser window (leaving only a floating restore button).
* **Grid / Fullscreen Mode**: Switch between a multi-item responsive gallery (**Grid**) and a focused single-item view (**Fullscreen**) with mouse-wheel zoom, click-and-drag panning, and keyboard arrow navigation (`←` / `→` / `Esc`).
* **History Retention**: Choose to keep all received items, limit the gallery to the last **50** or **20** items, or keep only the latest item (**None**).
* **Clear**: Immediately empties all items currently displayed in the viewer.
* **Item Counter and Zoom**: Displays the total number of items currently loaded in the gallery (plus active zoom percentage and filename in Fullscreen mode).
* **Multilingual Interface (15 Languages)**: Automatic browser language detection with a manual selector supporting:
  * English (`en`), Français (`fr`), Deutsch (`de`), Español (`es`), Italiano (`it`), Português (`pt`), 简体中文 (`zh`), 繁體中文 (`zh-TW`), हिन्दी (`hi`), Bahasa Indonesia (`id`), العربية (`ar`), বাংলা (`bn`), 日本語 (`ja`), 한국어 (`ko`), اردو (`ur`).
* **About / Help (`?`)**: Opens an information modal displaying viewer version, release date, credits, and project repository link.
* **Connection Status**: Real-time WebSocket indicator showing `Connected`, `Disconnected`, or `Reconnecting...` with automatic reconnection.

### Media Cards & Interactive Inspection

* **Text, JSON & ComfyUI Objects**: Displays line and character counts (`#index (TYPE • X L • Y C)`), formatted monospace text, and a one-click clipboard copy button with visual confirmation.
* **Audio (`MP3` / `WAV`)**: Displays duration, sample rate, and channel count (`#index (Xs • XHz • Xch)`) with an integrated HTML5 audio player.
* **Video (`WebP`)**: Displays resolution, frame rate, and duration (`#index (WxH • Xfps • Xs)`) with a frame-accurate control bar (Play/Pause `▶`/`⏸`, Rewind `⏮`, live frame counter `current/total`, and status LED — paused by default).
* **Images & Masks (`WebP`)**: Displays resolution dimensions (`#index (WxH)`) and optional filename captions beneath each card in Grid mode.
* **Hover Metadata Tooltip**: Hovering the mouse pointer over any card for 1 second in Grid mode displays a floating pop-up with all embedded `metadata_json` key-value pairs.

---

## Node Reference

| Node Name                 | Node ID                    | Category        | Description                                                                                                                |
|:------------------------- |:-------------------------- |:--------------- |:-------------------------------------------------------------------------------------------------------------------------- |
| **Any Web Preview (ADN)** | `ADN_Any_Web_Preview_Node` | `ADN/Media web` | Broadcasts live WebP images/videos/masks, MP3/WAV audio, and text/JSON previews over WebSocket to a standalone web viewer. |

---

## Installation

### Via ComfyUI-Manager

First, check if the nodes are available via **ComfyUI Manager**.

 If not, try the GIT URL or the manual installation steps below:

### Via ComfyUI-Manager GIT URL

1. Open **ComfyUI-Manager** from the main ComfyUI menu.
2. Click **Install via Git URL** *(shall be enabled in your Manager settings)*.
3. Paste the repository URL, install, and restart ComfyUI.

### Manual Installation

1. Navigate to your ComfyUI `custom_nodes` directory:
   ```bash
   cd ComfyUI/custom_nodes
   ```
2. Clone this repository:
   ```bash
   git clone https://github.com/adnovea/comfyui-adn-webpreview
   ```
3. Install Python dependencies (*if required*):
   ```bash
   cd comfyui-adn-webpreview
   pip install -r requirements.txt
   ```
4. Restart ComfyUI.

<br>

### Upgrade

GIT or manual installation updating is not supported. Please delete the existing folder first, then perform a fresh installation..
<br>

---

## Repository Structure

```text
+-- __init__.py            # Node mappings and WEB_DIRECTORY registration
+-- any_websocket.py       # Universal Any Web Preview node & WebSocket server
+-- README.md              # This file
+-- pyproject.toml         # Comfy Registry metadata
+-- requirements.txt       # Python package dependencies
+-- docs/                  # Screenshots and node documentation
+-- web/                   # ComfyUI frontend extension (Launch Web Viewer button)
+-- web_viewer/            # Standalone HTML/JS/CSS viewer & i18n locale files
+-- workflows/             # JSON workflow examples
```

---

## License

This project is released under the [GNU General Public License v3.0 (GPL-3.0)](LICENSE).
