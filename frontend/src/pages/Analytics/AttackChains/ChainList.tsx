import type { AttackChainResponse } from "@/api/chains";
import { format, differenceInMinutes, differenceInHours } from "date-fns";
import { Link2, ShieldAlert, Target, Shield, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SeverityBadge } from "@/components/ui-custom/SeverityBadge";
import { StatusBadge } from "@/components/ui-custom/StatusBadge";

interface ChainListProps {
  chains: AttackChainResponse[];
  onSelectChain: (chain: AttackChainResponse) => void;
}

export function ChainList({ chains, onSelectChain }: ChainListProps) {
  if (!chains || chains.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center bg-card border border-border/50 rounded-xl shadow-sm">
        <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
          <Link2 className="h-6 w-6 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-semibold mb-2">No attack chains detected</h3>
        <p className="text-sm text-muted-foreground max-w-sm mb-6">
          The correlation engine has not detected any multi-stage attacks in the current dataset.
        </p>
      </div>
    );
  }

  const safeParseDate = (dateStr?: string) => {
    if (!dateStr) return null;
    try {
      const d = new Date(dateStr);
      return isNaN(d.getTime()) ? null : d;
    } catch {
      return null;
    }
  };

  const formatDuration = (start?: string, end?: string) => {
    const startDate = safeParseDate(start);
    const endDate = safeParseDate(end);
    if (!startDate || !endDate) return "Active";
    try {
      const hours = differenceInHours(endDate, startDate);
      if (hours > 0) return `${hours} hours`;
      const mins = differenceInMinutes(endDate, startDate);
      return `${Math.max(1, mins)} mins`;
    } catch {
      return "Active";
    }
  };

  const formatDateDisplay = (dateStr?: string) => {
    const d = safeParseDate(dateStr);
    if (!d) return "Just now";
    try {
      return format(d, "MMM dd, yyyy HH:mm");
    } catch {
      return "Just now";
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {chains.map((chain) => (
        <div 
          key={chain.id} 
          className="bg-card border border-border/50 rounded-xl shadow-sm hover:shadow-md transition-shadow hover:border-primary/30 flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="p-5 border-b border-border/30 bg-muted/5 flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Link2 className="w-4 h-4 text-primary" />
                <h3 className="font-semibold text-foreground">
                  {chain.name || `Attack Chain #${chain.id}`}
                </h3>
              </div>
              <div className="text-xs text-muted-foreground flex items-center gap-2">
                <Clock className="w-3 h-3" />
                {formatDateDisplay(chain.start_time)} 
                <span className="opacity-50">•</span> 
                Duration: {formatDuration(chain.start_time, chain.end_time)}
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <StatusBadge status={chain.status || "active"} />
              <SeverityBadge severity={chain.severity || "Low"} />
            </div>
          </div>

          {/* Body */}
          <div className="p-5 grid grid-cols-2 md:grid-cols-4 gap-4 bg-background">
            <div className="flex flex-col">
              <span className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                <ShieldAlert className="w-3 h-3" /> Risk Score
              </span>
              <span className={`text-lg font-bold ${chain.risk_score && chain.risk_score >= 70 ? 'text-destructive' : 'text-foreground'}`}>
                {chain.risk_score || "N/A"}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                <Target className="w-3 h-3" /> Target System
              </span>
              <span className="text-sm font-medium truncate" title={chain.target_system}>
                {chain.target_system || "Unknown"}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                <Shield className="w-3 h-3" /> Source IP
              </span>
              <span className="text-sm font-mono truncate" title={chain.source_ip}>
                {chain.source_ip || "Unknown"}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-xs text-muted-foreground mb-1">Stages</span>
              <div className="flex gap-1">
                {Array.from({ length: Math.min(chain.stages.length, 5) }).map((_, i) => (
                  <div key={i} className="w-2 h-6 bg-primary rounded-sm opacity-80" />
                ))}
                {chain.stages.length > 5 && (
                  <span className="text-xs text-muted-foreground ml-1 self-center">+{chain.stages.length - 5}</span>
                )}
                {chain.stages.length === 0 && <span className="text-sm">0</span>}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-border/30 bg-muted/10 flex items-center justify-between mt-auto">
            <div className="text-xs text-muted-foreground italic">
              Contains {chain.stages.length} correlated events
            </div>
            <Button size="sm" variant="outline" onClick={() => onSelectChain(chain)}>
              Analyze Chain
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
