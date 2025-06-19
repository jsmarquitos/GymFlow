
'use client';

import Link from 'next/link';
import { Shield, LogIn, LogOut, CalendarDays, Menu, Fingerprint, Users2, BookOpenCheck, UserCircle } from 'lucide-react'; // Added BookOpenCheck, UserCircle
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';
import { useGymSettings } from '@/hooks/useGymSettings'; 
import type { NavItemConfig, UserRole } from '@/types';
import { NavItem } from './NavItem';
import { useState } from 'react';

// Define navigation items based on roles
const allNavItems: NavItemConfig[] = [
  // Public items (visible to all, including non-logged-in users)
  { href: "/schedule", label: "Horario", icon: CalendarDays },
  { href: "/login", label: "Iniciar Sesión", icon: LogIn, hideWhenLoggedIn: true }, // Hides if any user is logged in

  // Member-specific items (visible only when a 'member' is logged in)
  // { href: "/my-bookings", label: "Mis Reservas", icon: BookOpenCheck, allowedRoles: ['member'] }, // Example if you add this page
  // { href: "/my-profile", label: "Mi Perfil", icon: UserCircle, allowedRoles: ['member'] }, // Example

  // Admin/Reception items
  { href: "/admin/members", label: "Administración", icon: Shield, allowedRoles: ['admin', 'reception'] },
];

export function Header() {
  const { user, logout, isLoading: authIsLoading } = useAuth();
  const { settings, isLoading: settingsIsLoading } = useGymSettings(); 
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = allNavItems.filter(item => {
    if (item.hideWhenLoggedIn && user) return false; // Hide "Iniciar Sesión" if anyone is logged in
    if (!user && item.requiresAuth) return false; // Standard check for items requiring any auth
    if (item.allowedRoles) { // If allowedRoles is defined, check against user's role
      if (!user || !user.role || !item.allowedRoles.includes(user.role)) {
        return false; // User not logged in, no role, or role not in allowed list
      }
    }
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
          {!authIsLoading && user && (user.role === 'admin' || user.role === 'reception') && (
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
          {!authIsLoading && user && ( // Show logout if any user is logged in
            <Button variant="ghost" size="icon" onClick={logout} title="Cerrar Sesión">
              <LogOut className="h-5 w-5 text-destructive" />
              <span className="sr-only">Cerrar Sesión</span>
            </Button>
          )}
        </div>
        
        <div className="flex items-center space-x-2 md:hidden">
          <ThemeToggle />
          {!authIsLoading && user && (user.role === 'admin' || user.role === 'reception') && (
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
            {!authIsLoading && user && (user.role === 'admin' || user.role === 'reception') && (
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
              {!authIsLoading && user && ( // Show logout if any user is logged in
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
