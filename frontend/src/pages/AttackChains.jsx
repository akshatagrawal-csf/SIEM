import React, { useState, useEffect, useCallback } from 'react';
import { Network, ShieldAlert, Activity, GitBranch, RefreshCw, Lock, CheckCircle, AlertCircle, X } from 'lucide-react';
import { api } from '../services/api';
import SeverityBadge from '../components/SeverityBadge';
import AttackChainGraph from '../components/AttackChainGraph';

export default function AttackChains() {
  const [chains, setChains] = useState([]);
  const [selectedChain, setSelectedChain] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [correlateLoading, setCorrelateLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getAttackChains();
      const list = data?.chains || (Array.isArray(data) ? data : []);
      setChains(list);
      if (list.length > 0) {
        setSelectedChain(prev => {
          if (prev) {
            const found = list.find(c => c.id === prev.id);
            if (found) return found;
          }
          return list[0];
        });
      } else {
        setSelectedChain(null);
      }
    } catch (err) {
      console.error("Error fetching attack chains:", err);
      setError(err?.message || "Failed to load attack chains from server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCorrelate = async () => {
    setCorrelateLoading(true);
    try {
      await api.correlateAttackChains();
      setToastMessage("[SUCCESS] Attack chain correlation engine executed successfully");
      setTimeout(() => setToastMessage(''), 4000);
      await fetchData();
    } catch (err) {
      console.error("Error correlating attack chains:", err);
      setToastMessage(`[ERROR] Correlation failed: ${err?.response?.data?.detail || err?.message}`);
    } finally {
      setCorrelateLoading(false);
    }
  };

  const handleAction = async (chainId, newStatus, actionName) => {
    try {
      setToastMessage(`[ACTION] Updating attack chain #${chainId} status to ${newStatus}...`);
      await api.updateAttackChainStatus(chainId, newStatus);
      setToastMessage(`[SUCCESS] ${actionName} applied for chain #${chainId}`);
      setTimeout(() => setToastMessage(''), 4000);
      await fetchData();
    } catch (err) {
      console.error(`Failed to update status for chain ${chainId}:`, err);
      setToastMessage(`[ERROR] Status update failed: ${err?.response?.data?.detail || err?.message}`);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-3">
        <RefreshCw className="w-8 h-8 text-blue-500 animate-spin" />
        <p className="text-sm font-mono text-siem-muted">Connecting to attack chain correlation graph...</p>
      </div>
    );
  }

  const totalChains = chains.length;
  const criticalChains = chains.filter(c => c.severity?.toLowerCase() === 'critical').length;
  const avgRisk = chains.length > 0 ? Math.round(chains.reduce((acc, c) => acc + (c.risk_score || 0), 0) / chains.length) : 0;
  const totalStages = chains.reduce((acc, c) => acc + (c.stages ? c.stages.length : 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            Attack-Chain Correlation Visualizer
          </h1>
          <p className="text-xs text-siem-muted mt-1 font-mono">
            Multi-stage APT threat reconstruction & progression timeline
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleCorrelate}
            disabled={correlateLoading}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded text-xs font-mono font-bold bg-blue-500/10 text-blue-400 border border-blue-500/30 hover:bg-blue-500/20 transition-colors disabled:opacity-50"
          >
            {correlateLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <GitBranch className="w-3.5 h-3.5" />}
            <span>Correlate Chains</span>
          </button>

          <button
            onClick={fetchData}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-mono bg-siem-card hover:bg-siem-secondary border border-siem-border text-siem-muted hover:text-white transition-all"
            title="Refresh Attack Chains"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="p-3 bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-mono rounded-lg flex items-center justify-between">
          <span>{toastMessage}</span>
          <button onClick={() => setToastMessage('')} className="text-blue-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg flex items-center justify-between text-xs font-mono text-red-400">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={fetchData}
            className="px-3 py-1 rounded bg-red-500/20 text-red-300 hover:bg-red-500/30 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          { title: "Correlated Attack Chains", value: totalChains, icon: Network, color: "text-blue-400" },
          { title: "Critical Escalations", value: criticalChains, icon: ShieldAlert, color: "text-red-400" },
          { title: "Average Risk Rating", value: `${avgRisk}/100`, icon: Activity, color: "text-amber-400" },
          { title: "Total Attack Stages", value: totalStages, icon: GitBranch, color: "text-indigo-400" }
        ].map((kpi, i) => (
          <div key={i} className="glass-panel p-5 rounded-lg border border-siem-border bg-siem-card">
            <div className="flex justify-between items-start gap-3">
              <div className="min-w-0 flex-1 pr-1">
                <p className="text-siem-muted text-[11px] font-mono font-medium uppercase tracking-wide truncate" title={kpi.title}>{kpi.title}</p>
                <h3 className="font-bold text-white mt-1.5 tracking-tight break-all truncate text-lg sm:text-xl lg:text-2xl" title={kpi.value}>{kpi.value}</h3>
              </div>
              <div className="p-2.5 rounded-md bg-siem-secondary border border-siem-border shrink-0">
                <kpi.icon className={`w-5 h-5 ${kpi.color}`} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Main Graph & Selection Column */}
      <div className="flex flex-col lg:flex-row gap-6 min-h-[520px]">
        {/* Left Column: Chain Selection List */}
        <div className="w-full lg:w-80 flex flex-col gap-3 shrink-0">
          <h3 className="text-xs font-semibold text-siem-muted uppercase tracking-wider px-1">Detected Incidents</h3>
          <div className="space-y-3 max-h-[520px] overflow-y-auto custom-scrollbar pr-1">
            {chains.map(chain => {
              const isSelected = selectedChain && selectedChain.id === chain.id;
              return (
                <div
                  key={chain.id}
                  onClick={() => setSelectedChain(chain)}
                  className={`glass-panel p-4 cursor-pointer transition-colors border rounded-lg ${
                    isSelected 
                      ? 'border-blue-500 bg-blue-500/10' 
                      : 'border-siem-border bg-siem-card hover:bg-siem-hover'
                  }`}
                >
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-semibold text-sm text-white line-clamp-1">{chain.name}</span>
                    <SeverityBadge severity={chain.severity} />
                  </div>
                  <div className="font-mono text-xs text-blue-400 mb-2">
                    {chain.source_ip} &rarr; {chain.target_system}
                  </div>
                  <div className="flex justify-between items-center text-xs font-mono text-siem-muted">
                    <span>Risk: <strong className="text-blue-400">{chain.risk_score}</strong></span>
                    <span className="px-2 py-0.5 rounded bg-siem-secondary border border-siem-border text-siem-secondaryText capitalize">
                      {chain.status || 'active'}
                    </span>
                  </div>
                </div>
              );
            })}
            {chains.length === 0 && (
              <div className="text-xs font-mono text-siem-muted text-center p-8 glass-panel rounded-lg border border-siem-border">
                No active attack chains detected.
              </div>
            )}
          </div>
        </div>

        {/* Right Column: React Flow Graph Canvas & Action Bar */}
        <div className="flex-1 glass-panel p-4 min-h-[450px] flex flex-col border border-siem-border bg-siem-card rounded-lg">
          {selectedChain ? (
            <>
              <div className="flex flex-wrap justify-between items-center pb-3 border-b border-siem-border mb-3 gap-3">
                <div>
                  <h3 className="font-bold text-sm text-white">{selectedChain.name}</h3>
                  <p className="text-xs font-mono text-siem-muted">Target System: {selectedChain.target_system}</p>
                </div>

                {/* Chain Interactive Action Buttons */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleAction(selectedChain.id, 'contained', 'Containment')}
                    className="flex items-center gap-1 px-3 py-1.5 rounded text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/30 hover:bg-amber-500/20 transition-colors"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Contain Threat</span>
                  </button>
                  <button
                    onClick={() => handleAction(selectedChain.id, 'resolved', 'Resolution')}
                    className="flex items-center gap-1 px-3 py-1.5 rounded text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 transition-colors"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>Mark Resolved</span>
                  </button>
                </div>
              </div>

              <div className="flex-1">
                <AttackChainGraph chain={selectedChain} />
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-full font-mono text-xs text-siem-muted">
              Select an attack chain from the left panel to inspect graph
            </div>
          )}
        </div>
      </div>

      {/* Stage Progression Timeline */}
      {selectedChain && selectedChain.stages && selectedChain.stages.length > 0 && (
        <div className="glass-panel p-6 border border-siem-border bg-siem-card rounded-lg">
          <h3 className="font-semibold text-base text-white mb-6">Stage Progression Timeline</h3>
          <div className="relative border-l-2 border-siem-border ml-4 space-y-5 pb-2">
            {selectedChain.stages.map((stage, idx) => {
              const sev = stage.severity?.toLowerCase();
              let dotBg = 'bg-emerald-500';
              if (sev === 'critical') dotBg = 'bg-red-500';
              else if (sev === 'high') dotBg = 'bg-orange-500';
              else if (sev === 'medium') dotBg = 'bg-amber-500';

              return (
                <div key={idx} className="relative pl-7 group">
                  <div className={`absolute -left-[9px] top-1.5 w-4 h-4 rounded-full border-2 border-siem-bg ${dotBg}`} />
                  <div className="glass-panel p-4 border border-siem-border rounded-lg bg-siem-secondary">
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-bold text-sm text-white">{stage.type}</span>
                      <SeverityBadge severity={stage.severity} />
                    </div>
                    <p className="font-mono text-xs text-siem-muted mb-2">{stage.timestamp ? new Date(stage.timestamp).toLocaleString() : 'N/A'}</p>
                    <p className="text-xs text-siem-secondaryText">{stage.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
