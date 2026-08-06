import type { IncidentResponse } from "@/api/incidents";
import { format, parseISO } from "date-fns";
import { SeverityBadge } from "@/components/ui-custom/SeverityBadge";
import { StatusBadge } from "@/components/ui-custom/StatusBadge";
import { ShieldAlert } from "lucide-react";

interface IncidentsTableProps {
  incidents: IncidentResponse[];
  onSelectIncident: (incident: IncidentResponse) => void;
}

export function IncidentsTable({ incidents, onSelectIncident }: IncidentsTableProps) {
  if (incidents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-card rounded-xl border border-border/50 shadow-sm text-muted-foreground">
        <ShieldAlert className="h-12 w-12 mb-4 opacity-20 text-primary" />
        <h3 className="text-lg font-medium text-foreground">No Incidents Found</h3>
        <p className="text-sm mt-1 max-w-md text-center">
          Try adjusting your search or filters to see more results.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-card border border-border/50 rounded-xl shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b border-border/50">
            <tr>
              {["ID", "Title", "Severity", "Status", "Analyst", "Source", "Created", "Last Updated"].map((head) => (
                <th key={head} className="px-4 py-3 font-semibold text-muted-foreground">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {incidents.map((incident) => (
              <tr 
                key={incident.id} 
                className="hover:bg-muted/30 transition-colors cursor-pointer group"
                onClick={() => onSelectIncident(incident)}
              >
                <td className="px-4 py-3 font-mono text-primary font-medium">#{incident.id}</td>
                <td className="px-4 py-3 font-medium text-foreground truncate max-w-[200px]" title={incident.title}>
                  {incident.title}
                </td>
                <td className="px-4 py-3">
                  <SeverityBadge severity={incident.severity} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={incident.status} />
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {incident.assigned_to_username || "Unassigned"}
                </td>
                <td className="px-4 py-3 font-mono text-xs">
                  {incident.source_ip || incident.source || "System"}
                </td>
                <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                  {incident.created_at ? format(parseISO(incident.created_at), "MMM dd, HH:mm") : "Unknown"}
                </td>
                <td className="px-4 py-3 text-muted-foreground whitespace-nowrap group-hover:text-foreground transition-colors">
                  {incident.updated_at ? format(parseISO(incident.updated_at), "MMM dd, HH:mm") : "Unknown"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
