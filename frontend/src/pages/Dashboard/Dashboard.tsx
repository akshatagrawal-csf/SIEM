import { PageHeader } from "@/components/ui-custom/PageHeader";
import { MetricCard } from "@/components/ui-custom/MetricCard";
import { SectionHeader } from "@/components/ui-custom/SectionHeader";
import { ShieldAlert, Activity, AlertTriangle, ShieldHalf, Info, Terminal } from "lucide-react";
import { useDashboardKPIs } from "@/hooks/useDashboardData";
import { RecentAlertsList } from "@/components/ui-custom/RecentAlertsList";
import { LiveEventFeed } from "@/components/ui-custom/LiveEventFeed";
import { SeverityChart } from "@/components/ui-custom/SeverityChart";
import { LoadingSkeleton } from "@/components/ui-custom/LoadingSkeleton";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

import { EventTimelinePlaceholder } from "@/components/ui-custom/EventTimelinePlaceholder";

export function Dashboard() {
  const { data, isLoading, isError } = useDashboardKPIs();

  if (isLoading) {
    return (
      <div className="space-y-8 p-4 sm:p-8">
        <PageHeader title="SOC Overview" description="Loading real-time metrics..." />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <LoadingSkeleton type="card" />
          <LoadingSkeleton type="card" />
          <LoadingSkeleton type="card" />
          <LoadingSkeleton type="card" />
        </div>
        <LoadingSkeleton type="card" />
        <div className="grid gap-6 lg:grid-cols-3">
          <LoadingSkeleton type="card" />
          <LoadingSkeleton type="card" />
          <LoadingSkeleton type="card" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-8 p-4 sm:p-8">
        <PageHeader title="SOC Overview" description="Error loading data" />
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-6 text-destructive">
          Failed to load dashboard metrics. Please verify your connection to the backend API.
        </div>
      </div>
    );
  }

  const { alertStats, eventStats, ruleStats, riskScore } = data;
  const isFreshTenant = !eventStats?.total || eventStats?.total === 0;

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader 
          title="SOC Overview" 
          description="Real-time security metrics and system status" 
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button asChild variant="outline" className="border-border/50 text-xs h-9">
            <Link to="/dashboard/alerts"><ShieldAlert className="w-3 h-3 mr-2 text-primary" /> View Alerts</Link>
          </Button>
          <Button asChild variant="outline" className="border-border/50 text-xs h-9">
            <Link to="/dashboard/rules"><AlertTriangle className="w-3 h-3 mr-2 text-warning" /> Detection Rules</Link>
          </Button>
          <Button asChild variant="outline" className="border-border/50 text-xs h-9">
            <Link to="/dashboard/hunting"><ShieldHalf className="w-3 h-3 mr-2 text-info" /> Threat Hunting</Link>
          </Button>
        </div>
      </div>
      
      {isFreshTenant && (
        <div className="space-y-4">
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 sm:p-5 text-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-semibold text-foreground">Isolated Workspace Provisioned</h4>
                <p className="text-muted-foreground text-xs mt-0.5 leading-relaxed">
                  This organization has just been created. Each organization starts with an isolated workspace. Security data appears automatically after telemetry is ingested. This demonstrates strict tenant isolation.
                </p>
              </div>
            </div>
            <Button asChild size="sm" variant="outline" className="text-xs shrink-0 border-primary/30 text-primary hover:bg-primary/10">
              <Link to="/dashboard/hunting">
                <Terminal className="w-3.5 h-3.5 mr-1.5" /> Event Explorer
              </Link>
            </Button>
          </div>

          <div className="p-5 rounded-xl border border-border/50 bg-card/60 backdrop-blur-sm space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground font-mono">
              How Organizations Use SentriX
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
              <div className="p-3.5 rounded-lg border border-border/40 bg-muted/20 space-y-2">
                <div className="font-semibold text-primary text-xs font-sans flex items-center justify-between">
                  <span>USE CASE 1: Enterprise SOC (ABC Bank)</span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-normal">
                  Admin registers organization &rarr; SOC analysts login &rarr; Firewall/server logs arrive &rarr; Detection Rules inspect logs &rarr; Alerts generated &rarr; Attack Chains correlate attacks &rarr; Incidents created &rarr; SOC investigates &rarr; Dashboard updates
                </p>
              </div>

              <div className="p-3.5 rounded-lg border border-border/40 bg-muted/20 space-y-2">
                <div className="font-semibold text-accent text-xs font-sans flex items-center justify-between">
                  <span>USE CASE 2: Campus Network (University Network)</span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-normal">
                  University creates organization &rarr; Network admin logs in &rarr; Students generate auth logs &rarr; Failed login attempts detected &rarr; Alerts generated &rarr; Attack Chains correlate brute-force attempts &rarr; Security team blocks attacker &rarr; Dashboard reflects activity
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard 
          title="Total Events" 
          value={eventStats?.total?.toLocaleString() || "0"} 
          icon={<Activity className="h-4 w-4 text-info" />}
          description="All time ingested"
        />
        <MetricCard 
          title="Active Alerts" 
          value={alertStats?.total_active?.toLocaleString() || "0"} 
          icon={<ShieldAlert className="h-4 w-4 text-warning" />}
          description="Awaiting triage"
        />
        <MetricCard 
          title="Critical Alerts" 
          value={alertStats?.severity_distribution?.critical?.toLocaleString() || "0"} 
          icon={<AlertTriangle className="h-4 w-4 text-destructive" />}
          description="Requires immediate action"
        />
        <MetricCard 
          title="Detection Rules" 
          value={ruleStats?.total?.toLocaleString() || "0"} 
          icon={<ShieldHalf className="h-4 w-4 text-primary" />}
          description="Total rules active"
        />
      </div>

      <EventTimelinePlaceholder />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Alerts by Severity Chart */}
        <div className="rounded-xl border border-border/50 bg-card shadow-sm p-6 lg:col-span-1 flex flex-col h-[500px]">
          <SectionHeader title="Alerts by Severity" />
          <div className="flex-1 min-h-0 mt-4 relative">
             <SeverityChart data={alertStats?.severity_distribution || {}} />
             {/* Risk Score Overlay in Center (Optional visually pleasing addition) */}
             <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-3xl font-heading font-bold">{Math.round(riskScore?.avg_score || 0)}</span>
                <span className="text-xs text-muted-foreground uppercase tracking-widest mt-1">Risk Score</span>
             </div>
          </div>
        </div>

        {/* Live Event Feed */}
        <div className="lg:col-span-1">
          <LiveEventFeed />
        </div>

        {/* Recent Alerts */}
        <div className="lg:col-span-1">
          <RecentAlertsList />
        </div>
      </div>
    </div>
  );
}
