import { Link } from "react-router-dom";
import { ShieldAlert, Activity, ArrowRight, Database, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

export function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/30 font-sans">
      
      {/* 1. Navbar */}
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-primary" />
            <span className="font-heading text-xl font-bold tracking-tight">SentriX</span>
          </div>
          <nav className="flex items-center gap-4">
            <Button variant="ghost" asChild className="hidden sm:inline-flex text-muted-foreground hover:text-foreground">
              <Link to="/login">Login</Link>
            </Button>
            <Button asChild className="shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all">
              <Link to="/signup">Get Started</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        
        {/* 2. Hero Section */}
        <section className="relative overflow-hidden pt-24 pb-32 lg:pt-36 lg:pb-40">
          {/* Background Glow */}
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-primary/10 rounded-full blur-[120px] pointer-events-none" />
          
          <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <h1 className="font-heading text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight mb-8">
              AI-Powered Threat Detection.<br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-orange-400">
                Enterprise Security.
              </span><br />
              Real-Time Response.
            </h1>
            <p className="mx-auto max-w-2xl text-lg sm:text-xl text-muted-foreground mb-10 leading-relaxed">
              SentriX consolidates log ingestion, real-time rule evaluation, and machine learning models into a single, high-performance security operations platform.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button size="lg" asChild className="w-full sm:w-auto h-12 px-8 text-base shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all">
                <Link to="/signup">Get Started <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
              <Button size="lg" variant="outline" asChild className="w-full sm:w-auto h-12 px-8 text-base border-border/50 hover:bg-muted/50">
                <Link to="/login">Login</Link>
              </Button>
              <Button size="lg" variant="ghost" asChild className="w-full sm:w-auto h-12 px-8 text-base text-muted-foreground hover:text-foreground">
                <a href="https://github.com" target="_blank" rel="noreferrer">
                  GitHub
                </a>
              </Button>
            </div>
          </div>
        </section>

        {/* 3. Dashboard Preview */}
        <section className="py-12 relative z-10">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-xl border border-border/50 bg-card shadow-2xl shadow-black/50 overflow-hidden ring-1 ring-white/5">
              <div className="flex items-center px-4 py-3 border-b border-border/50 bg-muted/30">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-destructive/80"></div>
                  <div className="w-3 h-3 rounded-full bg-warning/80"></div>
                  <div className="w-3 h-3 rounded-full bg-success/80"></div>
                </div>
              </div>
              <div className="p-1 sm:p-2 bg-background/50 aspect-video flex flex-col items-center justify-center text-muted-foreground">
                {/* Mock UI for Landing Page */}
                <div className="w-full h-full border border-dashed border-border/50 rounded-lg flex items-center justify-center flex-col gap-4 bg-muted/10">
                   <Activity className="h-12 w-12 text-primary/40 animate-pulse" />
                   <p className="font-heading text-lg">SentriX SOC Dashboard Preview</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Product Features */}
        <section className="py-24 bg-muted/10 border-y border-border/40">
          <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight mb-4">Comprehensive SOC Capabilities</h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">Everything a modern security team needs to detect, investigate, and respond to threats.</p>
            </div>
            
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {[
                { title: "Detection Rules", desc: "Build complex logic to identify malicious behavior in real-time." },
                { title: "Threat Hunting", desc: "Proactively query across petabytes of telemetry data." },
                { title: "Rule Analytics", desc: "Measure the efficacy and performance of your detection engineering." },
                { title: "ML Detection", desc: "Leverage AI models to catch anomalies traditional rules miss." },
                { title: "Incident Management", desc: "Streamline investigation workflows and case escalations." },
                { title: "Alert Lifecycle", desc: "Track alerts from triage to remediation seamlessly." }
              ].map((feature, i) => (
                <div key={i} className="p-6 rounded-xl border border-border/50 bg-card hover:bg-muted/30 transition-colors">
                  <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                    <ShieldAlert className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="font-heading text-xl font-semibold mb-2">{feature.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Architecture Section */}
        <section className="py-24">
          <div className="container mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight mb-16">Data Processing Pipeline</h2>
            
            <div className="flex flex-col items-center justify-center space-y-6">
              <div className="w-64 p-4 border border-border/50 bg-card rounded-lg shadow-sm font-semibold text-center">Log Sources</div>
              <ArrowRight className="h-6 w-6 text-muted-foreground rotate-90" />
              <div className="w-64 p-4 border border-primary/30 bg-primary/5 rounded-lg shadow-sm font-semibold text-center text-primary">Event Ingestion</div>
              <ArrowRight className="h-6 w-6 text-muted-foreground rotate-90" />
              <div className="flex gap-6 w-full justify-center">
                <div className="w-64 p-4 border border-info/30 bg-info/5 rounded-lg shadow-sm font-semibold text-center text-info">Detection Rule Engine</div>
                <div className="w-64 p-4 border border-success/30 bg-success/5 rounded-lg shadow-sm font-semibold text-center text-success">ML Detection</div>
              </div>
              <div className="flex gap-6 w-full justify-center">
                <ArrowRight className="h-6 w-6 text-muted-foreground rotate-90" />
                <ArrowRight className="h-6 w-6 text-muted-foreground rotate-90" />
              </div>
              <div className="w-64 p-4 border border-warning/30 bg-warning/5 rounded-lg shadow-sm font-semibold text-center text-warning">Alert Engine</div>
              <ArrowRight className="h-6 w-6 text-muted-foreground rotate-90" />
              <div className="w-64 p-4 border border-border/50 bg-card rounded-lg shadow-sm font-semibold text-center">SOC Dashboard</div>
            </div>
          </div>
        </section>

        {/* 6. Tech Stack */}
        <section className="py-24 bg-muted/10 border-t border-border/40">
          <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="font-heading text-2xl font-bold tracking-tight mb-10 text-muted-foreground">Powered by Open Source</h2>
            <div className="flex flex-wrap justify-center gap-8 opacity-70">
              {['FastAPI', 'React 19', 'TypeScript', 'PostgreSQL', 'JWT', 'SQLAlchemy'].map((tech) => (
                <div key={tech} className="flex items-center gap-2 text-lg font-medium">
                  <Database className="h-5 w-5" /> {tech}
                </div>
              ))}
            </div>
          </div>
        </section>

      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 bg-card py-12">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-primary" />
            <span className="font-heading text-lg font-bold">SentriX</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-muted-foreground">
            <a href="#" className="hover:text-foreground transition-colors flex items-center">GitHub <ExternalLink className="ml-1 h-3 w-3" /></a>
            <a href="#" className="hover:text-foreground transition-colors">Documentation</a>
            <a href="#" className="hover:text-foreground transition-colors">License</a>
          </div>
          <div className="text-sm text-muted-foreground">
            &copy; 2026 SentriX Security. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
