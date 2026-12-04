import { useState } from "react";
import { FileText, Download, ShieldAlert, ServerCog, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import {
  downloadAuditReport,
  type AuditReportType,
  type AuditExportFormat,
} from "@/api/reports";

export function AuditExportPanel() {
  const user = useAuthStore((state) => state.user);
  const canExportReports = ["manager", "admin"].includes((user?.role || "").toLowerCase());

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleExport = async (reportType: AuditReportType, format: AuditExportFormat) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    if (dateFrom && dateTo && dateFrom > dateTo) {
      setErrorMessage("Invalid date range: 'From' date must be earlier than or equal to 'To' date.");
      return;
    }

    const key = `${reportType}:${format}`;
    setActiveKey(key);
    try {
      const filename = await downloadAuditReport({
        reportType,
        format,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      });
      setSuccessMessage(`Exported ${filename}`);
    } catch (err: any) {
      setErrorMessage(err?.message || "Audit report export failed.");
    } finally {
      setActiveKey(null);
    }
  };

  return (
    <div className="bg-[#030303] border border-zinc-900 p-6 flex flex-col relative group font-['DM_Mono',monospace]">
      <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-zinc-600 pointer-events-none" />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-900 pb-4 mb-6">
        <span className="text-[10px] uppercase tracking-[0.2em] text-[#06b6d4] flex items-center gap-2">
          <FileText className="w-3.5 h-3.5 text-[#06b6d4]" /> Audit Reports &amp; Compliance Export
        </span>
        <span className="text-[9px] text-zinc-500 uppercase tracking-widest">
          Tenant-Scoped • Manager / Admin
        </span>
      </div>

      {/* Date Range Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 items-end">
        <div className="flex flex-col gap-1.5">
          <label className="text-[9px] uppercase tracking-widest text-zinc-500">
            Date From (UTC)
          </label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            disabled={!canExportReports || activeKey !== null}
            className="bg-[#050505] border border-zinc-800 focus:border-[#06b6d4] outline-none px-3 py-2 text-xs text-[#f4f4f5] disabled:opacity-40"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-[9px] uppercase tracking-widest text-zinc-500">
            Date To (UTC)
          </label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            disabled={!canExportReports || activeKey !== null}
            className="bg-[#050505] border border-zinc-800 focus:border-[#06b6d4] outline-none px-3 py-2 text-xs text-[#f4f4f5] disabled:opacity-40"
          />
        </div>
        <div className="flex justify-start sm:justify-end">
          {(dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setDateFrom("");
                setDateTo("");
                setErrorMessage(null);
              }}
              className="text-[10px] uppercase tracking-widest border border-zinc-800 bg-[#050505] px-4 py-2 text-zinc-400 hover:text-white transition-colors"
            >
              [ CLEAR DATES ]
            </button>
          )}
        </div>
      </div>

      {!canExportReports && (
        <div className="mb-5 border border-amber-500/30 bg-amber-500/10 text-amber-400 text-xs px-4 py-3">
          Audit report exports require a <span className="uppercase font-semibold">manager</span> or{" "}
          <span className="uppercase font-semibold">admin</span> role. Current role: {user?.role || "unknown"}.
        </div>
      )}

      {errorMessage && (
        <div className="mb-5 border border-red-500/30 bg-red-500/10 text-red-400 text-xs px-4 py-3 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage && (
        <div className="mb-5 border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs px-4 py-3 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Report Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Security Audit Report */}
        <div className="bg-[#050505] border border-zinc-800 p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#f4f4f5] uppercase tracking-wider flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#d83535]" /> Security Audit Report
              </span>
              <span className="text-[9px] text-zinc-500 uppercase tracking-widest">PERSISTED TELEMETRY</span>
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Exports tenant-scoped security events, alerts, MITRE ATT&amp;CK mappings, detection rule
              statistics, attack chains, compliance violations, and static threat-intel hit counts.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 pt-2 border-t border-zinc-900">
            <button
              type="button"
              disabled={!canExportReports || activeKey !== null}
              onClick={() => handleExport("security", "pdf")}
              className="flex items-center gap-2 text-[10px] tracking-widest uppercase border border-[#06b6d4]/40 bg-[#06b6d4]/10 text-[#06b6d4] px-4 py-2 hover:bg-[#06b6d4] hover:text-black transition-colors disabled:opacity-35"
            >
              <Download className="w-3.5 h-3.5" />
              {activeKey === "security:pdf" ? "GENERATING PDF..." : "EXPORT PDF"}
            </button>
            <button
              type="button"
              disabled={!canExportReports || activeKey !== null}
              onClick={() => handleExport("security", "csv")}
              className="flex items-center gap-2 text-[10px] tracking-widest uppercase border border-zinc-700 bg-black text-zinc-300 px-4 py-2 hover:bg-zinc-800 hover:text-white transition-colors disabled:opacity-35"
            >
              <Download className="w-3.5 h-3.5" />
              {activeKey === "security:csv" ? "GENERATING CSV..." : "EXPORT CSV"}
            </button>
          </div>
        </div>

        {/* System Audit Report */}
        <div className="bg-[#050505] border border-zinc-800 p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#f4f4f5] uppercase tracking-wider flex items-center gap-2">
                <ServerCog className="w-4 h-4 text-orange-400" /> System Audit Report
              </span>
              <span className="text-[9px] text-zinc-500 uppercase tracking-widest">GOVERNANCE &amp; ACTIONS</span>
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Exports organization memberships, alert lifecycle audit history, analyst notes,
              detection rule configurations, and rule execution telemetry. Excludes passwords &amp; secrets;
              note that per-login history is not persisted in DB.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 pt-2 border-t border-zinc-900">
            <button
              type="button"
              disabled={!canExportReports || activeKey !== null}
              onClick={() => handleExport("system", "pdf")}
              className="flex items-center gap-2 text-[10px] tracking-widest uppercase border border-[#06b6d4]/40 bg-[#06b6d4]/10 text-[#06b6d4] px-4 py-2 hover:bg-[#06b6d4] hover:text-black transition-colors disabled:opacity-35"
            >
              <Download className="w-3.5 h-3.5" />
              {activeKey === "system:pdf" ? "GENERATING PDF..." : "EXPORT PDF"}
            </button>
            <button
              type="button"
              disabled={!canExportReports || activeKey !== null}
              onClick={() => handleExport("system", "csv")}
              className="flex items-center gap-2 text-[10px] tracking-widest uppercase border border-zinc-700 bg-black text-zinc-300 px-4 py-2 hover:bg-zinc-800 hover:text-white transition-colors disabled:opacity-35"
            >
              <Download className="w-3.5 h-3.5" />
              {activeKey === "system:csv" ? "GENERATING CSV..." : "EXPORT CSV"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
