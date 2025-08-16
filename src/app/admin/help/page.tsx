
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Users, Receipt, Fingerprint, Landmark, Settings, LifeBuoy, ShieldQuestion } from 'lucide-react';

export default function AdminHelpPage() {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
            <LifeBuoy className="h-8 w-8 text-primary" />
            <h2 className="text-3xl font-bold text-foreground">Centro de Ayuda</h2>
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          Guía de uso para las principales funcionalidades del sistema de administración.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Preguntas Frecuentes y Guías</CardTitle>
          <CardDescription>Haz clic en cada sección para expandir y ver los detalles.</CardDescription>
        </CardHeader>
        <CardContent>
          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="item-1">
              <AccordionTrigger>
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary"/> ¿Cómo gestionar miembros?
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-2 pl-2 text-sm text-muted-foreground">
                <p className="mb-2">La sección de <strong>Miembros</strong> te permite gestionar toda la información de los clientes del gimnasio.</p>
                <ul className="list-disc space-y-2 pl-5">
                  <li><strong>Añadir Miembro:</strong> Usa el botón "Añadir Miembro". Completa el DNI (será su contraseña inicial), nombre, y email. Si el miembro es adherente de un plan familiar, selecciónalo y vincula a un titular con cupo disponible.</li>
                  <li><strong>Editar:</strong> Haz clic en el menú de acciones (tres puntos) de un miembro y selecciona "Editar".</li>
                  <li><strong>Filtrar:</strong> Puedes filtrar la lista de miembros por su estado (Activo, Inactivo, Suspendido) y por su "Estado de Pago" (Al día, Vencido, Inactivo por Deuda, etc.) para tener un control más preciso.</li>
                  <li><strong>Importar:</strong> Puedes añadir miembros masivamente usando un archivo CSV o Excel. Descarga la plantilla para ver el formato requerido.</li>
                  <li><strong>Jerarquías:</strong> Puedes ver un desglose de miembros por jerarquía haciendo clic en la tarjeta con el número total de miembros.</li>
                </ul>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-6">
              <AccordionTrigger>
                <div className="flex items-center gap-2">
                  <ShieldQuestion className="h-5 w-5 text-primary"/> ¿Qué diferencia hay entre los estados "Activo", "Inactivo" y "Suspendido"?
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-2 pl-2 text-sm text-muted-foreground">
                <p className="mb-2">Los estados son clave para controlar el acceso y la gestión de los miembros. En la tabla principal, puedes filtrar por el estado manual y también por el "Estado de Pago", que se calcula automáticamente.</p>
                <ul className="list-disc space-y-2 pl-5">
                  <li><strong>Activo:</strong> Es el estado normal de un miembro. Para que pueda ingresar al gimnasio, su estado debe ser `Activo` y su pago debe estar al día. El sistema verifica ambas condiciones en cada check-in.</li>
                  <li><strong>Inactivo (Estado Manual):</strong> Asigna este estado a miembros que han dejado el gimnasio voluntariamente o tienen una deuda muy antigua que ya no se va a gestionar. El sistema siempre les negará el acceso, independientemente de cualquier otra condición.</li>
                  <li><strong>Inactivo por Deuda (Estado Automático):</strong> En la pantalla de check-in, el sistema **automáticamente negará el acceso** a cualquier miembro cuyo pago esté **vencido por más de 60 días**, tratándolo como si estuviera inactivo. Este es un estado funcional que no cambia el estado manual del miembro, pero sí restringe su acceso. Podrás ver esta condición en la columna "Estado de Pago" de la tabla de miembros.</li>
                  <li><strong>Suspendido:</strong> Es un bloqueo temporal y manual. Se utiliza por razones disciplinarias u otras situaciones que requieran impedir el acceso de forma inmediata. Un miembro `Suspendido` no podrá ingresar, incluso si su pago está al día.</li>
                </ul>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-2">
              <AccordionTrigger>
                <div className="flex items-center gap-2">
                   <Receipt className="h-5 w-5 text-primary"/> ¿Cómo gestionar pagos?
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-2 pl-2 text-sm text-muted-foreground">
                <p className="mb-2">La sección de <strong>Pagos</strong> es fundamental para llevar el control financiero de las cuotas.</p>
                <ul className="list-disc space-y-2 pl-5">
                  <li><strong>Registrar un Pago:</strong> Al crear un nuevo miembro, el sistema te preguntará si deseas registrar su primer pago. También puedes hacerlo desde el botón "Añadir Pago" en esta sección.</li>
                  <li><strong>Asiento Contable Automático:</strong> Cada vez que registras un pago por "Cuota de Membresía", se crea automáticamente un movimiento de ingreso en la sección de <strong>Contabilidad</strong>. Si editas o eliminas un pago, el asiento contable se actualiza o elimina también.</li>
                  <li><strong>Exportar:</strong> Puedes exportar un rango de fechas de pagos a un archivo CSV (compatible con Excel).</li>
                </ul>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="item-3">
              <AccordionTrigger>
                <div className="flex items-center gap-2">
                   <Fingerprint className="h-5 w-5 text-primary"/> ¿Cómo funciona el Check-in?
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-2 pl-2 text-sm text-muted-foreground">
                <p className="mb-2">La pantalla de <strong>Check-in</strong> es la interfaz que usan los miembros para registrar su asistencia. Se recomienda usarla en una tablet o pantalla dedicada en la entrada del gimnasio.</p>
                <ul className="list-disc space-y-2 pl-5">
                  <li><strong>Acceso:</strong> Puedes abrir la pantalla de Check-in desde el ícono de huella digital en la cabecera del panel de administración (solo visible para roles de admin y recepción).</li>
                  <li><strong>Funcionamiento:</strong> El miembro ingresa su DNI. El sistema verifica su estado, vigencia de pago (si no es V.I.P.), y muestra un mensaje de bienvenida, advertencia o error.</li>
                  <li><strong>Notificaciones:</strong> Cada check-in genera una notificación visual sutil en el panel de administración (un "flash" de color en el fondo) para que el personal de recepción esté al tanto.</li>
                </ul>
              </AccordionContent>
            </AccordionItem>
             <AccordionItem value="item-4">
              <AccordionTrigger>
                <div className="flex items-center gap-2">
                   <Landmark className="h-5 w-5 text-primary"/> ¿Cómo funciona la Contabilidad?
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-2 pl-2 text-sm text-muted-foreground">
                <p className="mb-2">La sección de <strong>Contabilidad</strong> es un libro mayor simple para registrar todos los ingresos y gastos del gimnasio.</p>
                <ul className="list-disc space-y-2 pl-5">
                  <li><strong>Movimientos Manuales:</strong> Puedes añadir cualquier tipo de ingreso (ej: venta de productos) o gasto (ej: pago de servicios) manualmente.</li>
                  <li><strong>Importación desde PDF:</strong> Si usas Mercado Pago, puedes descargar el resumen de cuenta en PDF e importarlo aquí. El sistema extraerá las transacciones para facilitar la carga. <strong>Esta función es experimental y requiere revisión manual.</strong></li>
                  <li><strong>Integración con Pagos:</strong> Como se mencionó, los pagos de cuotas de miembros se registran aquí automáticamente.</li>
                </ul>
              </AccordionContent>
            </AccordionItem>
             <AccordionItem value="item-5">
              <AccordionTrigger>
                <div className="flex items-center gap-2">
                   <Settings className="h-5 w-5 text-primary"/> ¿Cómo configuro el sistema?
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-2 pl-2 text-sm text-muted-foreground">
                <p className="mb-2">La sección de <strong>Configuración</strong> te permite personalizar aspectos clave del gimnasio.</p>
                <ul className="list-disc space-y-2 pl-5">
                  <li><strong>Datos del Gimnasio:</strong> Cambia el nombre, dirección, redes sociales, etc. El nombre que configures aquí se mostrará en todo el sistema.</li>
                  <li><strong>Límite de Adherentes:</strong> Establece cuántos miembros adherentes puede tener un titular con un Plan Familiar.</li>
                  <li><strong>Jerarquías:</strong> En esta misma página, puedes crear, eliminar y reordenar los niveles de jerarquía de los miembros. Simplemente arrastra y suelta los niveles para cambiar su orden.</li>
                </ul>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </CardContent>
      </Card>
    </div>
  );
}

    