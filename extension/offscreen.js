// Runs in offscreen document: receives tab streamId, records audio in chunks, sends to background.
const CHUNK_MS = 15000; // 15 seconds per chunk

let mediaRecorder = null;
let stream = null;

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'START_RECORDING' && msg.streamId) {
    startRecording(msg.streamId).then(sendResponse);
    return true;
  }
  if (msg.type === 'STOP_RECORDING') {
    stopRecording().then(sendResponse);
    return true;
  }
});

async function startRecording(streamId) {
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: 'tab',
          chromeMediaSourceId: streamId
        }
      },
      video: false
    });
    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/webm';
    mediaRecorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 128000 });

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        e.data.arrayBuffer().then((buffer) => {
          chrome.runtime.sendMessage({ type: 'AUDIO_CHUNK', buffer, mimeType });
        });
      }
    };

    mediaRecorder.start(CHUNK_MS); // emit chunk every 15s
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function stopRecording() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }
  if (stream) stream.getTracks().forEach((t) => t.stop());
  mediaRecorder = null;
  stream = null;
  return { ok: true };
}
