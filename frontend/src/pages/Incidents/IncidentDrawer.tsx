import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { format, parseISO } from "date-fns";
import { Info, LayoutList, History, MessageSquare, ShieldAlert, User as UserIcon } from "lucide-react";
import { SeverityBadge } from "@/components/ui-custom/SeverityBadge";
import { StatusBadge } from "@/components/ui-custom/StatusBadge";
import { Separator } from "@/components/ui/separator";
import { useIncidentDetail, useUpdateIncidentStatus } from "@/hooks/useIncidents";
import { LoadingSkeleton } from "@/components/ui-custom/LoadingSkeleton";
import { Button } from "@/components/ui/button";
import type { IncidentResponse } from "@/api/incidents";
import { useState } from "react";

interface IncidentDrawerProps {
  incident: IncidentResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function IncidentDrawer({ incident, open, onOpenChange }: IncidentDrawerProps) {
  const { data: detail, isLoading, isError } = useIncidentDetail(incident?.id || null);
  const { mutate: updateStatus, isPending: updating } = useUpdateIncidentStatus();
  
  const [activeTab, setActiveTab] = useState<"details" | "timeline" | "comments">("details");

  if (!incident) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-[800px] overflow-y-auto p-0 flex flex-col h-full bg-background">
        <SheetHeader className="p-6 pb-4 border-b sticky top-0 bg-background/95 backdrop-blur z-20 shadow-sm shrink-0">
          <div className="flex items-center justify-between mb-4">
            <SheetTitle className="flex items-center gap-2 text-xl font-heading">
              <LayoutList className="w-5 h-5 text-primary" />
              Incident #{incident.id}: {incident.title}
            </SheetTitle>
            <div className="flex items-center gap-2 pr-6">
              <SeverityBadge severity={incident.severity} />
              <StatusBadge status={incident.status} />
            </div>
          </div>
          
          <div className="flex gap-2">
            <Button 
              variant={activeTab === "details" ? "default" : "outline"} 
              size="sm" 
              onClick={() => setActiveTab("details")}
            >
              <Info className="w-4 h-4 mr-2" /> Details
            </Button>
            <Button 
              variant={activeTab === "timeline" ? "default" : "outline"} 
              size="sm" 
              onClick={() => setActiveTab("timeline")}
            >
              <History className="w-4 h-4 mr-2" /> Timeline
            </Button>
            <Button 
              variant={activeTab === "comments" ? "default" : "outline"} 
              size="sm" 
              onClick={() => setActiveTab("comments")}
            >
              <MessageSquare className="w-4 h-4 mr-2" /> Comments
            </Button>
          </div>
        </SheetHeader>

        <div className="flex-1 p-6 overflow-y-auto">
          {isLoading ? (
            <LoadingSkeleton type="card" />
          ) : isError ? (
            <div className="text-destructive">Failed to load incident details.</div>
          ) : detail ? (
            <div className="animate-in fade-in duration-300">
              {activeTab === "details" && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground block mb-1">Created Time</span>
                      <span className="font-medium text-foreground">
                        {format(parseISO(detail.created_at), "MMM dd, yyyy HH:mm:ss")}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block mb-1">Last Updated</span>
                      <span className="font-medium text-foreground">
                        {format(parseISO(detail.updated_at), "MMM dd, yyyy HH:mm:ss")}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block mb-1">Assigned Analyst</span>
                      <span className="font-medium text-foreground flex items-center gap-1">
                        <UserIcon className="w-3 h-3" />
                        {detail.assigned_to_username || "Unassigned"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block mb-1">Source / IP</span>
                      <span className="font-mono text-primary">
                        {detail.source_ip || detail.source || "Unknown"}
                      </span>
                    </div>
                  </div>

                  <Separator />
                  
                  <div>
                    <h4 className="font-semibold text-foreground mb-2">Description</h4>
                    <p className="text-sm text-foreground leading-relaxed bg-muted/20 p-4 rounded-lg border border-border/50">
                      {detail.description || "No description provided."}
                    </p>
                  </div>

                  <Separator />

                  {/* Graceful Handling of Missing Backend Capabilities */}
                  <div className="space-y-4">
                    <h4 className="font-semibold text-foreground flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-warning" /> Advanced Analysis
                    </h4>
                    
                    <div className="bg-muted/30 border border-border/50 rounded-lg p-4 space-y-3">
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Assign Analyst</span>
                        <div className="group relative flex items-center cursor-not-allowed">
                          <span className="text-muted-foreground/60 flex items-center gap-1 italic">
                            <Info className="w-3 h-3"/> Not Supported
                          </span>
                          <div className="absolute hidden group-hover:block bottom-full mb-2 right-0 w-max max-w-xs p-2 bg-zinc-800 text-zinc-100 text-xs rounded shadow-lg z-20">
                            This capability is not supported by the current API version.
                          </div>
                        </div>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Linked Alerts</span>
                        <span className="text-muted-foreground/60 flex items-center gap-1 italic"><Info className="w-3 h-3"/> Unavailable (Not provided by API)</span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">Linked Attack Chains</span>
                        <span className="text-muted-foreground/60 flex items-center gap-1 italic"><Info className="w-3 h-3"/> Unavailable (Not provided by API)</span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-muted-foreground">AI Recommendations</span>
                        <span className="text-muted-foreground/60 flex items-center gap-1 italic"><Info className="w-3 h-3"/> Unavailable (Not provided by API)</span>
                      </div>
                    </div>
                  </div>
                  
                  <Separator />

                  <div className="space-y-4">
                    <h4 className="font-semibold text-foreground flex items-center gap-2">
                      Raw Event Data
                    </h4>
                    <div className="bg-zinc-950 p-4 rounded-lg border border-border/50 text-xs text-muted-foreground italic text-center">
                      Full raw JSON for this incident is not exposed in this API version.
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-end gap-2 pt-4">
                    {["new"].includes(detail.status.toLowerCase()) && (
                      <Button 
                        variant="outline" 
                        onClick={() => updateStatus({ id: detail.id, action: "acknowledge" })}
                        disabled={updating}
                      >
                        Acknowledge
                      </Button>
                    )}
                    {["new", "acknowledged", "investigating"].includes(detail.status.toLowerCase()) && (
                      <Button 
                        variant="destructive" 
                        onClick={() => updateStatus({ id: detail.id, action: "escalate" })}
                        disabled={updating}
                      >
                        Escalate
                      </Button>
                    )}
                    {["new", "acknowledged", "investigating", "escalated"].includes(detail.status.toLowerCase()) && (
                      <Button 
                        variant="default" 
                        onClick={() => updateStatus({ id: detail.id, action: "resolve" })}
                        disabled={updating}
                      >
                        Resolve
                      </Button>
                    )}
                    {["new", "acknowledged", "investigating", "escalated", "resolved"].includes(detail.status.toLowerCase()) && (
                      <Button 
                        variant="secondary" 
                        onClick={() => updateStatus({ id: detail.id, action: "close" })}
                        disabled={updating}
                      >
                        Close
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {activeTab === "timeline" && (
                <div className="space-y-6">
                  {detail.history && detail.history.length > 0 ? (
                    <div className="relative border-l border-border/50 ml-4 space-y-6 py-2">
                      {detail.history.map((h) => (
                        <div key={h.id} className="relative pl-6">
                          <div className="absolute -left-[5px] top-1 rounded-full border-2 border-background p-1 bg-muted-foreground"></div>
                          <div className="text-sm">
                            <span className="font-semibold">{h.actor_username || "System"}</span> {h.action}
                            <div className="text-xs text-muted-foreground mt-1">
                              {format(parseISO(h.created_at), "MMM dd, yyyy HH:mm:ss")}
                            </div>
                            {h.details && <p className="mt-2 text-muted-foreground bg-muted/10 p-2 rounded">{h.details}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-center py-8">No history recorded.</p>
                  )}
                </div>
              )}

              {activeTab === "comments" && (
                <div className="space-y-6">
                  {detail.comments && detail.comments.length > 0 ? (
                    <div className="space-y-4">
                      {detail.comments.map((c) => (
                        <div key={c.id} className="bg-muted/10 border border-border/50 p-4 rounded-lg">
                          <div className="flex justify-between items-start mb-2">
                            <span className="font-semibold text-sm">{c.author_username}</span>
                            <span className="text-xs text-muted-foreground">{format(parseISO(c.created_at), "MMM dd, HH:mm")}</span>
                          </div>
                          <p className="text-sm">{c.content}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground text-center py-8">No comments yet.</p>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
