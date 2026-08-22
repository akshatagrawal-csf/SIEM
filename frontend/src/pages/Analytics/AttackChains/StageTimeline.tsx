import { format } from "date-fns";
import type { AttackChainStageResponse } from "@/api/chains";
import { CircleDot, ChevronRight, ShieldAlert } from "lucide-react";
import { SeverityBadge } from "@/components/ui-custom/SeverityBadge";

interface StageTimelineProps {
  stages: AttackChainStageResponse[];
  onSelectStage: (stage: AttackChainStageResponse) => void;
  selectedStageId?: number;
}

const TACTIC_MAP: Record<string, string> = {
  "initial_access": "Initial Access",
  "execution": "Execution",
  "persistence": "Persistence",
  "privilege_escalation": "Privilege Escalation",
  "defense_evasion": "Defense Evasion",
  "credential_access": "Credential Access",
  "discovery": "Discovery",
  "lateral_movement": "Lateral Movement",
  "collection": "Collection",
  "exfiltration": "Exfiltration",
  "impact": "Impact",
  "login_failure": "Credential Access",
  "brute_force": "Credential Access",
  "malware_detected": "Execution",
  "data_exfiltration": "Exfiltration",
  "login_success": "Initial Access"
};

const TACTIC_ORDER = [
  "Initial Access",
  "Execution",
  "Persistence",
  "Privilege Escalation",
  "Defense Evasion",
  "Credential Access",
  "Discovery",
  "Lateral Movement",
  "Collection",
  "Exfiltration",
  "Impact",
  "Other"
];

export function StageTimeline({ stages, onSelectStage, selectedStageId }: StageTimelineProps) {
  const safeFormatStageTime = (ts?: string) => {
    if (!ts) return "Unknown Time";
    try {
      const d = new Date(ts);
      return isNaN(d.getTime()) ? "Unknown Time" : format(d, "MMM dd, yyyy HH:mm:ss");
    } catch {
      return "Unknown Time";
    }
  };

  if (!stages || stages.length === 0) {
    return <div className="text-muted-foreground p-4 text-center">No stages recorded for this chain.</div>;
  }

  // Group stages by Tactic
  const groupedStages: Record<string, AttackChainStageResponse[]> = {};
  
  stages.forEach(stage => {
    const rawType = stage.attack_type?.toLowerCase() || "";
    const tactic = TACTIC_MAP[rawType] || "Other";
    if (!groupedStages[tactic]) groupedStages[tactic] = [];
    groupedStages[tactic].push(stage);
  });

  // Sort groups by MITRE lifecycle order, and within each group, sort chronologically
  const activeTactics = TACTIC_ORDER.filter(tactic => groupedStages[tactic] && groupedStages[tactic].length > 0);

  return (
    <div className="space-y-8">
      {activeTactics.map((tactic) => {
        const tacticStages = groupedStages[tactic].sort((a, b) => a.stage_number - b.stage_number);
        
        return (
          <div key={tactic} className="relative">
            <h4 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-4 ml-2 flex items-center gap-2">
              <ShieldAlert className="w-3 h-3" /> {tactic}
            </h4>
            <div className="relative border-l border-border/50 ml-4 space-y-4 py-1">
              {tacticStages.map((stage) => {
                const isSelected = selectedStageId === stage.id;

                return (
                  <div key={stage.id} className="relative pl-6 group">
                    {/* Timeline Node */}
                    <div className={`absolute -left-[11px] top-1 rounded-full border-4 border-background p-0.5 ${isSelected ? 'bg-primary' : 'bg-muted-foreground'}`}>
                      <CircleDot className={`w-3 h-3 ${isSelected ? 'text-primary-foreground' : 'text-background'}`} />
                    </div>

                    {/* Stage Card */}
                    <button
                      onClick={() => onSelectStage(stage)}
                      className={`w-full text-left p-3 rounded-lg border transition-all ${
                        isSelected 
                          ? 'border-primary bg-primary/5 shadow-sm' 
                          : 'border-border/50 bg-card hover:border-primary/50'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h4 className="font-semibold text-foreground flex items-center gap-2 text-sm">
                            Stage {stage.stage_number}: {stage.attack_type || "Unknown Tactic"}
                          </h4>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {safeFormatStageTime(stage.timestamp)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <SeverityBadge severity={stage.severity || "Informational"} />
                          <ChevronRight className={`w-4 h-4 text-muted-foreground transition-transform ${isSelected ? 'translate-x-1 text-primary' : ''}`} />
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-2">
                        {stage.description || "No description provided."}
                      </p>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
