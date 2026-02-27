import os
import httpx
import json
from gtts import gTTS

mp = 'test_e2e.mp3'
wav = 'test_e2e.wav'
text = 'Hello, this is a spoken test for the FinTok trust detector. Please transcribe this sentence.'

print('Generating TTS mp3...')
TTS = gTTS(text=text, lang='en')
TTS.save(mp)

print('Converting to WAV (16k mono) via ffmpeg...')
ret = os.system(f'ffmpeg -y -i "{mp}" -ar 16000 -ac 1 "{wav}"')
if ret != 0:
    print('ffmpeg conversion failed with code', ret)
    raise SystemExit(1)

print('Uploading', wav)
with open(wav, 'rb') as f:
    files = {'file': (wav, f, 'audio/wav')}
    try:
        r = httpx.post('http://127.0.0.1:8000/api/transcribe', files=files, timeout=120.0)
    except Exception as e:
        print('Transcribe request failed:', e)
        raise

print('Transcribe status:', r.status_code)
try:
    tr = r.json()
except Exception:
    print('Transcribe response text:', r.text[:1000])
    raise
print('Transcribe response:', json.dumps(tr, indent=2))

if r.status_code == 200 and tr.get('transcript') is not None:
    payload = {'transcript': tr['transcript'], 'analysis_id': tr.get('analysis_id','e2e-test')}
    try:
        a = httpx.post('http://127.0.0.1:8000/api/analyze-claims', json=payload, timeout=120.0)
    except Exception as e:
        print('Analyze request failed:', e)
        raise
    print('Analyze status:', a.status_code)
    try:
        print('Analyze response:', json.dumps(a.json(), indent=2))
    except Exception:
        print('Analyze response text:', a.text[:500])
else:
    print('Skipping analyze due to transcription failure')
