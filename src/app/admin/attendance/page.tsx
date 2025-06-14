
import { AttendanceLogClient } from "@/components/admin/attendance/AttendanceLogClient";

export default function AdminAttendancePage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-foreground">Registro de Asistencias (Check-ins)</h2>
        <p className="text-sm text-muted-foreground">
          Aquí se muestran los últimos eventos de check-in registrados en el sistema. Para el análisis de ocupación, visita la sección "Ocupación".
        </p>
      </div>
      <AttendanceLogClient />
    </div>
  );
}
