const valueEl = document.getElementById('value');
const labelEl = document.getElementById('label');
const statusEl = document.getElementById('status');
const backendUrlEl = document.getElementById('backendUrl');
const btnStart = document.getElementById('btnStart');
const btnStop = document.getElementById('btnStop');
const openaiKeyInput = document.getElementById('openaiKey');
const saveKeyBtn = document.getElementById('saveKeyBtn');

function setScore(score) {
  if (score == null || score === undefined) {
    valueEl.textContent = '—';
    labelEl.textContent = 'Trust score';
    valueEl.style.color = '#a1a1aa';
    return;
  }
  const pct = Math.round(score * 100);
  valueEl.textContent = pct + '%';
  if (score >= 0.7) {
    valueEl.style.color = '#39FF14';
    labelEl.textContent = 'High trust';
  } else if (score >= 0.4) {
    valueEl.style.color = '#FFD300';
    labelEl.textContent = 'Medium trust';
  } else {
    valueEl.style.color = '#FF2A6D';
    labelEl.textContent = 'Low trust';
  }
}

async function refresh() {
  const o = await chrome.storage.local.get(['trustScore', 'capturing', 'lastError', 'backendUrl']);
  const backend = o.backendUrl || 'http://localhost:8000';
  const k = await chrome.storage.local.get('openaiKey');
  if (openaiKeyInput) openaiKeyInput.value = k.openaiKey || '';
  if (backendUrlEl) backendUrlEl.textContent = 'API: ' + backend;
  setScore(o.trustScore);
  const capturing = !!o.capturing;
  btnStart.disabled = capturing;
  btnStop.disabled = !capturing;
  if (o.lastError) {
    statusEl.textContent = o.lastError;
    statusEl.classList.add('error');
  } else {
    statusEl.classList.remove('error');
    if (capturing) statusEl.textContent = 'Capturing…';
    else statusEl.textContent = '';
  }
}

btnStart.addEventListener('click', async () => {
  statusEl.textContent = 'Starting…';
  const r = await chrome.runtime.sendMessage({ type: 'START_CAPTURE' });
  if (r?.ok) statusEl.textContent = 'Capture started.';
  else statusEl.textContent = r?.error || 'Failed to start';
  refresh();
});

btnStop.addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'STOP_CAPTURE' });
  statusEl.textContent = 'Stopped.';
  refresh();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.trustScore) setScore(changes.trustScore.newValue);
  if (changes.capturing) refresh();
});

refresh();

saveKeyBtn?.addEventListener('click', async () => {
  const key = openaiKeyInput?.value || '';
  await chrome.storage.local.set({ openaiKey: key });
  statusEl.textContent = key ? 'API key saved.' : 'API key cleared.';
  setTimeout(() => refresh(), 400);
});
