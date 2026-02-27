from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException, Request
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone
import json
import asyncio

try:
    from openai import OpenAI
    HAS_OPENAI = True
except ModuleNotFoundError:
    OpenAI = None
    HAS_OPENAI = False

try:
    from faster_whisper import WhisperModel
    HAS_LOCAL_WHISPER = True
except ModuleNotFoundError:
    WhisperModel = None
    HAS_LOCAL_WHISPER = False

try:
    from groq import Groq
    HAS_GROQ = True
except ModuleNotFoundError:
    Groq = None
    HAS_GROQ = False

import tempfile
import time
import httpx

try:
    from pydub import AudioSegment
    HAS_PYDUB = True
except ModuleNotFoundError:
    AudioSegment = None
    HAS_PYDUB = False

ASSEMBLY_BASE = "https://api.assemblyai.com"

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Fallback: load keys from .env.json if not in .env
_env_json = ROOT_DIR / ".env.json"
if _env_json.exists():
    try:
        _env_data = json.loads(_env_json.read_text())
        if _env_data.get("OPENAI_API_KEY") and not os.getenv("OPENAI_API_KEY"):
            os.environ["OPENAI_API_KEY"] = _env_data["OPENAI_API_KEY"]
        if _env_data.get("ASSEMBLY_API_KEY") and not os.getenv("ASSEMBLY_API_KEY"):
            os.environ["ASSEMBLY_API_KEY"] = _env_data["ASSEMBLY_API_KEY"]
        if _env_data.get("GROQ_API_KEY") and not os.getenv("GROQ_API_KEY"):
            os.environ["GROQ_API_KEY"] = _env_data["GROQ_API_KEY"]
    except Exception:
        pass

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

class TranscribeRequest(BaseModel):
    video_url: Optional[str] = None

class TranscribeResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    transcript: str
    analysis_id: str

class Claim(BaseModel):
    ticker: str
    claim_type: str
    value: Optional[float] = None
    sentiment: str
    text_snippet: str
    verification_status: str
    actual_value: Optional[float] = None
    confidence: float

class AnalyzeClaimsRequest(BaseModel):
    transcript: str
    analysis_id: str

class AnalyzeClaimsResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    claims: List[Claim]
    overall_trust_score: float
    analysis_id: str

class AnalysisHistory(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    transcript: str
    claims: List[Claim]
    overall_trust_score: float
    created_at: str
    video_url: Optional[str] = None

@api_router.get("/")
async def root():
    return {"message": "FinTok Truth Detector API"}

def _use_assemblyai_transcribe(tmp_path: str, api_key: str) -> str:
    """Use AssemblyAI for transcription. Returns transcript text."""
    headers = {"authorization": api_key}
    with open(tmp_path, "rb") as f:
        upload_r = httpx.post(f"{ASSEMBLY_BASE}/v2/upload", headers=headers, content=f.read(), timeout=60.0)
    upload_r.raise_for_status()
    upload_url = upload_r.json().get("upload_url")
    if not upload_url:
        raise ValueError("AssemblyAI upload did not return upload_url")
    transcript_r = httpx.post(
        f"{ASSEMBLY_BASE}/v2/transcript",
        headers={**headers, "content-type": "application/json"},
        json={"audio_url": upload_url},
        timeout=30.0,
    )
    transcript_r.raise_for_status()
    transcript_id = transcript_r.json().get("id")
    if not transcript_id:
        raise ValueError("AssemblyAI transcript request did not return id")
    for _ in range(120):  # poll up to ~2 min
        poll_r = httpx.get(f"{ASSEMBLY_BASE}/v2/transcript/{transcript_id}", headers=headers, timeout=10.0)
        poll_r.raise_for_status()
        data = poll_r.json()
        status = data.get("status")
        if status == "completed":
            return data.get("text") or ""
        if status == "error":
            raise RuntimeError(data.get("error", "AssemblyAI transcription failed"))
        time.sleep(2)
    raise TimeoutError("AssemblyAI transcription timed out")

async def _use_assemblyai_analyze(transcript: str, api_key: str) -> tuple[List[Claim], float]:
    """Use AssemblyAI LeMUR for claim analysis. Returns (claims, overall_trust_score)."""
    prompt = """You are a financial fact-checking AI. Extract financial claims from the transcript and verify them.

For each claim, identify: ticker, claim_type, value, sentiment, text_snippet, verification_status (verified/unverifiable/false), actual_value (or null), confidence (0-1).

Return ONLY a valid JSON object with this exact structure (no markdown, no extra text):
{"claims": [{"ticker": "...", "claim_type": "...", "value": 0.0, "sentiment": "...", "text_snippet": "...", "verification_status": "...", "actual_value": null, "confidence": 0.0}], "overall_trust_score": 0.0}

overall_trust_score must be 0-1. One entry per claim."""
    async with httpx.AsyncClient(timeout=90.0) as client:
        r = await client.post(
            f"{ASSEMBLY_BASE}/lemur/v3/generate/task",
            headers={"authorization": api_key, "content-type": "application/json"},
            json={
                "prompt": prompt,
                "input_text": transcript,
                "final_model": "anthropic/claude-sonnet-4-20250514",
            },
        )
    r.raise_for_status()
    out = r.json()
    response_text = (out.get("response") or "").strip()
    if response_text.startswith("```"):
        response_text = response_text.split("```")[1]
        if response_text.startswith("json"):
            response_text = response_text[4:]
    response_text = response_text.strip()
    data = json.loads(response_text)
    claims = [Claim(**c) for c in data.get("claims", [])]
    score = float(data.get("overall_trust_score", 0.5))
    return claims, score

def _convert_to_wav(input_path: str) -> str:
    """Convert any audio/video (WebM, MP4, M4A, etc.) to 16kHz mono WAV for reliable decoding."""
    if not HAS_PYDUB:
        return input_path
    ext = (os.path.splitext(input_path)[1] or "").lower().lstrip(".")
    if ext == "wav":
        return input_path
    try:
        # pydub + ffmpeg support webm (YouTube/browser), mp4, m4a, etc.
        audio = AudioSegment.from_file(input_path)
        audio = audio.set_frame_rate(16000).set_channels(1)
        wav_path = tempfile.mktemp(suffix=".wav")
        audio.export(wav_path, format="wav")
        return wav_path
    except Exception as e:
        logging.warning(f"Audio conversion to WAV failed: {e}")
        return input_path


def _use_local_whisper_transcribe(tmp_path: str) -> str:
    """Use local faster-whisper (no API key, free). Converts to WAV first for WebM/YouTube compatibility."""
    wav_path = None
    try:
        wav_path = _convert_to_wav(tmp_path)
        model = WhisperModel("base", device="cpu", compute_type="int8")
        segments, _ = model.transcribe(wav_path, language="en", beam_size=5, vad_filter=False)
        texts = []
        for s in segments:
            if getattr(s, "text", None):
                texts.append(s.text.strip())
        return " ".join(texts).strip() or "(No speech detected)"
    except (IndexError, TypeError, Exception) as e:
        raise ValueError(
            "Audio could not be decoded. Install ffmpeg for WebM/YouTube support: https://ffmpeg.org/download.html"
        ) from e
    finally:
        if wav_path and wav_path != tmp_path and os.path.exists(wav_path):
            try:
                os.unlink(wav_path)
            except Exception:
                pass

def _use_openai_transcribe(tmp_path: str, api_key: str) -> str:
    """Use official OpenAI client for Whisper transcription. Returns transcript text."""
    client = OpenAI(api_key=api_key)
    with open(tmp_path, "rb") as f:
        transcript = client.audio.transcriptions.create(model="whisper-1", file=f, response_format="json")
    return transcript.text if hasattr(transcript, "text") else str(transcript)

async def _use_openai_analyze(transcript: str, api_key: str) -> tuple[List[Claim], float]:
    """Use official OpenAI client for claim analysis. Returns (claims, overall_trust_score)."""
    client = OpenAI(api_key=api_key)
    system = """You are a financial fact-checking AI. Extract financial claims from transcripts and verify them.

For each claim, identify:
- ticker: Stock ticker or company name
- claim_type: Type of claim (revenue_growth, profit_margin, stock_price, market_cap, etc.)
- value: Numeric value if mentioned
- sentiment: bullish, bearish, or neutral
- text_snippet: The exact quote from transcript
- verification_status: verified, unverifiable, or false
- actual_value: Real value (if verifiable, otherwise null)
- confidence: Your confidence in the verification (0-1)

Return ONLY a JSON object with this structure:
{
  "claims": [{"ticker": "...", "claim_type": "...", "value": 0.0, "sentiment": "...", "text_snippet": "...", "verification_status": "...", "actual_value": 0.0, "confidence": 0.0}],
  "overall_trust_score": 0.0
}

overall_trust_score should be 0-1, where 1 is fully trustworthy and 0 is completely false."""
    resp = await asyncio.to_thread(
        client.chat.completions.create,
        model="gpt-4o-mini",
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": f"Analyze this financial content transcript and extract all financial claims:\n\n{transcript}"},
        ],
    )
    response_text = (resp.choices[0].message.content or "").strip()
    if response_text.startswith("```json"):
        response_text = response_text[7:]
    if response_text.startswith("```"):
        response_text = response_text[3:]
    if response_text.endswith("```"):
        response_text = response_text[:-3]
    response_text = response_text.strip()
    data = json.loads(response_text)
    claims = [Claim(**c) for c in data.get("claims", [])]
    score = float(data.get("overall_trust_score", 0.5))
    return claims, score

async def _use_groq_analyze(transcript: str) -> tuple[List[Claim], float]:
    """Use Groq (free tier) for claim analysis. Returns (claims, overall_trust_score)."""
    client = Groq(api_key=os.getenv("GROQ_API_KEY"))
    system = """You are a financial fact-checking AI. Extract financial claims from transcripts and verify them.
For each claim identify: ticker, claim_type, value, sentiment, text_snippet, verification_status (verified/unverifiable/false), actual_value (or null), confidence (0-1).
Return ONLY a valid JSON object: {"claims": [{"ticker":"...","claim_type":"...","value":0.0,"sentiment":"...","text_snippet":"...","verification_status":"...","actual_value":null,"confidence":0.0}], "overall_trust_score": 0.0}
overall_trust_score must be 0-1. No markdown, no extra text."""
    resp = await asyncio.to_thread(
        client.chat.completions.create,
        model="llama-3.3-70b-versatile",
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": f"Analyze this transcript and extract financial claims:\n\n{transcript}"},
        ],
    )
    response_text = (resp.choices[0].message.content or "").strip()
    if "```" in response_text:
        for part in response_text.split("```"):
            part = part.strip()
            if part.startswith("json"):
                part = part[4:].strip()
            if part.startswith("{"):
                response_text = part
                break
    response_text = response_text.strip()
    data = json.loads(response_text)
    claims = [Claim(**c) for c in data.get("claims", [])]
    score = float(data.get("overall_trust_score", 0.5))
    return claims, score

def _demo_transcribe() -> TranscribeResponse:
    """Return mock transcript when OPENAI_API_KEY is not set (demo mode)."""
    return TranscribeResponse(
        transcript="[Demo mode] No API key set. Add OPENAI_API_KEY to .env for real transcription.",
        analysis_id=str(uuid.uuid4()),
    )

def _demo_analyze(analysis_id: str) -> AnalyzeClaimsResponse:
    """Return mock analysis when OPENAI_API_KEY is not set (demo mode)."""
    return AnalyzeClaimsResponse(
        claims=[
            Claim(
                ticker="DEMO",
                claim_type="demo_claim",
                value=0.15,
                sentiment="neutral",
                text_snippet="Demo mode: add OPENAI_API_KEY to .env for real analysis.",
                verification_status="unverifiable",
                actual_value=None,
                confidence=0.5,
            )
        ],
        overall_trust_score=0.65,
        analysis_id=analysis_id,
    )


def _save_and_return_analysis(request: AnalyzeClaimsRequest, claims: List[Claim], overall_trust_score: float):
    analysis_doc = {
        "id": request.analysis_id,
        "transcript": request.transcript,
        "claims": [c.model_dump() for c in claims],
        "overall_trust_score": overall_trust_score,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    return analysis_doc, AnalyzeClaimsResponse(
        claims=claims,
        overall_trust_score=overall_trust_score,
        analysis_id=request.analysis_id,
    )

@api_router.post("/transcribe", response_model=TranscribeResponse)
async def transcribe_audio(request: Request, file: UploadFile = File(...)):
    # Per-request OpenAI key may be provided in header 'x-openai-api-key'
    header_key = (request.headers.get('x-openai-api-key') or '').strip()
    env_openai = (os.getenv("OPENAI_API_KEY") or "").strip()
    assembly_key = (os.getenv("ASSEMBLY_API_KEY") or "").strip()
    use_openai = HAS_OPENAI and ((header_key and header_key.startswith('sk-')) or (env_openai and env_openai.startswith('sk-')))
    use_assembly = len(assembly_key) >= 20

    # If header_key present, prefer it for the OpenAI client; otherwise use env var
    openai_key_to_use = header_key if header_key else env_openai

    if use_openai and openai_key_to_use:
        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(file.filename)[1]) as tmp_file:
                content = await file.read()
                tmp_file.write(content)
                tmp_file_path = tmp_file.name
            try:
                transcript_text = await asyncio.to_thread(_use_openai_transcribe, tmp_file_path, openai_key_to_use)
                return TranscribeResponse(transcript=transcript_text, analysis_id=str(uuid.uuid4()))
            finally:
                if os.path.exists(tmp_file_path):
                    os.unlink(tmp_file_path)
        except Exception as e:
            logging.error(f"Transcription error: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)}")

    # 2. Local Whisper (free, no API key)
    if HAS_LOCAL_WHISPER:
        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(file.filename)[1]) as tmp_file:
                content = await file.read()
                tmp_file.write(content)
                tmp_file_path = tmp_file.name
            try:
                transcript_text = await asyncio.to_thread(_use_local_whisper_transcribe, tmp_file_path)
                return TranscribeResponse(transcript=transcript_text, analysis_id=str(uuid.uuid4()))
            finally:
                if os.path.exists(tmp_file_path):
                    os.unlink(tmp_file_path)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        except Exception as e:
            logging.error(f"Local Whisper error: {str(e)}")
            raise HTTPException(
                status_code=400,
                detail="Audio could not be decoded. For WebM/YouTube: install ffmpeg (https://ffmpeg.org/download.html) and restart. Or use MP3/WAV/M4A."
            )

    # 3. AssemblyAI (if provided)
    if use_assembly:
        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(file.filename)[1]) as tmp_file:
                content = await file.read()
                tmp_file.write(content)
                tmp_file_path = tmp_file.name
            try:
                transcript_text = await asyncio.to_thread(_use_assemblyai_transcribe, tmp_file_path, assembly_key)
                return TranscribeResponse(transcript=transcript_text, analysis_id=str(uuid.uuid4()))
            finally:
                if os.path.exists(tmp_file_path):
                    os.unlink(tmp_file_path)
        except Exception as e:
            logging.error(f"Transcription error: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Transcription failed: {str(e)}")

    # Fallback: demo transcript
    return _demo_transcribe()


@api_router.get("/analysis-history", response_model=List[AnalysisHistory])
async def get_analysis_history():
    try:
        analyses = await db.analyses.find({}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)
        return [AnalysisHistory(**analysis) for analysis in analyses]
    except Exception as e:
        logging.error(f"History retrieval error (DB may be unavailable): {str(e)}")
        return []


@api_router.post("/analyze-claims", response_model=AnalyzeClaimsResponse)
async def analyze_claims(request: Request, body: AnalyzeClaimsRequest):
    groq_key = (os.getenv("GROQ_API_KEY") or "").strip()
    env_openai = (os.getenv("OPENAI_API_KEY") or "").strip()
    assembly_key = (os.getenv("ASSEMBLY_API_KEY") or "").strip()
    header_key = (request.headers.get('x-openai-api-key') or '').strip()
    use_groq = HAS_GROQ and len(groq_key) >= 20
    use_openai = HAS_OPENAI and ((header_key and header_key.startswith('sk-')) or (env_openai and env_openai.startswith('sk-')))
    use_assembly = len(assembly_key) >= 20

    openai_key_to_use = header_key if header_key else env_openai

    # Prefer OpenAI analysis when available
    if use_openai and openai_key_to_use:
        try:
            claims, overall_trust_score = await _use_openai_analyze(body.transcript, openai_key_to_use)
            analysis_doc, resp = _save_and_return_analysis(body, claims, overall_trust_score)
            try:
                await db.analyses.insert_one(analysis_doc)
            except Exception as e:
                logging.warning(f"DB insert failed (analyze_claims - openai); continuing without persistence: {e}")
            return resp
        except json.JSONDecodeError as e:
            logging.error(f"JSON decode error: {str(e)}")
            raise HTTPException(status_code=500, detail="Failed to parse AI response")
        except Exception as e:
            logging.error(f"Analysis error: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

    # Groq (free tier)
    if use_groq:
        try:
            claims, overall_trust_score = await _use_groq_analyze(body.transcript)
            analysis_doc, resp = _save_and_return_analysis(body, claims, overall_trust_score)
            try:
                await db.analyses.insert_one(analysis_doc)
            except Exception as e:
                logging.warning(f"DB insert failed (analyze_claims - groq); continuing without persistence: {e}")
            return resp
        except json.JSONDecodeError as e:
            logging.error(f"JSON decode error: {str(e)}")
            raise HTTPException(status_code=500, detail="Failed to parse AI response")
        except Exception as e:
            logging.error(f"Analysis error: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

    # AssemblyAI
    if use_assembly:
        try:
            claims, overall_trust_score = await _use_assemblyai_analyze(body.transcript, assembly_key)
            analysis_doc, resp = _save_and_return_analysis(body, claims, overall_trust_score)
            try:
                await db.analyses.insert_one(analysis_doc)
            except Exception as e:
                logging.warning(f"DB insert failed (analyze_claims - assemblyai); continuing without persistence: {e}")
            return resp
        except json.JSONDecodeError as e:
            logging.error(f"JSON decode error: {str(e)}")
            raise HTTPException(status_code=500, detail="Failed to parse AI response")
        except Exception as e:
            logging.error(f"Analysis error: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

    return _demo_analyze(body.analysis_id)

@api_router.get("/analysis/{analysis_id}", response_model=AnalysisHistory)
async def get_analysis(analysis_id: str):
    try:
        analysis = await db.analyses.find_one({"id": analysis_id}, {"_id": 0})
        if not analysis:
            raise HTTPException(status_code=404, detail="Analysis not found")
        return AnalysisHistory(**analysis)
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Analysis retrieval error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to retrieve analysis: {str(e)}")

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_log():
    groq_key = (os.getenv("GROQ_API_KEY") or "").strip()
    openai_key = (os.getenv("OPENAI_API_KEY") or "").strip()
    if HAS_LOCAL_WHISPER:
        logger.info("Using FREE local Whisper (faster-whisper) for transcription - no API key needed")
    if HAS_PYDUB:
        logger.info("WebM/YouTube Reels supported via pydub (requires ffmpeg installed)")
    if len(groq_key) >= 20:
        logger.info("GROQ_API_KEY set (free tier - real trust score analysis)")
    elif openai_key.startswith("sk-") and len(openai_key) > 20:
        logger.info("OPENAI_API_KEY set (OpenAI analysis)")
    if not HAS_LOCAL_WHISPER and not (groq_key or (openai_key.startswith("sk-") and len(openai_key) > 20)):
        logger.warning("Install faster-whisper for free transcription: pip install faster-whisper. Get free Groq key at console.groq.com for real analysis.")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()