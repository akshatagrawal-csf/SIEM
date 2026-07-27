import { format, parseISO } from "date-fns";
import type { SecurityEventResponse } from "@/api/events";
import { Button } from "@/components/ui/button";
import { Search, ArrowUpDown } from "lucide-react";
import { SeverityBadge } from "@/components/ui-custom/SeverityBadge";
import { EventsEmptyState } from "./EventsEmptyState";

interface EventsTableProps {
  events: SecurityEventResponse[];
  page: number;
  totalPages: number;
  setPage: (page: number) => void;
  onEventClick: (event: SecurityEventResponse) => void;
  onClearFilters: () => void;
}

export function EventsTable({ events, page, totalPages, setPage, onEventClick, onClearFilters }: EventsTableProps) {
  if (events.length === 0) {
    return <EventsEmptyState onClearFilters={onClearFilters} />;
  }

  return (
    <div className="rounded-xl border border-border/50 bg-card shadow-sm flex flex-col overflow-hidden">
      <div className="overflow-x-auto max-h-[600px] relative">
        <table className="w-full text-sm text-left">
          <thead className="text-xs uppercase bg-muted/50 text-muted-foreground border-b border-border/50 sticky top-0 z-10 backdrop-blur-sm shadow-sm">
            <tr>
              <th className="px-4 py-3 font-semibold group cursor-not-allowed relative">
                <div className="flex items-center gap-1">
                  Timestamp
                  <ArrowUpDown className="w-3 h-3 opacity-30" />
                </div>
                <div className="absolute hidden group-hover:block bottom-full left-1/2 -translate-x-1/2 mb-1 w-max px-2 py-1 bg-zinc-800 text-zinc-100 text-xs rounded shadow-lg z-20">
                  Sorting is not supported by the current API.
                </div>
              </th>
              <th className="px-4 py-3 font-semibold">Event Type</th>
              <th className="px-4 py-3 font-semibold">Source IP</th>
              <th className="px-4 py-3 font-semibold">Destination Port</th>
              <th className="px-4 py-3 font-semibold group cursor-not-allowed relative">
                <div className="flex items-center gap-1">
                  Severity
                  <ArrowUpDown className="w-3 h-3 opacity-30" />
                </div>
                <div className="absolute hidden group-hover:block bottom-full left-1/2 -translate-x-1/2 mb-1 w-max px-2 py-1 bg-zinc-800 text-zinc-100 text-xs rounded shadow-lg z-20">
                  Sorting is not supported by the current API.
                </div>
              </th>
              <th className="px-4 py-3 font-semibold group cursor-not-allowed relative">
                <div className="flex items-center gap-1">
                  Risk Score
                  <ArrowUpDown className="w-3 h-3 opacity-30" />
                </div>
                <div className="absolute hidden group-hover:block bottom-full right-0 mb-1 w-max px-2 py-1 bg-zinc-800 text-zinc-100 text-xs rounded shadow-lg z-20">
                  Sorting is not supported by the current API.
                </div>
              </th>
              <th className="px-4 py-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/30">
            {events.map((event) => (
              <tr key={event.id} className="bg-card hover:bg-muted/20 transition-colors">
                <td className="px-4 py-3 whitespace-nowrap">
                  {event.timestamp ? format(parseISO(event.timestamp), "MMM dd, HH:mm:ss") : "N/A"}
                </td>
                <td className="px-4 py-3 font-medium text-foreground">{event.event_type}</td>
                <td className="px-4 py-3 font-mono text-xs">{event.source_ip}</td>
                <td className="px-4 py-3">{event.destination_port || "-"}</td>
                <td className="px-4 py-3">
                  <SeverityBadge severity={event.severity || "Low"} />
                </td>
                <td className="px-4 py-3">
                  <span className={`font-medium ${event.risk_score >= 70 ? 'text-destructive' : ''}`}>
                    {Math.round(event.risk_score)}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <Button variant="ghost" size="sm" onClick={() => onEventClick(event)}>
                    <Search className="w-4 h-4 mr-2" />
                    Inspect
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
      {/* Pagination Controls */}
      <div className="flex items-center justify-between px-4 py-3 border-t border-border/50 bg-background/50">
        <span className="text-sm text-muted-foreground">
          Page {page} of {totalPages || 1}
        </span>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page <= 1}
          >
            Previous
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setPage(Math.min(totalPages, page + 1))}
            disabled={page >= totalPages}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
