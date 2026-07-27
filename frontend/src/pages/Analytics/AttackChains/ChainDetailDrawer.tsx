import { useState, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { AttackChainResponse, AttackChainStageResponse } from "@/api/chains";
import { format, parseISO } from "date-fns";
import { Link2, Activity, Info, ShieldAlert, Crosshair } from "lucide-react";
import { SeverityBadge } from "@/components/ui-custom/SeverityBadge";
import { StatusBadge } from "@/components/ui-custom/StatusBadge";
import { Separator } from "@/components/ui/separator";
import { StageTimeline } from "./StageTimeline";

interface ChainDetailDrawerProps {
  chain: AttackChainResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ChainDetailDrawer({ chain, open, onOpenChange }: ChainDetailDrawerProps) {
  const [selectedStage, setSelectedStage] = useState<AttackChainStageResponse | null>(null);

  // Reset selected stage when opening a new chain
  useEffect(() => {
    if (chain && chain.stages.length > 0) {
      // Sort and select the first stage by default
      const sorted = [...chain.stages].sort((a, b) => a.stage_number - b.stage_number);
      setSelectedStage(sorted[0]);
    } else {
      setSelectedStage(null);
    }
  }, [chain]);

  if (!chain) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-[800px] overflow-y-auto p-0 flex flex-col h-full bg-background">
        <SheetHeader className="p-6 pb-4 border-b sticky top-0 bg-background/95 backdrop-blur z-20 shadow-sm shrink-0">
          <div className="flex items-center justify-between">
            <SheetTitle className="flex items-center gap-2 text-xl font-heading">
              <Link2 className="w-5 h-5 text-primary" />
              {chain.name || `Attack Chain #${chain.id}`}
            </SheetTitle>
            <div className="flex items-center gap-2 pr-6">
              <SeverityBadge severity={chain.severity || "Low"} />
              <StatusBadge status={chain.status || "active"} />
            </div>
          </div>
          
          <div className="flex flex-wrap gap-x-6 gap-y-2 mt-4 text-sm text-muted-foreground">
            <div>
              <span className="font-semibold text-foreground mr-1">Risk Score:</span> 
              <span className={chain.risk_score && chain.risk_score >= 70 ? 'text-destructive font-bold' : ''}>
                {chain.risk_score || "N/A"}
              </span>
            </div>
            <div>
              <span className="font-semibold text-foreground mr-1">Chain Confidence:</span> 
              <span className="italic text-muted-foreground">Unavailable (Not provided by API)</span>
            </div>
            <div>
              <span className="font-semibold text-foreground mr-1">Correlated Events:</span> 
              {chain.stages.length}
            </div>
            <div>
              <span className="font-semibold text-foreground mr-1">Target:</span> 
              {chain.target_system || "Unknown"}
            </div>
            <div>
              <span className="font-semibold text-foreground mr-1">Attacker IP:</span> 
              <span className="font-mono text-primary">{chain.source_ip || "Unknown"}</span>
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          {/* Left panel: Timeline */}
          <div className="w-full md:w-1/2 p-6 overflow-y-auto border-r border-border/50 bg-muted/10">
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-6 text-foreground uppercase tracking-wider">
              <Activity className="w-4 h-4 text-primary" /> Lifecycle Stages
            </h3>
            <StageTimeline 
              stages={chain.stages} 
              selectedStageId={selectedStage?.id} 
              onSelectStage={setSelectedStage} 
            />
          </div>

          {/* Right panel: Selected Stage Details */}
          <div className="w-full md:w-1/2 p-6 overflow-y-auto bg-background">
            {selectedStage ? (
              <div className="space-y-6 animate-in fade-in duration-300">
                <h3 className="text-lg font-semibold flex items-center gap-2 text-foreground">
                  <Crosshair className="w-5 h-5 text-primary" /> Stage Details
                </h3>
                
                <div className="space-y-4 text-sm">
                  <div>
                    <span className="text-muted-foreground block mb-1">MITRE Tactic</span>
                    <span className="font-medium bg-secondary/30 px-2 py-1 rounded text-secondary-foreground border border-border/50">
                      {selectedStage.attack_type || "Unknown Tactic"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block mb-1">Technique ID</span>
                    <span className="italic text-muted-foreground flex items-center gap-1"><Info className="w-3 h-3"/> Unavailable (Not provided by API)</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block mb-1">Detection Rule</span>
                    <span className="italic text-muted-foreground flex items-center gap-1"><Info className="w-3 h-3"/> Unavailable (Not provided by API)</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block mb-1">Severity</span>
                    <span className="font-medium text-foreground">
                      <SeverityBadge severity={selectedStage.severity || "Informational"} />
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block mb-1">Timestamp</span>
                    <span className="font-medium text-foreground">
                      {selectedStage.timestamp ? format(parseISO(selectedStage.timestamp), "MMM dd, yyyy HH:mm:ss") : "Unavailable"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block mb-1">Risk Score</span>
                    <span className="italic text-muted-foreground flex items-center gap-1"><Info className="w-3 h-3"/> Unavailable (Not provided by API)</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block mb-1">Description</span>
                    <span className="text-foreground leading-relaxed">
                      {selectedStage.description || "No description provided."}
                    </span>
                  </div>
                </div>

                <Separator />

                {/* Graceful Handling of Missing Backend Capabilities */}
                <div className="space-y-4">
                  <h4 className="font-semibold text-foreground flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-warning" /> Advanced Analysis
                  </h4>
                  
                  <div className="bg-muted/30 border border-border/50 rounded-lg p-4 space-y-3">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-muted-foreground">AI Recommendation</span>
                      <span className="text-muted-foreground/60 flex items-center gap-1 italic"><Info className="w-3 h-3"/> Unavailable (Not provided by API)</span>
                    </div>
                  </div>
                </div>

                <Separator />

                <div className="space-y-4">
                  <h4 className="font-semibold text-foreground flex items-center gap-2">
                    Raw Event Data
                  </h4>
                  <div className="bg-zinc-950 p-4 rounded-lg border border-border/50 text-xs text-muted-foreground italic text-center">
                    Full raw JSON for correlated events is not exposed in this API version.
                  </div>
                </div>

              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground">
                Select a stage from the timeline to view details.
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
