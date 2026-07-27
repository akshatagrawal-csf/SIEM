import { MetricCard } from "@/components/ui-custom/MetricCard";
import { ShieldAlert, Activity, AlertTriangle, ShieldCheck, ShieldHalf, ActivitySquare } from "lucide-react";

interface AnalyticsSummaryCardsProps {
  eventStats: any;
  alertStats: any;
  riskScore: any;
}

export function AnalyticsSummaryCards({ eventStats, alertStats, riskScore }: AnalyticsSummaryCardsProps) {
  const activeAlerts = (alertStats?.new || 0) + (alertStats?.investigating || 0) + (alertStats?.escalated || 0);

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      <MetricCard
        title="Total Threats"
        value={eventStats?.malicious_count?.toLocaleString() || "0"}
        icon={<Activity className="h-4 w-4 text-info" />}
        description="All time malicious events"
      />
      <MetricCard
        title="Active Alerts"
        value={activeAlerts.toLocaleString() || "0"}
        icon={<ShieldAlert className="h-4 w-4 text-warning" />}
        description="Awaiting resolution"
      />
      <MetricCard
        title="Resolved Alerts"
        value={alertStats?.resolved?.toLocaleString() || "0"}
        icon={<ShieldCheck className="h-4 w-4 text-success" />}
        description="Successfully mitigated"
      />
      <MetricCard
        title="Average Risk Score"
        value={Math.round(riskScore?.avg_score || 0).toString()}
        icon={<ActivitySquare className="h-4 w-4 text-primary" />}
        description="Across all entities"
      />
      <MetricCard
        title="Critical Threats"
        value={eventStats?.critical?.toLocaleString() || "0"}
        icon={<AlertTriangle className="h-4 w-4 text-destructive" />}
        description="Priority 1 incidents"
      />
      <MetricCard
        title="High Threats"
        value={eventStats?.high?.toLocaleString() || "0"}
        icon={<AlertTriangle className="h-4 w-4 text-warning" />}
        description="Priority 2 incidents"
      />
      <MetricCard
        title="Medium Threats"
        value={eventStats?.medium?.toLocaleString() || "0"}
        icon={<ShieldHalf className="h-4 w-4 text-info" />}
        description="Priority 3 incidents"
      />
      <MetricCard
        title="Low Threats"
        value={eventStats?.low?.toLocaleString() || "0"}
        icon={<ShieldHalf className="h-4 w-4 text-success" />}
        description="Priority 4 incidents"
      />
    </div>
  );
}
