import { Badge } from "@/components/ui/badge";
import { getSemaphoreColor, formatPercent } from "@/lib/formatters";

interface SemaphoreBadgeProps {
  fillRate: number;
}

export function SemaphoreBadge({ fillRate }: SemaphoreBadgeProps) {
  const color = getSemaphoreColor(fillRate);
  
  let className = "";
  if (color === "green") {
    className = "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800";
  } else if (color === "amber") {
    className = "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800";
  } else {
    className = "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800";
  }

  return (
    <Badge variant="outline" className={`font-semibold ${className}`}>
      {formatPercent(fillRate)}
    </Badge>
  );
}
