import { PageHeader } from "@/components/ui-custom/PageHeader";
import { useAuthStore } from "@/store/useAuthStore";
import { Button } from "@/components/ui/button";
import { Shield, User, Key, Building2, Bell, LogOut, CheckCircle2, Lock, Sparkles, Database } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SettingsPage() {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <PageHeader
        title="Settings & System Configuration"
        description="Manage workspace preferences, user session parameters, and multi-tenant security configuration."
      />

      {/* User & Organization Session Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="bg-card/50 backdrop-blur border-border/60">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-lg font-semibold flex items-center gap-2">
                <User className="h-5 w-5 text-primary" /> User Account
              </CardTitle>
              <CardDescription>Current active session credentials</CardDescription>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
              Active
            </span>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="flex justify-between items-center py-2 border-b border-border/40">
              <span className="text-sm text-muted-foreground">Username</span>
              <span className="text-sm font-mono font-medium">{user?.username || "Authenticated User"}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-border/40">
              <span className="text-sm text-muted-foreground">Membership Role</span>
              <span className="text-sm font-semibold capitalize px-2 py-0.5 rounded bg-muted text-foreground">
                {user?.role || "admin"}
              </span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-border/40">
              <span className="text-sm text-muted-foreground">Authentication Method</span>
              <span className="text-sm font-medium flex items-center gap-1.5 text-success">
                <CheckCircle2 className="h-4 w-4" /> Bearer JWT
              </span>
            </div>
            <div className="pt-2 flex justify-end">
              <Button variant="outline" size="sm" onClick={() => logout()} className="text-destructive hover:bg-destructive/10">
                <LogOut className="h-4 w-4 mr-2" /> Sign Out of Workspace
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 backdrop-blur border-border/60">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-lg font-semibold flex items-center gap-2">
                <Building2 className="h-5 w-5 text-accent" /> Tenant Workspace
              </CardTitle>
              <CardDescription>Multi-tenant organization boundary</CardDescription>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-success/10 text-success border border-success/20">
              Isolated
            </span>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="flex justify-between items-center py-2 border-b border-border/40">
              <span className="text-sm text-muted-foreground">Tenant Security Protocol</span>
              <span className="text-sm font-medium">JWT Claim Scoping</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-border/40">
              <span className="text-sm text-muted-foreground">Cross-Tenant Isolation</span>
              <span className="text-sm font-medium text-success flex items-center gap-1">
                <Lock className="h-3.5 w-3.5" /> Enforced
              </span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-border/40">
              <span className="text-sm text-muted-foreground">Data Encryption</span>
              <span className="text-sm font-medium">bcrypt (Passwords)</span>
            </div>
            <p className="text-xs text-muted-foreground pt-2">
              All database queries and WebSocket channels are strictly isolated by your organization's unique tenant context.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Database Architecture Info */}
      <Card className="bg-card/50 backdrop-blur border-border/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <Database className="h-5 w-5 text-primary" /> Database Architecture &amp; Persistence
          </CardTitle>
          <CardDescription>System database storage parameters for local development and cloud deployment</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
          <div className="p-4 rounded-lg border border-border/40 bg-muted/20 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-primary font-mono">Development Mode</div>
            <div className="text-sm font-medium">SQLite Engine (aiosqlite)</div>
            <p className="text-xs font-mono text-muted-foreground bg-background/60 p-2 rounded border border-border/30">
              backend/siem.db
            </p>
            <p className="text-xs text-muted-foreground">Zero-config local database file storing all tenant tables.</p>
          </div>

          <div className="p-4 rounded-lg border border-border/40 bg-muted/20 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-accent font-mono">Production Deployment</div>
            <div className="text-sm font-medium">PostgreSQL Engine (Render / Cloud)</div>
            <p className="text-xs font-mono text-muted-foreground bg-background/60 p-2 rounded border border-border/30">
              Render Backend (DATABASE_URL)
            </p>
            <p className="text-xs text-muted-foreground">Async PostgreSQL connection activated when DATABASE_URL is configured.</p>
          </div>
        </CardContent>
      </Card>

      {/* Advanced Integrations & Future Capabilities (Coming Soon) */}
      <Card className="bg-card/40 border-border/60">
        <CardHeader>
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <Shield className="h-5 w-5 text-muted-foreground" /> Enterprise Integrations & Policy Config
          </CardTitle>
          <CardDescription>
            Advanced security options available for enterprise cluster deployments
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-lg border border-border/40 bg-muted/20 flex justify-between items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Key className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Multi-Factor Authentication (MFA)</span>
              </div>
              <p className="text-xs text-muted-foreground">TOTP & Hardware Security Keys (YubiKey)</p>
            </div>
            <span className="text-xs font-semibold px-2 py-1 rounded bg-secondary/60 text-secondary-foreground border border-border/50 flex items-center gap-1">
              <Sparkles className="h-3 w-3" /> Coming Soon
            </span>
          </div>

          <div className="p-4 rounded-lg border border-border/40 bg-muted/20 flex justify-between items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">SSO / SAML 2.0 Identity Provider</span>
              </div>
              <p className="text-xs text-muted-foreground">Okta, Azure AD & Google Workspace Single Sign-On</p>
            </div>
            <span className="text-xs font-semibold px-2 py-1 rounded bg-secondary/60 text-secondary-foreground border border-border/50 flex items-center gap-1">
              <Sparkles className="h-3 w-3" /> Coming Soon
            </span>
          </div>

          <div className="p-4 rounded-lg border border-border/40 bg-muted/20 flex justify-between items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">SOAR Webhook Alerts</span>
              </div>
              <p className="text-xs text-muted-foreground">Slack, PagerDuty & Microsoft Teams Webhooks</p>
            </div>
            <span className="text-xs font-semibold px-2 py-1 rounded bg-secondary/60 text-secondary-foreground border border-border/50 flex items-center gap-1">
              <Sparkles className="h-3 w-3" /> Coming Soon
            </span>
          </div>

          <div className="p-4 rounded-lg border border-border/40 bg-muted/20 flex justify-between items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Log Retention Policies</span>
              </div>
              <p className="text-xs text-muted-foreground">Automated S3 cold storage archive rotation</p>
            </div>
            <span className="text-xs font-semibold px-2 py-1 rounded bg-secondary/60 text-secondary-foreground border border-border/50 flex items-center gap-1">
              <Sparkles className="h-3 w-3" /> Coming Soon
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
