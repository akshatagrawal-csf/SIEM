import { useState } from "react";
import { PageHeader } from "@/components/ui-custom/PageHeader";
import { useAnalyticsDashboardData } from "@/hooks/useAnalytics";
import { LoadingSkeleton } from "@/components/ui-custom/LoadingSkeleton";
import { Button } from "@/components/ui/button";

import { AnalyticsFilters } from "./components/AnalyticsFilters";
import { AnalyticsSummaryCards } from "./components/AnalyticsSummaryCards";
import { ThreatTrendChart } from "./components/ThreatTrendChart";
import { SeverityDistributionChart } from "./components/SeverityDistributionChart";
import { AttackCategoryChart } from "./components/AttackCategoryChart";
import { TopSourceIPsTable } from "./components/TopSourceIPsTable";
import { TopAssetsTable } from "./components/TopAssetsTable";
import { MitreAttackOverview } from "./components/MitreAttackOverview";

export function AnalyticsPage() {
  const [days, setDays] = useState(30);

  const { data, isLoading, isError, refetch } = useAnalyticsDashboardData(days);

  if (isLoading) {
    return (
      <div className="space-y-8 p-4 sm:p-8">
        <PageHeader title="Threat Analytics" description="Loading advanced analytics..." />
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

  if (isError || !data) {
    return (
      <div className="space-y-8 p-4 sm:p-8">
        <PageHeader title="Threat Analytics" description="Error loading data" />
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-6 text-destructive text-center">
          <p className="mb-4">Failed to load analytics data. Please check your backend connection.</p>
          <Button variant="outline" onClick={() => refetch()}>Retry Connection</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
      <PageHeader 
        title="Threat Analytics" 
        description="Comprehensive analysis of security events, threat trends, and risk distribution." 
      />

      <AnalyticsFilters days={days} setDays={setDays} />
      
      <AnalyticsSummaryCards 
        eventStats={data.eventStats} 
        alertStats={data.alertStats} 
        riskScore={data.riskScore} 
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ThreatTrendChart data={data.timeline} />
        </div>
        <div className="lg:col-span-1">
          <SeverityDistributionChart data={data.severityThreats} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <AttackCategoryChart data={data.typeThreats} />
        </div>
        <div className="lg:col-span-2">
          <MitreAttackOverview />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <TopSourceIPsTable data={data.topIps} />
        <TopAssetsTable data={data.topPorts} />
      </div>

    </div>
  );
}
