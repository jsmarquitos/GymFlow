
import { UsersManagementClient } from "@/components/admin/users/UsersManagementClient";

export default function AdminUsersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-foreground">Gestión de Usuarios del Sistema</h2>
        <p className="text-sm text-muted-foreground">
          Administra los usuarios que pueden acceder al sistema y sus roles.
        </p>
      </div>
      <UsersManagementClient />
    </div>
  );
}
