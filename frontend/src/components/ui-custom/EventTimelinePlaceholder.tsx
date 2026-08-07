import { Activity } from "lucide-react";
import { SectionHeader } from "@/components/ui-custom/SectionHeader";

export function EventTimelinePlaceholder() {
  return (
    <div className="rounded-xl border border-border/50 bg-card shadow-sm p-6 flex flex-col h-[260px]">
      <SectionHeader title="Event Telemetry Timeline" />
      <div className="flex-1 flex flex-col items-center justify-center text-center p-6 border border-dashed border-border/40 rounded-lg bg-muted/10 mt-4 space-y-2">
        <Activity className="h-8 w-8 text-primary/70 mb-1" />
        <h3 className="text-sm font-semibold text-foreground">No Telemetry Timeline Data Available</h3>
        <p className="text-xs text-muted-foreground max-w-md leading-relaxed">
          No security events are available yet. Once logs are ingested into this organization, dashboards, alerts, attack chains, incidents and analytics will appear automatically.
        </p>
      </div>
    </div>
  );
}
