import { useNavigate } from "react-router-dom";
import { Shield, Zap, TrendingUp, AlertTriangle, CheckCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

const LandingPage = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Hero Section */}
      <section className="relative h-screen flex items-center justify-center overflow-hidden grid-background">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/50 to-background z-0"></div>
        
        <div className="absolute inset-0 z-0" style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1551288049-bebda4e38f71?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2MzR8MHwxfHNlYXJjaHwxfHxmdXR1cmlzdGljJTIwZmluYW5jaWFsJTIwZGlnaXRhbCUyMGludGVyZmFjZSUyMGRhdGF8ZW58MHx8fHwxNzcxNjgxNjQwfDA&ixlib=rb-4.1.0&q=85')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          opacity: 0.15
        }}></div>
        
        <div className="relative z-10 text-center px-4 max-w-5xl mx-auto">
          <div className="inline-block mb-6 px-4 py-2 bg-primary/10 border border-primary/20 text-primary uppercase tracking-wider text-sm font-mono">
            Financial Inclusion Initiative
          </div>
          
          <h1 className="text-5xl md:text-7xl font-black tracking-tight leading-none mb-6">
            FinTok Truth
            <span className="block text-primary mt-2">Detector</span>
          </h1>
          
          <p className="text-base md:text-lg leading-relaxed text-muted-foreground max-w-2xl mx-auto mb-12">
            Don't let FOMO drive your investments. Our AI-powered fact-checker analyzes financial content in real-time, extracting claims and verifying them instantly. Stop misinformation before it costs you money.
          </p>
          
          <div className="flex gap-4 justify-center flex-wrap">
            <Button 
              data-testid="start-analyzing-btn"
              onClick={() => navigate('/dashboard')} 
              className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold uppercase tracking-wider px-8 py-6 text-base rounded-none neon-glow-hover"
            >
              Start Analyzing
            </Button>
            <Button 
              data-testid="learn-more-btn"
              variant="outline" 
              className="border-primary/50 text-primary hover:bg-primary/10 font-medium px-8 py-6 text-base rounded-none"
            >
              Learn More
            </Button>
          </div>
        </div>
        
        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-background to-transparent z-10"></div>
      </section>

      {/* Features Section */}
      <section className="py-24 px-4 relative">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight text-center mb-16">
            How It Works
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <div className="p-8 border border-white/10 bg-card hover:bg-accent hover:border-primary/50 transition-all duration-300">
              <div className="w-12 h-12 bg-primary/10 border border-primary/30 flex items-center justify-center mb-6">
                <Zap className="w-6 h-6 text-primary" strokeWidth={2} />
              </div>
              <h3 className="text-2xl font-bold mb-4">The Ear</h3>
              <p className="text-muted-foreground leading-relaxed">
                Upload audio or video files. Our AI transcribes speech using OpenAI Whisper with high accuracy, handling background noise and diverse accents.
              </p>
            </div>
            
            {/* Feature 2 */}
            <div className="p-8 border border-white/10 bg-card hover:bg-accent hover:border-primary/50 transition-all duration-300">
              <div className="w-12 h-12 bg-primary/10 border border-primary/30 flex items-center justify-center mb-6">
                <TrendingUp className="w-6 h-6 text-primary" strokeWidth={2} />
              </div>
              <h3 className="text-2xl font-bold mb-4">The Brain</h3>
              <p className="text-muted-foreground leading-relaxed">
                Advanced NLP extracts financial claims, identifies stock tickers, and quantifies specific assertions about revenue, growth, and market performance.
              </p>
            </div>
            
            {/* Feature 3 */}
            <div className="p-8 border border-white/10 bg-card hover:bg-accent hover:border-primary/50 transition-all duration-300">
              <div className="w-12 h-12 bg-primary/10 border border-primary/30 flex items-center justify-center mb-6">
                <Shield className="w-6 h-6 text-primary" strokeWidth={2} />
              </div>
              <h3 className="text-2xl font-bold mb-4">The Verdict</h3>
              <p className="text-muted-foreground leading-relaxed">
                Get instant verification with a Trust Meter showing accuracy. Green for verified, yellow for unverifiable opinions, red for misinformation.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Trust Meter Preview */}
      <section className="py-24 px-4 bg-card/30">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-8">
            Trust Meter in Action
          </h2>
          <p className="text-base md:text-lg text-muted-foreground mb-12">
            Visual indicators help you instantly understand content credibility
          </p>
          
          <div className="space-y-6">
            <div className="p-6 bg-card border border-white/10 text-left">
              <div className="flex items-center gap-3 mb-3">
                <CheckCircle className="w-6 h-6 text-[#39FF14]" strokeWidth={2} />
                <span className="font-bold text-lg">Verified Claim</span>
              </div>
              <div className="h-2 w-full bg-muted overflow-hidden rounded-full">
                <div className="h-full bg-[#39FF14]" style={{ width: '85%' }}></div>
              </div>
              <p className="text-sm text-muted-foreground mt-3 font-mono">Trust Score: 85% - Claim backed by verified data</p>
            </div>
            
            <div className="p-6 bg-card border border-white/10 text-left">
              <div className="flex items-center gap-3 mb-3">
                <AlertTriangle className="w-6 h-6 text-[#FFD300]" strokeWidth={2} />
                <span className="font-bold text-lg">Unverifiable Opinion</span>
              </div>
              <div className="h-2 w-full bg-muted overflow-hidden rounded-full">
                <div className="h-full bg-[#FFD300]" style={{ width: '50%' }}></div>
              </div>
              <p className="text-sm text-muted-foreground mt-3 font-mono">Trust Score: 50% - Subjective statement, cannot verify</p>
            </div>
            
            <div className="p-6 bg-card border border-white/10 text-left">
              <div className="flex items-center gap-3 mb-3">
                <XCircle className="w-6 h-6 text-[#FF2A6D]" strokeWidth={2} />
                <span className="font-bold text-lg">False Information</span>
              </div>
              <div className="h-2 w-full bg-muted overflow-hidden rounded-full">
                <div className="h-full bg-[#FF2A6D]" style={{ width: '15%' }}></div>
              </div>
              <p className="text-sm text-muted-foreground mt-3 font-mono">Trust Score: 15% - Contradicts verified financial data</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-6">
            Ready to Invest Smarter?
          </h2>
          <p className="text-base md:text-lg text-muted-foreground mb-12">
            Join thousands of investors who verify before they invest
          </p>
          <Button 
            data-testid="get-started-cta-btn"
            onClick={() => navigate('/dashboard')} 
            className="bg-primary text-primary-foreground hover:bg-primary/90 font-bold uppercase tracking-wider px-12 py-6 text-lg rounded-none neon-glow-hover"
          >
            Get Started Free
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 py-8 px-4">
        <div className="max-w-7xl mx-auto text-center text-muted-foreground text-sm">
          <p>© 2026 FinTok Truth Detector. Empowering Financial Inclusion.</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;