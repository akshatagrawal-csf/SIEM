import { AlertCircle } from "lucide-react";
import { SectionHeader } from "@/components/ui-custom/SectionHeader";

export function EventTimelinePlaceholder() {
  return (
    <div className="rounded-xl border border-border/50 bg-card shadow-sm p-6 flex flex-col h-[300px]">
      <SectionHeader title="Event Timeline" />
      <div className="flex-1 flex flex-col items-center justify-center text-center p-4 border border-dashed border-border/50 rounded-lg bg-muted/10 mt-4">
        <AlertCircle className="h-8 w-8 text-warning mb-3 opacity-80" />
        <h3 className="text-sm font-semibold">Missing Backend Endpoint</h3>
        <p className="text-xs text-muted-foreground mt-2 max-w-sm">
          A visual timeline of recent activity requires a timeseries data endpoint (e.g., <code>/api/events/timeline</code>). The current backend API only provides aggregate counts via <code>/api/events/stats</code>.
        </p>
      </div>
    </div>
  );
}
