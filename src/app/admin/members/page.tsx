
import { MembersClient } from "@/components/admin/members/MembersClient";
// Mocks no longer needed here

export default function AdminMembersPage() {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold text-foreground">Gestión de Miembros</h2>
      <MembersClient /> {/* No longer pass initialMembers, availablePlans */}
    </div>
  );
}
