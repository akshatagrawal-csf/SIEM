import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShieldAlert, ArrowLeft, Loader2 } from "lucide-react";
import { api } from "@/api/axios";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useAuthStore } from "@/store/useAuthStore";

export function Signup() {
  const navigate = useNavigate();
  const token = useAuthStore((state) => state.token);
  const setToken = useAuthStore((state) => state.setToken);
  const setUser = useAuthStore((state) => state.setUser);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (token) {
      navigate("/dashboard", { replace: true });
    }
  }, [token, navigate]);

  const clearError = () => {
    if (error) setError(null);
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);

    let registeredSuccessfully = false;

    try {
      // 1. Register organization & admin account
      await api.post("/api/auth/register", {
        username,
        password,
        org_name: orgName,
        org_slug: orgSlug,
      });
      registeredSuccessfully = true;
    } catch (err: any) {
      setError(err.response?.data?.detail || "Registration failed. Please check your inputs.");
      setLoading(false);
      return;
    }

    try {
      // 2. Automatically log in newly created admin user
      const loginResp = await api.post("/api/auth/login", {
        username,
        password,
      });

      setToken(loginResp.data.access_token);
      setUser({
        id: 0,
        is_active: true,
        username: loginResp.data.username,
        role: loginResp.data.role,
      });
      navigate("/dashboard");
    } catch (err: any) {
      if (registeredSuccessfully) {
        setError("Organization created successfully, but automatic sign-in failed. Please sign in manually.");
      } else {
        setError(err.response?.data?.detail || "Sign in failed after registration.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background px-4 relative overflow-hidden font-sans">
      {/* Subtle Background Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[600px] bg-primary/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full max-w-md z-10 my-8">
        <Link to="/login" className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground mb-6 transition-colors">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to login
        </Link>

        <Card className="border-border/40 shadow-2xl shadow-black/40 bg-card/60 backdrop-blur-xl">
          <CardHeader className="space-y-3 flex flex-col items-center pt-8">
            <div className="bg-primary/10 p-3 rounded-2xl mb-2 ring-1 ring-primary/20 shadow-inner shadow-primary/10">
              <ShieldAlert className="h-10 w-10 text-primary" />
            </div>
            <CardTitle className="text-3xl font-bold tracking-tight font-heading">Register Organization</CardTitle>
            <CardDescription className="text-center text-sm px-4">
              Set up your SentriX multi-tenant organization account
            </CardDescription>
          </CardHeader>
          <CardContent className="pb-8">
            {error && (
              <div className="p-3 mb-4 rounded-lg bg-destructive/15 text-destructive text-sm font-medium border border-destructive/20 animate-in fade-in slide-in-from-top-1">
                {error}
                {error.includes("sign in manually") && (
                  <div className="mt-2 text-xs">
                    <Link to="/login" className="underline font-bold">Go to Sign In page</Link>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-muted-foreground">Admin Username</Label>
                <Input
                  id="username"
                  required
                  placeholder="admin.username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    clearError();
                  }}
                  className="bg-background/50 border-border/50 focus-visible:ring-primary/30"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-muted-foreground">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearError();
                  }}
                  className="bg-background/50 border-border/50 focus-visible:ring-primary/30"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="orgName" className="text-muted-foreground">Organization Name</Label>
                  <span className="text-[11px] text-muted-foreground/70">Company or institution name</span>
                </div>
                <Input
                  id="orgName"
                  required
                  placeholder="UPES Security Lab"
                  value={orgName}
                  onChange={(e) => {
                    const nameVal = e.target.value;
                    setOrgName(nameVal);
                    clearError();
                    if (!isSlugManuallyEdited) {
                      setOrgSlug(nameVal.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
                    }
                  }}
                  className="bg-background/50 border-border/50 focus-visible:ring-primary/30"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="orgSlug" className="text-muted-foreground">Organization Identifier (Slug)</Label>
                  <span className="text-[11px] text-muted-foreground/70">e.g. upes-security-lab</span>
                </div>
                <Input
                  id="orgSlug"
                  required
                  placeholder="upes-security-lab"
                  value={orgSlug}
                  onChange={(e) => {
                    setOrgSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                    setIsSlugManuallyEdited(true);
                    clearError();
                  }}
                  className="bg-background/50 border-border/50 focus-visible:ring-primary/30 font-mono text-sm"
                />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 text-base font-medium shadow-lg shadow-primary/20 transition-all hover:shadow-primary/40 mt-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Registering Organization...
                  </>
                ) : (
                  "Create Organization & Admin Account"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
