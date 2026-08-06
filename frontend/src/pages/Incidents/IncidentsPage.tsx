import { useState } from "react";
import { PageHeader } from "@/components/ui-custom/PageHeader";
import { useIncidents } from "@/hooks/useIncidents";
import { LoadingSkeleton } from "@/components/ui-custom/LoadingSkeleton";
import { Button } from "@/components/ui/button";
import type { IncidentResponse } from "@/api/incidents";

import { IncidentFilters } from "./IncidentFilters";
import { IncidentsTable } from "./IncidentsTable";
import { IncidentDrawer } from "./IncidentDrawer";

export function IncidentsPage() {
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("All");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, refetch } = useIncidents({
    search,
    severity,
    status,
    page,
    page_size: 50
  });

  const [selectedIncident, setSelectedIncident] = useState<IncidentResponse | null>(null);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12 relative">
      <PageHeader 
        title="Incident Management" 
        description="Investigate, track, and manage security incidents and correlated alerts." 
      />

      <IncidentFilters 
        search={search}
        onSearchChange={(val) => { setSearch(val); setPage(1); }}
        status={status}
        onStatusChange={(val) => { setStatus(val); setPage(1); }}
        severity={severity}
        onSeverityChange={(val) => { setSeverity(val); setPage(1); }}
      />

      {isLoading ? (
        <div className="space-y-4">
          <LoadingSkeleton type="table" />
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-6 text-destructive text-center">
          <p className="mb-4">Failed to load incidents. Please check your backend connection.</p>
          <Button variant="outline" onClick={() => refetch()}>Retry Connection</Button>
        </div>
      ) : (
        <>
          <IncidentsTable 
            incidents={data?.alerts || []} 
            onSelectIncident={setSelectedIncident} 
          />
          
          {data && data.total_pages > 1 && (
            <div className="flex justify-between items-center bg-card p-4 rounded-xl border border-border/50">
              <span className="text-sm text-muted-foreground">
                Showing page {data.page} of {data.total_pages} ({data.total} total incidents)
              </span>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm"
                  disabled={data.page <= 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button 
                  variant="outline" 
                  size="sm"
                  disabled={data.page >= data.total_pages}
                  onClick={() => setPage(p => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <IncidentDrawer
        incident={selectedIncident}
        open={!!selectedIncident}
        onOpenChange={(open) => !open && setSelectedIncident(null)}
      />
    </div>
  );
}
