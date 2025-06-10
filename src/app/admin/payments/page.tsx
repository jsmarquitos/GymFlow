
import { PaymentsClient } from "@/components/admin/payments/PaymentsClient";
// Mocks no longer needed here

export default function AdminPaymentsPage() {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold text-foreground">Gestión de Pagos</h2>
      <PaymentsClient /> {/* No longer pass initialPayments, members */}
    </div>
  );
}
