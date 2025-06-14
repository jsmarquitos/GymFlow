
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

  // Define classes that will be used post-mount for specific paths
  const defaultMainContainerClasses = "container mx-auto px-4 py-8";
  const defaultMainAnimationClass = "animate-fadeInPage";

  // Calculate path-dependent flags for client-side rendering (only after mount)
  const showHeaderFooter = mounted ? (pathname !== '/checkin' && !pathname.startsWith('/admin')) : false;
  const isAdminPathClient = mounted ? pathname.startsWith('/admin') : false;
  const isCheckinPathClient = mounted ? pathname === '/checkin' : false;

  // Calculate mainClasses based on client-side path, only effective after mount
  // This variable is ONLY used in the 'mounted' return block
  const clientResolvedMainClasses = cn(
    "flex-grow", // Base class
    !isAdminPathClient && !isCheckinPathClient && defaultMainAnimationClass, // Animation for non-admin/non-checkin
    isCheckinPathClient ? "px-0 py-0 max-w-full" : // Checkin specific styling
    isAdminPathClient ? "p-0" : // Admin specific styling (no padding)
    defaultMainContainerClasses // Default container styling
  );
  
  // If not mounted (server render or initial client render before useEffect), render a minimal, path-agnostic layout.
  if (!mounted) {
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
                              {/* Header and Footer are NOT rendered on server/initial client */}
                              <main className="flex-grow"> {/* Minimal, path-agnostic class for <main> */}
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

  // This part runs only on the client after 'mounted' is true
  // Here we can safely use path-dependent logic for Header/Footer and main classes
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
                            {showHeaderFooter && <Header />}
                            <main className={clientResolvedMainClasses}> {/* Use client-resolved classes */}
                              {children}
                            </main>
                            {showHeaderFooter && <Footer />}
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
