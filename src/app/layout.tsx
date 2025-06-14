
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
import { ClassScheduleProvider } from '@/contexts/ClassScheduleContext';
import { InstructorProvider } from '@/contexts/InstructorContext'; 
import { HierarchyLevelProvider } from '@/contexts/HierarchyLevelContext';
import { SubscriptionPlanProvider } from '@/contexts/SubscriptionPlanContext';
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

  // Common constants, can be defined outside the conditional blocks
  const defaultMainContainerClasses = "container mx-auto px-4 py-8";
  const defaultMainAnimationClass = "animate-fadeInPage";
  
  if (!mounted) {
    // This block runs on the SERVER and for the INITIAL CLIENT RENDER (before useEffect)
    // All values here must be static or derived without client-specific hooks (except pathname if handled carefully)
    // For maximum safety against hydration errors, keep this block's output strictly identical
    // regardless of pathname.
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
                              {/* Header and Footer are NOT rendered on server/initial client render */}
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
  // Here we can safely use path-dependent logic for Header/Footer and main classes

  const isAdminPathClient = pathname.startsWith('/admin');
  const isCheckinPathClient = pathname === '/checkin';
  const showHeaderFooterClient = !isCheckinPathClient && !isAdminPathClient;

  // Define clientResolvedMainClasses *inside* this block to ensure it's only computed client-side post-mount
  const clientResolvedMainClasses = cn(
    "flex-grow", // Base class
    !isAdminPathClient && !isCheckinPathClient && defaultMainAnimationClass, // Animation for non-admin/non-checkin
    isCheckinPathClient ? "px-0 py-0 max-w-full" : // Checkin specific styling
    isAdminPathClient ? "p-0" : // Admin specific styling (no padding)
    defaultMainContainerClasses // Default container styling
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
                            {showHeaderFooterClient && <Header />}
                            <main className={clientResolvedMainClasses}> {/* Use client-resolved classes */}
                              {children}
                            </main>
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
