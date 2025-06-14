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
import { useEffect, useState } from 'react';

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

  if (!mounted) {
    // This block runs on the server and initial client render (before useEffect)
    // It renders a minimal structure to ensure server and client initial HTML match, avoiding hydration errors.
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
                            <div className="flex flex-col min-h-screen">
                              {/* Header and Footer are NOT rendered here to match initial client render */}
                              <main className="flex-grow"> {/* Static, path-agnostic class */}
                                {children}
                              </main>
                            </div>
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

  // This part runs ONLY ON THE CLIENT after 'mounted' is true
  const defaultMainContainerClasses = "container mx-auto px-4 py-8";
  const defaultMainAnimationClass = "animate-fadeInPage";

  const isAdminPathClient = pathname.startsWith('/admin');
  const isCheckinPathClient = pathname === '/checkin';

  // Client-side calculation for showing Header and Footer
  const showHeaderFooterClient = !isCheckinPathClient && !isAdminPathClient;

  // Client-side calculation for <main> tag classes
  const clientResolvedMainClasses = cn(
    "flex-grow", // Base class
    !isAdminPathClient && !isCheckinPathClient && defaultMainAnimationClass, // Animation for non-admin/non-checkin
    isCheckinPathClient ? "px-0 py-0 max-w-full" :
    isAdminPathClient ? "p-0" :
    defaultMainContainerClasses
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
                          <div className="flex flex-col min-h-screen">
                            {/* Header is rendered client-side based on showHeaderFooterClient */}
                            {showHeaderFooterClient && <Header />}
                            <main className={clientResolvedMainClasses}>
                              {children}
                            </main>
                            {/* Footer is rendered client-side based on showHeaderFooterClient */}
                            {showHeaderFooterClient && <Footer />}
                          </div>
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
