import { useState } from "react";
import { Upload, Loader2, ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import axios from "axios";
import TrustMeter from "@/components/TrustMeter";
import ClaimCard from "@/components/ClaimCard";
import TranscriptDisplay from "@/components/TranscriptDisplay";

// In dev, use relative /api so Vite proxy forwards to backend (avoids CORS + "Failed to fetch")
const API = import.meta.env.DEV ? "/api" : `${import.meta.env.VITE_BACKEND_URL || "http://localhost:8000"}/api`;

function getFetchErrorMessage(err, fallback) {
  if (!err.response && (err.message === "Failed to fetch" || err.code === "ERR_NETWORK")) {
    return "Backend not reachable. Start it in a terminal: python -m uvicorn server:app --host 0.0.0.0 --port 8000";
  }
  return err.response?.data?.detail || fallback;
}

function getValidityLabel(score) {
  if (score == null) return "";
  if (score >= 0.7) return "High";
  if (score >= 0.4) return "Medium";
  return "Low";
}

const Dashboard = () => {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [claims, setClaims] = useState([]);
  const [trustScore, setTrustScore] = useState(null);
  const [analysisId, setAnalysisId] = useState(null);
  const [showScanResult, setShowScanResult] = useState(false);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      const validTypes = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/mp4', 'video/mp4', 'audio/webm', 'video/webm', 'audio/m4a'];
      if (!validTypes.some(type => selectedFile.type.includes(type.split('/')[1]) || selectedFile.name.endsWith('.' + type.split('/')[1]))) {
        toast.error("Please upload a valid audio/video file (mp3, wav, mp4, webm, m4a)");
        return;
      }
      if (selectedFile.size > 25 * 1024 * 1024) {
        toast.error("File size must be less than 25MB");
        return;
      }
      setFile(selectedFile);
      setTranscript("");
      setClaims([]);
      setTrustScore(null);
    }
  };

  const handleTranscribe = async () => {
    if (!file) {
      toast.error("Please select a file first");
      return;
    }

    setIsTranscribing(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post(`${API}/transcribe`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      setTranscript(response.data.transcript);
      setAnalysisId(response.data.analysis_id);
      toast.success("Transcription complete!");
      
      // Automatically analyze claims
      await analyzeClaims(response.data.transcript, response.data.analysis_id);
    } catch (error) {
      console.error("Transcription error:", error);
      toast.error(getFetchErrorMessage(error, "Transcription failed. Please try again."));
    } finally {
      setIsTranscribing(false);
    }
  };

  const analyzeClaims = async (transcriptText, id) => {
    setIsAnalyzing(true);
    try {
      const response = await axios.post(`${API}/analyze-claims`, {
        transcript: transcriptText,
        analysis_id: id
      });
      
      setClaims(response.data.claims);
      setTrustScore(response.data.overall_trust_score);
      setShowScanResult(true);
      toast.success("Scan complete!");
    } catch (error) {
      console.error("Analysis error:", error);
      toast.error(getFetchErrorMessage(error, "Analysis failed. Please try again."));
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground scanlines">
      {/* Scan result popup */}
      {showScanResult && trustScore !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={() => setShowScanResult(false)}>
          <div className="bg-card border border-white/20 rounded-lg shadow-xl max-w-sm w-full p-8 text-center" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-bold mb-2 text-primary">Scan complete</h3>
            <p className="text-4xl font-black mb-1" style={{ color: trustScore >= 0.7 ? '#39FF14' : trustScore >= 0.4 ? '#FFD300' : '#FF2A6D' }}>
              {Math.round(trustScore * 100)}%
            </p>
            <p className="text-sm text-muted-foreground mb-4">Trust score</p>
            <p className="text-lg font-semibold mb-6">
              Validity: <span style={{ color: trustScore >= 0.7 ? '#39FF14' : trustScore >= 0.4 ? '#FFD300' : '#FF2A6D' }}>{getValidityLabel(trustScore)}</span>
            </p>
            <Button className="w-full" onClick={() => setShowScanResult(false)}>Close</Button>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="border-b border-white/10 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <Button 
            data-testid="back-to-home-btn"
            variant="ghost" 
            onClick={() => navigate('/')}
            className="flex items-center gap-2 hover:text-primary"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={2} />
            Back
          </Button>
          <h1 className="text-2xl font-bold">FinTok Truth Detector</h1>
          <div className="w-20"></div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Main Analysis Area */}
          <div className="lg:col-span-8 space-y-4">
            {/* Upload Section */}
            <div className="p-8 bg-card border border-white/10 rounded-sm">
              <h2 className="text-2xl font-bold mb-4">Upload Financial Content</h2>
              <p className="text-muted-foreground mb-6">Upload audio or video files (mp3, wav, mp4, webm, m4a - max 25MB)</p>
              
              <div className="space-y-4">
                <div className="border-2 border-dashed border-white/20 hover:border-primary/50 rounded-sm p-8 text-center transition-colors">
                  <input
                    data-testid="file-upload-input"
                    type="file"
                    onChange={handleFileChange}
                    accept="audio/*,video/*"
                    className="hidden"
                    id="file-upload"
                  />
                  <label htmlFor="file-upload" className="cursor-pointer">
                    <Upload className="w-12 h-12 text-primary mx-auto mb-4" strokeWidth={2} />
                    <p className="text-lg mb-2">
                      {file ? file.name : "Click to upload or drag and drop"}
                    </p>
                    <p className="text-sm text-muted-foreground">Supported: MP3, WAV, MP4, WebM, M4A</p>
                  </label>
                </div>
                
                <Button 
                  data-testid="transcribe-analyze-btn"
                  onClick={handleTranscribe}
                  disabled={!file || isTranscribing || isAnalyzing}
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-bold uppercase tracking-wider py-6 rounded-none"
                >
                  {isTranscribing || isAnalyzing ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      {isTranscribing ? "Scanning video..." : "Analyzing..."}
                    </>
                  ) : (
                    "Start scanning"
                  )}
                </Button>
              </div>
            </div>

            {/* Transcript Display */}
            {transcript && (
              <TranscriptDisplay transcript={transcript} />
            )}

            {/* Claims Section */}
            {claims.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold">Extracted Claims</h2>
                <div className="space-y-3">
                  {claims.map((claim, index) => (
                    <ClaimCard key={index} claim={claim} />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar - Trust Meter */}
          <div className="lg:col-span-4 space-y-4">
            <div className="sticky top-24">
              {trustScore !== null && (
                <TrustMeter score={trustScore} claimsCount={claims.length} />
              )}
              
              {!trustScore && (
                <div className="p-8 bg-card border border-white/10 rounded-sm text-center">
                  <div className="w-16 h-16 bg-primary/10 border border-primary/30 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Upload className="w-8 h-8 text-primary" strokeWidth={2} />
                  </div>
                  <h3 className="text-xl font-bold mb-2">No Analysis Yet</h3>
                  <p className="text-muted-foreground text-sm">
                    Upload a file to see the Trust Meter and claim verification
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;