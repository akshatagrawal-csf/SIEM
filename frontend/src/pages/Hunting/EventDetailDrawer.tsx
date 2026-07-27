import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { SecurityEventResponse } from "@/api/events";
import { format, parseISO } from "date-fns";
import { ShieldAlert, Activity, ArrowRightToLine, ArrowLeftToLine, Brain, FileJson, AlertTriangle } from "lucide-react";
import { SeverityBadge } from "@/components/ui-custom/SeverityBadge";
import { StatusBadge } from "@/components/ui-custom/StatusBadge";
import { JsonViewer } from "./JsonViewer";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

interface EventDetailDrawerProps {
  event: SecurityEventResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EventDetailDrawer({ event, open, onOpenChange }: EventDetailDrawerProps) {
  if (!event) return null;

  // The backend schema does not expose a global "status" for events, only "login_status"
  // If we wanted to, we could check event.status if it existed. 
  // Per requirements, if not exposed, show "Unavailable".
  const eventStatus = "Unavailable";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl overflow-y-auto p-0">
        <SheetHeader className="p-6 pb-4 border-b sticky top-0 bg-background z-10">
          <div className="flex items-center justify-between">
            <SheetTitle className="flex items-center gap-2 text-xl font-heading">
              <ShieldAlert className="w-5 h-5 text-primary" />
              Event #{event.id}
            </SheetTitle>
            <div className="flex items-center gap-2 pr-6">
              <SeverityBadge severity={event.severity || "Low"} />
              <StatusBadge status={eventStatus} />
            </div>
          </div>
        </SheetHeader>

        <div className="p-6 space-y-8">
          {/* General Information */}
          <section>
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-4 text-muted-foreground uppercase tracking-wider">
              <Activity className="w-4 h-4" /> General Information
            </h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground block mb-1">Timestamp</span>
                <span className="font-medium">
                  {event.timestamp ? format(parseISO(event.timestamp), "yyyy-MM-dd HH:mm:ss") : "N/A"}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block mb-1">Event Type</span>
                <span className="font-medium">{event.event_type}</span>
              </div>
              <div>
                <span className="text-muted-foreground block mb-1">Login Status</span>
                <span className="font-medium">{event.login_status || "N/A"}</span>
              </div>
              <div>
                <span className="text-muted-foreground block mb-1">Failed Attempts</span>
                <span className="font-medium">{event.failed_attempts}</span>
              </div>
            </div>
          </section>

          <Separator />

          {/* Source Information */}
          <section>
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-4 text-muted-foreground uppercase tracking-wider">
              <ArrowRightToLine className="w-4 h-4" /> Source Information
            </h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground block mb-1">Source IP</span>
                <span className="font-medium font-mono text-primary">{event.source_ip}</span>
              </div>
              <div>
                <span className="text-muted-foreground block mb-1">Username</span>
                <span className="font-medium">{event.username || "N/A"}</span>
              </div>
              <div>
                <span className="text-muted-foreground block mb-1">Device Type</span>
                <span className="font-medium">{event.device_type || "N/A"}</span>
              </div>
              <div>
                <span className="text-muted-foreground block mb-1">Location</span>
                <span className="font-medium">{event.country || "Unknown"}</span>
              </div>
            </div>
          </section>

          <Separator />

          {/* Destination Information */}
          <section>
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-4 text-muted-foreground uppercase tracking-wider">
              <ArrowLeftToLine className="w-4 h-4" /> Destination Information
            </h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground block mb-1">Destination IP</span>
                <span className="font-medium font-mono">{event.destination_ip || "N/A"}</span>
              </div>
              <div>
                <span className="text-muted-foreground block mb-1">Destination Port</span>
                <span className="font-medium">{event.destination_port || "N/A"}</span>
              </div>
              <div>
                <span className="text-muted-foreground block mb-1">Protocol</span>
                <span className="font-medium">{event.protocol || "N/A"}</span>
              </div>
              <div>
                <span className="text-muted-foreground block mb-1">Bytes Transferred</span>
                <span className="font-medium">{event.bytes_transferred}</span>
              </div>
            </div>
          </section>

          <Separator />

          {/* Detection Rule */}
          <section>
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-4 text-muted-foreground uppercase tracking-wider">
              <AlertTriangle className="w-4 h-4" /> Detection Rule
            </h3>
            <div className="bg-muted/20 p-4 rounded-lg border border-border/50 text-sm">
              {event.rule_triggered ? (
                <div>
                  <span className="text-muted-foreground block mb-1">Triggered Rule</span>
                  <span className="font-medium text-destructive">{event.rule_triggered}</span>
                </div>
              ) : (
                <div className="text-muted-foreground italic">No specific detection rule triggered.</div>
              )}
            </div>
          </section>

          <Separator />

          {/* Risk Information */}
          <section>
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-4 text-muted-foreground uppercase tracking-wider">
              <ShieldAlert className="w-4 h-4" /> Risk Information
            </h3>
            <div className="grid grid-cols-2 gap-4 text-sm bg-muted/20 p-4 rounded-lg border border-border/50">
              <div>
                <span className="text-muted-foreground block mb-1">Risk Score</span>
                <span className={`text-lg font-bold ${event.risk_score >= 70 ? 'text-destructive' : 'text-foreground'}`}>
                  {event.risk_score}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground block mb-1">Escalation Status</span>
                <span className="font-medium">{event.escalation ? "Escalated" : "Normal"}</span>
              </div>
            </div>
          </section>

          <Separator />

          {/* AI/ML Information */}
          <section>
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-4 text-muted-foreground uppercase tracking-wider">
              <Brain className="w-4 h-4" /> AI/ML Information
            </h3>
            <div className="grid grid-cols-2 gap-4 text-sm bg-muted/20 p-4 rounded-lg border border-border/50">
              <div>
                <span className="text-muted-foreground block mb-1">Prediction Label</span>
                <Badge variant={event.ml_prediction === "malicious" ? "destructive" : "secondary"}>
                  {event.label || event.ml_prediction || "Normal"}
                </Badge>
              </div>
              <div>
                <span className="text-muted-foreground block mb-1">Confidence Score</span>
                <span className="font-medium">
                  {event.ml_confidence ? `${(event.ml_confidence * 100).toFixed(1)}%` : "N/A"}
                </span>
              </div>
              <div className="col-span-2 pt-2 border-t border-border/30">
                <span className="text-muted-foreground block mb-1">Automated Recommendation</span>
                <span className="font-medium">{event.recommendation || "None"}</span>
              </div>
            </div>
          </section>

          <Separator />

          {/* Raw JSON */}
          <section>
            <h3 className="text-sm font-semibold flex items-center gap-2 mb-4 text-muted-foreground uppercase tracking-wider">
              <FileJson className="w-4 h-4" /> Raw Payload
            </h3>
            <div className="bg-zinc-950 p-4 rounded-lg overflow-x-auto border border-border/50 max-h-96 overflow-y-auto">
              <JsonViewer data={event} />
            </div>
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
