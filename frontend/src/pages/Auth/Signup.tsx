import { useState } from "react";
import { Link } from "react-router-dom";
import { ShieldAlert, ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";

export function Signup() {
  const [submitted, setSubmitted] = useState(false);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background px-4 relative overflow-hidden">
      {/* Subtle Background Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[600px] bg-primary/5 rounded-full blur-[120px] pointer-events-none" />
      
      <div className="w-full max-w-md z-10">
        <Link to="/login" className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground mb-6 transition-colors">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to login
        </Link>
        
        <Card className="border-border/40 shadow-2xl shadow-black/40 bg-card/60 backdrop-blur-xl">
          <CardHeader className="space-y-3 flex flex-col items-center pt-8">
            <div className="bg-primary/10 p-3 rounded-2xl mb-2 ring-1 ring-primary/20 shadow-inner shadow-primary/10">
              <ShieldAlert className="h-10 w-10 text-primary" />
            </div>
            <CardTitle className="text-3xl font-bold tracking-tight font-heading">Join SentriX</CardTitle>
            <CardDescription className="text-center text-sm px-4">
              Request access to the Security Operations Platform
            </CardDescription>
          </CardHeader>
          <CardContent className="pb-8">
            {submitted ? (
              <div className="text-center space-y-4 animate-in fade-in zoom-in duration-300">
                <div className="mx-auto w-12 h-12 rounded-full bg-success/20 text-success flex items-center justify-center">
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                </div>
                <h3 className="text-xl font-bold">Request Submitted</h3>
                <p className="text-muted-foreground text-sm">
                  Your request for access has been sent to the SOC administrators. You will receive an email once approved.
                </p>
                <Button variant="outline" className="mt-4 w-full" asChild>
                  <Link to="/">Return to Home</Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-muted-foreground">Corporate Email</Label>
                  <Input id="email" type="email" required placeholder="you@company.com" className="bg-background/50 border-border/50 focus-visible:ring-primary/30" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reason" className="text-muted-foreground">Reason for Access</Label>
                  <Input id="reason" required placeholder="SOC Analyst, Auditor, etc." className="bg-background/50 border-border/50 focus-visible:ring-primary/30" />
                </div>
                <Button type="submit" className="w-full h-11 text-base font-medium shadow-lg shadow-primary/20 transition-all hover:shadow-primary/40">
                  Request Access
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
