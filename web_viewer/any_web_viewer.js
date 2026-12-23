/* ==============================================================================
  Module Name   : any_web_viewer.js
  Author        : ADN
  Version       : 2.1.0
  Date          : December 20 2026
  Environment   : ComfyUI (Custom Nodes)
  Dependencies  : locales/*.json

  Description :
    ComfyUI frontend extension to expose images, frame-by-frame videos, audio,
    masks, text, and structured ComfyUI objects using http://<server>:<port>
    over WebSocket, with automatic i18n localization and language selector.

  Releases:
    1.0.0     Initial release
    1.0.1     Improve interface features and internationalization
    2.0.0     Generalize to Media Viewer ADN (unified image & audio preview)
    2.1.0     Generalize to Any Web Viewer ADN (WebP video, MP3 audio, text & objects)
   ============================================================================== */


// ==============================================================================
// APPLICATION METADATA
// ==============================================================================
const VIEWER_NAME = "ADN Media Viewer";
const VIEWER_VERSION = "v2.0.0";
const VIEWER_DATE = "December 19, 2026";
const VIEWER_CREDITS = `AdNovea® - ©2005-${new Date().getFullYear()}`;
const VIEWER_WEBSITE = "https://github.com";
const VIEWER_COPYRIGHT = "Licence GPL3";


// ==============================================================================
// INTERNATIONALIZATION (i18n)
// ==============================================================================
const DEFAULT_TRANSLATIONS = {
    title: "Multi-Media Viewer (ADN)",
    grid_btn: "Grid (Batch)",
    single_btn: "Fullscreen",
    keep_history: "Keep history",
    history_all: "Keep all history",
    history_50: "Keep last 50 items",
    history_20: "Keep last 20 items",
    history_none: "None",
    clear_btn: "Clear",
    status_disconnected: "Disconnected",
    status_connected: "Connected",
    status_reconnecting: "Reconnecting...",
    counter_zero: "0 items",
    counter_one: "1 item",
    counter_many: "{count} items",
    zoom_label: "Zoom: {pct}%",
    info_btn_title: "About",
    about_description: "Real-time web media viewer (images & audio) for ComfyUI via WebSocket.",
    about_date_label: "Date",
    about_credits_label: "Credits",
    about_copyright_label: "Copyright",
    about_close_btn: "Close"
};

const SUPPORTED_LANGUAGES = [
    { code: "en", file: "en", label: "English" },
    { code: "fr", file: "fr", label: "Français" },
    { code: "de", file: "de", label: "Deutsch" },
    { code: "es", file: "es", label: "Español" },
    { code: "it", file: "it", label: "Italiano" },
    { code: "pt", file: "pt", label: "Português" },
    { code: "zh", file: "zh", label: "简体中文" },
    { code: "zh-tw", file: "zh-TW", label: "繁體中文" },
    { code: "hi", file: "hi", label: "हिन्दी" },
    { code: "id", file: "id", label: "Bahasa Indonesia" },
    { code: "ar", file: "ar", label: "العربية" },
    { code: "bn", file: "bn", label: "বাংলা" },
    { code: "ja", file: "ja", label: "日本語" },
    { code: "ko", file: "ko", label: "한국어" },
    { code: "ur", file: "ur", label: "اردو" }
];

let currentLang = "en";
let translations = { ...DEFAULT_TRANSLATIONS };
let wsConnectionState = "disconnected";

function t(key, params = {}) {
    let text = translations[key] || DEFAULT_TRANSLATIONS[key] || key;
    for (const [k, v] of Object.entries(params)) {
        text = text.replace(`{${k}}`, v);
    }
    return text;
}

function resolveSupportedLanguage(rawLang) {
    const normalized = String(rawLang || "en").trim().toLowerCase();
    const exact = SUPPORTED_LANGUAGES.find((item) => item.code === normalized);
    if (exact) {
        return exact;
    }
    const base = normalized.split("-")[0];
    const baseMatch = SUPPORTED_LANGUAGES.find((item) => item.code === base);
    return baseMatch || SUPPORTED_LANGUAGES.find((item) => item.code === "en");
}

function updateConnectionStatusUI() {
    if (!statusEl) {
        return;
    }
    if (wsConnectionState === "connected") {
        statusEl.textContent = t("status_connected");
    } else if (wsConnectionState === "reconnecting") {
        statusEl.textContent = t("status_reconnecting");
    } else {
        statusEl.textContent = t("status_disconnected");
    }
}

function updateCounterUI() {
    if (!counterEl) {
        return;
    }
    const count = mediaList.length;
    if (count === 0) {
        counterEl.textContent = t("counter_zero");
    } else if (count === 1) {
        counterEl.textContent = t("counter_one");
    } else {
        counterEl.textContent = t("counter_many", { count });
    }
}

function updateHistorySelectorUI() {
    const historySelectEl = document.getElementById("history-limit-select");
    if (!historySelectEl) {
        return;
    }
    const currentValue = historySelectEl.value || historyLimitMode;
    const options = [
        { value: "all", key: "history_all" },
        { value: "50", key: "history_50" },
        { value: "20", key: "history_20" },
        { value: "none", key: "history_none" }
    ];

    historySelectEl.innerHTML = "";
    options.forEach((opt) => {
        const optionEl = document.createElement("option");
        optionEl.value = opt.value;
        optionEl.textContent = t(opt.key);
        historySelectEl.appendChild(optionEl);
    });
    historySelectEl.value = currentValue;
}

function updateAboutModalUI() {
    const infoBtnEl = document.getElementById("info-btn");
    if (infoBtnEl) {
        infoBtnEl.title = t("info_btn_title");
        infoBtnEl.setAttribute("aria-label", t("info_btn_title"));
    }

    const modalEl = document.getElementById("about-modal");
    if (!modalEl) {
        return;
    }

    const descEl = modalEl.querySelector("[data-about='description']");
    const dateLabelEl = modalEl.querySelector("[data-about='date-label']");
    const creditsLabelEl = modalEl.querySelector("[data-about='credits-label']");
    const copyrightLabelEl = modalEl.querySelector("[data-about='copyright-label']");
    const closeBtnEl = modalEl.querySelector("[data-about='close-btn']");

    if (descEl) descEl.innerHTML = t("about_description");
    if (dateLabelEl) dateLabelEl.textContent = t("about_date_label");
    if (creditsLabelEl) creditsLabelEl.textContent = t("about_credits_label");
    if (copyrightLabelEl) copyrightLabelEl.textContent = t("about_copyright_label");
    if (closeBtnEl) closeBtnEl.textContent = t("about_close_btn");
}

function updateModeButtonUI() {
    const toggleBtn = document.getElementById("btn-toggle-mode");
    if (!toggleBtn) {
        return;
    }
    toggleBtn.textContent = currentMode === "grid" ? t("single_btn") : t("grid_btn");
}

function applyTranslationsToDOM() {
    document.documentElement.lang = currentLang;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
        const key = el.getAttribute("data-i18n");
        if (key) {
            el.textContent = t(key);
        }
    });
    updateModeButtonUI();
    updateHistorySelectorUI();
    updateAboutModalUI();
    updateConnectionStatusUI();
    updateCounterUI();
    updateToolbarInfo();
}

async function loadLanguage(rawLang) {
    const entry = resolveSupportedLanguage(rawLang);

    try {
        const response = await fetch(`/locales/${entry.file}.json`, { cache: "no-cache" });
        if (response.ok) {
            const loaded = await response.json();
            translations = { ...DEFAULT_TRANSLATIONS, ...loaded };
            currentLang = entry.code;
        } else if (entry.code !== "en") {
            const fallbackResponse = await fetch("/locales/en.json", { cache: "no-cache" });
            if (fallbackResponse.ok) {
                translations = { ...DEFAULT_TRANSLATIONS, ...(await fallbackResponse.json()) };
            } else {
                translations = { ...DEFAULT_TRANSLATIONS };
            }
            currentLang = "en";
        } else {
            translations = { ...DEFAULT_TRANSLATIONS };
            currentLang = "en";
        }
    } catch (err) {
        console.warn(`[i18n] Could not load locale '${entry.file}', using built-in English fallback.`, err);
        translations = { ...DEFAULT_TRANSLATIONS };
        currentLang = "en";
    }

    const selectEl = document.getElementById("lang-select");
    if (selectEl && selectEl.value !== currentLang) {
        selectEl.value = currentLang;
    }

    applyTranslationsToDOM();
}

function initHistorySelector() {
    let historySelectEl = document.getElementById("history-limit-select");
    if (!historySelectEl) {
        historySelectEl = document.createElement("select");
        historySelectEl.id = "history-limit-select";
        historySelectEl.setAttribute("aria-label", "History limit");
        historySelectEl.style.backgroundColor = "#2a2a2a";
        historySelectEl.style.color = "#e0e0e0";
        historySelectEl.style.border = "1px solid #444";
        historySelectEl.style.borderRadius = "4px";
        historySelectEl.style.padding = "3px 6px";
        historySelectEl.style.fontSize = "12px";
        historySelectEl.style.cursor = "pointer";

        if (keepHistoryEl) {
            const parentLabel = keepHistoryEl.closest("label");
            if (parentLabel && parentLabel.parentElement) {
                parentLabel.parentElement.replaceChild(historySelectEl, parentLabel);
            } else if (keepHistoryEl.parentElement) {
                keepHistoryEl.parentElement.replaceChild(historySelectEl, keepHistoryEl);
            }
        } else {
            const clearBtn = document.getElementById("btn-clear");
            if (clearBtn && clearBtn.parentElement) {
                clearBtn.parentElement.insertBefore(historySelectEl, clearBtn);
            }
        }
    }

    historySelectEl.value = historyLimitMode;
    updateHistorySelectorUI();

    historySelectEl.addEventListener("change", (event) => {
        historyLimitMode = event.target.value;
        enforceHistoryLimit();
    });
}

function initAboutPopup() {
    if (!document.getElementById("info-btn") && statusEl && statusEl.parentElement) {
        const infoBtn = document.createElement("button");
        infoBtn.id = "info-btn";
        infoBtn.type = "button";
        infoBtn.textContent = "?";
        infoBtn.style.width = "20px";
        infoBtn.style.height = "20px";
        infoBtn.style.borderRadius = "50%";
        infoBtn.style.border = "1px solid #888";
        infoBtn.style.backgroundColor = "#2a2a2a";
        infoBtn.style.color = "#e0e0e0";
        infoBtn.style.fontSize = "12px";
        infoBtn.style.fontWeight = "bold";
        infoBtn.style.lineHeight = "18px";
        infoBtn.style.textAlign = "center";
        infoBtn.style.padding = "0";
        infoBtn.style.marginRight = "8px";
        infoBtn.style.cursor = "pointer";

        infoBtn.addEventListener("click", () => toggleAboutModal(true));
        statusEl.parentElement.insertBefore(infoBtn, statusEl);
    }

    if (!document.getElementById("about-modal")) {
        const overlay = document.createElement("div");
        overlay.id = "about-modal";
        overlay.style.display = "none";
        overlay.style.position = "fixed";
        overlay.style.inset = "0";
        overlay.style.backgroundColor = "rgba(0, 0, 0, 0.65)";
        overlay.style.zIndex = "9999";
        overlay.style.alignItems = "center";
        overlay.style.justifyContent = "center";

        overlay.innerHTML = `
            <div style="background:#1e1e1e;color:#e0e0e0;border:1px solid #444;border-radius:8px;padding:20px 24px;max-width:400px;width:90%;box-shadow:0 8px 24px rgba(0,0,0,0.5);font-family:sans-serif;font-size:13px;line-height:1.5;">
                <div style="font-size:16px;margin-bottom:8px;">
                    <strong style="color:#4da6ff;">${escapeHtml(VIEWER_NAME)}</strong> <span style="color:#aaa;font-size:13px;"> &nbsp; ${escapeHtml(VIEWER_VERSION)}</span>
                </div>
                <p data-about="description" style="margin:0 0 12px 0;color:#ccc;"></p>
                <div style="border-top:1px solid #333;padding-top:10px;margin-bottom:14px;font-size:12px;color:#bbb;">
                    <div><strong data-about="credits-label"></strong> : ${escapeHtml(VIEWER_CREDITS)}</div>
                    <div><strong data-about="date-label"></strong> : ${escapeHtml(VIEWER_DATE)}</div>
                    <div><strong data-about="copyright-label"></strong> : ${escapeHtml(VIEWER_COPYRIGHT)}</div>
                    <div><strong data-about="copyright-site"></strong> &#127760; : <a href="${escapeHtml(VIEWER_WEBSITE)}" target="_blank" rel="noopener noreferrer" style="color:#4da6ff;text-decoration:underline;">${escapeHtml(VIEWER_WEBSITE)}</a></div>
                </div>
                <div style="text-align:right;">
                    <button type="button" data-about="close-btn" style="background:#333;color:#fff;border:1px solid #555;border-radius:4px;padding:5px 14px;cursor:pointer;font-size:12px;"></button>
                </div>
            </div>
        `;

        overlay.addEventListener("click", (event) => {
            if (event.target === overlay) {
                toggleAboutModal(false);
            }
        });

        const closeBtn = overlay.querySelector("[data-about='close-btn']");
        if (closeBtn) {
            closeBtn.addEventListener("click", () => toggleAboutModal(false));
        }

        document.body.appendChild(overlay);
    }

    updateAboutModalUI();
}

function toggleAboutModal(show) {
    const modalEl = document.getElementById("about-modal");
    if (!modalEl) {
        return;
    }
    modalEl.style.display = show ? "flex" : "none";
}

function initLanguageSelector() {
    let selectEl = document.getElementById("lang-select");

    if (!selectEl) {
        selectEl = document.createElement("select");
        selectEl.id = "lang-select";
        selectEl.setAttribute("aria-label", "Language");
        selectEl.style.backgroundColor = "#2a2a2a";
        selectEl.style.color = "#e0e0e0";
        selectEl.style.border = "1px solid #444";
        selectEl.style.borderRadius = "4px";
        selectEl.style.padding = "3px 6px";
        selectEl.style.fontSize = "12px";
        selectEl.style.cursor = "pointer";
        selectEl.style.marginLeft = "8px";
        selectEl.style.marginRight = "8px";

        const toolbarEl = document.querySelector(".toolbar, #toolbar, header") || (statusEl ? statusEl.parentElement : null);
        const anchorEl = document.getElementById("info-btn") || statusEl;
        if (toolbarEl) {
            if (anchorEl && anchorEl.parentElement === toolbarEl) {
                toolbarEl.insertBefore(selectEl, anchorEl);
            } else {
                toolbarEl.appendChild(selectEl);
            }
        }
    }

    selectEl.innerHTML = "";
    SUPPORTED_LANGUAGES.forEach((lang) => {
        const option = document.createElement("option");
        option.value = lang.code;
        option.textContent = lang.label;
        selectEl.appendChild(option);
    });

    selectEl.value = currentLang;
    selectEl.addEventListener("change", async (event) => {
        await loadLanguage(event.target.value);
    });
}

async function initI18n() {
    const urlParams = new URLSearchParams(window.location.search);
    const forcedLang = urlParams.get("lang");
    const browserLang = navigator.language || navigator.userLanguage || "en";
    const initialLang = forcedLang || browserLang;

    initHistorySelector();
    initAboutPopup();
    await loadLanguage(initialLang);
    initLanguageSelector();
}

// ==============================================================================
// APPLICATION STATE
// ==============================================================================
let mediaList = [];
let currentIndex = 0;
let currentMode = "grid";
let historyLimitMode = "20";
const TOOLBAR_HEIGHT = 42;

let hoverTimer = null;
const HOVER_DELAY_MS = 1000;
const tooltipEl = document.getElementById("metadata-tooltip");

let viewState = {
    scale: 1,
    minScale: 1,
    maxScale: 1,
    panX: 0,
    panY: 0,
    imgW: 0,
    imgH: 0,
    isSmallImage: false,
    isDragging: false,
    hasMoved: false,
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0
};

const viewerEl = document.getElementById("viewer");
const statusEl = document.getElementById("status");
const counterEl = document.getElementById("counter");
const zoomInfoEl = document.getElementById("zoom-info");
const filenameInfoEl = document.getElementById("filename-info");
const keepHistoryEl = document.getElementById("keep-history");
const toolbarEl = document.getElementById("toolbar");
const toggleToolbarBtn = document.getElementById("toggle-toolbar-btn");


function enforceHistoryLimit() {
    if (historyLimitMode === "all") {
        return;
    }
    const maxItems = historyLimitMode === "none" ? 1 : parseInt(historyLimitMode, 10);
    if (!Number.isNaN(maxItems) && mediaList.length > maxItems) {
        mediaList = mediaList.slice(0, maxItems);
        if (currentIndex >= mediaList.length) {
            currentIndex = 0;
        }
        renderGallery();
    }
}

function getViewportSize() {
    const w = viewerEl.clientWidth > 0 ? viewerEl.clientWidth : window.innerWidth;
    const h = viewerEl.clientHeight > 0 ? viewerEl.clientHeight : Math.max(100, window.innerHeight - TOOLBAR_HEIGHT);
    return { w, h };
}

function getCurrentFullscreenTarget() {
    if (currentMode !== "single" || mediaList.length === 0) {
        return null;
    }
    const currentItem = viewerEl.querySelector(".item.current");
    if (!currentItem) {
        return null;
    }
    const img = currentItem.querySelector("img");
    const meta = mediaList[currentIndex];
    return img && meta ? { img, meta } : null;
}

function updateToolbarInfo() {
    if (!zoomInfoEl || !filenameInfoEl) {
        return;
    }
    if (currentMode !== "single" || mediaList.length === 0) {
        zoomInfoEl.style.display = "none";
        filenameInfoEl.style.display = "none";
        return;
    }

    const currentMeta = mediaList[currentIndex];
    const isAudio = currentMeta && (currentMeta.mediaType === "audio" || currentMeta.type === "audio");

    if (isAudio) {
        zoomInfoEl.style.display = "none";
    } else {
        const pct = Math.round(viewState.scale * 100);
        zoomInfoEl.textContent = t("zoom_label", { pct });
        zoomInfoEl.style.display = "inline";
    }

    const rawName = currentMeta && currentMeta.filename ? currentMeta.filename : "";
    const fname = rawName !== "None" ? rawName : "";
    if (fname) {
        filenameInfoEl.textContent = fname;
        filenameInfoEl.style.display = "inline";
    } else {
        filenameInfoEl.textContent = "";
        filenameInfoEl.style.display = "none";
    }
}

function clampPan() {
    const vp = getViewportSize();
    const scaledW = viewState.imgW * viewState.scale;
    const scaledH = viewState.imgH * viewState.scale;

    const maxPanX = Math.max(0, (scaledW - vp.w) / 2);
    const maxPanY = Math.max(0, (scaledH - vp.h) / 2);

    viewState.panX = Math.min(maxPanX, Math.max(-maxPanX, viewState.panX));
    viewState.panY = Math.min(maxPanY, Math.max(-maxPanY, viewState.panY));
}

function applyTransform() {
    const target = getCurrentFullscreenTarget();
    if (!target) {
        return;
    }
    clampPan();
    target.img.style.transform = `translate(${viewState.panX}px, ${viewState.panY}px) scale(${viewState.scale})`;
    updateToolbarInfo();
}

function resetFullscreenTransform() {
    const target = getCurrentFullscreenTarget();
    if (!target) {
        updateToolbarInfo();
        return;
    }
    // Keep audio cover art managed by CSS layout without inline image transform
    if (target.meta && (target.meta.mediaType === "audio" || target.meta.type === "audio")) {
        target.img.style.transform = "";
        updateToolbarInfo();
        return;
    }

    const vp = getViewportSize();
    const imgW = target.meta.w || target.img.naturalWidth || 1;
    const imgH = target.meta.h || target.img.naturalHeight || 1;

    viewState.imgW = imgW;
    viewState.imgH = imgH;
    viewState.panX = 0;
    viewState.panY = 0;

    if (imgW <= vp.w && imgH <= vp.h) {
        viewState.isSmallImage = true;
        viewState.scale = 1;
        viewState.minScale = 1;
        viewState.maxScale = 1;
        target.img.classList.add("small-image");
    } else {
        viewState.isSmallImage = false;
        const fitScale = Math.min(vp.w / imgW, vp.h / imgH);
        viewState.scale = fitScale;
        viewState.minScale = fitScale;
        viewState.maxScale = Math.max(fitScale, 4);
        target.img.classList.remove("small-image");
    }

    applyTransform();
}

function setDisplayMode(mode) {
    hideMetadataTooltip();
    currentMode = mode;
    viewerEl.className = mode;
    updateModeButtonUI();
    renderGallery();
}

function stepMedia(direction) {
    if (mediaList.length === 0) {
        return;
    }
    currentIndex = (currentIndex + direction + mediaList.length) % mediaList.length;
    renderGallery();
}

function clearGallery() {
    mediaList = [];
    currentIndex = 0;
    renderGallery();
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function hideMetadataTooltip() {
    if (hoverTimer !== null) {
        clearTimeout(hoverTimer);
        hoverTimer = null;
    }
    const tip = tooltipEl || document.getElementById("metadata-tooltip");
    if (tip) {
        tip.style.display = "none";
        tip.innerHTML = "";
    }
}

function positionMetadataTooltip(tip, clientX, clientY) {
    const offset = 14;
    const rect = tip.getBoundingClientRect();
    let left = clientX + offset;
    let top = clientY + offset;

    if (left + rect.width > window.innerWidth - 8) {
        left = Math.max(8, clientX - rect.width - offset);
    }
    if (top + rect.height > window.innerHeight - 8) {
        top = Math.max(8, window.innerHeight - rect.height - 8);
    }

    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
}

function showMetadataTooltip(metadata, clientX, clientY) {
    const tip = tooltipEl || document.getElementById("metadata-tooltip");
    if (!tip || !metadata || typeof metadata !== "object") {
        return;
    }
    const entries = Object.entries(metadata).filter(
        ([k, v]) => k && v !== null && v !== undefined && String(v).trim() !== ""
    );
    if (entries.length === 0) {
        return;
    }

    tip.innerHTML = entries
        .map(([key, val]) => {
            // Display 'thumbnail' Data URI as an image preview fitted to tooltip width
            if (key === "thumbnail" && typeof val === "string" && val.startsWith("data:image/")) {
                return `<div class="meta-row"><span class="meta-key">${escapeHtml(key)} :</span><img class="meta-thumbnail" src="${escapeHtml(val)}" alt="thumbnail" /></div>`;
            }

            const displayVal = (typeof val === "object" && val !== null) ? JSON.stringify(val) : String(val);
            return `<div class="meta-row"><span class="meta-key">${escapeHtml(key)} :</span> ${escapeHtml(displayVal)}</div>`;
        })
        .join("");

    tip.style.display = "block";
    positionMetadataTooltip(tip, clientX, clientY);

    // Reposition tooltip once the thumbnail image finishes decoding
    const thumbImg = tip.querySelector(".meta-thumbnail");
    if (thumbImg && !thumbImg.complete) {
        thumbImg.addEventListener("load", () => {
            if (tip.style.display === "block") {
                positionMetadataTooltip(tip, clientX, clientY);
            }
        }, { once: true });
    }
}

function bindHoverMetadata(element, metadata) {
    element.addEventListener("mouseenter", (event) => {

        if (currentMode !== "grid" || event.target.tagName === "AUDIO") {
            return;
        }
        if (!metadata || Object.keys(metadata).length === 0) {
            return;
        }
        const enterX = event.clientX;
        const enterY = event.clientY;
        hideMetadataTooltip();
        hoverTimer = setTimeout(() => {
            showMetadataTooltip(metadata, enterX, enterY);
        }, HOVER_DELAY_MS);
    });

    element.addEventListener("mouseleave", () => {
        hideMetadataTooltip();
    });

    element.addEventListener("mousedown", () => {
        hideMetadataTooltip();
    });
}

let activeWebpPlayers = [];

/**
 * Decodes an animated WebP base64 stream into individual frames using ImageDecoder
 * and renders them onto a <canvas> with frame-accurate pause, resume, and rewind.
 */
async function attachAnimatedWebpPlayer(mediaObj, canvasEl, onFrameStep) {
    const binaryStr = atob(mediaObj.b64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
    }

    const decoder = new ImageDecoder({ data: bytes.buffer, type: "image/webp" });
    await decoder.tracks.ready;

    const frameCount = decoder.tracks.selectedTrack.frameCount;
    const frames = [];
    for (let i = 0; i < frameCount; i++) {
        const result = await decoder.decode({ frameIndex: i });
        const durationMs = result.image.duration
            ? Math.max(10, Math.round(result.image.duration / 1000))
            : Math.max(10, Math.round(1000 / (mediaObj.fps || 24)));
        frames.push({ bitmap: result.image, durationMs });
    }

    canvasEl.width = mediaObj.w;
    canvasEl.height = mediaObj.h;
    const ctx = canvasEl.getContext("2d");

    if (typeof mediaObj.frameIndex !== "number") {
        mediaObj.frameIndex = 0;
    }

    let timerId = null;
    let isDestroyed = false;

    const drawCurrentFrame = () => {
        if (isDestroyed || !frames.length) return;
        const frame = frames[mediaObj.frameIndex % frames.length];
        ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
        ctx.drawImage(frame.bitmap, 0, 0);
        if (onFrameStep) {
            onFrameStep(mediaObj.frameIndex + 1, frames.length);
        }
    };

    const scheduleNextFrame = () => {
        clearTimeout(timerId);
        if (isDestroyed || mediaObj.isPaused || frames.length <= 1) return;

        const currentFrame = frames[mediaObj.frameIndex % frames.length];
        timerId = setTimeout(() => {
            if (isDestroyed || mediaObj.isPaused) return;
            mediaObj.frameIndex = (mediaObj.frameIndex + 1) % frames.length;
            drawCurrentFrame();
            scheduleNextFrame();
        }, currentFrame.durationMs);
    };

    drawCurrentFrame();
    if (!mediaObj.isPaused) {
        scheduleNextFrame();
    }

    const controller = {
        togglePlayPause() {
            mediaObj.isPaused = !mediaObj.isPaused;
            if (mediaObj.isPaused) {
                clearTimeout(timerId);
            } else {
                scheduleNextFrame();
            }
        },
        rewind() {
            clearTimeout(timerId);
            mediaObj.frameIndex = 0;
            drawCurrentFrame();
            if (!mediaObj.isPaused) {
                scheduleNextFrame();
            }
        },
        destroy() {
            isDestroyed = true;
            clearTimeout(timerId);
            frames.forEach((f) => f.bitmap.close());
            decoder.close();
        }
    };

    activeWebpPlayers.push(controller);
    return controller;
}


let activeVideoTimers = [];
let activeVideoAudios = [];

function formatMediaTime(seconds) {
    const safeSec = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
    const mins = Math.floor(safeSec / 60);
    const secs = Math.floor(safeSec % 60);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function base64ToBlobUrl(b64Data, mimeType) {
    const byteChars = atob(b64Data);
    const byteNumbers = new Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i++) {
        byteNumbers[i] = byteChars.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: mimeType });
    return URL.createObjectURL(blob);
}

function renderGallery() {
    hideMetadataTooltip();

    // Preserve playback position and play/pause state for standalone audio items before re-rendering
    const existingItems = viewerEl.querySelectorAll(".item");
    existingItems.forEach((itemEl, idx) => {
        const audioEl = itemEl.querySelector("audio");
        const mediaObj = mediaList[idx];
        if (audioEl && mediaObj && (mediaObj.mediaType === "audio" || mediaObj.type === "audio")) {
            mediaObj.savedTime = audioEl.currentTime || 0;
            mediaObj.wasPlaying = !audioEl.paused;
            mediaObj.savedVolume = audioEl.volume;
            mediaObj.savedMuted = audioEl.muted;
        }
    });

    activeVideoTimers.forEach((id) => clearInterval(id));
    activeVideoTimers = [];

    activeVideoAudios.forEach((entry) => {
        try {
            entry.audio.pause();
            entry.audio.src = "";
            if (entry.blobUrl) {
                URL.revokeObjectURL(entry.blobUrl);
            }
        } catch (_) {}
    });
    activeVideoAudios = [];

    const navButtons = Array.from(viewerEl.querySelectorAll(".nav-btn"));
    viewerEl.innerHTML = "";
    navButtons.forEach((btn) => viewerEl.appendChild(btn));

    updateCounterUI();

    mediaList.forEach((mediaObj, index) => {
        const card = document.createElement("div");
        card.className = "item" + (index === currentIndex ? " current" : "");

        const badge = document.createElement("span");
        badge.className = "badge";

        const isAudio = mediaObj.mediaType === "audio" || mediaObj.type === "audio";
        const isVideo = mediaObj.mediaType === "video" || mediaObj.type === "video";
        const isText = mediaObj.mediaType === "text" || mediaObj.type === "text";

        // TEXT CARD
        if (isText) {
            badge.textContent = `#${index + 1} (${mediaObj.data_type || "TEXT"} \u2022 ${mediaObj.lines} L \u2022 ${mediaObj.chars} C)`;
            card.appendChild(badge);

            const textStr = mediaObj.content || "";
            if (textStr.trim().length > 0) {
                const copyIconSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;
                const checkIconSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4caf50" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;

                const copyBtn = document.createElement("button");
                copyBtn.type = "button";
                copyBtn.className = "text-copy-btn";
                copyBtn.innerHTML = copyIconSvg;
                copyBtn.addEventListener("click", async (event) => {
                    event.stopPropagation();
                    let copied = false;

                    if (navigator.clipboard && window.isSecureContext) {
                        try {
                            await navigator.clipboard.writeText(textStr);
                            copied = true;
                        } catch (_) {
                            copied = false;
                        }
                    }

                    if (!copied) {
                        const tempArea = document.createElement("textarea");
                        tempArea.value = textStr;
                        tempArea.style.position = "fixed";
                        tempArea.style.left = "-9999px";
                        tempArea.style.top = "0";
                        document.body.appendChild(tempArea);
                        tempArea.focus();
                        tempArea.select();
                        try {
                            copied = document.execCommand("copy");
                        } catch (_) {
                            copied = false;
                        }
                        document.body.removeChild(tempArea);
                    }

                    if (copied) {
                        copyBtn.innerHTML = checkIconSvg;
                        setTimeout(() => { copyBtn.innerHTML = copyIconSvg; }, 1200);
                    }
                });
                card.appendChild(copyBtn);
            }

            const body = document.createElement("div");
            body.className = "text-card-body";

            const pre = document.createElement("pre");
            pre.className = "text-card-content";
            pre.textContent = textStr;

            body.addEventListener("click", (event) => {
                if (window.getSelection && window.getSelection().toString().length > 0) {
                    return;
                }
                if (currentMode === "grid") {
                    currentIndex = index;
                    setDisplayMode("single");
                } else {
                    setDisplayMode("grid");
                }
            });

            body.appendChild(pre);
            card.appendChild(body);
        }
            
        else if (isAudio) {
            badge.textContent = `#${index + 1} (${mediaObj.duration}s � ${mediaObj.sample_rate}Hz � ${mediaObj.channels}ch)`;

            const body = document.createElement("div");
            body.className = "audio-card-body";

            const thumbUri = (mediaObj.metadata && typeof mediaObj.metadata.thumbnail === "string" && mediaObj.metadata.thumbnail.startsWith("data:image/"))
                ? mediaObj.metadata.thumbnail
                : null;

            // Create the <audio> element once and reuse it across grid/single view switches
            if (!mediaObj.audioElement) {
                const audioEl = document.createElement("audio");
                audioEl.controls = true;
                audioEl.preload = "metadata";
                audioEl.src = `data:${mediaObj.mime || "audio/mpeg"};base64,${mediaObj.b64}`;
                mediaObj.audioElement = audioEl;
            }
            const audioEl = mediaObj.audioElement;

            body.addEventListener("click", (event) => {
                if (event.target === audioEl) {
                    return;
                }
                if (currentMode === "grid") {
                    currentIndex = index;
                    setDisplayMode("single");
                } else {
                    setDisplayMode("grid");
                }
            });

            if (thumbUri) {
                // Display thumbnail cover art above the audio player bar
                body.classList.add("has-thumbnail");
                const coverImg = document.createElement("img");
                coverImg.className = "audio-cover-art";
                coverImg.src = thumbUri;
                coverImg.alt = mediaObj.filename || "Cover art";
                coverImg.draggable = false;
                coverImg.addEventListener("dragstart", (event) => {
                    event.preventDefault();
                });
                body.appendChild(coverImg);
            } else {
                const icon = document.createElement("div");
                icon.className = "audio-icon";
                icon.innerHTML = "&#127925;";
                body.appendChild(icon);
            }

            body.appendChild(audioEl);
            card.appendChild(badge);
            card.appendChild(body);
        }
            

        // VIDEO CARD
        else if (isVideo) {
            const frames = Array.isArray(mediaObj.frames_b64) && mediaObj.frames_b64.length > 0
                ? mediaObj.frames_b64
                : (mediaObj.b64 ? [mediaObj.b64] : []);

            if (mediaObj.isPaused === undefined) {
                mediaObj.isPaused = true;
            }
            if (typeof mediaObj.frameIndex !== "number" || mediaObj.frameIndex >= frames.length) {
                mediaObj.frameIndex = 0;
            }
            if (typeof mediaObj.volume !== "number") {
                mediaObj.volume = 1.0;
            }
            if (typeof mediaObj.isMuted !== "boolean") {
                mediaObj.isMuted = false;
            }

            const fps = mediaObj.fps || 24;
            const totalDuration = typeof mediaObj.duration === "number"
                ? mediaObj.duration
                : (frames.length / fps);
            const mime = mediaObj.mime || "image/webp";
            badge.textContent = `#${index + 1} (${mediaObj.w}x${mediaObj.h} � ${fps}fps � ${totalDuration}s)`;

            const img = document.createElement("img");
            img.src = frames.length > 0 ? `data:${mime};base64,${frames[mediaObj.frameIndex]}` : "";
            img.draggable = false;

            img.addEventListener("dragstart", (event) => {
                event.preventDefault();
            });

            img.addEventListener("click", (event) => {
                if (event.button !== 0) {
                    return;
                }
                if (currentMode === "grid") {
                    currentIndex = index;
                    setDisplayMode("single");
                } else if (!viewState.hasMoved) {
                    setDisplayMode("grid");
                }
                viewState.hasMoved = false;
            });

            card.appendChild(badge);
            card.appendChild(img);

            // Embedded audio track via Blob URL for cross-browser compatibility (Firefox/Chrome/Edge)
            const hasAudio = Boolean(mediaObj.audio && mediaObj.audio.b64);
            let videoAudioEl = null;
            if (hasAudio) {
                const audioMime = mediaObj.audio.mime || "audio/mpeg";
                const blobUrl = base64ToBlobUrl(mediaObj.audio.b64, audioMime);
                videoAudioEl = new Audio();
                videoAudioEl.preload = "auto";
                videoAudioEl.src = blobUrl;
                videoAudioEl.volume = mediaObj.volume;
                videoAudioEl.muted = mediaObj.isMuted;
                videoAudioEl.load();
                activeVideoAudios.push({ audio: videoAudioEl, blobUrl });
            }

            const controlsBar = document.createElement("div");
            controlsBar.className = "webp-controls";
            controlsBar.addEventListener("click", (event) => event.stopPropagation());
            controlsBar.addEventListener("mousedown", (event) => event.stopPropagation());

            const playSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`;
            const pauseSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`;
            const volOnSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`;
            const volMuteSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;

            const playPauseBtn = document.createElement("button");
            playPauseBtn.type = "button";
            playPauseBtn.className = "webp-btn";
            playPauseBtn.style.display = "inline-flex";
            playPauseBtn.style.alignItems = "center";
            playPauseBtn.style.justifyContent = "center";

            const seekSlider = document.createElement("input");
            seekSlider.type = "range";
            seekSlider.className = "webp-seek";
            seekSlider.min = "0";
            seekSlider.max = String(Math.max(0, frames.length - 1));
            seekSlider.step = "1";
            seekSlider.value = String(mediaObj.frameIndex);

            const timeSpan = document.createElement("span");
            timeSpan.className = "webp-time";

            const metaSpan = document.createElement("span");
            metaSpan.className = "webp-meta";
            metaSpan.textContent = `${fps} fps � ${totalDuration}s`;

            const volGroup = document.createElement("div");
            volGroup.className = "webp-vol-group";

            const muteBtn = document.createElement("button");
            muteBtn.type = "button";
            muteBtn.className = "webp-btn";
            muteBtn.style.display = "inline-flex";
            muteBtn.style.alignItems = "center";
            muteBtn.style.justifyContent = "center";
            muteBtn.disabled = !hasAudio;

            const volSlider = document.createElement("input");
            volSlider.type = "range";
            volSlider.className = "webp-vol";
            volSlider.min = "0";
            volSlider.max = "1";
            volSlider.step = "0.05";
            volSlider.value = String(mediaObj.volume);
            volSlider.disabled = !hasAudio;

            const syncAudioPosition = () => {
                if (!videoAudioEl) return;
                const targetTime = mediaObj.frameIndex / fps;
                try {
                    if (Number.isFinite(videoAudioEl.duration) && videoAudioEl.duration > 0) {
                        videoAudioEl.currentTime = Math.min(targetTime, videoAudioEl.duration);
                    } else {
                        videoAudioEl.currentTime = targetTime;
                    }
                } catch (_) {}
            };

            const refreshBarUI = () => {
                playPauseBtn.innerHTML = mediaObj.isPaused ? playSvg : pauseSvg;
                seekSlider.value = String(mediaObj.frameIndex);
                const elapsedSec = frames.length > 0 ? (mediaObj.frameIndex / fps) : 0;
                timeSpan.textContent = `${formatMediaTime(elapsedSec)} / ${formatMediaTime(totalDuration)}`;

                if (!hasAudio || mediaObj.isMuted || mediaObj.volume === 0) {
                    muteBtn.innerHTML = volMuteSvg;
                } else {
                    muteBtn.innerHTML = volOnSvg;
                }
            };

            let intervalId = null;
            const intervalMs = Math.max(10, Math.round(1000 / fps));

            const pausePlayback = () => {
                mediaObj.isPaused = true;
                clearInterval(intervalId);
                if (videoAudioEl && !videoAudioEl.paused) {
                    videoAudioEl.pause();
                }
                refreshBarUI();
            };

            const startPlayback = () => {
                clearInterval(intervalId);
                if (frames.length <= 1) return;
                mediaObj.isPaused = false;

                if (videoAudioEl) {
                    syncAudioPosition();
                    const playPromise = videoAudioEl.play();
                    if (playPromise !== undefined) {
                        playPromise.catch((err) => {
                            console.warn("[ADN Web Viewer] Audio playback warning:", err);
                        });
                    }
                }

                intervalId = setInterval(() => {
                    if (mediaObj.isPaused) return;
                    const nextIndex = mediaObj.frameIndex + 1;
                    if (nextIndex >= frames.length) {
                        mediaObj.frameIndex = 0;
                        if (videoAudioEl) {
                            videoAudioEl.currentTime = 0;
                            videoAudioEl.play().catch(() => {});
                        }
                    } else {
                        mediaObj.frameIndex = nextIndex;
                    }
                    img.src = `data:${mime};base64,${frames[mediaObj.frameIndex]}`;
                    refreshBarUI();
                }, intervalMs);
                activeVideoTimers.push(intervalId);
                refreshBarUI();
            };

            playPauseBtn.addEventListener("click", () => {
                if (mediaObj.isPaused) {
                    startPlayback();
                } else {
                    pausePlayback();
                }
            });

            seekSlider.addEventListener("input", () => {
                if (!mediaObj.isPaused) {
                    pausePlayback();
                }
                mediaObj.frameIndex = parseInt(seekSlider.value, 10) || 0;
                if (frames.length > 0) {
                    img.src = `data:${mime};base64,${frames[mediaObj.frameIndex]}`;
                }
                syncAudioPosition();
                refreshBarUI();
            });

            muteBtn.addEventListener("click", () => {
                if (!videoAudioEl) return;
                mediaObj.isMuted = !mediaObj.isMuted;
                videoAudioEl.muted = mediaObj.isMuted;
                refreshBarUI();
            });

            volSlider.addEventListener("input", () => {
                if (!videoAudioEl) return;
                mediaObj.volume = parseFloat(volSlider.value);
                videoAudioEl.volume = mediaObj.volume;
                if (mediaObj.volume > 0 && mediaObj.isMuted) {
                    mediaObj.isMuted = false;
                    videoAudioEl.muted = false;
                }
                refreshBarUI();
            });

            if (mediaObj.isPaused === false) {
                startPlayback();
            } else {
                refreshBarUI();
            }

            volGroup.appendChild(muteBtn);
            volGroup.appendChild(volSlider);

            controlsBar.appendChild(playPauseBtn);
            controlsBar.appendChild(seekSlider);
            controlsBar.appendChild(timeSpan);
            controlsBar.appendChild(metaSpan);
            controlsBar.appendChild(volGroup);
            card.appendChild(controlsBar);
        }

        // IMAGE CARD
        else {
            const mime = mediaObj.mime || "image/webp";
            badge.textContent = `#${index + 1} (${mediaObj.w}x${mediaObj.h})`;

            const img = document.createElement("img");
            img.src = `data:${mime};base64,${mediaObj.b64}`;
            img.draggable = false;

            img.addEventListener("dragstart", (event) => {
                event.preventDefault();
            });

            img.addEventListener("click", (event) => {
                if (event.button !== 0) {
                    return;
                }
                if (currentMode === "grid") {
                    currentIndex = index;
                    setDisplayMode("single");
                } else if (!viewState.hasMoved) {
                    setDisplayMode("grid");
                }
                viewState.hasMoved = false;
            });

            card.appendChild(badge);
            card.appendChild(img);
        }

        const rawName = mediaObj && mediaObj.filename ? mediaObj.filename : "";
        const fname = rawName !== "None" ? rawName : "";
        if (currentMode === "grid" && fname) {
            const caption = document.createElement("div");
            caption.className = "filename-caption";
            caption.textContent = fname;
            caption.title = fname;
            card.appendChild(caption);
        }

        bindHoverMetadata(card, mediaObj.metadata);
        viewerEl.appendChild(card);
    });

    if (currentMode === "single") {
        requestAnimationFrame(() => resetFullscreenTransform());
    } else {
        updateToolbarInfo();
    }
}

function connectWebSocket() {
    const ws = new WebSocket(`ws://${location.host}/ws`);

    ws.onopen = () => {
        wsConnectionState = "connected";
        statusEl.className = "connected";
        updateConnectionStatusUI();
    };

    ws.onclose = () => {
        wsConnectionState = "reconnecting";
        statusEl.className = "";
        updateConnectionStatusUI();
        setTimeout(connectWebSocket, 1500);
    };

    ws.onmessage = (event) => {
        const payload = JSON.parse(event.data);
        const incoming = [
            ...(Array.isArray(payload.images) ? payload.images.map((item) => ({ ...item, mediaType: "image" })) : []),
            ...(Array.isArray(payload.audios) ? payload.audios.map((item) => ({ ...item, mediaType: "audio" })) : []),
            ...(Array.isArray(payload.videos) ? payload.videos.map((item) => ({ ...item, mediaType: "video", isPaused: true, frameIndex: 0 })) : []),
            ...(Array.isArray(payload.texts) ? payload.texts.map((item) => ({ ...item, mediaType: "text" })) : [])
        ];
        if (incoming.length === 0) {
            return;
        }

        if (historyLimitMode === "none") {
            mediaList = incoming;
        } else if (historyLimitMode === "all") {
            mediaList = incoming.concat(mediaList);
        } else {
            const maxItems = parseInt(historyLimitMode, 10);
            mediaList = incoming.concat(mediaList).slice(0, maxItems);
        }

        currentIndex = 0;
        renderGallery();
    };
}

function initEventListeners() {

    if (toggleToolbarBtn && toolbarEl) {
        toggleToolbarBtn.addEventListener("click", () => {
            const isCollapsed = document.body.classList.toggle("toolbar-collapsed");

            if (isCollapsed) {
                document.body.appendChild(toggleToolbarBtn);
            } else {
                toolbarEl.insertBefore(toggleToolbarBtn, toolbarEl.firstChild);
            }

            if (currentMode === "single") {
                requestAnimationFrame(() => resetFullscreenTransform());
            }
        });
    }
    
    document.getElementById("btn-toggle-mode").addEventListener("click", () => {
        setDisplayMode(currentMode === "grid" ? "single" : "grid");
    });
    document.getElementById("btn-clear").addEventListener("click", clearGallery);
    document.getElementById("prev-btn").addEventListener("click", () => stepMedia(-1));
    document.getElementById("next-btn").addEventListener("click", () => stepMedia(1));

    viewerEl.addEventListener("mousedown", (event) => {
        if (currentMode !== "single" || event.button !== 0) {
            return;
        }
        if (event.target.closest(".nav-btn") || event.target.closest(".webp-controls")) {
            return;
        }
        const target = getCurrentFullscreenTarget();
        if (!target || (target.meta && (target.meta.mediaType === "audio" || target.meta.type === "audio"))) {
            return;
        }
        event.preventDefault();
        viewState.hasMoved = false;

        if (!viewState.isSmallImage) {
            viewState.isDragging = true;
            viewState.startX = event.clientX;
            viewState.startY = event.clientY;
            viewState.origPanX = viewState.panX;
            viewState.origPanY = viewState.panY;
            target.img.classList.add("dragging");
        }
    }, true);

    document.addEventListener("wheel", (event) => {
        if (currentMode !== "single" || !viewerEl.contains(event.target)) {
            return;
        }
        const target = getCurrentFullscreenTarget();
        if (viewState.isSmallImage || mediaList.length === 0 || !target || (target.meta && (target.meta.mediaType === "audio" || target.meta.type === "audio"))) {
            return;
        }
        event.preventDefault();

        const oldScale = viewState.scale;
        const zoomFactor = 1.15;
        const rawNextScale = event.deltaY < 0
            ? oldScale * zoomFactor
            : oldScale / zoomFactor;

        const newScale = Math.min(viewState.maxScale, Math.max(viewState.minScale, rawNextScale));
        if (newScale === oldScale) {
            return;
        }

        const rect = viewerEl.getBoundingClientRect();
        const mouseX = event.clientX - (rect.left + rect.width / 2);
        const mouseY = event.clientY - (rect.top + rect.height / 2);

        const ratio = newScale / oldScale;
        viewState.panX = mouseX - (mouseX - viewState.panX) * ratio;
        viewState.panY = mouseY - (mouseY - viewState.panY) * ratio;
        viewState.scale = newScale;

        applyTransform();
    }, { capture: true, passive: false });

    window.addEventListener("mousemove", (event) => {
        if (!viewState.isDragging || currentMode !== "single") {
            return;
        }
        const dx = event.clientX - viewState.startX;
        const dy = event.clientY - viewState.startY;

        if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
            viewState.hasMoved = true;
        }

        viewState.panX = viewState.origPanX + dx;
        viewState.panY = viewState.origPanY + dy;
        applyTransform();
    }, true);

    window.addEventListener("mouseup", (event) => {
        if (!viewState.isDragging || event.button !== 0) {
            return;
        }
        viewState.isDragging = false;
        const target = getCurrentFullscreenTarget();
        if (target) {
            target.img.classList.remove("dragging");
        }
    }, true);

    window.addEventListener("resize", () => {
        if (currentMode === "single") {
            resetFullscreenTransform();
        }
    });

    document.addEventListener("keydown", (event) => {
        const modalEl = document.getElementById("about-modal");
        if (event.key === "Escape" && modalEl && modalEl.style.display === "flex") {
            toggleAboutModal(false);
            return;
        }
        if (currentMode === "single") {
            if (event.key === "ArrowLeft") stepMedia(-1);
            if (event.key === "ArrowRight") stepMedia(1);
            if (event.key === "Escape") setDisplayMode("grid");
        }
    });
}

(async () => {
    await initI18n();
    initEventListeners();
    connectWebSocket();
})();
