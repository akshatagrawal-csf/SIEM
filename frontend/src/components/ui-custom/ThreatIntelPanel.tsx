import { useState } from "react";
import { Shield, Search, AlertTriangle, Info, X } from "lucide-react";
import { useThreatIntelSummary, useThreatIntelLookup } from "@/hooks/useThreatIntel";
import type { ThreatIntelLookupParams } from "@/api/threatIntel";

export function ThreatIntelPanel() {
  const { data: summary, isLoading: summaryLoading, isError: summaryError } = useThreatIntelSummary();

  const [ipInput, setIpInput] = useState("");
  const [portInput, setPortInput] = useState("");
  const [countryInput, setCountryInput] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submittedParams, setSubmittedParams] = useState<ThreatIntelLookupParams | null>(null);

  const {
    data: lookupData,
    isLoading: lookupLoading,
    isError: lookupError,
    error: lookupErrObj,
  } = useThreatIntelLookup(submittedParams);

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const ip = ipInput.trim();
    const portStr = portInput.trim();
    const country = countryInput.trim().toUpperCase();

    if (!ip && !portStr && !country) {
      setValidationError("Enter at least one indicator: IP address, port (1-65535), or 2-letter country code.");
      return;
    }

    let parsedPort: number | undefined;
    if (portStr) {
      const n = Number(portStr);
      if (!Number.isInteger(n) || n < 1 || n > 65535) {
        setValidationError("Port must be an integer between 1 and 65535.");
        return;
      }
      parsedPort = n;
    }

    if (country && !/^[A-Z]{2}$/.test(country)) {
      setValidationError("Country must be a 2-letter ISO alpha-2 code (e.g. CN, RU, US).");
      return;
    }

    setSubmittedParams({
      ip: ip || undefined,
      port: parsedPort,
      country: country || undefined,
    });
  };

  const handleClear = () => {
    setIpInput("");
    setPortInput("");
    setCountryInput("");
    setValidationError(null);
    setSubmittedParams(null);
  };

  const apiErrorDetail =
    (lookupErrObj as { response?: { data?: { detail?: string } } } | null)?.response?.data?.detail ||
    "Lookup failed. Verify input parameters and try again.";

  return (
    <div className="w-full flex flex-col gap-8 font-['DM_Mono',monospace]">
      {/* Provenance Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-zinc-800 bg-[#050505] px-5 py-3">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-[#06b6d4]">
          <Shield className="w-3.5 h-3.5 shrink-0" />
          Internal Threat Intelligence (Static Indicators + Tenant-Observed Activity)
        </div>
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-amber-400">
          <Info className="w-3.5 h-3.5 shrink-0" />
          External Feed Verified: {summary ? String(summary.external_feed_verified).toUpperCase() : "FALSE"}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* LEFT: Static Indicator Summary */}
        <div className="bg-[#030303] border border-zinc-900 p-6 flex flex-col gap-6">
          <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
            <span className="text-[10px] uppercase tracking-[0.2em] text-zinc-400">
              // Static Indicator Summary
            </span>
            <span className="text-[9px] uppercase tracking-widest text-zinc-600">
              SOURCE: {summary?.source_type || "static_indicator"}
            </span>
          </div>

          {summaryLoading ? (
            <div className="text-xs text-zinc-500 animate-pulse py-8 text-center uppercase tracking-widest">
              // LOADING INTERNAL INDICATORS...
            </div>
          ) : summaryError || !summary ? (
            <div className="text-xs text-[#d83535] py-6 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Failed to load threat intelligence summary.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-[#050505] border border-zinc-900 p-4 flex flex-col gap-1">
                  <span className="text-[9px] uppercase tracking-widest text-zinc-600">High-Risk Geo Events</span>
                  <span className="text-xl text-[#f4f4f5] font-semibold">
                    {summary.tenant_observed_telemetry.high_risk_country_events}
                  </span>
                </div>
                <div className="bg-[#050505] border border-zinc-900 p-4 flex flex-col gap-1">
                  <span className="text-[9px] uppercase tracking-widest text-zinc-600">Malicious Port Events</span>
                  <span className="text-xl text-orange-500 font-semibold">
                    {summary.tenant_observed_telemetry.malicious_port_events}
                  </span>
                </div>
                <div className="bg-[#050505] border border-zinc-900 p-4 flex flex-col gap-1">
                  <span className="text-[9px] uppercase tracking-widest text-zinc-600">Distinct Threat IPs</span>
                  <span className="text-xl text-[#06b6d4] font-semibold">
                    {summary.tenant_observed_telemetry.distinct_threat_source_ips}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[9px] uppercase tracking-widest text-zinc-500">
                  Configured High-Risk Countries ({summary.high_risk_countries.length})
                </span>
                <div className="flex flex-wrap gap-2">
                  {summary.high_risk_countries.map((code) => (
                    <span
                      key={code}
                      className="px-2.5 py-1 text-[10px] uppercase tracking-widest border border-orange-500/30 bg-orange-500/10 text-orange-400"
                    >
                      {code}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[9px] uppercase tracking-widest text-zinc-500">
                  Configured Suspicious / C2 Ports ({summary.malicious_ports.length}) • {summary.common_services_count} Service Mappings
                </span>
                <div className="divide-y divide-zinc-900 border border-zinc-900 bg-[#050505]">
                  {summary.malicious_ports.map((item) => (
                    <div key={item.port} className="px-3 py-2 flex items-center justify-between gap-4 text-xs">
                      <span className="text-[#d83535] font-semibold">PORT {item.port}</span>
                      <span className="text-zinc-400 text-[11px] text-right">{item.description}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* RIGHT: Indicator Lookup */}
        <div className="bg-[#030303] border border-zinc-900 p-6 flex flex-col gap-6">
          <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#06b6d4] flex items-center gap-2">
              <Search className="w-3.5 h-3.5" /> // Indicator Lookup
            </span>
            {submittedParams && (
              <button
                type="button"
                onClick={handleClear}
                className="text-[9px] uppercase tracking-widest text-zinc-500 hover:text-white flex items-center gap-1"
              >
                <X className="w-3 h-3" /> CLEAR
              </button>
            )}
          </div>

          <form onSubmit={handleLookupSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="IP (e.g. 8.8.8.8)"
              value={ipInput}
              onChange={(e) => setIpInput(e.target.value)}
              className="bg-[#050505] border border-zinc-800 focus:border-[#06b6d4] outline-none px-3 py-2 text-xs text-[#f4f4f5] placeholder:text-zinc-700"
            />
            <input
              type="text"
              placeholder="Port (e.g. 4444)"
              value={portInput}
              onChange={(e) => setPortInput(e.target.value)}
              className="bg-[#050505] border border-zinc-800 focus:border-[#06b6d4] outline-none px-3 py-2 text-xs text-[#f4f4f5] placeholder:text-zinc-700"
            />
            <input
              type="text"
              placeholder="Country (e.g. CN)"
              maxLength={2}
              value={countryInput}
              onChange={(e) => setCountryInput(e.target.value)}
              className="bg-[#050505] border border-zinc-800 focus:border-[#06b6d4] outline-none px-3 py-2 text-xs text-[#f4f4f5] uppercase placeholder:text-zinc-700"
            />
            <div className="sm:col-span-3 flex justify-end gap-2 pt-1">
              <button
                type="submit"
                disabled={lookupLoading}
                className="px-5 py-2 text-[10px] uppercase tracking-widest border border-[#06b6d4]/40 bg-[#06b6d4]/10 text-[#06b6d4] hover:bg-[#06b6d4] hover:text-black transition-colors disabled:opacity-40"
              >
                {lookupLoading ? "QUERYING..." : "[ RUN STATIC LOOKUP ]"}
              </button>
            </div>
          </form>

          {validationError && (
            <div className="border border-red-500/30 bg-red-500/10 text-red-400 text-xs px-3 py-2">
              {validationError}
            </div>
          )}

          <div className="flex-1 flex flex-col gap-3 min-h-[160px]">
            {!submittedParams ? (
              <div className="flex-1 border border-dashed border-zinc-800 bg-[#050505] flex items-center justify-center p-6 text-center text-[11px] text-zinc-600 uppercase tracking-widest">
                Enter an IP, port, or country code to evaluate against static indicators and tenant telemetry.
              </div>
            ) : lookupLoading ? (
              <div className="flex-1 flex items-center justify-center text-xs text-zinc-500 animate-pulse uppercase tracking-widest">
                // EVALUATING INDICATORS...
              </div>
            ) : lookupError ? (
              <div className="border border-red-500/30 bg-red-500/10 text-red-400 text-xs p-4">
                {apiErrorDetail}
              </div>
            ) : !lookupData || lookupData.indicators.length === 0 ? (
              <div className="flex-1 border border-dashed border-zinc-800 bg-[#050505] flex items-center justify-center p-6 text-xs text-zinc-500">
                No indicator results returned.
              </div>
            ) : (
              <div className="space-y-3">
                {lookupData.indicators.map((ind, idx) => (
                  <div key={`${ind.indicator_type}-${ind.matched_value}-${idx}`} className="border border-zinc-800 bg-[#050505] p-4 flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#f4f4f5] uppercase">
                        {ind.indicator_type === "ip" ? "IP Classification" : `${ind.indicator_type} Lookup`}: {ind.matched_value}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 text-[9px] uppercase tracking-widest border ${
                          ind.matched
                            ? "border-orange-500/40 bg-orange-500/10 text-orange-400"
                            : "border-zinc-700 bg-zinc-900 text-zinc-400"
                        }`}>
                          {ind.matched ? "Static Indicator Match" : "No Static Match"}
                        </span>
                        <span className="px-2 py-0.5 text-[9px] uppercase tracking-widest border border-zinc-700 text-zinc-300">
                          {ind.risk_classification}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">{ind.description}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-900 text-[10px] text-zinc-500">
                      <span>
                        {ind.scope ? `Scope: ${ind.scope}` : ind.service ? `Service: ${ind.service}` : `Source: ${ind.source_type}`}
                      </span>
                      {ind.tenant_observations && (
                        <span className="text-[#06b6d4]">
                          Tenant-Observed Activity: {ind.tenant_observations.observed_events} events, {ind.tenant_observations.observed_alerts} alerts
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                <div className="text-[10px] text-zinc-600 uppercase tracking-wider">
                  Source: {lookupData.source_type} • External Feed Verified: {String(lookupData.external_feed_verified)}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
