
'use client';

import { Poppins } from 'next/font/google';
import './globals.css';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Toaster } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { AuthProvider } from '@/contexts/AuthContext';
import { GymSettingsProvider } from '@/contexts/GymSettingsContext';
import { SubscriptionPlanProvider } from '@/contexts/SubscriptionPlanContext';
import { ClassScheduleProvider } from '@/contexts/ClassScheduleContext';
import { InstructorProvider } from '@/contexts/InstructorContext';
import { HierarchyLevelProvider } from '@/contexts/HierarchyLevelContext';
import { MemberProvider } from '@/contexts/MemberContext';
import { PaymentProvider } from '@/contexts/PaymentContext';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react'; // Import Loader2

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname(); // Called unconditionally at the top level

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    // Preloader a pantalla completa para SSR y el primer render del cliente antes del useEffect
    return (
      <html lang="es" suppressHydrationWarning>
        <head>
          <title>GymFlow</title>
          <meta name="description" content="Sistema Completo de Gestión de Gimnasios" />
          {/* favicon.ico y otros metadatos se manejarían aquí o a través de metadata API si es necesario */}
        </head>
        <body className={cn("min-h-screen bg-background font-sans antialiased", poppins.variable)}>
          <div className="fixed inset-0 flex flex-col justify-center items-center bg-background z-[9999]">
            <Loader2 className="h-16 w-16 animate-spin text-primary mb-4" />
            <p className="text-xl text-primary font-semibold">Cargando GymFlow...</p>
          </div>
        </body>
      </html>
    );
  }

  // CUANDO mounted ES TRUE (solo en el cliente después del primer render)
  // Se renderiza el layout completo con todos los providers y el contenido real.
  const isAdminPathClient = pathname.startsWith('/admin');
  const isCheckinPathClient = pathname === '/checkin';
  
  const showMainHeaderClient = !isCheckinPathClient; // Header oculto SOLO en checkin
  const showFooterClient = !isCheckinPathClient && !isAdminPathClient; // Footer oculto en checkin y admin

  const defaultMainContainerClasses = "container mx-auto px-4 pb-8"; 
  const defaultMainAnimationClass = "animate-fadeInPage";

  const clientResolvedMainClasses = cn(
    "flex-grow",
    showMainHeaderClient && "pt-16",
    !isAdminPathClient && !isCheckinPathClient && defaultMainAnimationClass,
    isCheckinPathClient ? "px-0 pb-0 max-w-full" :
    isAdminPathClient ? "" :
    defaultMainContainerClasses
  );

  const bodyContent = (
    <div className="flex flex-col min-h-screen">
      {showMainHeaderClient ? <Header /> : null}
      <main className={clientResolvedMainClasses}>
        {children}
      </main>
      {showFooterClient ? <Footer /> : null}
    </div>
  );

  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <title>GymFlow</title>
        <meta name="description" content="Sistema Completo de Gestión de Gimnasios" />
      </head>
      <body className={cn("min-h-screen bg-background font-sans antialiased", poppins.variable)}>
        <AuthProvider>
          <GymSettingsProvider>
            <SubscriptionPlanProvider>
              <HierarchyLevelProvider>
                <MemberProvider>
                  <InstructorProvider>
                    <ClassScheduleProvider>
                      <PaymentProvider>
                        <ThemeProvider
                          attribute="class"
                          defaultTheme="system"
                          enableSystem
                          disableTransitionOnChange
                        >
                          {bodyContent}
                          <Toaster />
                        </ThemeProvider>
                      </PaymentProvider>
                    </ClassScheduleProvider>
                  </InstructorProvider>
                </MemberProvider>
              </HierarchyLevelProvider>
            </SubscriptionPlanProvider>
          </GymSettingsProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
