'use client';

import { useGymSettings } from '@/hooks/useGymSettings';

export function Footer() {
  const { settings, isLoading } = useGymSettings();
  const year = new Date().getFullYear();
  
  // Provide a fallback name while loading or if settings.gymName is not yet available
  const gymName = isLoading || !settings?.gymName ? "GymFlow" : settings.gymName;

  return (
    <footer className="bg-card shadow-inner py-6 text-center mt-auto space-y-2">
      <p className="text-muted-foreground text-sm">
        &copy; {year} {gymName}. Todos los derechos reservados.
      </p>
      <p className="text-xs text-muted-foreground/80">
        <a href="https://mpdevs.uno" target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
          desarrollado por mpdevs.uno
        </a>
      </p>
    </footer>
  );
}
