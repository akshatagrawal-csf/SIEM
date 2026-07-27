import type { TopIp } from "@/api/analytics";
import { SectionHeader } from "@/components/ui-custom/SectionHeader";
import { Globe, ShieldAlert } from "lucide-react";

interface TopSourceIPsTableProps {
  data: TopIp[];
}

export function TopSourceIPsTable({ data }: TopSourceIPsTableProps) {
  return (
    <div className="rounded-xl border border-border/50 bg-card shadow-sm p-6 flex flex-col">
      <SectionHeader title="Top Source IPs" />
      <div className="flex-1 mt-4">
        {data.length === 0 ? (
          <div className="flex flex-col h-full items-center justify-center text-muted-foreground p-8">
            <Globe className="h-10 w-10 mb-4 opacity-20" />
            <span className="text-sm">No IP data available</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase bg-muted/50 text-muted-foreground border-b border-border/50">
                <tr>
                  <th className="px-4 py-3 font-semibold">Source IP</th>
                  <th className="px-4 py-3 font-semibold">Country</th>
                  <th className="px-4 py-3 font-semibold text-right">Event Count</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {data.map((item, idx) => (
                  <tr key={idx} className="bg-card hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 font-mono text-primary flex items-center gap-2">
                      <ShieldAlert className="w-3 h-3 text-destructive" />
                      {item.ip}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{item.country || "Unknown"}</td>
                    <td className="px-4 py-3 text-right font-medium">{item.count.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
