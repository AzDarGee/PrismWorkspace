import { GrammarIssue } from "../types";
import { Sparkles, Check, CheckCircle2, AlertTriangle, Info, X } from "lucide-react";

interface GrammarCheckerPanelProps {
  issues: GrammarIssue[];
  onApplyCorrection: (issue: GrammarIssue) => void;
  onClose: () => void;
  isCheckActive: boolean;
}

export function GrammarCheckerPanel({
  issues,
  onApplyCorrection,
  onClose,
  isCheckActive
}: GrammarCheckerPanelProps) {
  if (!isCheckActive) return null;

  return (
    <div className="w-80 min-w-[20rem] text-gray-300 flex flex-col h-full overflow-hidden select-none transition-all duration-300 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-50 max-md:h-[65vh] max-md:w-full max-md:rounded-t-3xl max-md:border-t max-md:border-l-0 border-gray-800 bg-gray-950 md:bg-gray-900/30 md:border-l animate-in slide-in-from-bottom duration-300">
      
      {/* Header element */}
      <div className="p-4 border-b border-gray-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-indigo-400 animate-pulse" />
          <h2 className="text-xs font-bold font-mono tracking-wider text-white uppercase">AI Copy-Editor</h2>
        </div>
        <button 
          onClick={onClose}
          className="p-2 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white transition-colors cursor-pointer"
          title="Close Copy-Editor"
        >
          <X size={14} />
        </button>
      </div>

      {/* Body scroll area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
        
        {issues.length === 0 ? (
          <div className="h-full flex flex-col justify-center items-center text-center p-6 space-y-2">
            <CheckCircle2 size={24} className="text-emerald-500/80 animate-in spin-in-12 duration-500" />
            <h3 className="text-xs font-semibold text-white">Document Pristine!</h3>
            <p className="text-[11px] text-gray-500 leading-normal">
              No spelling anomalies or syntax style improvements found. Click "AI Copy-Editor" to run the audit on demand.
            </p>
          </div>
        ) : (
          <>
            <div className="px-1 py-1">
              <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest block mb-1">
                Found {issues.length} Suggestion{issues.length === 1 ? "" : "s"}
              </span>
              <p className="text-[11px] text-gray-400 leading-relaxed font-sans">
                Click "Apply" to replace typo instances and update terminology instantly.
              </p>
            </div>

            <div className="space-y-3 pr-0.5">
              {issues.map((issue, index) => {
                // Determine icons based on urgency
                const isError = issue.type === "error";
                const isWarning = issue.type === "warning";
                
                return (
                  <div 
                    key={index}
                    className={`p-3 rounded-xl border text-xs space-y-2.5 transition-all hover:bg-gray-800/10 ${
                      isError 
                        ? "bg-red-950/10 border-red-900/20" 
                        : isWarning 
                          ? "bg-yellow-950/10 border-yellow-900/20"
                          : "bg-indigo-950/10 border-indigo-900/20"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 justify-between">
                      <span className={`text-[8px] font-mono font-bold uppercase tracking-widest px-1.5 py-0.5 rounded ${
                        isError 
                          ? "bg-red-500/10 text-red-400" 
                          : isWarning 
                            ? "bg-yellow-500/10 text-yellow-400"
                            : "bg-indigo-500/10 text-indigo-400"
                      }`}>
                        {issue.type}
                      </span>
                    </div>

                    {/* Compare boxes */}
                    <div className="space-y-1 font-mono text-[10px]">
                      <div className="p-1.5 bg-red-950/15 border border-red-950/30 text-red-300 rounded-lg line-through decoration-red-500 truncate">
                        {issue.original}
                      </div>
                      <div className="p-1.5 bg-emerald-950/15 border border-emerald-950/30 text-emerald-300 rounded-lg truncate">
                        {issue.suggested}
                      </div>
                    </div>

                    {/* Explainer and CTA */}
                    <p className="text-[10px] text-gray-400 leading-relaxed italic font-sans">
                      {issue.explanation}
                    </p>

                    <button
                      onClick={() => onApplyCorrection(issue)}
                      className="w-full py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-[11px] flex items-center justify-center gap-1 shadow-sm transition-all cursor-pointer"
                    >
                      <Check size={11} />
                      <span>Apply Correction</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

    </div>
  );
}
