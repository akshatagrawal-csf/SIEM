import { Button } from "@/components/ui/button";
import { Filter } from "lucide-react";

interface AnalyticsFiltersProps {
  days: number;
  setDays: (days: number) => void;
}

export function AnalyticsFilters({ days, setDays }: AnalyticsFiltersProps) {
  return (
    <div className="bg-card border border-border/50 rounded-xl p-4 flex flex-col md:flex-row gap-4 shadow-sm items-center justify-between">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Filter className="w-4 h-4" />
        <span className="text-sm font-medium">Dashboard Filters</span>
      </div>
      
      <div className="flex flex-wrap items-center gap-2">
        <Button 
          variant={days === 1 ? "default" : "outline"}
          size="sm"
          onClick={() => setDays(1)}
          className={days === 1 ? "bg-primary text-primary-foreground" : "bg-background"}
        >
          24 Hours
        </Button>
        <Button 
          variant={days === 7 ? "default" : "outline"}
          size="sm"
          onClick={() => setDays(7)}
          className={days === 7 ? "bg-primary text-primary-foreground" : "bg-background"}
        >
          7 Days
        </Button>
        <Button 
          variant={days === 30 ? "default" : "outline"}
          size="sm"
          onClick={() => setDays(30)}
          className={days === 30 ? "bg-primary text-primary-foreground" : "bg-background"}
        >
          30 Days
        </Button>
      </div>
    </div>
  );
}
