import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export type Status = "pending" | "in_progress" | "completed" | "rejected";

interface StatusBadgeProps {
  status: Status;
  className?: string;
}

const labels: Record<Status, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
  rejected: "Rejected",
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(`status-badge-${status} capitalize shadow-sm font-medium border`, className)}
    >
      {labels[status]}
    </Badge>
  );
}
