
import { OccupancyPageClient } from "@/components/admin/occupancy/OccupancyPageClient";

export default function AdminOccupancyPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-foreground">Análisis de Ocupación del Gimnasio</h2>
        <p className="text-sm text-muted-foreground">
          Visualiza los patrones de concurrencia del gimnasio basados en los registros de check-in.
        </p>
      </div>
      <OccupancyPageClient />
    </div>
  );
}
