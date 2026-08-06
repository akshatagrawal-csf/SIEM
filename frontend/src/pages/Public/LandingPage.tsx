import { Link } from "react-router-dom";
import {
  ShieldAlert,
  Activity,
  ArrowRight,
  Database,
  Lock,
  GitFork,
  Cpu,
  CheckCircle2,
  Radio,
  Terminal,
  Layers,
  Users
} from "lucide-react";
import { Button } from "@/components/ui/button";

export function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 font-sans">

      {/* 1. Header / Navbar */}
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2 hover:opacity-90 transition-opacity">
            <div className="bg-primary/10 p-1.5 rounded-lg ring-1 ring-primary/20">
              <ShieldAlert className="h-6 w-6 text-primary" />
            </div>
            <span className="font-heading text-xl font-bold tracking-tight">SentriX</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-mono font-medium hidden sm:inline-block">
              SIEM
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">Capabilities</a>
            <a href="#architecture" className="hover:text-foreground transition-colors">Architecture</a>
            <a href="#stack" className="hover:text-foreground transition-colors">Technology</a>
          </nav>

          <div className="flex items-center gap-3">
            <Button variant="ghost" asChild className="text-muted-foreground hover:text-foreground">
              <Link to="/login">Sign In</Link>
            </Button>
            <Button asChild className="shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all">
              <Link to="/signup">Get Started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">

        {/* 2. Hero Section */}
        <section className="relative overflow-hidden pt-20 pb-24 lg:pt-32 lg:pb-36">
          {/* Background Glow */}
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-primary/10 rounded-full blur-[140px] pointer-events-none" />

          <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10 text-center">

            {/* Pill Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-primary/30 bg-primary/10 text-primary text-xs font-mono font-medium mb-8 shadow-sm">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>MULTI-TENANT SIEM &amp; SECURITY ANALYTICS</span>
            </div>

            <h1 className="font-heading text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight mb-8 leading-[1.1]">
              Real-Time Threat Detection.<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-orange-400 to-amber-300">
                Multi-Tenant Isolation.
              </span><br />
              Automated SOC Response.
            </h1>

            <p className="mx-auto max-w-3xl text-base sm:text-xl text-muted-foreground mb-10 leading-relaxed">
              SentriX consolidates log ingestion, detection rule evaluation, machine learning models, and attack chain correlation into a unified, enterprise-grade Security Operations Center platform.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button size="lg" asChild className="w-full sm:w-auto h-12 px-8 text-base shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all">
                <Link to="/signup">
                  Get Started <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild className="w-full sm:w-auto h-12 px-8 text-base border-border/60 hover:bg-muted/50">
                <Link to="/login">Sign In to Dashboard</Link>
              </Button>
            </div>
          </div>
        </section>

        {/* 3. Dashboard Preview */}
        <section className="py-8 relative z-10">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-xl border border-border/50 bg-card/80 backdrop-blur-sm shadow-2xl shadow-black/60 overflow-hidden ring-1 ring-white/10">

              {/* Window Bar */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-border/50 bg-muted/40">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-destructive/80" />
                  <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                  <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
                  <span className="ml-2 text-xs font-mono text-muted-foreground">SentriX SOC Console v1.0</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    TENANT ISOLATION: ENFORCED
                  </span>
                </div>
              </div>

              {/* Console Preview Body */}
              <div className="p-6 bg-background/60 space-y-6">

                {/* Metric Cards Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-lg border border-border/50 bg-card/50">
                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                      <span>Real-Time Telemetry</span>
                      <Activity className="h-4 w-4 text-primary" />
                    </div>
                    <div className="text-2xl font-bold font-mono">24,510</div>
                    <div className="text-xs text-emerald-400 mt-1 font-mono">Events / sec ingested</div>
                  </div>

                  <div className="p-4 rounded-lg border border-border/50 bg-card/50">
                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                      <span>Detection Engine</span>
                      <Terminal className="h-4 w-4 text-amber-400" />
                    </div>
                    <div className="text-2xl font-bold font-mono">128 Rules</div>
                    <div className="text-xs text-muted-foreground mt-1 font-mono">Active rule evaluation</div>
                  </div>

                  <div className="p-4 rounded-lg border border-border/50 bg-card/50">
                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                      <span>Correlated Attack Chains</span>
                      <GitFork className="h-4 w-4 text-destructive" />
                    </div>
                    <div className="text-2xl font-bold font-mono">3 Active</div>
                    <div className="text-xs text-destructive mt-1 font-mono">Multi-stage threats correlate</div>
                  </div>
                </div>

                {/* Mock Stream */}
                <div className="rounded-lg border border-border/40 bg-muted/20 p-4 font-mono text-xs space-y-3">
                  <div className="text-muted-foreground font-semibold flex items-center justify-between border-b border-border/40 pb-2">
                    <span>SECURITY EVENT STREAM (ORGANIZATION SCOPED)</span>
                    <span className="text-[10px] text-muted-foreground/70">JWT ORG_ID VERIFIED</span>
                  </div>

                  <div className="flex items-center justify-between py-1 border-b border-border/20 text-destructive/90">
                    <div className="flex items-center gap-3">
                      <span className="px-1.5 py-0.5 rounded bg-destructive/15 border border-destructive/30 text-[10px] font-bold">CRITICAL</span>
                      <span>Attack Chain correlated: Privilege Escalation &amp; Persistence</span>
                    </div>
                    <span className="text-muted-foreground text-[10px]">Just now</span>
                  </div>

                  <div className="flex items-center justify-between py-1 border-b border-border/20 text-amber-400/90">
                    <div className="flex items-center gap-3">
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold">WARNING</span>
                      <span>Rule Match: Multiple Failed SSH Auth Attempts</span>
                    </div>
                    <span className="text-muted-foreground text-[10px]">2s ago</span>
                  </div>

                  <div className="flex items-center justify-between py-1 text-muted-foreground">
                    <div className="flex items-center gap-3">
                      <span className="px-1.5 py-0.5 rounded bg-primary/15 border border-primary/30 text-[10px] font-bold text-primary">INFO</span>
                      <span>ML Anomaly Detector: Behavioral baseline model verified</span>
                    </div>
                    <span className="text-muted-foreground text-[10px]">5s ago</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Product Capabilities */}
        <section id="features" className="py-24 bg-muted/10 border-y border-border/40">
          <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight mb-4">
                Comprehensive SOC Capabilities
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto text-base">
                Everything security operations teams require to ingest logs, detect anomalies, isolate tenants, and respond to threats.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {[
                {
                  icon: Lock,
                  title: "Multi-Tenant Isolation",
                  desc: "Strict organization-scoped database queries, JWT org_id claims, and role-based access control."
                },
                {
                  icon: Terminal,
                  title: "Detection Rules Engine",
                  desc: "Customizable rule evaluation logic with real-time severity scoring and execution metrics."
                },
                {
                  icon: GitFork,
                  title: "Attack Chain Correlation",
                  desc: "Multi-stage correlation analysis tracing cross-entity threat progressions and kill chain stages."
                },
                {
                  icon: Cpu,
                  title: "ML Anomaly Detection",
                  desc: "Integrated machine learning models evaluating behavioral risk scores and flagging unusual activity."
                },
                {
                  icon: CheckCircle2,
                  title: "Incident Management",
                  desc: "Streamlined case workflows, priority triage, status tracking, and remediation recommendations."
                },
                {
                  icon: Radio,
                  title: "Event Explorer & Hunting",
                  desc: "High-throughput log hunting console with advanced search, timestamp filtering, and event inspection."
                }
              ].map((feature, i) => (
                <div key={i} className="p-6 rounded-xl border border-border/50 bg-card hover:bg-muted/30 transition-all hover:border-primary/40 group">
                  <div className="w-12 h-12 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                    <feature.icon className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="font-heading text-xl font-semibold mb-2">{feature.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Architecture Pipeline Section */}
        <section id="architecture" className="py-24">
          <div className="container mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight mb-4">
              Multi-Tenant Data Architecture
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto mb-16 text-base">
              End-to-end processing pipeline from log ingestion to isolated incident response.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-center">

              <div className="p-4 border border-border/50 bg-card rounded-xl font-medium text-sm flex flex-col items-center gap-2 shadow-sm">
                <Database className="h-6 w-6 text-primary" />
                <span>Log Telemetry</span>
              </div>

              <div className="hidden md:flex justify-center text-muted-foreground">
                <ArrowRight className="h-5 w-5" />
              </div>

              <div className="p-4 border border-primary/40 bg-primary/5 rounded-xl font-medium text-sm flex flex-col items-center gap-2 shadow-sm text-primary">
                <Users className="h-6 w-6" />
                <span>Tenant JWT Router</span>
              </div>

              <div className="hidden md:flex justify-center text-muted-foreground">
                <ArrowRight className="h-5 w-5" />
              </div>

              <div className="p-4 border border-amber-500/40 bg-amber-500/5 rounded-xl font-medium text-sm flex flex-col items-center gap-2 shadow-sm text-amber-400">
                <Layers className="h-6 w-6" />
                <span>Rule &amp; ML Engine</span>
              </div>

            </div>
          </div>
        </section>

        {/* 6. Technology Stack */}
        <section id="stack" className="py-20 bg-muted/10 border-t border-border/40">
          <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="font-heading text-xl font-bold tracking-tight mb-8 text-muted-foreground">
              Built on Modern Security Engineering Standards
            </h2>
            <div className="flex flex-wrap justify-center gap-6 opacity-80">
              {['FastAPI', 'React 19', 'TypeScript', 'PostgreSQL', 'JWT Multi-Tenancy', 'SQLAlchemy', 'Alembic'].map((tech) => (
                <div key={tech} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-card border border-border/50 text-sm font-mono font-medium">
                  <Database className="h-4 w-4 text-primary" /> {tech}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Secondary CTA Section */}
        <section className="py-20 border-t border-border/40 relative overflow-hidden">
          <div className="absolute inset-0 bg-primary/5 pointer-events-none" />
          <div className="container mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 relative z-10 text-center space-y-6">
            <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight">
              Register Your Organization on SentriX
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto text-base">
              Set up your multi-tenant security monitoring and unified incident response console in minutes.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
              <Button size="lg" asChild className="w-full sm:w-auto h-12 px-8 text-base shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all">
                <Link to="/signup">Register Organization</Link>
              </Button>
              <Button size="lg" variant="outline" asChild className="w-full sm:w-auto h-12 px-8 text-base border-border/60 hover:bg-muted/50">
                <Link to="/login">Sign In</Link>
              </Button>
            </div>
          </div>
        </section>

      </main>

      {/* 8. Footer */}
      <footer className="border-t border-border/40 bg-card py-12">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-primary" />
            <span className="font-heading text-lg font-bold">SentriX</span>
            <span className="text-xs text-muted-foreground ml-2">&copy; 2026 SentriX Security. All rights reserved.</span>
          </div>

          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            <Link to="/login" className="hover:text-foreground transition-colors">Sign In</Link>
            <Link to="/signup" className="hover:text-foreground transition-colors">Register Organization</Link>
            <Link to="/dashboard" className="hover:text-foreground transition-colors">Dashboard</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
