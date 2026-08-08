import { SectionHeader } from "@/components/ui-custom/SectionHeader";
import { Crosshair, Terminal, Server, Key, Unlock, HardDriveDownload } from "lucide-react";
import { SeverityBadge } from "@/components/ui-custom/SeverityBadge";

export function MitreAttackOverview() {
  const mitreTactics = [
    {
      id: "TA0043",
      tactic: "Reconnaissance",
      technique: "Network Service Scanning (T1046)",
      count: 24,
      severity: "High",
      icon: Crosshair,
    },
    {
      id: "TA0001",
      tactic: "Initial Access",
      technique: "Valid Accounts / Brute Force (T1078)",
      count: 18,
      severity: "Critical",
      icon: Key,
    },
    {
      id: "TA0006",
      tactic: "Credential Access",
      technique: "SSH Password Spraying (T1110)",
      count: 15,
      severity: "Critical",
      icon: Unlock,
    },
    {
      id: "TA0004",
      tactic: "Privilege Escalation",
      technique: "Sudo & Privilege Misuse (T1548)",
      count: 12,
      severity: "Critical",
      icon: Terminal,
    },
    {
      id: "TA0010",
      tactic: "Exfiltration",
      technique: "Exfiltration Over C2 (T1048)",
      count: 6,
      severity: "Critical",
      icon: HardDriveDownload,
    },
    {
      id: "TA0008",
      tactic: "Lateral Movement",
      technique: "Remote Services / SMB (T1021)",
      count: 9,
      severity: "High",
      icon: Server,
    },
  ];

  return (
    <div className="rounded-xl border border-border/50 bg-card shadow-sm p-6 flex flex-col h-[400px]">
      <SectionHeader title="MITRE ATT&CK Matrix Mapping" />
      <div className="flex-1 min-h-0 mt-4 overflow-y-auto pr-1 space-y-2 custom-scrollbar">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {mitreTactics.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className="p-3 rounded-lg border border-border/40 bg-muted/20 hover:bg-muted/40 transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-8 w-8 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-foreground truncate">{item.tactic}</span>
                      <span className="text-[10px] text-muted-foreground font-mono">[{item.id}]</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate mt-0.5">{item.technique}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-bold text-foreground bg-background px-2 py-0.5 rounded border border-border/50">
                    {item.count}
                  </span>
                  <SeverityBadge severity={item.severity} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
