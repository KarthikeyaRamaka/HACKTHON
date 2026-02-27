// Service worker: tab capture orchestration, API calls, trust score storage.
const OFFSCREEN_DOC = 'offscreen.html';

async function getBackendUrl() {
  const o = await chrome.storage.local.get('backendUrl');
  return o.backendUrl || 'http://localhost:8000';
}

async function getOpenAIKey() {
  const o = await chrome.storage.local.get('openaiKey');
  return (o.openaiKey || '').trim();
}

async function ensureOffscreenDocument() {
  const existing = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [chrome.runtime.getURL(OFFSCREEN_DOC)] });
  if (existing.length > 0) return;
  await chrome.offscreen.createDocument({
    url: OFFSCREEN_DOC,
    reasons: [chrome.offscreen.Reason.USER_MEDIA],
    justification: 'Capture tab audio for streaming transcription and trust score analysis.'
  });
}

async function closeOffscreenDocument() {
  const existing = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [chrome.runtime.getURL(OFFSCREEN_DOC)] });
  if (existing.length > 0) await chrome.offscreen.closeDocument();
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'START_CAPTURE') {
    (async () => {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id) return { ok: false, error: 'No active tab' };
        const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id });
        await ensureOffscreenDocument();
        await new Promise((r) => setTimeout(r, 400)); // allow offscreen to be ready
        const reply = await chrome.runtime.sendMessage({ type: 'START_RECORDING', streamId });
        if (!reply?.ok) return reply || { ok: false, error: 'Offscreen failed' };
        await chrome.storage.local.set({ capturing: true, captureTabId: tab.id });
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    })().then(sendResponse);
    return true;
  }
  if (msg.type === 'STOP_CAPTURE') {
    (async () => {
      await chrome.runtime.sendMessage({ type: 'STOP_RECORDING' });
      await closeOffscreenDocument();
      await chrome.storage.local.set({ capturing: false, captureTabId: null });
      return { ok: true };
    })().then(sendResponse);
    return true;
  }
  if (msg.type === 'GET_STATE') {
    chrome.storage.local.get(['trustScore', 'capturing', 'lastError']).then(sendResponse);
    return true;
  }
  if (msg.type === 'SET_BACKEND') {
    chrome.storage.local.set({ backendUrl: msg.url }).then(() => sendResponse({ ok: true }));
    return true;
  }
});

function isNetworkError(e) {
  const msg = (e && e.message) || '';
  return msg.includes('Failed to fetch') || msg.includes('NetworkError') || e.name === 'TypeError';
}

// Handle audio chunk from offscreen: upload → transcribe → analyze → store trust score.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type !== 'AUDIO_CHUNK' || !msg.buffer) return;
  (async () => {
    const backend = await getBackendUrl();
    const api = `${backend}/api`;
    const connectionError = `Backend not reachable at ${backend}. Start the server in a terminal: python -m uvicorn server:app --host 0.0.0.0 --port 8000`;
    try {
      const blob = new Blob([msg.buffer], { type: msg.mimeType || 'audio/webm' });
      const form = new FormData();
      form.append('file', blob, 'chunk.webm');
      let tr;
      try {
        const openaiKey = await getOpenAIKey();
        const headers = {};
        if (openaiKey) headers['x-openai-api-key'] = openaiKey;
        tr = await fetch(`${api}/transcribe`, { method: 'POST', body: form, headers });
      } catch (e) {
        if (isNetworkError(e)) throw new Error(connectionError);
        throw e;
      }
      if (!tr.ok) {
        const err = await tr.json().catch(() => ({}));
        throw new Error(err.detail || `Transcribe ${tr.status}`);
      }
      const trData = await tr.json();
      let an;
      try {
        const openaiKey = await getOpenAIKey();
        const headers = { 'Content-Type': 'application/json' };
        if (openaiKey) headers['x-openai-api-key'] = openaiKey;
        an = await fetch(`${api}/analyze-claims`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ transcript: trData.transcript, analysis_id: trData.analysis_id })
        });
      } catch (e) {
        if (isNetworkError(e)) throw new Error(connectionError);
        throw e;
      }
      if (!an.ok) {
        const err = await an.json().catch(() => ({}));
        throw new Error(err.detail || `Analyze ${an.status}`);
      }
      const anData = await an.json();
      const score = anData.overall_trust_score != null ? anData.overall_trust_score : 0;
      await chrome.storage.local.set({ trustScore: score, lastError: null });
      const tabs = await chrome.tabs.query({});
      for (const tab of tabs) {
        if (tab.id) chrome.tabs.sendMessage(tab.id, { type: 'TRUST_SCORE_UPDATED', trustScore: score }).catch(() => {});
      }
    } catch (e) {
      const message = isNetworkError(e) ? connectionError : (e.message || String(e));
      await chrome.storage.local.set({ lastError: message });
    }
  })();
});
