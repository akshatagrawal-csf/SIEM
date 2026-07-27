import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { format, parseISO } from "date-fns";
import type { TimelineData } from "@/api/analytics";
import { SectionHeader } from "@/components/ui-custom/SectionHeader";

interface ThreatTrendChartProps {
  data: TimelineData[];
}

export function ThreatTrendChart({ data }: ThreatTrendChartProps) {
  // Format the date for the X-axis
  const formattedData = data.map((d) => ({
    ...d,
    formattedDate: format(parseISO(d.date), "MMM dd"),
  }));

  return (
    <div className="rounded-xl border border-border/50 bg-card shadow-sm p-6 flex flex-col h-[400px]">
      <SectionHeader title="Threat Trend" />
      <div className="flex-1 min-h-0 mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={formattedData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorCritical" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#FF2255" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#FF2255" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="colorHigh" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#FF7700" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#FF7700" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="colorMedium" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#FFB800" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#FFB800" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
            <XAxis 
              dataKey="formattedDate" 
              stroke="#888888" 
              fontSize={12} 
              tickLine={false} 
              axisLine={false} 
            />
            <YAxis 
              stroke="#888888" 
              fontSize={12} 
              tickLine={false} 
              axisLine={false} 
            />
            <Tooltip 
              contentStyle={{ backgroundColor: "#18181b", borderColor: "#27272a", color: "#fff", borderRadius: "8px" }}
              itemStyle={{ color: "#fff" }}
            />
            <Legend wrapperStyle={{ paddingTop: "20px" }} />
            <Area type="monotone" dataKey="critical" stackId="1" stroke="#FF2255" fill="url(#colorCritical)" name="Critical" />
            <Area type="monotone" dataKey="high" stackId="1" stroke="#FF7700" fill="url(#colorHigh)" name="High" />
            <Area type="monotone" dataKey="medium" stackId="1" stroke="#FFB800" fill="url(#colorMedium)" name="Medium" />
            <Area type="monotone" dataKey="low" stackId="1" stroke="#00FF9D" fill="transparent" name="Low" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
