
import type { LucideIcon } from 'lucide-react';

export interface ClassSchedule {
  id: string;
  name: string;
  instructor: string; 
  time: string; 
  duration: string; 
  availableSlots: number;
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
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  duration: 'Mensual' | 'Trimestral' | 'Anual' | 'Otro';
  features: string[];
  description?: string;
  isFamilyPlan?: boolean; // Optional: to explicitly mark a family plan
}

export interface HierarchyLevel {
  id: string;
  name: string;
  description?: string;
}

export interface AdminMember { 
  id: string;
  name: string;
  email: string;
  joinDate: string; 
  status: 'Activo' | 'Inactivo' | 'Suspendido';
  subscriptionPlanId: string | null; 
  dni?: string;
  phone?: string; // Added phone field
  hierarchyId?: string | null;
  primaryMemberId?: string | null; // ID of the primary account holder if this is a dependent
}

export type PaymentStatus = 'Pagado' | 'Pendiente' | 'Vencido' | 'Cancelado';
export type PaymentMethod = 'Efectivo' | 'Tarjeta de Crédito' | 'Tarjeta de Débito' | 'Transferencia Bancaria' | 'Otro';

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
}

export interface User {
  id: string; // Firebase UID
  email: string; 
  name?: string; // Firebase displayName or derived
  role?: 'admin'; // Role will be set if email matches admin email
}

export interface GymSettings {
  gymName: string;
  address?: string;
  phone?: string;
  email?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  twitterUrl?: string;
  maxFamilyDependents?: number; // Nuevo campo para el límite de adherentes
}

export interface Instructor {
  id: string;
  name: string;
  email: string;
  specialization: string; 
  bio?: string;
  // profilePictureUrl?: string; // Kept optional in type, but removed from usage
  joinDate: string; 
}

// Utilizado en CheckinClient.tsx
export interface MemberDisplayInfo {
  name: string;
  status: AdminMember["status"];
  planName?: string;
  paidUntil?: string;
  hierarchyName?: string;
  message: string;
  messageType: "success" | "warning" | "error";
  isVip?: boolean; 
  isDependent?: boolean; // To indicate if the person checking in is a dependent
  primaryMemberName?: string; // Name of the primary member if dependent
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

