// Injected on every page: show floating trust meter when capture is active and we have a score.
const BADGE_ID = 'fintok-trust-badge';

function getColor(score) {
  if (score >= 0.7) return '#39FF14';
  if (score >= 0.4) return '#FFD300';
  return '#FF2A6D';
}

function ensureBadge() {
  let el = document.getElementById(BADGE_ID);
  if (!el) {
    el = document.createElement('div');
    el.id = BADGE_ID;
    el.className = 'hidden';
    document.body.appendChild(el);
  }
  return el;
}

function updateBadge(trustScore, capturing) {
  const el = ensureBadge();
  if (!capturing || trustScore == null) {
    el.classList.add('hidden');
    return;
  }
  el.classList.remove('hidden');
  const pct = Math.round(trustScore * 100);
  el.textContent = pct + '%';
  el.style.color = getColor(trustScore);
}

chrome.storage.local.get(['trustScore', 'capturing'], (o) => {
  updateBadge(o.trustScore, o.capturing);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  let trustScore = changes.trustScore?.newValue;
  let capturing = changes.capturing?.newValue;
  if (trustScore === undefined || capturing === undefined) {
    chrome.storage.local.get(['trustScore', 'capturing'], (o) => updateBadge(o.trustScore, o.capturing));
  } else {
    updateBadge(trustScore, capturing);
  }
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'TRUST_SCORE_UPDATED') {
    chrome.storage.local.get(['capturing'], (o) => updateBadge(msg.trustScore, o.capturing));
  }
});
