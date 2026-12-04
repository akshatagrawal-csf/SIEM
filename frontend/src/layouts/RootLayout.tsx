import { useEffect } from "react";
import { Outlet, Navigate } from "react-router-dom";
import { useAuthStore } from "@/store/useAuthStore";
import { EventStreamProvider } from "@/context/EventStreamContext";

export function RootLayout() {
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const isHydrating = useAuthStore((state) => state.isHydrating);
  const hydrateUser = useAuthStore((state) => state.hydrateUser);

  useEffect(() => {
    if (token && !user && !isHydrating) {
      void hydrateUser();
    }
  }, [token, user, isHydrating, hydrateUser]);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (!user && isHydrating) {
    return (
      <div className="flex h-screen w-full bg-[#050505] text-[#f4f4f5] font-['DM_Mono',monospace] items-center justify-center">
        <span className="text-zinc-600 animate-pulse tracking-widest text-sm uppercase">
          // VERIFYING OPERATOR SESSION...
        </span>
      </div>
    );
  }

  return (
    <EventStreamProvider>
      <main className="flex-1 overflow-y-auto bg-muted/20 p-8">
        <Outlet />
      </main>
    </EventStreamProvider>
  );
}
