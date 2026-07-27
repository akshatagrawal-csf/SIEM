import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";

interface EventsEmptyStateProps {
  onClearFilters: () => void;
}

export function EventsEmptyState({ onClearFilters }: EventsEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center bg-card border border-border/50 rounded-xl shadow-sm">
      <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
        <SearchX className="h-6 w-6 text-muted-foreground" />
      </div>
      <h3 className="text-lg font-semibold mb-2">No events found</h3>
      <p className="text-sm text-muted-foreground max-w-sm mb-6">
        No security events matched your current filters. Try adjusting your search criteria, severity, or date range.
      </p>
      <Button variant="outline" onClick={onClearFilters}>
        Clear Filters
      </Button>
    </div>
  );
}
