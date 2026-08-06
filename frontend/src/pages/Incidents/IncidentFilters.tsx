import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

interface IncidentFiltersProps {
  search: string;
  onSearchChange: (val: string) => void;
  status: string;
  onStatusChange: (val: string) => void;
  severity: string;
  onSeverityChange: (val: string) => void;
}

export function IncidentFilters({
  search,
  onSearchChange,
  status,
  onStatusChange,
  severity,
  onSeverityChange,
}: IncidentFiltersProps) {
  return (
    <div className="bg-card border border-border/50 rounded-xl p-4 shadow-sm space-y-4">
      <div className="flex flex-col md:flex-row gap-4">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search incidents by title or source IP..." 
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 bg-muted/30 border-border/50"
          />
        </div>
        
        {/* Severity Filter */}
        <div className="w-full md:w-48">
          <select 
            value={severity}
            onChange={(e) => onSeverityChange(e.target.value)}
            className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-muted/30 px-3 py-2 text-sm ring-offset-background cursor-pointer hover:border-primary/50 transition-colors"
          >
            <option value="All">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>

        {/* Status Filter */}
        <div className="w-full md:w-48">
          <select 
            value={status}
            onChange={(e) => onStatusChange(e.target.value)}
            className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-muted/30 px-3 py-2 text-sm ring-offset-background cursor-pointer hover:border-primary/50 transition-colors"
          >
            <option value="All">All Statuses</option>
            <option value="new">New</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="investigating">Investigating</option>
            <option value="escalated">Escalated</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      </div>
    </div>
  );
}
