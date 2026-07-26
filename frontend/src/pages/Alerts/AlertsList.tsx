import { useState, useEffect } from "react";
import { PageHeader } from "@/components/ui-custom/PageHeader";
import { useAlertsQuery } from "@/hooks/useAlerts";
import { AlertsTable } from "./AlertsTable";
import { Pagination } from "@/components/ui-custom/Pagination";
import { LoadingSkeleton } from "@/components/ui-custom/LoadingSkeleton";
import { SearchBox } from "@/components/ui-custom/SearchBox";

export function AlertsList() {
  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [severity, setSeverity] = useState("All");
  const [status, setStatus] = useState("All");

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1); // Reset page on new search
    }, 500);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, isLoading, isError, isFetching } = useAlertsQuery({
    page,
    pageSize,
    search: debouncedSearch,
    severity,
    status,
  });

  const handleFilterChange = (setter: any, value: string) => {
    setter(value);
    setPage(1); // Reset to first page on filter change
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12">
      <PageHeader 
        title="Alert Management" 
        description="Triage, investigate, and respond to security alerts" 
      />

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-card p-4 rounded-xl border border-border/50 shadow-sm">
        <div className="w-full sm:max-w-xs">
          <SearchBox 
            placeholder="Search title, source IP..." 
            value={search}
            onChange={setSearch}
          />
        </div>
        
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <div className="flex flex-col space-y-1">
            <span className="text-[10px] uppercase text-muted-foreground font-semibold px-1">Severity</span>
            <select 
              className="bg-background border border-border/50 rounded-md text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary/50 text-foreground"
              value={severity}
              onChange={(e) => handleFilterChange(setSeverity, e.target.value)}
            >
              <option value="All">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div className="flex flex-col space-y-1">
            <span className="text-[10px] uppercase text-muted-foreground font-semibold px-1">Status</span>
            <select 
              className="bg-background border border-border/50 rounded-md text-sm px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary/50 text-foreground"
              value={status}
              onChange={(e) => handleFilterChange(setStatus, e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="New">New</option>
              <option value="Acknowledged">Acknowledged</option>
              <option value="Investigating">Investigating</option>
              <option value="Resolved">Resolved</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
          
          <div className="flex flex-col space-y-1">
            <span className="text-[10px] uppercase text-muted-foreground font-semibold px-1">Date Range</span>
            <select 
              className="bg-muted border border-border/50 rounded-md text-sm px-3 py-1.5 text-muted-foreground opacity-70 cursor-not-allowed"
              disabled
              title="Backend date filtering not available in this phase"
            >
              <option>All Time</option>
              <option>Last 24h</option>
              <option>Last 7 days</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className={`transition-opacity duration-200 ${isFetching && !isLoading ? "opacity-60" : "opacity-100"}`}>
        {isLoading ? (
          <LoadingSkeleton type="table" />
        ) : isError ? (
          <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-6 text-destructive">
            Failed to load alerts. Please check your network or try again.
          </div>
        ) : (
          <>
            <AlertsTable alerts={data?.alerts || []} />
            
            <div className="flex flex-col sm:flex-row items-center justify-between mt-4 text-sm text-muted-foreground px-2">
              <div>
                Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, data?.total || 0)} of {data?.total || 0} alerts
              </div>
              <Pagination 
                currentPage={page} 
                totalPages={data?.total_pages || 1} 
                onPageChange={setPage} 
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
