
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
import { useState, useEffect } from 'react'; // Import useState and useEffect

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
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // This structure is rendered by the server and the *initial* client render (before useEffect)
  // It must be identical to prevent hydration errors.
  // Header/Footer are only rendered client-side after mount.
  // Main tag gets its full classes client-side after mount.
  let bodyContent;

  if (!mounted) {
    bodyContent = (
      <div className="flex flex-col min-h-screen">
        {/* Header and Footer are NOT rendered on server/initial client */}
        <main className="flex-grow"> {/* Minimal, path-agnostic class for <main> */}
          {children}
        </main>
        {/* Toaster is outside this conditional logic in the final return */}
      </div>
    );
  } else {
    // CLIENT-SIDE ONLY after mount
    const isAdminPathClient = pathname.startsWith('/admin');
    const isCheckinPathClient = pathname === '/checkin';
    
    // Client-side calculation for showing Header and Footer
    const showHeaderFooterClient = !isCheckinPathClient && !isAdminPathClient;

    // Define these constants only on the client, after mount
    const defaultMainContainerClasses = "container mx-auto px-4 py-8";
    const defaultMainAnimationClass = "animate-fadeInPage";

    const clientResolvedMainClasses = cn(
      "flex-grow", // Base class
      // Apply animation and container styles only if NOT admin and NOT checkin, and client is mounted
      !isAdminPathClient && !isCheckinPathClient && defaultMainAnimationClass,
      isCheckinPathClient ? "px-0 py-0 max-w-full" :
      isAdminPathClient ? "p-0" :
      defaultMainContainerClasses // Apply default container classes for other general pages
    );

    bodyContent = (
      <div className="flex flex-col min-h-screen">
        {/* Render Header only on client after mount and if conditions are met */}
        {showHeaderFooterClient ? <Header /> : null}
        
        {/* Apply full classes to main only on client after mount */}
        <main className={clientResolvedMainClasses}>
          {children}
        </main>
        
        {/* Render Footer only on client after mount and if conditions are met */}
        {showHeaderFooterClient ? <Footer /> : null}
      </div>
    );
  }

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
