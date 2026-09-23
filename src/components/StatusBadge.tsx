import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STYLES: Record<string, string> = {
  Aktif: "bg-success/15 text-success border-success/30",
  Cuti: "bg-info/15 text-info border-info/30",
  Sakit: "bg-warning/25 text-warning-foreground border-warning/50",
  "Tidak tersedia": "bg-destructive/10 text-destructive border-destructive/30",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn("font-medium", STYLES[status] ?? "")}>
      {status}
    </Badge>
  );
}
