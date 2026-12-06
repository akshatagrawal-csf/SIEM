import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/useAuthStore";
import { useIncidents } from "@/hooks/useIncidents";
import type { IncidentResponse } from "@/api/incidents";

import { AlertTriangle, LayoutList } from "lucide-react";
import { IncidentFilters } from "./IncidentFilters";
import { IncidentsTable } from "./IncidentsTable";
import { IncidentDrawer } from "./IncidentDrawer";

export function IncidentsPage() {
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("All");
  const [status, setStatus] = useState("All");
  const [page, setPage] = useState(1);

  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  const navItems = [
    { name: "Dashboard", path: "/dashboard", active: false },
    { name: "Alerts", path: "/dashboard/alerts", active: false },
    { name: "Detection Rules", path: "/dashboard/rules", active: false },
    { name: "Rule Analytics", path: "/dashboard/analytics", active: false },
    { name: "Attack Chains", path: "/dashboard/analytics/attack-chains", active: false },
    { name: "Threat Hunting", path: "/dashboard/hunting", active: false },
    { name: "Incidents", path: "/dashboard/incidents", active: true }, // Marked Active
    { name: "Settings", path: "/dashboard/settings", active: false },
  ];

  const handleLogout = () => {
    if (logout) logout();
    navigate("/login");
  };

  const { data, isLoading, isError, refetch } = useIncidents({
    search,
    severity: severity !== "All" ? severity : undefined,
    status: status !== "All" ? status : undefined,
    page,
    page_size: 50,
  });

  const [selectedIncident, setSelectedIncident] =
    useState<IncidentResponse | null>(null);

  // --- LOADER ---
  if (isLoading && !data) {
    return (
      <div className="flex h-screen w-full bg-[#050505] text-[#f4f4f5] font-['DM_Mono',monospace] items-center justify-center">
        <span className="text-zinc-600 animate-pulse tracking-widest text-sm uppercase">
          // QUERYING INCIDENT REGISTER...
        </span>
      </div>
    );
  }

  // --- ERROR ---
  if (isError) {
    return (
      <div className="flex h-screen w-full bg-[#050505] text-[#d83535] font-['DM_Mono',monospace] items-center justify-center flex-col gap-4">
        <AlertTriangle className="h-8 w-8 mb-2 opacity-50" />
        <h2 className="text-xl tracking-widest uppercase">
          FATAL_ERROR: INCIDENT_INDEX_OFFLINE
        </h2>
        <span className="text-zinc-500 text-xs text-center max-w-sm tracking-wide">
          Failed to load active security incidents. Verify backend database
          connectivity.
        </span>
        <button
          onClick={() => refetch()}
          className="mt-4 px-6 py-2 text-[10px] tracking-[0.2em] border border-[#d83535]/30 hover:bg-[#d83535]/10 text-[#d83535] uppercase transition-colors"
        >
          [ RETRY INCIDENT SYNC ]
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen lg:h-screen w-full bg-[#000000] text-[#a1a1aa] font-['DM_Mono',monospace] overflow-x-hidden lg:overflow-hidden selection:bg-zinc-800">
      {/* 1. SIDEBAR */}
<aside className="w-[280px] h-full flex flex-col pt-10 pb-8 px-6 bg-[#030303] border-r border-zinc-900 shrink-0">
   {/* Logo */}
   <div className="mb-14 px-2">
      <h1 className="font-['AeroSemibold'] text-3xl text-[#f4f4f5] tracking-tight m-0 select-none">
         SENT<span className="lowercase inline-block">ri</span>X
      </h1>
   </div>

   {/* Nav Links */}
   <nav className="flex flex-col gap-1 w-full">
      {navItems.map((item, idx) => (
         <Link
            key={idx}
            to={item.path}
            className={`text-[13px] tracking-wide px-4 py-3 transition-colors ${
               item.active
                  ? "bg-[#f4f4f5] text-black font-semibold rounded-[4px] shadow-[0_0_10px_rgba(255,255,255,0.1)]"
                  : "text-zinc-400 hover:text-white"
            }`}
         >
            {item.name}
         </Link>
      ))}
   </nav>

   {/* Bottom User Area */}
   <div className="mt-auto flex flex-col pt-8">
      <span className="text-[12px] text-zinc-500 mb-6 leading-[1.6] px-4 break-all underline underline-offset-4 decoration-zinc-800">
         {user?.username || "Authenticated User"}
      </span>

      <button
         onClick={handleLogout}
         className="w-full bg-[#fdf2f2] text-[#cc3333] hover:bg-white font-semibold text-[13px] tracking-wide py-3 rounded-[4px] transition-colors"
      >
         Sign Out
      </button>
   </div>
</aside>

      {/* 2. MAIN VIEW */}
      <main className="flex-1 flex flex-col h-full bg-[#000] relative overflow-y-auto custom-scrollbar">
        {/* BRUTALIST PAGE HEADER */}
        <div className="flex flex-col md:flex-row justify-between items-end border-b border-zinc-900 pb-8 pt-10 px-6 md:px-8 shrink-0">
          <div className="flex flex-col">
            <span className="text-[11px] text-[#06b6d4] uppercase tracking-widest mb-3 flex items-center gap-2">
              <LayoutList className="w-3 h-3 text-[#06b6d4]" /> // Case
              Management Workspace
            </span>
            <h1 className="font-['AeroRetina'] text-4xl lg:text-[4rem] text-[#f4f4f5] tracking-tight leading-none m-0">
              Incident Management
            </h1>
          </div>
          <div className="flex flex-col md:items-end mt-6 md:mt-0">
            <p className="text-zinc-500 text-xs text-left md:text-right max-w-sm tracking-wide leading-relaxed">
              Investigate, actively triage, and lifecycle manage security
              incidents and correlated risk clusters.
            </p>
          </div>
        </div>

        {/* TECHNICAL FILTER TOOLBAR */}
        <div className="w-full px-6 md:px-8 py-6 shrink-0 border-b border-zinc-900 bg-[#050505]">
          <span className="text-[9px] text-zinc-600 tracking-[0.2em] block mb-4 uppercase">
            /// TRIAGE FILTER MATRIX
          </span>
          <div className="border border-zinc-900 bg-[#030303] shadow-[0_0_20px_rgba(0,0,0,0.8)] relative p-5">
            <div className="absolute top-0 left-0 w-2 h-2 border-t border-l border-zinc-700 pointer-events-none" />
            <IncidentFilters
              search={search}
              onSearchChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              status={status}
              onStatusChange={(val) => {
                setStatus(val);
                setPage(1);
              }}
              severity={severity}
              onSeverityChange={(val) => {
                setSeverity(val);
                setPage(1);
              }}
            />
          </div>
        </div>

        {/* MAIN TABLE RENDERING */}
        <div className="flex-1 flex flex-col px-6 md:px-8 pb-12 relative overflow-hidden">
          <div className="flex justify-between items-center py-6 shrink-0 mt-2">
            <span className="text-[9px] text-[#f4f4f5] tracking-[0.2em] uppercase">
              // ACTIVE INCIDENT REGISTRY
            </span>
          </div>

          <div className="w-full border-t border-zinc-900 overflow-hidden pt-6">
            <IncidentsTable
              incidents={data?.alerts || []}
              onSelectIncident={setSelectedIncident}
            />
          </div>

          {/* Terminal Pagination Bar */}
          {data && data.total_pages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-zinc-900 mt-6 pt-6 pb-12 gap-4">
              <span className="text-[10px] text-zinc-600 tracking-[0.2em] uppercase">
                // BUFFER_PAGE:{" "}
                <span className="text-[#f4f4f5] mx-2">
                  {data.page} / {data.total_pages}
                </span>{" "}
                [TOTAL: {data.total}]
              </span>

              <div className="flex gap-4 shrink-0">
                <button
                  disabled={data.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="text-[9px] uppercase tracking-[0.2em] text-[#a1a1aa] hover:text-[#06b6d4] disabled:text-zinc-800 disabled:pointer-events-none transition-colors"
                >
                  [ &lt; REVERSE_IDX ]
                </button>
                <span className="text-zinc-800">|</span>
                <button
                  disabled={data.page >= data.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="text-[9px] uppercase tracking-[0.2em] text-[#a1a1aa] hover:text-[#06b6d4] disabled:text-zinc-800 disabled:pointer-events-none transition-colors"
                >
                  [ ADVANCE_IDX &gt; ]
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* DRAWER POPUP */}
      <IncidentDrawer
        incident={selectedIncident}
        open={!!selectedIncident}
        onOpenChange={(open) => !open && setSelectedIncident(null)}
      />
    </div>
  );
}
