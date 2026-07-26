import { useAuthStore } from "@/store/useAuthStore";
import { LogOut, User, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TopNav() {
  const logout = useAuthStore((state) => state.logout);
  const user = useAuthStore((state) => state.user);

  return (
    <div className="flex h-16 w-full items-center justify-between border-b bg-background px-6 shadow-sm">
      <div className="flex items-center gap-4">
        <div className="px-3 py-1 bg-muted rounded-full border border-border/50 text-xs font-semibold tracking-wider text-muted-foreground uppercase flex items-center">
          <span className="w-2 h-2 rounded-full bg-success mr-2 animate-pulse"></span>
          SOC Environment
        </div>
      </div>
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground">
          <Bell className="h-5 w-5" />
          <span className="sr-only">Notifications</span>
        </Button>
        <div className="h-6 w-px bg-border mx-2"></div>
        <div className="flex items-center gap-3 text-sm font-medium">
          <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center text-primary">
            <User className="h-4 w-4" />
          </div>
          <span className="hidden sm:inline-block">{user ? user.username : "Analyst"}</span>
        </div>
        <Button variant="ghost" size="icon" onClick={() => logout()} className="text-muted-foreground hover:text-destructive transition-colors">
          <LogOut className="h-5 w-5" />
          <span className="sr-only">Log out</span>
        </Button>
      </div>
    </div>
  );
}
