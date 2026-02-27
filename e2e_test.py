import httpx, sys, json
fpath='test_sample.webm'
print('Uploading', fpath)
with open(fpath,'rb') as f:
    files={'file':('test_sample.webm', f, 'audio/webm')}
    try:
        r=httpx.post('http://127.0.0.1:8000/api/transcribe', files=files, timeout=120.0)
    except Exception as e:
        print('Transcribe request failed:', e)
        sys.exit(1)
print('Transcribe status:', r.status_code)
try:
    j=r.json()
except Exception:
    print('Response text:', r.text[:1000])
    sys.exit(1)
print('Transcribe response:', json.dumps(j, indent=2))
if r.status_code==200 and j.get('transcript') is not None:
    payload={'transcript': j['transcript'], 'analysis_id': j.get('analysis_id','test-1')}
    try:
        a=httpx.post('http://127.0.0.1:8000/api/analyze-claims', json=payload, timeout=120.0)
    except Exception as e:
        print('Analyze request failed:', e)
        sys.exit(1)
    print('Analyze status:', a.status_code)
    try:
        aj=a.json()
        print('Analyze response:', json.dumps(aj, indent=2))
    except Exception:
        print('Analyze response text:', a.text[:500])
else:
    print('Skipping analyze due to transcription failure')
