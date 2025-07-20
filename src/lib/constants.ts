import type { SubscriptionPlan, AdminMember, ClassSchedule, PaymentRecord, PaymentMethod, PaymentStatus, GymSettings, Instructor, HierarchyLevel, AccountingEntry, IncomeCategory, ExpenseCategory } from "@/types";
import { format, subMonths, addMonths } from "date-fns";
import { es } from "date-fns/locale";

export const MOCK_HIERARCHY_LEVELS: HierarchyLevel[] = [
  { id: 'h_al', name: 'AL', description: 'Almirante', order: 0 },
  { id: 'h_vl', name: 'VL', description: 'Vicealmirante', order: 1 },
  { id: 'h_cl', name: 'CL', description: 'Contraalmirante', order: 2 },
  { id: 'h_cn', name: 'CN', description: 'Capitán de Navío', order: 3 },
  { id: 'h_cf', name: 'CF', description: 'Capitán de Fragata', order: 4 },
  { id: 'h_cc', name: 'CC', description: 'Capitán de Corbeta', order: 5 },
  { id: 'h_tn', name: 'TN', description: 'Teniente de Navío', order: 6 },
  { id: 'h_tf', name: 'TF', description: 'Teniente de Fragata', order: 7 },
  { id: 'h_gu', name: 'GU', description: 'Guardiamarina', order: 8 },
  { id: 'h_sp', name: 'SP', description: 'Suboficial Principal', order: 9 },
  { id: 'h_sm', name: 'SM', description: 'Suboficial Mayor', order: 10 },
  { id: 'h_si', name: 'SI', description: 'Suboficial Primero', order: 11 },
  { id: 'h_ss', name: 'SS', description: 'Suboficial Segundo', order: 12 },
  { id: 'h_cp', name: 'CP', description: 'Cabo Principal', order: 13 },
  { id: 'h_ci', name: 'CI', description: 'Cabo Primero', order: 14 },
  { id: 'h_cs', name: 'CS', description: 'Cabo Segundo', order: 15 },
  { id: 'h_mi', name: 'MI', description: 'Marinero Primero', order: 16 },
  { id: 'h_ms', name: 'MS', description: 'Marinero Segundo', order: 17 },
  { id: 'h_ac', name: 'AC', description: 'Agente Civil', order: 18 },
  { id: 'h_civil', name: 'Civil', description: 'Ajeno a la Armada', order: 19 },
  { id: 'h_familiar', name: 'Familiar', description: 'Usar cuando el miembro es familiar de un titular', order: 20 },
  { id: 'h_competitor', name: 'Competidor', description: 'Atleta preparándose para competiciones.', order: 21 },
  { id: 'h_advanced', name: 'Avanzado', description: 'Experiencia consolidada, técnica depurada y objetivos específicos.', order: 22 },
  { id: 'h_intermediate', name: 'Intermedio', description: 'Conocimiento de ejercicios y rutinas, buscando progresar.', order: 23 },
  { id: 'h_beginner', name: 'Principiante', description: 'Iniciando en el gimnasio, aprendiendo lo básico.', order: 24 },
  { id: 'h_general', name: 'General', description: 'Nivel general para miembros.', order: 25 },
];

export const VIP_PLAN_ID = "plan_vip_gymflow";
export const VIP_PLAN_NAME = "Plan V.I.P";
export const FAMILY_PLAN_ID = "plan_family_monthly"; 
export const BONIFICADO_PLAN_ID = "plan_bonificado";
export const BONIFICADO_PLAN_NAME = "Plan Bonificado";

export const MOCK_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: "plan_basic_mensual",
    name: "Plan Básico",
    price: 29.99,
    duration: "Mensual",
    features: ["Acceso al gimnasio", "Clases grupales limitadas", "Vestuarios con duchas"],
    description: "Ideal para empezar tu viaje de fitness.",
    isFamilyPlan: false,
  },
  {
    id: "plan_premium_mensual",
    name: "Plan Premium",
    price: 49.99,
    duration: "Mensual",
    features: ["Acceso ilimitado al gimnasio", "Todas las clases grupales", "Acceso a la piscina", "Entrenador personal (1 sesión/mes)"],
    description: "La experiencia completa para alcanzar tus metas.",
    isFamilyPlan: false,
  },
  {
    id: BONIFICADO_PLAN_ID,
    name: BONIFICADO_PLAN_NAME,
    price: 0,
    duration: "Mensual",
    features: ["Acceso solo Lunes, Miércoles y Viernes", "Primer mes bonificado", "Acceso al gimnasio"],
    description: "Un plan especial para nuevos miembros con acceso en días específicos.",
    isFamilyPlan: false,
  },
  {
    id: "plan_pro_anual",
    name: "Plan Pro Anual",
    price: 499.00,
    duration: "Anual",
    features: ["Todo lo del Premium", "Descuento anual", "Taquilla personal", "Invitado gratis (1 vez/mes)"],
    description: "El mejor valor para un compromiso a largo plazo.",
    isFamilyPlan: false,
  },
  { 
    id: VIP_PLAN_ID,
    name: VIP_PLAN_NAME,
    price: 0,
    duration: "Otro",
    features: ["Acceso total ilimitado", "Sin validación de pago en check-in", "Taquilla V.I.P.", "Invitados ilimitados", "Asesoramiento prioritario"],
    description: "El plan más exclusivo para nuestros miembros más distinguidos.",
    isFamilyPlan: false,
  },
  { 
    id: FAMILY_PLAN_ID, 
    name: "Plan Familiar Mensual",
    price: 79.99,
    duration: "Mensual",
    features: ["Acceso para titular + hasta X adherentes (configurable)", "Todas las clases grupales", "Vestuarios con duchas"],
    description: "Ideal para que toda la familia disfrute del gimnasio.",
    isFamilyPlan: true,
  },
];

const today = new Date();
const oneMonthAgo = subMonths(today, 1);
const twoMonthsAgo = subMonths(today, 2);
const oneMonthFromNow = addMonths(today, 1);


export const MOCK_ADMIN_MEMBERS: AdminMember[] = [
  {
    id: "member_001", 
    name: "Carlos Santana (Titular)",
    email: "carlos.s@example.com",
    joinDate: "2023-05-15",
    birthDate: "1985-10-20",
    status: "Activo",
    subscriptionPlanId: FAMILY_PLAN_ID, 
    dni: "12345678",
    phone: "111-222-3333",
    hierarchyId: "h_intermediate",
    primaryMemberId: null,
  },
  {
    id: "member_002", 
    name: "Laura Vargas (Adherente)",
    email: "laura.v@example.com",
    joinDate: "2024-01-20",
    birthDate: "1990-03-15",
    status: "Activo",
    subscriptionPlanId: null, 
    dni: "87654321",
    phone: "444-555-6666",
    hierarchyId: "h_beginner",
    primaryMemberId: "member_001", 
  },
  {
    id: "member_008", 
    name: "Miguel Santana (Adherente)",
    email: "miguel.s@example.com",
    joinDate: "2024-01-20",
    birthDate: "1988-12-01",
    status: "Activo",
    subscriptionPlanId: null,
    dni: "87654322",
    phone: "777-888-9999",
    hierarchyId: "h_beginner",
    primaryMemberId: "member_001", 
  },
  {
    id: "member_003",
    name: "Pedro Jiménez (Inactivo)",
    email: "pedro.j@example.com",
    joinDate: "2022-11-01",
    birthDate: "1982-05-25",
    status: "Inactivo",
    subscriptionPlanId: null,
    dni: "11223344",
    phone: "123-456-7890",
    hierarchyId: "h_general",
    primaryMemberId: null,
  },
  {
    id: "member_004",
    name: "Sofía Castro (Suspendida)",
    email: "sofia.c@example.com",
    joinDate: "2023-09-10",
    birthDate: "2001-07-30",
    status: "Suspendido",
    subscriptionPlanId: "plan_basic_mensual",
    dni: "44332211",
    phone: "", 
    hierarchyId: "h_advanced",
    primaryMemberId: null,
  },
  {
    id: "member_005",
    name: "Ana Activa (Pago al Día)",
    email: "ana.a@example.com",
    joinDate: "2023-03-01",
    birthDate: "1995-02-18",
    status: "Activo",
    subscriptionPlanId: "plan_premium_mensual",
    dni: "10101010",
    phone: "234-567-8901",
    hierarchyId: "h_intermediate",
    primaryMemberId: null,
  },
  {
    id: "member_006",
    name: "Bruno Vencido (Pago Expirado)",
    email: "bruno.v@example.com",
    joinDate: "2023-02-01",
    birthDate: "1998-11-11",
    status: "Activo",
    subscriptionPlanId: "plan_basic_mensual",
    dni: "20202020",
    phone: "345-678-9012",
    hierarchyId: "h_beginner",
    primaryMemberId: null,
  },
  {
    id: "member_007",
    name: "Clara SinPago (Sin Pagos Registrados)",
    email: "clara.s@example.com",
    joinDate: "2024-03-15",
    birthDate: "2003-01-05",
    status: "Activo",
    subscriptionPlanId: "plan_basic_mensual",
    dni: "30303030",
    phone: "456-789-0123",
    hierarchyId: "h_beginner",
    primaryMemberId: null,
  },
  {
    id: "member_vip_001",
    name: "Valeria Importante Persona",
    email: "valeria.vip@example.com",
    joinDate: "2023-01-01",
    birthDate: "1980-08-08",
    status: "Activo",
    subscriptionPlanId: VIP_PLAN_ID,
    dni: "99999999",
    phone: "567-890-1234",
    hierarchyId: "h_advanced",
    primaryMemberId: null,
  },
];

export const formatDate = (dateString: string | Date, outputFormat: string = "dd 'de' MMMM 'de' yyyy") => {
  try {
    const date = typeof dateString === 'string' ? new Date(dateString.includes('T') ? dateString : dateString + 'T00:00:00') : dateString;
    return format(date, outputFormat, { locale: es });
  } catch (error) {
    console.warn(`Error formatting date: ${dateString}`, error);
    return "Fecha inválida";
  }
};

export const MOCK_CLASS_SCHEDULES: ClassSchedule[] = [
  {
    id: "1",
    name: "Flujo de Yoga Matutino",
    instructor: "Sarah Lee",
    time: "Lun, Mié, Vie - 7:00 AM",
    duration: "60 minutos",
    totalSlots: 20,
    description: "Comienza tu día con una vigorizante sesión de yoga diseñada para despertar tu cuerpo y mente. Apta para todos los niveles.",
    iconName: "Leaf",
    imageUrl: "https://images.unsplash.com/photo-1549576490-b0b4831ef60a?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3NDE5ODJ8MHwxfHNlYXJjaHwxOHx8eW9nYXxlbnwwfHx8fDE3NDc2OTY3OTZ8MA&ixlib=rb-4.1.0&q=80&w=1080",
  },
  {
    id: "2",
    name: "Explosión HIIT",
    instructor: "Mike Ross",
    time: "Mar, Jue - 6:00 PM",
    duration: "45 minutos",
    totalSlots: 15,
    description: "Entrenamiento de Intervalos de Alta Intensidad para llevar tus límites al máximo y quemar calorías. ¡Prepárate para sudar!",
    iconName: "Flame",
    imageUrl: "https://images.unsplash.com/photo-1616279969856-759f316a5ac1?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3NDE5ODJ8MHwxfHNlYXJjaHw2fHxoaWl0fGVufDB8fHx8fDE3NDc2OTY4OTV8MA&ixlib=rb-4.1.0&q=80&w=1080",
  },
  {
    id: "3",
    name: "Hora de Poder en Spin",
    instructor: "Jessica Chen",
    time: "Lun, Mié - 5:30 PM",
    duration: "60 minutos",
    totalSlots: 25,
    description: "Una clase energética de ciclismo indoor con música animada y terrenos desafiantes. ¡Pedalea hacia tu bienestar!",
    iconName: "Bike",
    imageUrl: "https://images.unsplash.com/photo-1652363723082-b1fdca4bdbd2?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3NDE5ODJ8MHwxfHNlYXJjaHwyfHxjeWNsZSUyMGd5bXxlbnwwfHx8fDE3NDc2OTY5Njl8MA&ixlib=rb-4.1.0&q=80&w=1080",
  },
  {
    id: "4",
    name: "Fitness Acuático",
    instructor: "David Kim",
    time: "Sáb - 10:00 AM",
    duration: "50 minutos",
    totalSlots: 15,
    description: "Entrenamiento acuático de bajo impacto y alta resistencia. Perfecto para todos los niveles de fitness y suave para las articulaciones.",
    iconName: "Waves",
    imageUrl: "https://placehold.co/600x400.png",
  },
   {
    id: "5",
    name: "Entrenamiento de Fuerza 101",
    instructor: "Alex Johnson",
    time: "Mar, Jue - 7:00 AM",
    duration: "75 minutos",
    totalSlots: 12,
    description: "Aprende los fundamentos del entrenamiento de fuerza, enfocándote en la forma y técnica correctas para los principales levantamientos.",
    iconName: "Dumbbell",
    imageUrl: "https://placehold.co/600x400.png",
  },
  {
    id: "6",
    name: "Fiesta de Baile Zumba",
    instructor: "Maria Rodriguez",
    time: "Vie - 7:00 PM",
    duration: "60 minutos",
    totalSlots: 30,
    description: "Baila hacia el fitness con esta divertida y energética clase de Zumba. ¡No se requiere experiencia en baile!",
    iconName: "Sparkles",
    imageUrl: "https://placehold.co/600x400.png",
  },
];

export const MOCK_PAYMENT_RECORDS: PaymentRecord[] = [
  {
    id: "pay_001",
    memberId: "member_001", 
    memberName: "Carlos Santana (Titular)",
    paymentDate: format(today, "yyyy-MM-dd"),
    amount: 79.99, 
    paymentMethod: "Tarjeta de Crédito",
    coveredPeriodStart: format(today, "yyyy-MM-dd"),
    coveredPeriodEnd: format(oneMonthFromNow, "yyyy-MM-dd"),
    status: "Pagado",
    notes: "Pago mensual Plan Familiar."
  },
  {
    id: "pay_002",
    memberId: "member_005", 
    memberName: "Ana Activa (Pago al Día)",
    paymentDate: format(today, "yyyy-MM-dd"),
    amount: 49.99,
    paymentMethod: "Efectivo",
    coveredPeriodStart: format(today, "yyyy-MM-dd"),
    coveredPeriodEnd: format(oneMonthFromNow, "yyyy-MM-dd"),
    status: "Pagado",
  },
   {
    id: "pay_003",
    memberId: "member_001", 
    memberName: "Carlos Santana (Titular)",
    paymentDate: format(oneMonthAgo, "yyyy-MM-dd"),
    amount: 79.99,
    paymentMethod: "Tarjeta de Crédito",
    coveredPeriodStart: format(oneMonthAgo, "yyyy-MM-dd"),
    coveredPeriodEnd: format(new Date(oneMonthAgo.getFullYear(), oneMonthAgo.getMonth() + 1, oneMonthAgo.getDate() -1), "yyyy-MM-dd"),
    status: "Pagado",
  },
   {
    id: "pay_004",
    memberId: "member_004",
    memberName: "Sofía Castro (Suspendida)",
    paymentDate: format(twoMonthsAgo, "yyyy-MM-dd"),
    amount: 29.99,
    paymentMethod: "Tarjeta de Débito",
    coveredPeriodStart: format(twoMonthsAgo, "yyyy-MM-dd"),
    coveredPeriodEnd: format(oneMonthAgo, "yyyy-MM-dd"),
    status: "Pagado",
    notes: "Pago anterior, verificar estado actual."
  },
   {
    id: "pay_005",
    memberId: "member_003",
    memberName: "Pedro Jiménez (Inactivo)",
    paymentDate: format(new Date(2023, 5, 10), "yyyy-MM-dd"),
    amount: 15.00,
    paymentMethod: "Otro",
    coveredPeriodStart: format(new Date(2023, 5, 10), "yyyy-MM-dd"),
    coveredPeriodEnd: format(new Date(2023, 5, 17), "yyyy-MM-dd"),
    status: "Pagado",
    notes: "Pase semanal antiguo."
  },
  {
    id: "pay_006",
    memberId: "member_005",
    memberName: "Ana Activa (Pago al Día)",
    paymentDate: format(oneMonthAgo, "yyyy-MM-dd"), 
    amount: 49.99,
    paymentMethod: "Transferencia Bancaria",
    coveredPeriodStart: format(oneMonthAgo, "yyyy-MM-dd"),
    coveredPeriodEnd: format(new Date(oneMonthAgo.getFullYear(), oneMonthAgo.getMonth() + 1, oneMonthAgo.getDate() -1), "yyyy-MM-dd"),
    status: "Pagado",
  },
  {
    id: "pay_007",
    memberId: "member_006",
    memberName: "Bruno Vencido (Pago Expirado)",
    paymentDate: format(twoMonthsAgo, "yyyy-MM-dd"),
    amount: 29.99,
    paymentMethod: "Efectivo",
    coveredPeriodStart: format(twoMonthsAgo, "yyyy-MM-dd"),
    coveredPeriodEnd: format(oneMonthAgo, "yyyy-MM-dd"),
    status: "Pagado",
    notes: "Pago Bruno, vencido."
  },
];

export const PAYMENT_METHODS: PaymentMethod[] = ['Mercado Pago', 'Transferencia Bancaria', 'Efectivo', 'Tarjeta de Crédito', 'Tarjeta de Débito', 'Otro'];
export const PAYMENT_STATUSES: PaymentStatus[] = ['Pagado', 'Pendiente', 'Vencido', 'Cancelado'];

export const MOCK_GYM_SETTINGS: GymSettings = {
  gymName: "Gimnasio Genérico",
  address: "Calle Falsa 123, Ciudad Ejemplo, País",
  phone: "+1 (555) 123-4567",
  email: "info@gimnasio.com",
  instagramUrl: "https://instagram.com/tugimnasio",
  facebookUrl: "https://facebook.com/tugimnasio",
  twitterUrl: "https://twitter.com/tugimnasio",
  maxFamilyDependents: 2, 
  memberCapacity: 350,
};

export const MOCK_INSTRUCTORS: Instructor[] = [
  {
    id: "instr_001",
    name: "Ana Entrenadora",
    email: "ana.e@gymflow.com",
    specialization: "Yoga, Pilates, Funcional",
    bio: "Instructora certificada con más de 10 años de experiencia ayudando a personas a alcanzar sus metas de bienestar.",
    joinDate: "2020-03-10",
  },
  {
    id: "instr_002",
    name: "Luis Coach",
    email: "luis.c@gymflow.com",
    specialization: "Entrenamiento de Fuerza, Halterofilia",
    bio: "Apasionado por el levantamiento de pesas y el desarrollo de la fuerza máxima. Programas personalizados.",
    joinDate: "2022-08-01",
  },
  {
    id: "instr_003",
    name: "Sofia Trainer",
    email: "sofia.t@gymflow.com",
    specialization: "HIIT, Cardio, Preparación Física General",
    joinDate: "2023-01-15",
  },
];

export const INCOME_CATEGORIES: IncomeCategory[] = [
  'Cuota de Membresía',
  'Venta de Productos',
  'Alquiler de Espacios',
  'Servicios Adicionales',
  'Otro Ingreso',
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Alquiler de Local',
  'Servicios Públicos (Luz, Agua, etc.)',
  'Sueldos y Salarios',
  'Equipamiento y Mantenimiento',
  'Marketing y Publicidad',
  'Limpieza y Suministros',
  'Impuestos y Licencias',
  'Otro Gasto',
];

export const MOCK_ACCOUNTING_ENTRIES: AccountingEntry[] = [
  {
    id: "acc_001",
    date: format(today, "yyyy-MM-dd"),
    type: "Ingreso",
    category: "Cuota de Membresía",
    description: "Cuota mensual Carlos Santana",
    amount: 79.99,
    memberId: "member_001",
    memberName: "Carlos Santana (Titular)",
    relatedPaymentId: "pay_001",
    notes: "Pago Plan Familiar",
  },
  {
    id: "acc_002",
    date: format(subMonths(today,1), "yyyy-MM-dd"),
    type: "Gasto",
    category: "Alquiler de Local",
    description: "Alquiler mes anterior",
    amount: 1200,
    supplier: "Inmobiliaria Central",
    invoiceNumber: "INV-ALQ-052024",
    notes: "Pago puntual",
  },
  {
    id: "acc_003",
    date: format(subMonths(today,1), "yyyy-MM-dd"),
    type: "Ingreso",
    category: "Venta de Productos",
    description: "Venta de 2 batidos de proteína",
    amount: 10,
    notes: "Cliente: Ana Activa",
  },
   {
    id: "acc_004",
    date: format(today, "yyyy-MM-dd"),
    type: "Gasto",
    category: "Servicios Públicos (Luz, Agua, etc.)",
    description: "Factura de Luz",
    amount: 150.75,
    supplier: "Compañía Eléctrica Local",
    invoiceNumber: "LUZ-062024-789",
  },
];
