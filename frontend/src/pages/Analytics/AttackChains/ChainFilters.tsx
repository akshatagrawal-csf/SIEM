import { Search, Info } from "lucide-react";
import { Input } from "@/components/ui/input";

export function ChainFilters() {
  return (
    <div className="bg-card border border-border/50 rounded-xl p-4 shadow-sm space-y-4">
      <div className="flex flex-col md:flex-row gap-4 relative group">
        <div className="absolute inset-0 z-10" /> {/* Overlay to capture hover over disabled area */}
        
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50" />
          <Input 
            placeholder="Search by chain name, IP, or username..." 
            className="pl-9 bg-muted/30 cursor-not-allowed opacity-60"
            disabled
          />
        </div>
        
        {/* Severity Filter */}
        <div className="w-full md:w-40">
          <select 
            className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-muted/30 px-3 py-2 text-sm ring-offset-background cursor-not-allowed opacity-60"
            disabled
          >
            <option value="">All Severities</option>
          </select>
        </div>

        {/* MITRE Tactic Filter */}
        <div className="w-full md:w-48">
          <select 
            className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-muted/30 px-3 py-2 text-sm ring-offset-background cursor-not-allowed opacity-60"
            disabled
          >
            <option value="">All Tactics</option>
          </select>
        </div>

        {/* Tooltip on hover */}
        <div className="absolute hidden group-hover:block top-full mt-2 left-1/2 -translate-x-1/2 w-max max-w-xs p-2 bg-zinc-800 text-zinc-100 text-xs rounded shadow-lg z-20">
          <div className="flex items-center gap-1">
            <Info className="w-3 h-3" />
            Filtering is not supported by the current API version.
          </div>
        </div>
      </div>
      
      <div className="flex flex-col md:flex-row gap-4 items-center relative group">
        <div className="absolute inset-0 z-10" /> {/* Overlay */}
        <div className="flex items-center gap-2 w-full md:w-auto opacity-60">
          <span className="text-sm text-muted-foreground w-12">From:</span>
          <Input type="datetime-local" className="bg-muted/30 cursor-not-allowed" disabled />
        </div>
        <div className="flex items-center gap-2 w-full md:w-auto opacity-60">
          <span className="text-sm text-muted-foreground w-12">To:</span>
          <Input type="datetime-local" className="bg-muted/30 cursor-not-allowed" disabled />
        </div>
      </div>
    </div>
  );
}
