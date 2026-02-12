import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, AlertTriangle, Clock, Info } from "lucide-react";

export type Priority = "low" | "medium" | "high" | "urgent";

interface PriorityBadgeProps {
  priority: Priority;
  className?: string;
}

const config: Record<Priority, { label: string; icon: React.ElementType }> = {
  urgent: { label: "Urgent", icon: AlertTriangle },
  high: { label: "High", icon: AlertCircle },
  medium: { label: "Medium", icon: Clock },
  low: { label: "Low", icon: Info },
};

export function PriorityBadge({ priority, className }: PriorityBadgeProps) {
  const { label, icon: Icon } = config[priority];
  
  return (
    <Badge
      variant="outline"
      className={cn(`priority-badge-${priority} gap-1.5 shadow-sm font-medium border`, className)}
    >
      <Icon className="w-3.5 h-3.5" />
      {label}
    </Badge>
  );
}
