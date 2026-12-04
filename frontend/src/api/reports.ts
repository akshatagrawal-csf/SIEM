import { api } from "./axios";

export type AuditReportType = "security" | "system";
export type AuditExportFormat = "pdf" | "csv";

export interface AuditExportRequest {
  reportType: AuditReportType;
  format: AuditExportFormat;
  dateFrom?: string;
  dateTo?: string;
}

function extractFilename(disposition: string | undefined, fallback: string): string {
  if (!disposition) return fallback;
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  return match?.[1] || fallback;
}

export async function downloadAuditReport({
  reportType,
  format,
  dateFrom,
  dateTo,
}: AuditExportRequest): Promise<string> {
  const params: Record<string, string> = {
    report_type: reportType,
    format,
  };
  if (dateFrom?.trim()) params.date_from = dateFrom.trim();
  if (dateTo?.trim()) params.date_to = dateTo.trim();

  try {
    const response = await api.get<Blob>("/api/reports/audit", {
      params,
      responseType: "blob",
    });

    const fallbackName = `sentrix_${reportType}_audit.${format}`;
    const filename = extractFilename(response.headers["content-disposition"], fallbackName);

    const blobUrl = window.URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);

    return filename;
  } catch (err: any) {
    // Parse JSON error detail from blob response if present
    const blob = err?.response?.data;
    if (blob instanceof Blob) {
      try {
        const text = await blob.text();
        const parsed = JSON.parse(text);
        if (parsed?.detail) {
          throw new Error(String(parsed.detail));
        }
      } catch (inner) {
        if (inner instanceof Error && inner.message && !inner.message.startsWith("Unexpected")) {
          throw inner;
        }
      }
    }
    throw new Error(
      err?.response?.data?.detail || err?.message || "Failed to export audit report."
    );
  }
}
