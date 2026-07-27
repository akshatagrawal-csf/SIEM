import { Search, Info } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface EventFiltersProps {
  search: string;
  setSearch: (val: string) => void;
  severity: string;
  setSeverity: (val: string) => void;
  eventType: string;
  setEventType: (val: string) => void;
  dateFrom: string;
  setDateFrom: (val: string) => void;
  dateTo: string;
  setDateTo: (val: string) => void;
}

export function EventFilters({
  search, setSearch, severity, setSeverity, eventType, setEventType, dateFrom, setDateFrom, dateTo, setDateTo
}: EventFiltersProps) {
  return (
    <div className="bg-card border border-border/50 rounded-xl p-4 shadow-sm space-y-4">
      <div className="flex flex-col md:flex-row gap-4">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search by IP, event type, or username..." 
            className="pl-9 bg-background/50"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        
        {/* Severity Filter */}
        <div className="w-full md:w-40">
          <select 
            className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background/50 px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
          >
            <option value="">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>

        {/* Event Type Filter */}
        <div className="w-full md:w-48">
          <select 
            className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background/50 px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            value={eventType}
            onChange={(e) => setEventType(e.target.value)}
          >
            <option value="">All Event Types</option>
            <option value="login_success">Login Success</option>
            <option value="login_failure">Login Failure</option>
            <option value="privilege_escalation">Privilege Escalation</option>
            <option value="data_exfiltration">Data Exfiltration</option>
            <option value="malware_detected">Malware Detected</option>
          </select>
        </div>

        {/* Status Filter (Disabled) */}
        <div className="w-full md:w-40 relative group">
          <select 
            className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-muted/50 px-3 py-2 text-sm ring-offset-background cursor-not-allowed opacity-60"
            disabled
          >
            <option value="">All Statuses</option>
          </select>
          {/* Tooltip on hover */}
          <div className="absolute hidden group-hover:block bottom-full left-1/2 -translate-x-1/2 mb-2 w-max max-w-xs p-2 bg-zinc-800 text-zinc-100 text-xs rounded shadow-lg z-20">
            <div className="flex items-center gap-1">
              <Info className="w-3 h-3" />
              Filter not supported by current API version.
            </div>
          </div>
        </div>
      </div>
      
      <div className="flex flex-col md:flex-row gap-4 items-center">
        <div className="flex items-center gap-2 w-full md:w-auto">
          <span className="text-sm text-muted-foreground w-12">From:</span>
          <Input 
            type="datetime-local" 
            className="bg-background/50"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2 w-full md:w-auto">
          <span className="text-sm text-muted-foreground w-12">To:</span>
          <Input 
            type="datetime-local" 
            className="bg-background/50"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
        </div>
        <div className="flex-1" />
        <Button 
          variant="outline" 
          onClick={() => {
            setSearch("");
            setSeverity("");
            setEventType("");
            setDateFrom("");
            setDateTo("");
          }}
        >
          Clear Filters
        </Button>
      </div>
    </div>
  );
}
