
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
  const pathname = usePathname(); // Moved usePathname to the top level

  useEffect(() => {
    setMounted(true);
  }, []);

  let bodyContent;

  if (!mounted) {
    // This bodyContent is rendered on the server and on the initial client render
    // It must be simple and not use pathname-dependent logic for its structure.
    bodyContent = (
      <div className="flex flex-col min-h-screen">
        {/* Header and Footer are NOT rendered on server/initial client */}
        <main className="flex-grow"> {/* Minimal, path-agnostic class for <main> */}
          {children}
        </main>
      </div>
    );
  } else {
    // This block runs ONLY ON THE CLIENT, after 'mounted' is true.
    // `pathname` (from the unconditional usePathname() call) can be used here.
    const isAdminPathClient = pathname.startsWith('/admin');
    const isCheckinPathClient = pathname === '/checkin';
    
    // Client-side calculation for showing Header and Footer
    const showHeaderFooterClient = !isCheckinPathClient && !isAdminPathClient;

    // Define default classes for the main content area (used for non-admin/non-checkin pages)
    const defaultMainContainerClasses = "container mx-auto px-4 py-8";
    const defaultMainAnimationClass = "animate-fadeInPage";

    // Determine the classes for the <main> tag based on the current path on the client
    const clientResolvedMainClasses = cn(
      "flex-grow", // Base class for main content area
      !isAdminPathClient && !isCheckinPathClient && defaultMainAnimationClass, // Animation for general pages
      isCheckinPathClient ? "px-0 py-0 max-w-full" : // Specific classes for checkin page
      isAdminPathClient ? "p-0" : // Specific classes for admin pages
      defaultMainContainerClasses // Default container classes for other general pages
    );

    bodyContent = (
      <div className="flex flex-col min-h-screen">
        {showHeaderFooterClient ? <Header /> : null}
        <main className={clientResolvedMainClasses}>
          {children}
        </main>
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
