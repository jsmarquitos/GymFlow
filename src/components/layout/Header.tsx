'use client';

import Link from 'next/link';
import { Shield, LogIn, LogOut, CalendarDays, Menu, Fingerprint, LifeBuoy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';
import { useGymSettings } from '@/hooks/useGymSettings'; 
import type { NavItemConfig } from '@/types';
import { NavItem } from './NavItem';
import { useState } from 'react';
import { cn } from '@/lib/utils';

const allNavItems: NavItemConfig[] = [
  { href: "/schedule", label: "Horario", icon: CalendarDays },
  { href: "/login", label: "Iniciar Sesión", icon: LogIn, hideWhenLoggedIn: true },
  { href: "/admin/help", label: "Ayuda", icon: LifeBuoy, allowedRoles: ['admin', 'reception'] },
  { href: "/admin/members", label: "Administración", icon: Shield, allowedRoles: ['admin', 'reception'] },
];

export function Header() {
  const { user, logout, isLoading: authIsLoading } = useAuth();
  const { settings, isLoading: settingsIsLoading } = useGymSettings(); 
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = allNavItems.filter(item => {
    if (item.hideWhenLoggedIn && user) return false;
    if (!user && item.requiresAuth) return false;
    if (item.allowedRoles) {
      if (!user || !user.role || !item.allowedRoles.includes(user.role)) {
        return false;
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
    <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 transition-colors duration-500">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <Link href="/" className="text-2xl font-bold text-primary hover:text-primary/90 transition-colors">
          {gymName} 
        </Link>
        
        <div className="hidden md:flex items-center space-x-2">
          <nav className="flex items-center space-x-1 lg:space-x-2">
            {navItems.map((item) => (
              <NavItem key={item.href} {...item} />
            ))}
          </nav>

          <div className="flex items-center border-l pl-4 ml-2 gap-2">
            <ThemeToggle />
            {!authIsLoading && user && (user.role === 'admin' || user.role === 'reception') && (
              <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleOpenCheckin}
                  title="Abrir Check-in (Pantalla de Acceso)"
                  className="text-primary hover:bg-primary/10"
              >
                  <Fingerprint className="h-5 w-5" />
                  <span className="sr-only">Abrir Check-in</span>
              </Button>
            )}
            {!authIsLoading && user && (
              <Button variant="ghost" size="icon" onClick={logout} title="Cerrar Sesión" className="text-destructive hover:bg-destructive/10">
                <LogOut className="h-5 w-5" />
                <span className="sr-only">Cerrar Sesión</span>
              </Button>
            )}
          </div>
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
            </Button>
          )}
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            <Menu className="h-6 w-6" />
          </Button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t bg-background animate-in slide-in-from-top duration-300">
          <nav className="flex flex-col space-y-1 p-4">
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
                    className="w-full justify-start text-primary"
                >
                    <Fingerprint className="mr-2 h-5 w-5" />
                    Modo Check-in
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