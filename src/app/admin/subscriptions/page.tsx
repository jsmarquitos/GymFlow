
import { SubscriptionPlansClient } from "@/components/admin/subscriptions/SubscriptionPlansClient";
// MOCK_SUBSCRIPTION_PLANS no longer needed here

export default function AdminSubscriptionsPage() {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold text-foreground">Gestión de Planes de Suscripción</h2>
      <SubscriptionPlansClient /> {/* No longer pass initialPlans */}
    </div>
  );
}
