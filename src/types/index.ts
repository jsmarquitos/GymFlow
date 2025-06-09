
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
  hierarchyId?: string | null;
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
  id: string; 
  name?: string; 
  role: 'admin'; 
  email: string; 
}

export interface GymSettings {
  gymName: string;
  address?: string;
  phone?: string;
  email?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  twitterUrl?: string;
}

export interface Instructor {
  id: string;
  name: string;
  email: string;
  specialization: string; 
  bio?: string;
  profilePictureUrl?: string;
  joinDate: string; 
}

export interface CheckinLogEntry {
  logId: string;
  memberId?: string; // Optional because a DNI might not match any member
  memberName?: string; // Optional
  dniSearched: string;
  timestamp: string; // ISO string for date and time
  statusShown: 'success' | 'warning' | 'error' | 'info'; // 'info' for DNI not found
  messageShown: string;
}
