import { StaffAttendanceClient } from "@/components/admin/staff-attendance/StaffAttendanceClient";

export default function StaffAttendancePage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-foreground">Control de Asistencia de Personal</h2>
        <p className="text-sm text-muted-foreground">
          Historial de ingreso y egreso laboral de recepcionistas y personal del gimnasio.
        </p>
      </div>
      <StaffAttendanceClient />
    </div>
  );
}
