
'use client';

import Link from 'next/link';
import { Shield, LogIn, LogOut, CalendarDays, Menu, Fingerprint } from 'lucide-react'; // Dumbbell, Users, ClipboardList, UserPlus removed, Fingerprint added
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';
import { useGymSettings } from '@/hooks/useGymSettings'; 
import type { NavItemConfig } from '@/types';
import { NavItem } from './NavItem';
import { useState } from 'react';

// Simplified navigation items
const allNavItems: NavItemConfig[] = [
  { href: "/schedule", label: "Horario", icon: CalendarDays },
  // { href: "/bookings", label: "Mis Reservas", icon: Dumbbell, requiresAuth: true, memberOnly: true }, // Removed
  // { href: "/routines", label: "Mis Rutinas", icon: ClipboardList, requiresAuth: true, memberOnly: true }, // Removed
  // { href: "/profile", label: "Perfil", icon: Users, requiresAuth: true, memberOnly: true }, // Removed
  { href: "/admin/members", label: "Administración", icon: Shield, requiresAuth: true, adminOnly: true },
  { href: "/login", label: "Iniciar Sesión", icon: LogIn, hideWhenLoggedIn: true },
  // { href: "/register", label: "Registrarse", icon: UserPlus, hideWhenLoggedIn: true }, // Removed
];

export function Header() {
  const { user, logout, isLoading: authIsLoading } = useAuth();
  const { settings, isLoading: settingsIsLoading } = useGymSettings(); 
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = allNavItems.filter(item => {
    if (item.hideWhenLoggedIn && user) return false;
    if (!user && item.requiresAuth) return false;
    // adminOnly is the main check now if user exists
    if (user && item.adminOnly && user.role !== 'admin') return false;
    // memberOnly, instructorOnly are no longer relevant for header filtering
    return true;
  });

  const gymName = settingsIsLoading || !settings?.gymName ? "GymFlow" : settings.gymName;

  const handleOpenCheckin = () => {
    if (typeof window !== 'undefined') {
      window.open('/checkin', '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <Link href="/" className="text-2xl font-bold text-primary hover:text-primary/90 transition-colors">
          {gymName} 
        </Link>
        
        <div className="hidden md:flex items-center space-x-2">
          <nav className="flex items-center space-x-1 lg:space-x-2 flex-row-reverse space-x-reverse">
            {navItems.map((item) => (
              <NavItem key={item.href} {...item} />
            ))}
          </nav>

          <ThemeToggle />
          {!authIsLoading && user && user.role === 'admin' && (
            <Button
                variant="ghost"
                size="icon"
                onClick={handleOpenCheckin}
                title="Abrir Check-in"
            >
                <Fingerprint className="h-5 w-5 text-primary" />
                <span className="sr-only">Abrir Check-in</span>
            </Button>
          )}
          {!authIsLoading && user && (
            <Button variant="ghost" size="icon" onClick={logout} title="Cerrar Sesión">
              <LogOut className="h-5 w-5 text-destructive" />
              <span className="sr-only">Cerrar Sesión</span>
            </Button>
          )}
        </div>
        
        <div className="flex items-center space-x-2 md:hidden">
          <ThemeToggle />
          {!authIsLoading && user && user.role === 'admin' && (
             <Button
                variant="ghost"
                size="icon"
                onClick={handleOpenCheckin}
                title="Abrir Check-in"
            >
                <Fingerprint className="h-5 w-5 text-primary" />
                <span className="sr-only">Abrir Check-in</span>
            </Button>
          )}
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            <Menu className="h-6 w-6" />
            <span className="sr-only">Abrir menú</span>
          </Button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t bg-background">
          <nav className="flex flex-col space-y-1 p-4 space-y-reverse flex-col-reverse">
            {navItems.map((item) => (
              <NavItem key={item.href} {...item} onClick={() => setMobileMenuOpen(false)} />
            ))}
            {/* Admin-specific "Open Check-in" button in mobile menu */}
            {!authIsLoading && user && user.role === 'admin' && (
                 <Button
                    variant="ghost"
                    onClick={() => {
                        handleOpenCheckin();
                        setMobileMenuOpen(false);
                    }}
                    className="w-full justify-start"
                >
                    <Fingerprint className="mr-2 h-5 w-5 text-primary" />
                    Abrir Check-in
                </Button>
            )}
            <div className="border-t pt-2 mt-2">
              {!authIsLoading && user && (
                <Button variant="ghost" onClick={() => { logout(); setMobileMenuOpen(false); }} className="w-full justify-start text-destructive">
                  <LogOut className="mr-2 h-5 w-5" /> Cerrar Sesión
                </Button>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
