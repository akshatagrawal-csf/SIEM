import { useState, useMemo } from "react";
import { format } from "date-fns";
import { ArrowUpDown, AlertCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface AlertsTableProps {
  alerts: any[];
}

type SortField = "created_at" | "severity" | "status" | "updated_at";
type SortOrder = "asc" | "desc";

function SeverityBadge({ severity }: { severity: string }) {
  const map: Record<string, string> = {
    critical: "bg-destructive text-destructive-foreground ring-destructive",
    high: "bg-warning text-warning-foreground ring-warning",
    medium: "bg-info text-info-foreground ring-info",
    low: "bg-success text-success-foreground ring-success",
  };
  return (
    <span className={`px-2 py-1 text-[10px] uppercase font-bold tracking-wider rounded-md ring-1 ring-inset ${map[severity?.toLowerCase()] || "bg-muted text-muted-foreground ring-border"}`}>
      {severity}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className="px-2 py-1 text-[10px] uppercase font-bold tracking-wider rounded-md bg-muted text-muted-foreground ring-1 ring-inset ring-border">
      {status}
    </span>
  );
}

export function AlertsTable({ alerts }: AlertsTableProps) {
  const navigate = useNavigate();
  const [sortField, setSortField] = useState<SortField>("created_at");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const severityWeight: Record<string, number> = {
    critical: 4, high: 3, medium: 2, low: 1
  };

  const sortedAlerts = useMemo(() => {
    return [...alerts].sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      if (sortField === "severity") {
        valA = severityWeight[a.severity?.toLowerCase()] || 0;
        valB = severityWeight[b.severity?.toLowerCase()] || 0;
      } else if (sortField === "created_at" || sortField === "updated_at") {
        valA = new Date(valA || 0).getTime();
        valB = new Date(valB || 0).getTime();
      }

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [alerts, sortField, sortOrder]);

  if (alerts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-muted-foreground bg-card border border-border/50 rounded-xl shadow-sm">
        <AlertCircle className="h-10 w-10 mb-4 opacity-50" />
        <p className="text-sm font-medium">No alerts found matching your criteria.</p>
      </div>
    );
  }

  const SortIcon = ({ field }: { field: SortField }) => (
    <ArrowUpDown 
      className={`ml-1 h-3 w-3 inline-block transition-colors ${sortField === field ? "text-primary" : "text-muted-foreground group-hover:text-foreground"}`} 
    />
  );

  return (
    <div className="rounded-xl border border-border/50 bg-card shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-muted-foreground uppercase bg-muted/30 sticky top-0 backdrop-blur-sm">
            <tr>
              <th className="px-4 py-3 font-medium whitespace-nowrap">ID</th>
              <th 
                className="px-4 py-3 font-medium whitespace-nowrap cursor-pointer group hover:bg-muted/50 transition-colors"
                onClick={() => handleSort("severity")}
              >
                Severity <SortIcon field="severity" />
              </th>
              <th className="px-4 py-3 font-medium whitespace-nowrap">Title</th>
              <th className="px-4 py-3 font-medium whitespace-nowrap">Source IP</th>
              <th className="px-4 py-3 font-medium whitespace-nowrap">Dest IP</th>
              <th 
                className="px-4 py-3 font-medium whitespace-nowrap cursor-pointer group hover:bg-muted/50 transition-colors"
                onClick={() => handleSort("status")}
              >
                Status <SortIcon field="status" />
              </th>
              <th 
                className="px-4 py-3 font-medium whitespace-nowrap cursor-pointer group hover:bg-muted/50 transition-colors"
                onClick={() => handleSort("created_at")}
              >
                Created At <SortIcon field="created_at" />
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {sortedAlerts.map((alert) => (
              <tr 
                key={alert.id} 
                className="hover:bg-muted/20 transition-colors cursor-pointer group"
                onClick={() => navigate(`/dashboard/alerts/${alert.id}`)}
              >
                <td className="px-4 py-3 text-muted-foreground">#{alert.id}</td>
                <td className="px-4 py-3">
                  <SeverityBadge severity={alert.severity} />
                </td>
                <td className="px-4 py-3 font-medium text-foreground group-hover:text-primary transition-colors max-w-[200px] truncate" title={alert.title}>
                  {alert.title}
                </td>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{alert.source_ip || "-"}</td>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{alert.destination_ip || "-"}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={alert.status} />
                </td>
                <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                  {format(new Date(alert.created_at), "MMM d, HH:mm:ss")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
