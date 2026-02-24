import type { LucideIcon } from 'lucide-react';
import type { FieldValue } from 'firebase/firestore'; 

export interface ClassSchedule {
  id: string;
  name: string;
  instructor: string; 
  time: string; 
  duration: string; 
  totalSlots: number;
  description: string;
  iconName?: string; 
  imageUrl?: string;
}

export interface NavItemConfig {
  href: string;
  label: string;
  icon: LucideIcon;
  adminOnly?: boolean; 
  requiresAuth?: boolean; 
  hideWhenLoggedIn?: boolean; 
  allowedRoles?: UserRole[];
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  duration: 'Mensual' | 'Trimestral' | 'Anual' | 'Otro';
  features: string[];
  description?: string;
  isFamilyPlan?: boolean; 
}

export interface HierarchyLevel {
  id: string;
  name: string;
  description?: string;
  order?: number;
}

export interface AdminMember { 
  id: string;
  name: string;
  email: string | null;
  joinDate: string; 
  birthDate?: string | null;
  status: 'Activo' | 'Inactivo' | 'Suspendido';
  subscriptionPlanId: string | null; 
  dni?: string;
  phone?: string;
  hierarchyId?: string | null;
  primaryMemberId?: string | null;
  isStaff?: boolean; // New field for receptionists
}

export type PaymentStatus = 'Pagado' | 'Pendiente' | 'Vencido' | 'Cancelado';
export type PaymentMethod = 'Mercado Pago' | 'Transferencia Bancaria' | 'Efectivo' | 'Tarjeta de Crédito' | 'Tarjeta de Débito' | 'Otro';

export interface PaymentRecord {
  id: string;
  memberId: string; 
  memberName: string; 
  paymentDate: string; 
  amount: number;
  paymentMethod: PaymentMethod;
  coveredPeriodStart: string; 
  coveredPeriodEnd: string; 
  status: PaymentStatus;
  notes?: string; 
  createdAt?: FieldValue | Date; // Allow Date for local approximation after creation
}

export type UserRole = 'admin' | 'reception' | 'member';

export interface User {
  id: string; // Firebase Auth UID
  email: string; 
  name?: string; 
  role?: UserRole; 
  memberId?: string; // Link to AdminMember.id if role is 'member'
}

export interface UserProfile extends User {
  // email and id come from User, role is added
}


export interface GymSettings {
  gymName: string;
  address?: string;
  phone?: string;
  email?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  twitterUrl?: string;
  maxFamilyDependents?: number; 
  memberCapacity?: number;
}

export interface Instructor {
  id: string;
  name: string;
  email: string;
  specialization: string; 
  bio?: string;
  joinDate: string; 
}

export interface MemberDisplayInfo {
  name: string;
  status: AdminMember["status"];
  planName?: string;
  paidUntil?: string;
  hierarchyName?: string;
  message: string;
  messageType: "success" | "warning" | "error" | "info";
  isVip?: boolean; 
  isDependent?: boolean; 
  isBonificado?: boolean;
  primaryMemberName?: string;
  isBirthday?: boolean;
  isStaff?: boolean; // New field to trigger staff UI
  memberId?: string;
}


export interface CheckinLogEntry {
  logId: string;
  memberId?: string; 
  memberName?: string; 
  dniSearched: string;
  timestamp: string; 
  statusShown: 'success' | 'warning' | 'error' | 'info'; 
  messageShown: string;
}

export interface StaffAttendanceLog {
  id: string;
  staffId: string;
  staffName: string;
  dni: string;
  timestamp: string;
  type: 'entrada' | 'salida';
}

export type AdminNotificationStatus = 'success' | 'error' | 'warning' | 'info';

export interface AdminNotificationEntry {
  id?: string; // Firestore document ID
  timestamp: string; // ISO string
  dniSearched: string;
  memberId?: string;
  memberName?: string;
  checkinMessage: string;
  checkinStatus: AdminNotificationStatus;
  notifiedAdmin: boolean; // To track if admin has been notified
}


// Accounting Types
export type TransactionType = 'Ingreso' | 'Gasto';

export type IncomeCategory = 
  | 'Cuota de Membresía'
  | 'Venta de Productos'
  | 'Alquiler de Espacios'
  | 'Servicios Adicionales'
  | 'Otro Ingreso';

export type ExpenseCategory =
  | 'Alquiler de Local'
  | 'Servicios Públicos (Luz, Agua, etc.)'
  | 'Sueldos y Salarios'
  | 'Equipamiento y Mantenimiento'
  | 'Marketing y Publicidad'
  | 'Limpieza y Suministros'
  | 'Impuestos y Licencias'
  | 'Otro Gasto';

export interface AccountingEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: TransactionType;
  category: string; // Could be IncomeCategory or ExpenseCategory, or custom
  description: string; // More specific description of the transaction
  amount: number; // Always positive. Type field determines if it's income or expense.
  memberId?: string | null; // Link to member if it's a membership fee
  memberName?: string | null; // For display convenience
  relatedPaymentId?: string | null; // Link to PaymentRecord if applicable
  supplier?: string | null; // For expenses
  invoiceNumber?: string | null; // For expenses
  notes?: string | null;
}

// Firestore document structure for users collection
export interface UserDocument {
  email: string;
  role: UserRole;
  displayName?: string;
  createdAt: FieldValue; // Use FieldValue for serverTimestamp
  memberId?: string; // For 'member' role, links to AdminMember.id
}

export interface ClassBooking {
  id?: string; // Firestore document ID
  classId: string;
  classDate: string; // YYYY-MM-DD format
  className: string; // For easier display if needed
  userId: string; // Firebase Auth UID of the member
  memberId: string; // GymFlow Member ID 
  memberName: string; // Member's name
  bookingTime: FieldValue; // Server timestamp of when the booking was made
}

export type SecurityRuleContext = {
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  requestResourceData?: any;
};
