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
  Server,
  Code2,
  Workflow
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
            <a href="#about" className="hover:text-foreground transition-colors">Overview</a>
            <a href="#features" className="hover:text-foreground transition-colors">Capabilities</a>
            <a href="#workflow" className="hover:text-foreground transition-colors">Workflow</a>
            <a href="#architecture" className="hover:text-foreground transition-colors">Architecture</a>
            <a href="#stack" className="hover:text-foreground transition-colors">Tech Stack</a>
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
        <section className="relative overflow-hidden pt-20 pb-20 lg:pt-28 lg:pb-32">
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-primary/10 rounded-full blur-[140px] pointer-events-none" />

          <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10 text-center">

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

        {/* 3. What is SentriX & Why Organizations Need It */}
        <section id="about" className="py-16 bg-muted/20 border-y border-border/40">
          <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="p-8 rounded-xl border border-border/60 bg-card/60 backdrop-blur-sm space-y-4">
                <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <h2 className="font-heading text-2xl font-bold">What is SentriX?</h2>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  SentriX is a full-stack, multi-tenant Security Information and Event Management (SIEM) platform. It enables organizations to centralize security event logs, evaluate detection rules, classify behavioral anomalies using machine learning, correlate multi-stage attack chains, and manage incident response workflows with strict tenant data isolation.
                </p>
              </div>

              <div className="p-8 rounded-xl border border-border/60 bg-card/60 backdrop-blur-sm space-y-4">
                <div className="w-10 h-10 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center text-accent">
                  <Activity className="h-5 w-5" />
                </div>
                <h2 className="font-heading text-2xl font-bold">Why Organizations Need It</h2>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  Modern digital systems generate millions of security logs every day. Manually searching raw text logs is impossible, while disconnected alerts lead to analyst fatigue. SentriX automates log analysis, correlates scattered alerts into visual attack storylines, and reduces mean time to respond (MTTR).
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Capabilities Grid */}
        <section id="features" className="py-24">
          <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
              <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight">
                Core Security Operations Capabilities
              </h2>
              <p className="text-muted-foreground text-base">
                Engineered for security analysts, threat hunters, and security engineering teams.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[
                {
                  icon: Lock,
                  title: "Multi-Tenant JWT Isolation",
                  desc: "Strict org_id scoping embedded inside verified JWT tokens. Tenant A can never view or query Tenant B data."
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

        {/* 5. Complete Workflow Section */}
        <section id="workflow" className="py-20 bg-muted/20 border-y border-border/40">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 text-center space-y-12">
            <div>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight mb-4">
                Complete End-to-End Workflow
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto text-base">
                How an organization registers, ingests telemetry, detects threats, and remediates incidents.
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-9 gap-2 items-center text-xs font-mono">
              {[
                "Register Org",
                "Login",
                "Ingest Events",
                "Detection Rules",
                "Alerts",
                "Attack Chains",
                "Incidents",
                "Threat Hunting",
                "Dashboard Analytics"
              ].map((step, idx) => (
                <div key={idx} className="flex items-center gap-1">
                  <div className="p-3 w-full rounded-lg border border-primary/30 bg-primary/5 text-primary text-center font-semibold shadow-sm hover:bg-primary/10 transition-colors">
                    <span className="block text-[10px] text-muted-foreground mb-0.5">0{idx + 1}</span>
                    {step}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Architecture Section */}
        <section id="architecture" className="py-24">
          <div className="container mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight mb-4">
              High-Level System Architecture
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto mb-12 text-base">
              Unified request pipeline connecting user actions to backend services and databases.
            </p>

            <div className="p-8 rounded-xl border border-border/60 bg-card font-mono text-sm text-left max-w-3xl mx-auto shadow-xl overflow-x-auto">
              <div className="text-primary font-bold mb-4">// SentriX Data & Processing Flow</div>
              <div className="space-y-2 text-muted-foreground">
                <p><span className="text-foreground font-semibold">User Browser</span> (SOC Analyst / Admin)</p>
                <p className="pl-4 text-primary">↓ (HTTP / REST API &amp; WebSockets)</p>
                <p><span className="text-foreground font-semibold">React 19 Frontend</span> (Vite / TypeScript / Zustand)</p>
                <p className="pl-4 text-primary">↓ (Bearer JWT Token Validation)</p>
                <p><span className="text-foreground font-semibold">FastAPI Backend Server</span> (Python 3.10+)</p>
                <p className="pl-4 text-primary">↓ (Detection Rules Engine &amp; ML Classifiers)</p>
                <p><span className="text-foreground font-semibold">SQLAlchemy Async ORM</span> (Query Scoping: .where(org_id == claim))</p>
                <p className="pl-4 text-primary">↓ (Data Storage)</p>
                <p><span className="text-foreground font-semibold">Database Engine</span> (SQLite Dev / PostgreSQL Production)</p>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Categorized Technology Stack */}
        <section id="stack" className="py-20 bg-muted/20 border-t border-border/40">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto mb-12 space-y-4">
              <h2 className="font-heading text-3xl font-bold tracking-tight">
                Technology Stack
              </h2>
              <p className="text-muted-foreground text-sm">
                Built strictly using modern, production-tested open source technologies.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 text-sm">
              <div className="p-5 rounded-xl border border-border/60 bg-card space-y-3">
                <div className="flex items-center gap-2 font-semibold text-primary">
                  <Code2 className="h-4 w-4" /> Frontend
                </div>
                <ul className="space-y-1.5 text-xs text-muted-foreground font-mono">
                  <li>• React 19</li>
                  <li>• TypeScript</li>
                  <li>• Vite</li>
                  <li>• Tailwind CSS</li>
                  <li>• Recharts / React Flow</li>
                </ul>
              </div>

              <div className="p-5 rounded-xl border border-border/60 bg-card space-y-3">
                <div className="flex items-center gap-2 font-semibold text-accent">
                  <Server className="h-4 w-4" /> Backend
                </div>
                <ul className="space-y-1.5 text-xs text-muted-foreground font-mono">
                  <li>• Python 3.10+</li>
                  <li>• FastAPI</li>
                  <li>• SQLAlchemy 2.0 Async</li>
                  <li>• Pydantic v2</li>
                </ul>
              </div>

              <div className="p-5 rounded-xl border border-border/60 bg-card space-y-3">
                <div className="flex items-center gap-2 font-semibold text-warning">
                  <Database className="h-4 w-4" /> Database
                </div>
                <ul className="space-y-1.5 text-xs text-muted-foreground font-mono">
                  <li>• SQLite (Development)</li>
                  <li>• PostgreSQL (Production)</li>
                  <li>• Alembic Migrations</li>
                </ul>
              </div>

              <div className="p-5 rounded-xl border border-border/60 bg-card space-y-3">
                <div className="flex items-center gap-2 font-semibold text-destructive">
                  <Lock className="h-4 w-4" /> Auth &amp; Security
                </div>
                <ul className="space-y-1.5 text-xs text-muted-foreground font-mono">
                  <li>• PyJWT (Tenant Tokens)</li>
                  <li>• bcrypt Hashing</li>
                  <li>• RBAC Authorization</li>
                </ul>
              </div>

              <div className="p-5 rounded-xl border border-border/60 bg-card space-y-3">
                <div className="flex items-center gap-2 font-semibold text-info">
                  <Workflow className="h-4 w-4" /> Deployment
                </div>
                <ul className="space-y-1.5 text-xs text-muted-foreground font-mono">
                  <li>• Frontend: Vercel</li>
                  <li>• Backend: Render</li>
                  <li>• Docker Support</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 8. Secondary CTA Section */}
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

      {/* 9. Footer */}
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
