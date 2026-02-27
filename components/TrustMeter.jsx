import { Shield, AlertTriangle, XCircle } from "lucide-react";

const TrustMeter = ({ score, claimsCount }) => {
  const percentage = Math.round(score * 100);
  
  const getStatus = () => {
    if (score >= 0.7) return { label: "High Trust", color: "#39FF14", icon: Shield, bg: "bg-[#39FF14]/10" };
    if (score >= 0.4) return { label: "Medium Trust", color: "#FFD300", icon: AlertTriangle, bg: "bg-[#FFD300]/10" };
    return { label: "Low Trust", color: "#FF2A6D", icon: XCircle, bg: "bg-[#FF2A6D]/10" };
  };
  
  const status = getStatus();
  const Icon = status.icon;
  
  return (
    <div data-testid="trust-meter-widget" className="p-8 bg-card border border-white/10 rounded-sm">
      <h2 className="text-2xl font-bold mb-6 text-center">Trust Meter</h2>
      
      <div className={`w-24 h-24 ${status.bg} border-2 rounded-full flex items-center justify-center mx-auto mb-6`} style={{ borderColor: status.color }}>
        <Icon className="w-12 h-12" style={{ color: status.color }} strokeWidth={2} />
      </div>
      
      <div className="text-center mb-6">
        <div className="text-5xl font-black mb-2" style={{ color: status.color }}>
          {percentage}%
        </div>
        <div className="text-lg font-bold" style={{ color: status.color }}>
          {status.label}
        </div>
      </div>
      
      <div className="relative h-3 w-full bg-muted overflow-hidden rounded-full mb-6">
        <div 
          className="h-full trust-meter-animation"
          style={{ 
            width: `${percentage}%`,
            backgroundColor: status.color,
            boxShadow: `0 0 10px ${status.color}`
          }}
        ></div>
      </div>
      
      <div className="space-y-3 text-sm">
        <div className="flex justify-between items-center">
          <span className="text-muted-foreground">Claims Analyzed</span>
          <span className="font-bold font-mono">{claimsCount}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-muted-foreground">Confidence Level</span>
          <span className="font-bold font-mono">{percentage}%</span>
        </div>
      </div>
      
      <div className="mt-6 pt-6 border-t border-white/10">
        <p className="text-xs text-muted-foreground text-center leading-relaxed">
          This score reflects the overall credibility of financial claims based on verified data and AI analysis.
        </p>
      </div>
    </div>
  );
};

export default TrustMeter;
