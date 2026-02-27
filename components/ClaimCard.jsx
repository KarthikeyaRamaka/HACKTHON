import { TrendingUp, TrendingDown, Minus, CheckCircle, AlertTriangle, XCircle } from "lucide-react";

const ClaimCard = ({ claim }) => {
  const getVerificationStyle = () => {
    switch (claim.verification_status) {
      case "verified":
        return { 
          bg: "bg-[#39FF14]/5", 
          border: "border-[#39FF14]/30", 
          text: "text-[#39FF14]",
          icon: CheckCircle,
          label: "Verified"
        };
      case "unverifiable":
        return { 
          bg: "bg-[#FFD300]/5", 
          border: "border-[#FFD300]/30", 
          text: "text-[#FFD300]",
          icon: AlertTriangle,
          label: "Unverifiable"
        };
      case "false":
        return { 
          bg: "bg-[#FF2A6D]/5", 
          border: "border-[#FF2A6D]/30", 
          text: "text-[#FF2A6D]",
          icon: XCircle,
          label: "False"
        };
      default:
        return { 
          bg: "bg-muted/5", 
          border: "border-muted", 
          text: "text-muted-foreground",
          icon: Minus,
          label: "Unknown"
        };
    }
  };
  
  const getSentimentIcon = () => {
    switch (claim.sentiment) {
      case "bullish":
        return <TrendingUp className="w-4 h-4" strokeWidth={2} />;
      case "bearish":
        return <TrendingDown className="w-4 h-4" strokeWidth={2} />;
      default:
        return <Minus className="w-4 h-4" strokeWidth={2} />;
    }
  };
  
  const style = getVerificationStyle();
  const Icon = style.icon;
  
  return (
    <div data-testid="claim-card" className={`p-6 border rounded-sm ${style.bg} ${style.border} hover:border-primary/50 transition-colors`}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`px-3 py-1 ${style.bg} border ${style.border} rounded-none font-mono text-sm font-bold`}>
            {claim.ticker}
          </div>
          <div className={`flex items-center gap-1 ${style.text}`}>
            {getSentimentIcon()}
            <span className="text-xs uppercase font-mono">{claim.sentiment}</span>
          </div>
        </div>
        <div className={`flex items-center gap-2 ${style.text}`}>
          <Icon className="w-5 h-5" strokeWidth={2} />
          <span className="text-sm font-bold">{style.label}</span>
        </div>
      </div>
      
      <div className="mb-4">
        <div className="text-xs uppercase tracking-wider text-muted-foreground font-mono mb-1">Claim Type</div>
        <div className="text-sm font-medium">{claim.claim_type.replace(/_/g, ' ').toUpperCase()}</div>
      </div>
      
      <div className="mb-4 p-4 bg-black/30 border border-white/5 rounded-sm">
        <div className="text-xs uppercase tracking-wider text-muted-foreground font-mono mb-2">Quote</div>
        <p className="text-sm italic">"{claim.text_snippet}"</p>
      </div>
      
      {claim.value !== null && (
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground font-mono mb-1">Claimed Value</div>
            <div className="text-lg font-bold font-mono">{(claim.value * 100).toFixed(1)}%</div>
          </div>
          {claim.actual_value !== null && (
            <div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground font-mono mb-1">Actual Value</div>
              <div className={`text-lg font-bold font-mono ${style.text}`}>{(claim.actual_value * 100).toFixed(1)}%</div>
            </div>
          )}
        </div>
      )}
      
      <div className="pt-4 border-t border-white/10">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground font-mono">Confidence Score</span>
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-24 bg-muted rounded-full overflow-hidden">
              <div 
                className="h-full"
                style={{ 
                  width: `${claim.confidence * 100}%`,
                  backgroundColor: claim.verification_status === 'verified' ? '#39FF14' : claim.verification_status === 'false' ? '#FF2A6D' : '#FFD300'
                }}
              ></div>
            </div>
            <span className="text-sm font-bold font-mono">{Math.round(claim.confidence * 100)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ClaimCard;
