
import { AccountingClient } from "@/components/admin/accounting/AccountingClient";

export default function AdminAccountingPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-foreground">Libro de Contabilidad</h2>
        <p className="text-sm text-muted-foreground">
          Gestiona los ingresos y egresos del gimnasio.
        </p>
      </div>
      <AccountingClient />
    </div>
  );
}
