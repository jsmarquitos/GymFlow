
import { HierarchyClient } from "@/components/admin/hierarchies/HierarchyClient";

export default function AdminHierarchiesPage() {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold text-foreground">Gestión de Jerarquías de Miembros</h2>
      <HierarchyClient />
    </div>
  );
}
