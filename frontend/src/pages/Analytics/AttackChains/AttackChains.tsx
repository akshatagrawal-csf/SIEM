import { useState } from "react";
import { PageHeader } from "@/components/ui-custom/PageHeader";
import { useAttackChains } from "@/hooks/useChains";
import { LoadingSkeleton } from "@/components/ui-custom/LoadingSkeleton";
import { Button } from "@/components/ui/button";
import type { AttackChainResponse } from "@/api/chains";

import { ChainFilters } from "./ChainFilters";
import { ChainList } from "./ChainList";
import { ChainDetailDrawer } from "./ChainDetailDrawer";

export function AttackChains() {
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("");
  const [status, setStatus] = useState("");

  const { data, isLoading, isError, refetch } = useAttackChains({
    search: search || undefined,
    severity: severity || undefined,
    status: status || undefined,
  });

  const [selectedChain, setSelectedChain] = useState<AttackChainResponse | null>(null);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12 relative">
      <PageHeader
        title="Attack Chains"
        description="Visualize multi-stage attacks and correlated security events tracking across the MITRE ATT&CK lifecycle."
      />

      <ChainFilters
        search={search}
        onSearchChange={setSearch}
        severity={severity}
        onSeverityChange={setSeverity}
        status={status}
        onStatusChange={setStatus}
      />

      {isLoading ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <LoadingSkeleton type="card" />
          <LoadingSkeleton type="card" />
          <LoadingSkeleton type="card" />
          <LoadingSkeleton type="card" />
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-6 text-destructive text-center">
          <p className="mb-4">Failed to load attack chains. Please check your backend connection.</p>
          <Button variant="outline" onClick={() => refetch()}>Retry Connection</Button>
        </div>
      ) : (
        <ChainList 
          chains={data?.chains || []} 
          onSelectChain={(chain) => setSelectedChain(chain)} 
        />
      )}

      <ChainDetailDrawer
        chain={selectedChain}
        open={!!selectedChain}
        onOpenChange={(open) => !open && setSelectedChain(null)}
      />
    </div>
  );
}
