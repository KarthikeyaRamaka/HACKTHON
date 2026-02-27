# FinTok Truth Detector – Browser Extension

Chrome/Firefox extension that captures **tab audio** in real time, sends it to your backend for **streaming transcription** and **claim analysis**, and shows a **floating trust meter** on the page.

## Features

- **Real-time tab audio capture** via Chrome’s Tab Capture API
- **Streaming workflow**: 15-second chunks are sent to your backend (`/api/transcribe` → `/api/analyze-claims`)
- **Runs in the background** (capture continues after the popup is closed)
- **On-page popup**: a small badge in the top-right shows **only the trust meter value** (percentage), color-coded (green / yellow / red)

## Setup

1. **Backend**  
   Run your FinTok backend (e.g. `http://localhost:8000`) with transcribe + analyze-claims working. Set `OPENAI_API_KEY` in `.env` for real transcription and analysis.

2. **Load the extension**
   - **Chrome**: open `chrome://extensions`, enable “Developer mode”, click “Load unpacked”, choose the `extension` folder.
   - **Firefox**: open `about:debugging` → “This Firefox” → “Load Temporary Add-on”, choose `extension/manifest.json`.

3. **Backend URL**  
   Default is `http://localhost:8000`. For a different API (e.g. production), you can add a `SET_BACKEND` message from the popup or set `backendUrl` in `chrome.storage.local` (e.g. via a small options page later).

## How to use

1. Open the tab you want to capture (e.g. a video or podcast).
2. Click the extension icon → click **“Start capture”** (approve tab capture when prompted).
3. Capture runs in the background. Every ~15 seconds a chunk is sent to your backend; the **trust meter** updates.
4. A **floating badge** appears on the page (top-right) with the current trust score (e.g. `72%`).
5. Click the icon again and **“Stop”** to stop capture.

## Files

- `manifest.json` – Extension manifest (MV3).
- `background.js` – Service worker: tab capture, offscreen doc, API calls, storage.
- `offscreen.html` / `offscreen.js` – Offscreen document: get tab stream, `MediaRecorder` chunks, send to background.
- `popup.html` / `popup.js` / `popup.css` – Popup UI: Start/Stop + current trust score.
- `content.js` / `content.css` – Injected badge on the page (trust meter only).
- `config.js` – Default backend URL.
- `icons/` – Extension icons (16, 48, 128).

## Firefox

The same manifest is used. If `chrome.tabCapture` or `chrome.offscreen` differ in Firefox, you may need small polyfills or conditionals (e.g. `browser` namespace, or feature checks) for full parity.
