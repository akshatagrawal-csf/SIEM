import type { PortTarget } from "@/api/analytics";
import { SectionHeader } from "@/components/ui-custom/SectionHeader";
import { Server, ShieldHalf } from "lucide-react";

interface TopAssetsTableProps {
  data: PortTarget[];
}

export function TopAssetsTable({ data }: TopAssetsTableProps) {
  return (
    <div className="rounded-xl border border-border/50 bg-card shadow-sm p-6 flex flex-col">
      <div className="flex justify-between items-center">
        <SectionHeader title="Top Targeted Ports" />
        <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-md">Asset IP data unavailable</span>
      </div>
      <div className="flex-1 mt-4">
        {data.length === 0 ? (
          <div className="flex flex-col h-full items-center justify-center text-muted-foreground p-8">
            <Server className="h-10 w-10 mb-4 opacity-20" />
            <span className="text-sm">No target data available</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase bg-muted/50 text-muted-foreground border-b border-border/50">
                <tr>
                  <th className="px-4 py-3 font-semibold">Port</th>
                  <th className="px-4 py-3 font-semibold">Service</th>
                  <th className="px-4 py-3 font-semibold text-right">Target Count</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/30">
                {data.map((item, idx) => (
                  <tr key={idx} className="bg-card hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 font-mono text-info flex items-center gap-2">
                      <ShieldHalf className="w-3 h-3 text-info" />
                      {item.port}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{item.service || "Unknown"}</td>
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
