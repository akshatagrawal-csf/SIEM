import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface StatusBadgeProps {
  status: "New" | "Acknowledged" | "Investigating" | "Resolved" | "Closed";
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const colorMap = {
    New: "bg-blue-100 text-blue-800 border-blue-300",
    Acknowledged: "bg-yellow-100 text-yellow-800 border-yellow-300",
    Investigating: "bg-purple-100 text-purple-800 border-purple-300",
    Resolved: "bg-green-100 text-green-800 border-green-300",
    Closed: "bg-gray-100 text-gray-800 border-gray-300",
  };

  return (
    <Badge variant="outline" className={cn(colorMap[status] || colorMap.Closed, className)}>
      {status}
    </Badge>
  );
}
