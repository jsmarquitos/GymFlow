
import type { LucideIcon } from 'lucide-react';

export interface ClassSchedule {
  id: string;
  name: string;
  instructor: string; // Instructor's name as string, managed by admin
  time: string; 
  duration: string; 
  availableSlots: number;
  totalSlots: number;
  description: string;
  iconName?: string; 
  imageUrl?: string;
}

// MemberBooking type remains as it might be used internally by admin to track member activity
export interface MemberBooking {
  id: string;
  classId: string;
  className: string;
  classDate: string; 
  classTime: string; 
  status: 'Reservada' | 'Asistida' | 'Cancelada';
}

// MemberProfile type for admin management, not for a member-facing profile page
export interface MemberProfile {
  id: string; // Or AdminMember if we consolidate
  name: string;
  email: string;
  membershipType: string; // This implies SubscriptionPlan data
  joinDate: string; 
  profilePictureUrl?: string;
  // bookings field might be removed if not shown directly in an admin view of a member
  // bookings: MemberBooking[]; // This would require fetching/linking, complex for current scope
}

export interface NavItemConfig {
  href: string;
  label: string;
  icon: LucideIcon;
  adminOnly?: boolean; // Still relevant for admin panel structure
  requiresAuth?: boolean; // Relevant for admin panel access
  // instructorOnly, memberOnly, instructorAllowed removed
  hideWhenLoggedIn?: boolean; // Still relevant for Login/Logout links
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  duration: 'Mensual' | 'Trimestral' | 'Anual' | 'Otro';
  features: string[];
  description?: string;
}

export interface AdminMember { // This type represents members as data managed by admin
  id: string;
  name: string;
  email: string;
  joinDate: string; 
  status: 'Activo' | 'Inactivo' | 'Suspendido';
  subscriptionPlanId: string | null; 
  profilePictureUrl?: string;
}

export type PaymentStatus = 'Pagado' | 'Pendiente' | 'Vencido' | 'Cancelado';
export type PaymentMethod = 'Efectivo' | 'Tarjeta de Crédito' | 'Tarjeta de Débito' | 'Transferencia Bancaria' | 'Otro';

export interface PaymentRecord {
  id: string;
  memberId: string; // Links to AdminMember.id
  memberName: string; 
  paymentDate: string; 
  amount: number;
  paymentMethod: PaymentMethod;
  coveredPeriodStart: string; 
  coveredPeriodEnd: string; 
  status: PaymentStatus;
  notes?: string; 
}

// Simplified User type for authentication context
export interface User {
  id: string; 
  name?: string; 
  role: 'admin'; // Only admin role logs in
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

// Types for Routines (managed by Admin)
export interface RoutineExercise {
  id: string;
  name: string;
  sets: string; 
  reps: string; 
  weight?: string; 
  restPeriod?: string; 
  notes?: string; 
  order: number; 
  // routineDayId removed as exercises are nested within days
}

export interface RoutineDay {
  id: string;
  name: string; 
  order: number; 
  description?: string; 
  exercises: RoutineExercise[];
}

export interface Routine {
  id: string;
  name: string;
  assignedToMemberId: string | null; // Links to AdminMember.id, null if template
  assignedByInstructorName: string; // Name of instructor (data entry)
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  notes?: string; 
  days: RoutineDay[];
}

// Instructor type for data management by Admin
export interface Instructor {
  id: string;
  name: string;
  email: string;
  specialization: string; 
  bio?: string;
  profilePictureUrl?: string;
  joinDate: string; 
}
