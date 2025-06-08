
import type { SubscriptionPlan, AdminMember, ClassSchedule, PaymentRecord, PaymentMethod, PaymentStatus, GymSettings, Routine, Instructor } from "@/types";
import { format, subDays, addDays } from "date-fns";
import { es } from "date-fns/locale";

export const MOCK_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: "plan_basic_mensual",
    name: "Plan Básico",
    price: 29.99,
    duration: "Mensual",
    features: ["Acceso al gimnasio", "Clases grupales limitadas", "Vestuarios con duchas"],
    description: "Ideal para empezar tu viaje de fitness.",
  },
  {
    id: "plan_premium_mensual",
    name: "Plan Premium",
    price: 49.99,
    duration: "Mensual",
    features: ["Acceso ilimitado al gimnasio", "Todas las clases grupales", "Acceso a la piscina", "Entrenador personal (1 sesión/mes)"],
    description: "La experiencia completa para alcanzar tus metas.",
  },
  {
    id: "plan_pro_anual",
    name: "Plan Pro Anual",
    price: 499.00,
    duration: "Anual",
    features: ["Todo lo del Premium", "Descuento anual", "Taquilla personal", "Invitado gratis (1 vez/mes)"],
    description: "El mejor valor para un compromiso a largo plazo.",
  },
];

export const MOCK_ADMIN_MEMBERS: AdminMember[] = [
  {
    id: "member_001",
    name: "Carlos Santana",
    email: "carlos.s@example.com",
    joinDate: "2023-05-15",
    status: "Activo",
    subscriptionPlanId: "plan_premium_mensual",
    profilePictureUrl: "https://placehold.co/100x100.png",
  },
  {
    id: "member_002",
    name: "Laura Vargas",
    email: "laura.v@example.com",
    joinDate: "2024-01-20",
    status: "Activo",
    subscriptionPlanId: "plan_basic_mensual",
    profilePictureUrl: "https://placehold.co/100x100.png",
  },
  {
    id: "member_003",
    name: "Pedro Jiménez",
    email: "pedro.j@example.com",
    joinDate: "2022-11-01",
    status: "Inactivo",
    subscriptionPlanId: null,
    profilePictureUrl: "https://placehold.co/100x100.png",
  },
  {
    id: "member_004",
    name: "Sofía Castro",
    email: "sofia.c@example.com",
    joinDate: "2023-09-10",
    status: "Suspendido",
    subscriptionPlanId: "plan_basic_mensual",
    profilePictureUrl: "https://placehold.co/100x100.png",
  },
  // Alex Ryder / miembro@gymflow.com entry is no longer needed for member-specific login/profile
  // { 
  //   id: "user123_alex_ryder",
  //   name: "Alex Ryder",
  //   email: "miembro@gymflow.com",
  //   joinDate: "2023-01-15",
  //   status: "Activo",
  //   subscriptionPlanId: "plan_premium_mensual", 
  //   profilePictureUrl: "https://placehold.co/100x100.png",
  // }
];

// MOCK_MEMBER_PROFILE removed as profile page is gone.
// MOCK_MEMBER_BOOKINGS removed as member bookings page is gone.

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
    instructor: "Sarah Lee", // Instructor name as string
    time: "Lun, Mié, Vie - 7:00 AM",
    duration: "60 minutos",
    availableSlots: 15,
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
    availableSlots: 5,
    totalSlots: 15,
    description: "Entrenamiento de Intervalos de Alta Intensidad para llevar tus límites al máximo y quemar calorías. ¡Prepárate para sudar!",
    iconName: "Flame",
    imageUrl: "https://images.unsplash.com/photo-1616279969856-759f316a5ac1?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3NDE5ODJ8MHwxfHNlYXJjaHw2fHxoaWl0fGVufDB8fHx8MTc0NzY5Njg5NXww&ixlib=rb-4.1.0&q=80&w=1080",
  },
  {
    id: "3",
    name: "Hora de Poder en Spin",
    instructor: "Jessica Chen",
    time: "Lun, Mié - 5:30 PM",
    duration: "60 minutos",
    availableSlots: 0,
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
    availableSlots: 12,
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
    availableSlots: 8,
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
    availableSlots: 20,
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
    memberName: "Carlos Santana",
    paymentDate: "2024-07-01",
    amount: 49.99,
    paymentMethod: "Tarjeta de Crédito",
    coveredPeriodStart: "2024-07-01",
    coveredPeriodEnd: "2024-07-31",
    status: "Pagado",
    notes: "Pago mensual plan Premium."
  },
  {
    id: "pay_002",
    memberId: "member_002",
    memberName: "Laura Vargas",
    paymentDate: "2024-07-05",
    amount: 29.99,
    paymentMethod: "Efectivo",
    coveredPeriodStart: "2024-07-05",
    coveredPeriodEnd: "2024-08-04",
    status: "Pagado",
  },
  {
    id: "pay_003",
    memberId: "member_001",
    memberName: "Carlos Santana",
    paymentDate: "2024-06-01",
    amount: 49.99,
    paymentMethod: "Tarjeta de Crédito",
    coveredPeriodStart: "2024-06-01",
    coveredPeriodEnd: "2024-06-30",
    status: "Pagado",
  },
   {
    id: "pay_004",
    memberId: "member_004",
    memberName: "Sofía Castro",
    paymentDate: "2024-05-15",
    amount: 29.99,
    paymentMethod: "Tarjeta de Débito",
    coveredPeriodStart: "2024-05-15",
    coveredPeriodEnd: "2024-06-14",
    status: "Vencido",
    notes: "Pago pendiente, contactar."
  },
   {
    id: "pay_005",
    memberId: "member_003",
    memberName: "Pedro Jiménez",
    paymentDate: "2024-07-10",
    amount: 15.00,
    paymentMethod: "Otro",
    coveredPeriodStart: "2024-07-10",
    coveredPeriodEnd: "2024-07-17",
    status: "Pagado",
    notes: "Pase semanal."
  },
];

export const PAYMENT_METHODS: PaymentMethod[] = ['Efectivo', 'Tarjeta de Crédito', 'Tarjeta de Débito', 'Transferencia Bancaria', 'Otro'];
export const PAYMENT_STATUSES: PaymentStatus[] = ['Pagado', 'Pendiente', 'Vencido', 'Cancelado'];

export const MOCK_GYM_SETTINGS: GymSettings = {
  gymName: "GymFlow", // Simplified name
  address: "Calle Falsa 123, Ciudad Ejemplo, País",
  phone: "+1 (555) 123-4567",
  email: "info@gymflow.com",
  instagramUrl: "https://instagram.com/gymflow",
  facebookUrl: "https://facebook.com/gymflow",
  twitterUrl: "https://twitter.com/gymflow",
};

// MOCK_MEMBER_VIEW_ROUTINE removed as member routines page is gone.

export const INITIAL_CONTEXT_ROUTINES: Routine[] = [
  {
    id: "ctx_routine_strength_template",
    name: "Plantilla: Fuerza General 3 Días",
    assignedToMemberId: null, 
    assignedByInstructorName: "Admin Sistema", // Changed from "Sistema"
    startDate: formatDate(new Date(), "yyyy-MM-dd"),
    endDate: formatDate(addDays(new Date(), 30), "yyyy-MM-dd"),
    notes: "Plantilla base para entrenamiento de fuerza de 3 días. Asignar a un miembro y ajustar según necesidades.",
    days: [
      {
        id: "ctx_day_1_push",
        name: "Día 1: Empuje (Pecho, Hombro, Tríceps)",
        order: 1,
        description: "Movimientos de empuje para la parte superior.",
        exercises: [
          { id: "ctx_ex_1_1", name: "Press Banca", sets: "4", reps: "8-12", weight: "70% RM", restPeriod: "90s", order: 1 },
          { id: "ctx_ex_1_2", name: "Press Inclinado Mancuernas", sets: "3", reps: "10-15", weight: "60% RM", restPeriod: "75s", order: 2 },
          { id: "ctx_ex_1_3", name: "Extensiones Tríceps Polea", sets: "3", reps: "12-15", weight: " ajustable", restPeriod: "60s", order: 3 },
        ]
      },
      {
        id: "ctx_day_2_pull",
        name: "Día 2: Jalón (Espalda, Bíceps)",
        order: 2,
        description: "Movimientos de tracción para la parte superior.",
        exercises: [
          { id: "ctx_ex_2_1", name: "Dominadas Asistidas", sets: "4", reps: "Max", weight: "Asistencia X", restPeriod: "90s", order: 1 },
          { id: "ctx_ex_2_2", name: "Remo con Barra", sets: "3", reps: "8-12", weight: "70% RM", restPeriod: "75s", order: 2 },
          { id: "ctx_ex_2_3", name: "Curl Bíceps Mancuernas", sets: "3", reps: "10-15", weight: "ajustable", restPeriod: "60s", order: 3 },
        ]
      },
      {
        id: "ctx_day_3_legs",
        name: "Día 3: Piernas",
        order: 3,
        description: "Entrenamiento completo de tren inferior.",
        exercises: [
          { id: "ctx_ex_3_1", name: "Sentadilla", sets: "4", reps: "8-12", weight: "75% RM", restPeriod: "120s", order: 1 },
          { id: "ctx_ex_3_2", name: "Peso Muerto Rumano", sets: "3", reps: "10-15", weight: "65% RM", restPeriod: "90s", order: 2 },
          { id: "ctx_ex_3_3", name: "Elevación Gemelos", sets: "3", reps: "15-20", weight: "ajustable", restPeriod: "60s", order: 3 },
        ]
      }
    ]
  },
  // Removed routine specific to Laura Vargas as member view is gone
];

export const MOCK_INSTRUCTORS: Instructor[] = [
  {
    id: "instr_001",
    name: "Ana Entrenadora",
    email: "ana.e@gymflow.com",
    specialization: "Yoga, Pilates, Funcional",
    bio: "Instructora certificada con más de 10 años de experiencia ayudando a personas a alcanzar sus metas de bienestar.",
    profilePictureUrl: "https://placehold.co/100x100.png",
    joinDate: "2020-03-10",
  },
  {
    id: "instr_002",
    name: "Luis Coach",
    email: "luis.c@gymflow.com",
    specialization: "Entrenamiento de Fuerza, Halterofilia",
    bio: "Apasionado por el levantamiento de pesas y el desarrollo de la fuerza máxima. Programas personalizados.",
    profilePictureUrl: "https://placehold.co/100x100.png",
    joinDate: "2022-08-01",
  },
  {
    id: "instr_003",
    name: "Sofia Trainer",
    email: "sofia.t@gymflow.com",
    specialization: "HIIT, Cardio, Preparación Física General",
    profilePictureUrl: "https://placehold.co/100x100.png",
    joinDate: "2023-01-15",
  },
];
