import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { format } from "date-fns";
import { PageHeader } from "@/components/ui-custom/PageHeader";
import { Button } from "@/components/ui/button";
import { LoadingSkeleton } from "@/components/ui-custom/LoadingSkeleton";
import { useAlertDetailQuery, useUpdateAlertStatus, useAssignAlert, useAddAlertComment } from "@/hooks/useAlerts";
import { ArrowLeft, RefreshCw, Copy, Send, User as UserIcon, Clock, AlertTriangle, MessageSquare, ShieldAlert, CheckCircle2 } from "lucide-react";

function SeverityBadge({ severity }: { severity: string }) {
  const map: Record<string, string> = {
    critical: "bg-destructive text-destructive-foreground ring-destructive",
    high: "bg-warning text-warning-foreground ring-warning",
    medium: "bg-info text-info-foreground ring-info",
    low: "bg-success text-success-foreground ring-success",
  };
  return (
    <span className={`px-2 py-1 text-[10px] uppercase font-bold tracking-wider rounded-md ring-1 ring-inset ${map[severity?.toLowerCase()] || "bg-muted text-muted-foreground ring-border"}`}>
      {severity}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    new: "bg-blue-500/10 text-blue-500 ring-blue-500/30",
    acknowledged: "bg-purple-500/10 text-purple-500 ring-purple-500/30",
    investigating: "bg-yellow-500/10 text-yellow-500 ring-yellow-500/30",
    resolved: "bg-green-500/10 text-green-500 ring-green-500/30",
    closed: "bg-muted text-muted-foreground ring-border",
  };
  
  return (
    <span className={`px-2 py-1 text-[10px] uppercase font-bold tracking-wider rounded-md ring-1 ring-inset ${map[status?.toLowerCase()] || map.closed}`}>
      {status}
    </span>
  );
}

export function AlertDetails() {
  const { id } = useParams();
  const alertId = id as string;
  const { data: alert, isLoading, isError, refetch } = useAlertDetailQuery(alertId);
  const [commentText, setCommentText] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  
  const updateStatus = useUpdateAlertStatus();
  const assignAlert = useAssignAlert();
  const addComment = useAddAlertComment();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild className="rounded-full"><Link to="/dashboard/alerts"><ArrowLeft className="h-5 w-5" /></Link></Button>
          <div className="h-10 w-64 mb-0">
            <LoadingSkeleton type="card" />
          </div>
        </div>
        <LoadingSkeleton type="table" />
      </div>
    );
  }

  if (isError || !alert) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild className="rounded-full"><Link to="/dashboard/alerts"><ArrowLeft className="h-5 w-5" /></Link></Button>
          <PageHeader title={`Alert Details #${alertId}`} description="Failed to load alert details." />
        </div>
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-6 text-destructive text-center">
          <AlertTriangle className="h-10 w-10 mx-auto mb-2 opacity-80" />
          <p>Failed to load alert details. It may have been deleted or there is a network issue.</p>
          <Button variant="outline" className="mt-4" onClick={() => refetch()}>Retry</Button>
        </div>
      </div>
    );
  }

  const handleStatusChange = (action: 'acknowledge' | 'resolve' | 'close' | 'escalate') => {
    updateStatus.mutate({ id: alertId, action });
  };

  const handleAssign = () => {
    if (!assigneeId) return;
    assignAlert.mutate({ id: alertId, assignee_id: parseInt(assigneeId) });
  };

  const handlePostComment = () => {
    if (!commentText.trim()) return;
    addComment.mutate({ id: alertId, content: commentText.trim() }, {
      onSuccess: () => setCommentText("")
    });
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(alertId);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <Button variant="ghost" size="icon" asChild className="rounded-full mt-1 shrink-0">
            <Link to="/dashboard/alerts"><ArrowLeft className="h-5 w-5" /></Link>
          </Button>
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-2xl font-bold tracking-tight text-foreground font-heading">
                {alert.title}
              </h1>
              <SeverityBadge severity={alert.severity} />
              <StatusBadge status={alert.status} />
            </div>
            <p className="text-muted-foreground text-sm flex items-center gap-2">
              ID: {alert.id} <span className="text-border">•</span> Created {format(new Date(alert.created_at || new Date()), "PP pp")}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={copyToClipboard} title="Copy ID">
            <Copy className="h-4 w-4 mr-2" /> Copy ID
          </Button>
          <Button variant="outline" size="sm" onClick={() => refetch()} title="Refresh">
            <RefreshCw className="h-4 w-4 mr-2" /> Refresh
          </Button>
          {alert.rule_id && (
            <Button variant="outline" size="sm" asChild>
              <Link to={`/dashboard/rules`}>View Rule</Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        
        {/* Main Column */}
        <div className="xl:col-span-2 space-y-6">
          
          {/* Action Bar */}
          <div className="bg-card border border-border/50 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground font-medium mr-2">Status Actions:</span>
              <Button 
                variant="outline" 
                size="sm" 
                disabled={alert.status.toLowerCase() !== 'new' || updateStatus.isPending}
                onClick={() => handleStatusChange('acknowledge')}
              >
                Acknowledge
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                disabled={['resolved', 'closed'].includes(alert.status.toLowerCase()) || updateStatus.isPending}
                onClick={() => handleStatusChange('resolve')}
                className="hover:text-green-500 hover:border-green-500/50"
              >
                <CheckCircle2 className="h-4 w-4 mr-1" /> Resolve
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                disabled={alert.status.toLowerCase() === 'closed' || updateStatus.isPending}
                onClick={() => handleStatusChange('close')}
              >
                Close
              </Button>
            </div>
            
            <div className="flex items-center gap-2">
              <select 
                className="bg-background border border-border/50 rounded-md text-sm px-3 py-1.5 focus:outline-none"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
              >
                <option value="">Assign to...</option>
                <option value="1">Admin User</option>
                <option value="2">Analyst User</option>
                <option value="3">Manager User</option>
              </select>
              <Button size="sm" disabled={!assigneeId || assignAlert.isPending} onClick={handleAssign}>Assign</Button>
            </div>
          </div>

          {/* Overview Panel */}
          <div className="bg-card border border-border/50 rounded-xl p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-lg font-semibold mb-2 font-heading">Description</h3>
              <p className="text-muted-foreground text-sm bg-muted/30 p-4 rounded-lg border border-border/30 whitespace-pre-wrap">
                {alert.description || "No description provided for this alert."}
              </p>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-3 gap-6 pt-4 border-t border-border/30">
              <div>
                <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Source IP</p>
                <p className="font-mono text-sm text-foreground">{alert.source_ip || "N/A"}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Destination IP</p>
                <p className="font-mono text-sm text-foreground">{alert.destination_ip || "N/A"}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Priority</p>
                <p className="text-sm font-medium">{alert.priority}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Source</p>
                <p className="text-sm text-foreground">{alert.source}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Current Assignee</p>
                <div className="flex items-center gap-2">
                  <UserIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-foreground">{alert.assigned_to_username || "Unassigned"}</span>
                </div>
              </div>
              <div>
                <p className="text-[10px] uppercase text-muted-foreground font-semibold mb-1">Updated At</p>
                <p className="text-sm text-muted-foreground">
                  {alert.updated_at ? format(new Date(alert.updated_at), "PP p") : "-"}
                </p>
              </div>
            </div>
          </div>

          {/* Comments Section */}
          <div className="bg-card border border-border/50 rounded-xl shadow-sm overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-border/50 flex items-center gap-2 bg-muted/20">
              <MessageSquare className="h-5 w-5 text-primary" />
              <h3 className="text-base font-semibold font-heading">Investigation Notes</h3>
            </div>
            
            <div className="p-6 space-y-6 bg-background/30 max-h-[400px] overflow-y-auto">
              {alert.comments?.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p className="text-sm">No comments yet. Start the investigation by leaving a note.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {alert.comments?.map((comment: any) => (
                    <div key={comment.id} className="flex gap-4">
                      <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                        <UserIcon className="h-4 w-4 text-primary" />
                      </div>
                      <div className="flex-1 bg-muted/40 border border-border/40 rounded-lg p-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium">{comment.author_username || `User #${comment.author_id}`}</span>
                          <span className="text-xs text-muted-foreground">{format(new Date(comment.created_at), "MMM d, HH:mm")}</span>
                        </div>
                        <p className="text-sm text-foreground/90 whitespace-pre-wrap">{comment.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div className="p-4 border-t border-border/50 bg-card">
              <div className="flex gap-2">
                <textarea 
                  className="flex-1 min-h-[80px] bg-background border border-border/50 rounded-md p-3 text-sm focus:outline-none focus:ring-1 focus:ring-primary/50 resize-y"
                  placeholder="Type an investigation note..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                />
              </div>
              <div className="flex justify-end mt-2">
                <Button size="sm" onClick={handlePostComment} disabled={!commentText.trim() || addComment.isPending}>
                  <Send className="h-4 w-4 mr-2" /> Post Note
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          
          {/* Related Events Placeholder */}
          <div className="bg-card border border-border/50 rounded-xl p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <ShieldAlert className="h-5 w-5 text-warning" />
              <h3 className="font-semibold font-heading">Related Events</h3>
            </div>
            <div className="bg-muted/30 border border-dashed border-border/60 rounded-lg p-4 text-center">
              <p className="text-sm text-muted-foreground">
                Displaying correlated events based on IP and session is not currently supported by the backend APIs.
              </p>
              {alert.event_id && (
                <p className="text-xs text-muted-foreground mt-2 pt-2 border-t border-border/40">
                  Trigger Event ID: <span className="font-mono">{alert.event_id}</span>
                </p>
              )}
            </div>
          </div>

          {/* Timeline */}
          <div className="bg-card border border-border/50 rounded-xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-border/50 flex items-center gap-2 bg-muted/20">
              <Clock className="h-5 w-5 text-primary" />
              <h3 className="text-base font-semibold font-heading">Activity Timeline</h3>
            </div>
            <div className="p-5">
              {alert.history?.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No activity history available.</p>
              ) : (
                <div className="relative border-l border-border ml-3 space-y-6">
                  {alert.history?.map((evt: any, i: number) => (
                    <div key={evt.id || i} className="relative pl-6">
                      <span className="absolute -left-1.5 top-1 h-3 w-3 rounded-full bg-primary ring-4 ring-background" />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-foreground">{evt.action}</span>
                        <span className="text-xs text-muted-foreground mt-0.5">
                          {format(new Date(evt.created_at), "MMM d, yyyy HH:mm:ss")}
                        </span>
                        {evt.details && (
                          <div className="mt-2 text-xs bg-muted/40 border border-border/30 rounded p-2 text-foreground/80 break-words">
                            {JSON.stringify(evt.details)}
                          </div>
                        )}
                        {evt.user_id && (
                          <span className="text-xs text-muted-foreground mt-1">by User #{evt.user_id}</span>
                        )}
                      </div>
                    </div>
                  ))}
                  {/* Alert Creation Node */}
                  <div className="relative pl-6">
                    <span className="absolute -left-1.5 top-1 h-3 w-3 rounded-full bg-muted-foreground ring-4 ring-background" />
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-foreground">Alert Triggered</span>
                      <span className="text-xs text-muted-foreground mt-0.5">
                        {format(new Date(alert.created_at || new Date()), "MMM d, yyyy HH:mm:ss")}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
