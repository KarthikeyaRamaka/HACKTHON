import { FileText } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

const TranscriptDisplay = ({ transcript }) => {
  return (
    <div data-testid="transcript-display" className="p-8 bg-card border border-white/10 rounded-sm">
      <div className="flex items-center gap-3 mb-4">
        <FileText className="w-6 h-6 text-primary" strokeWidth={2} />
        <h2 className="text-2xl font-bold">Transcript</h2>
      </div>
      
      <ScrollArea className="h-64 w-full rounded-sm border border-white/10 p-4 bg-black/30">
        <div className="text-sm leading-relaxed font-mono whitespace-pre-wrap">
          {transcript}
        </div>
      </ScrollArea>
    </div>
  );
};

export default TranscriptDisplay;
