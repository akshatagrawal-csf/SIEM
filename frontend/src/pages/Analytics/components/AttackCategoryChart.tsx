import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import type { TypeThreat } from "@/api/analytics";
import { SectionHeader } from "@/components/ui-custom/SectionHeader";

interface AttackCategoryChartProps {
  data: TypeThreat[];
}

export function AttackCategoryChart({ data }: AttackCategoryChartProps) {
  // Use a distinct color for categories
  const barColor = "#3b82f6"; // primary blue

  return (
    <div className="rounded-xl border border-border/50 bg-card shadow-sm p-6 flex flex-col h-[400px]">
      <SectionHeader title="Attack Categories" />
      <div className="flex-1 min-h-0 mt-4">
        {data.length === 0 ? (
          <div className="flex h-full items-center justify-center text-muted-foreground text-sm">
            No category data available
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 0, right: 20, left: 20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" horizontal={false} />
              <XAxis type="number" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis 
                type="category" 
                dataKey="name" 
                stroke="#888888" 
                fontSize={12} 
                tickLine={false} 
                axisLine={false} 
                width={100}
              />
              <Tooltip 
                cursor={{ fill: "rgba(255, 255, 255, 0.05)" }}
                contentStyle={{ backgroundColor: "#18181b", borderColor: "#27272a", color: "#fff", borderRadius: "8px" }}
              />
              <Bar dataKey="count" fill={barColor} radius={[0, 4, 4, 0]} name="Event Count" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
