import { useMemo } from "react";
import { formatDistanceToNow } from "date-fns";
import { RefreshCcw, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingSkeleton } from "@/components/ui-custom/LoadingSkeleton";
import { useLiveEvents } from "@/hooks/useDashboardData";
import { useEventStream, type StreamSecurityEvent } from "@/hooks/useEventStream";
import { SectionHeader } from "@/components/ui-custom/SectionHeader";

export function LiveEventFeed() {
  const { connectionState, streamEvents } = useEventStream();
  const { data, isLoading, isError, refetch, isFetching } = useLiveEvents(
    10,
    connectionState !== "connected"
  );

  const restEvents: StreamSecurityEvent[] = useMemo(() => {
    const raw = data?.events || data?.items || [];
    return raw.map((ev: any) => ({
      ...ev,
      _streamKey: `rest-${ev.id}`,
      is_synthetic: false,
      event_stream_type: "historical_replay",
    }));
  }, [data]);

  const eventsList = useMemo(() => {
    const seenIds = new Set<number>();
    const merged: StreamSecurityEvent[] = [];

    for (const ev of streamEvents) {
      if (typeof ev.id === "number") {
        if (seenIds.has(ev.id)) continue;
        seenIds.add(ev.id);
      }
      merged.push(ev);
    }

    for (const ev of restEvents) {
      if (typeof ev.id === "number" && seenIds.has(ev.id)) continue;
      if (typeof ev.id === "number") seenIds.add(ev.id);
      merged.push(ev);
    }

    return merged.slice(0, 15);
  }, [streamEvents, restEvents]);

  const hasNoEvents = eventsList.length === 0;

  const statusMeta =
    connectionState === "connected"
      ? { label: "LIVE", className: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10" }
      : connectionState === "reconnecting"
      ? { label: "RECONNECTING", className: "text-yellow-400 border-yellow-500/30 bg-yellow-500/10" }
      : { label: "POLLING", className: "text-zinc-400 border-zinc-700 bg-zinc-900/40" };

  return (
    <div className="rounded-xl border border-border/50 bg-card shadow-sm p-4 flex flex-col h-full min-h-0 w-full">
      <SectionHeader 
        title="Live Event Feed" 
        action={
          <div className="flex items-center gap-2">
            <span className={`px-2 py-0.5 text-[9px] uppercase tracking-widest border rounded ${statusMeta.className}`}>
              {statusMeta.label}
            </span>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => refetch()} 
              disabled={isFetching}
              className="h-8"
            >
              <RefreshCcw className={`h-4 w-4 mr-2 ${isFetching ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        }
      />
      
      <div className="flex-1 overflow-y-auto pr-2 mt-4 space-y-3 custom-scrollbar">
        {isLoading && hasNoEvents ? (
          <LoadingSkeleton type="list" />
        ) : isError && hasNoEvents ? (
          <div className="flex h-full items-center justify-center text-sm text-destructive">
            Failed to load events.
          </div>
        ) : hasNoEvents ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground flex-col">
            <Activity className="h-8 w-8 mb-2 opacity-50" />
            No recent events
          </div>
        ) : (
          eventsList.map((event) => {
            const isSynthetic = Boolean(event.is_synthetic) || event.event_stream_type === "synthetic_demo";
            const isReplay = !isSynthetic && event.event_stream_type === "historical_replay";

            return (
              <div key={event._streamKey} className="text-sm p-3 rounded-lg border border-border/30 bg-muted/20 hover:bg-muted/40 transition-colors">
                <div className="flex items-center justify-between mb-1 gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-primary truncate">{event.event_type}</span>
                    {isSynthetic ? (
                      <span className="px-1.5 py-0.5 text-[9px] uppercase tracking-wider border border-amber-500/30 bg-amber-500/10 text-amber-400 rounded shrink-0">
                        DEMO
                      </span>
                    ) : isReplay ? (
                      <span className="px-1.5 py-0.5 text-[9px] uppercase tracking-wider border border-zinc-700 bg-zinc-800/60 text-zinc-400 rounded shrink-0">
                        REPLAY
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 text-[9px] uppercase tracking-wider border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 rounded shrink-0">
                        LIVE
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {event.timestamp ? formatDistanceToNow(new Date(event.timestamp), { addSuffix: true }) : "Just now"}
                  </span>
                </div>
                <div className="text-muted-foreground text-xs flex justify-between">
                  <span>{event.source_ip} &rarr; {event.destination_ip || "N/A"}</span>
                  {event.username && <span>User: {event.username}</span>}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
