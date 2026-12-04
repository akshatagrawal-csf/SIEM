import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Crosshair, Terminal, Server, Key, Unlock, HardDriveDownload, ShieldAlert } from "lucide-react";
import { fetchAlerts } from "@/api/alerts";
import { fetchRules } from "@/api/rules";

const SEVERITY_RANK: Record<string, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
  informational: 0,
};

function getTacticIcon(tactic: string) {
  const t = tactic.toLowerCase();
  if (t.includes("recon")) return Crosshair;
  if (t.includes("initial")) return Key;
  if (t.includes("credential")) return Unlock;
  if (t.includes("privilege")) return Terminal;
  if (t.includes("exfiltration")) return HardDriveDownload;
  if (t.includes("lateral")) return Server;
  return ShieldAlert;
}

export function MitreAttackOverview() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["mitreOverview"],
    queryFn: async () => {
      const [alertsRes, rulesRes] = await Promise.all([
        fetchAlerts({ page: 1, pageSize: 100 }),
        fetchRules({ page: 1, pageSize: 100 }),
      ]);
      return { alertsRes, rulesRes };
    },
    refetchInterval: 30000,
  });

  const { items, totalAlerts, configuredRuleCount } = useMemo(() => {
    const alerts = data?.alertsRes?.alerts || [];
    const rules = data?.rulesRes?.rules || [];
    const grouped = new Map<
      string,
      {
        key: string;
        tactic: string;
        technique: string;
        alertCount: number;
        ruleCount: number;
        severity: string;
      }
    >();

    for (const alert of alerts) {
      if (!alert.mitre_tactic && !alert.mitre_technique) continue;
      const tactic = alert.mitre_tactic || "Unmapped Tactic";
      const technique = alert.mitre_technique || "Unmapped Technique";
      const key = `${tactic}::${technique}`;
      const existing = grouped.get(key);
      const sev = alert.severity || "Informational";

      if (!existing) {
        grouped.set(key, {
          key,
          tactic,
          technique,
          alertCount: 1,
          ruleCount: 0,
          severity: sev,
        });
      } else {
        existing.alertCount += 1;
        if ((SEVERITY_RANK[sev.toLowerCase()] ?? 0) > (SEVERITY_RANK[existing.severity.toLowerCase()] ?? 0)) {
          existing.severity = sev;
        }
      }
    }

    let rulesWithMitre = 0;
    for (const rule of rules) {
      if (!rule.mitre_tactic && !rule.mitre_technique) continue;
      rulesWithMitre += 1;
      const tactic = rule.mitre_tactic || "Unmapped Tactic";
      const technique = rule.mitre_technique || "Unmapped Technique";
      const key = `${tactic}::${technique}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.ruleCount += 1;
      } else {
        grouped.set(key, {
          key,
          tactic,
          technique,
          alertCount: 0,
          ruleCount: 1,
          severity: rule.severity || "Medium",
        });
      }
    }

    const sorted = Array.from(grouped.values()).sort(
      (a, b) => b.alertCount - a.alertCount || b.ruleCount - a.ruleCount
    );

    return {
      items: sorted,
      totalAlerts: data?.alertsRes?.total ?? alerts.length,
      configuredRuleCount: rulesWithMitre,
    };
  }, [data]);

  const getSevColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case "critical":
        return { bg: "bg-[#d83535]", text: "text-[#d83535]" };
      case "high":
        return { bg: "bg-orange-500", text: "text-orange-500" };
      case "medium":
        return { bg: "bg-yellow-500", text: "text-yellow-500" };
      default:
        return { bg: "bg-[#06b6d4]", text: "text-[#06b6d4]" };
    }
  };

  if (isLoading) {
    return (
      <div className="w-full h-full flex items-center justify-center p-8 font-['DM_Mono',monospace] text-xs text-zinc-500 animate-pulse uppercase tracking-widest">
        // LOADING MITRE ATT&amp;CK TELEMETRY...
      </div>
    );
  }

  if (isError) {
    return (
      <div className="w-full h-full flex items-center justify-center p-8 font-['DM_Mono',monospace] text-xs text-[#d83535] uppercase tracking-widest">
        Failed to load MITRE ATT&amp;CK metadata from alerts and rules.
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-8 font-['DM_Mono',monospace] text-center gap-2">
        <span className="text-xs text-zinc-400 uppercase tracking-widest">
          No MITRE ATT&amp;CK mapped alerts or rules recorded yet
        </span>
        <span className="text-[11px] text-zinc-600">
          Map MITRE tactics and techniques on detection rules or ingest matching telemetry to populate this view.
        </span>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col font-['DM_Mono',monospace]">
      <div className="flex items-center justify-between px-2 pb-2 text-[10px] text-zinc-500 uppercase tracking-widest">
        <span>Observed in latest {Math.min(totalAlerts, 100)} alerts • {configuredRuleCount} mapped rules</span>
        {totalAlerts > 100 && <span className="text-amber-400">Showing latest 100 alerts</span>}
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar pt-1 pr-1">
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-[1px] bg-zinc-900 border border-zinc-900">
          {items.map((item) => {
            const Icon = getTacticIcon(item.tactic);
            const colors = getSevColor(item.severity);

            return (
              <div
                key={item.key}
                className="group p-5 bg-[#030303] hover:bg-[#050505] transition-colors flex flex-col justify-between gap-6 relative"
              >
                <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-zinc-700 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />

                <div className="flex flex-col gap-3 min-w-0">
                  <div className="flex items-start gap-4">
                    <div className={`w-8 h-8 bg-zinc-900 border ${colors.text.replace("text", "border")}/30 flex items-center justify-center shrink-0`}>
                      <Icon className={`w-3.5 h-3.5 ${colors.text}`} />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className={`text-[10px] uppercase tracking-widest ${colors.text} leading-tight truncate`}>
                        {item.tactic}
                      </span>
                      <span className="text-[12px] font-semibold text-[#f4f4f5] tracking-wide mt-1 line-clamp-2">
                        {item.technique}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-auto border-t border-zinc-900 pt-3">
                  <span className="flex items-center gap-2 text-[9px] uppercase tracking-widest text-zinc-500">
                    <span className={`w-1.5 h-1.5 rounded-none ${colors.bg}`} />
                    CLASS: {item.severity}
                  </span>

                  <div className="flex items-center gap-3">
                    <span className="text-[9px] uppercase tracking-widest text-zinc-500">
                      RULES: {item.ruleCount}
                    </span>
                    <div className="w-[1px] h-3 bg-zinc-800" />
                    <span className="text-[11px] font-bold text-[#f4f4f5]">
                      ALERTS: {item.alertCount}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
