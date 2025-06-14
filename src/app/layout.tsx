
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
  const pathname = usePathname(); // Called unconditionally at the top level

  useEffect(() => {
    setMounted(true);
  }, []);

  let bodyContent;

  if (!mounted) {
    // This bodyContent is rendered on the server and on the initial client render.
    // It must be simple and not use pathname-dependent logic for its structure.
    // Header and Footer are NOT rendered here to prevent hydration mismatches
    // if their content or visibility depends on client-side state or path.
    bodyContent = (
      <div className="flex flex-col min-h-screen">
        <main className="flex-grow"> {/* Minimal, path-agnostic class for <main> */}
          {children}
        </main>
      </div>
    );
  } else {
    // This block runs ONLY ON THE CLIENT, after 'mounted' is true.
    // It's safe to use client-side hooks like usePathname here for conditional rendering.
    const isAdminPathClient = pathname.startsWith('/admin');
    const isCheckinPathClient = pathname === '/checkin';
    
    // Footer visibility is conditional
    const showFooterClient = !isCheckinPathClient && !isAdminPathClient;

    // Define default classes for the main content area (used for non-admin/non-checkin pages)
    // Adjusted to pb-8 instead of py-8 because pt-16 will be applied globally for the sticky header.
    const defaultMainContainerClasses = "container mx-auto px-4 pb-8"; 
    const defaultMainAnimationClass = "animate-fadeInPage";

    // Determine the classes for the <main> tag based on the current path on the client
    // Always add pt-16 to account for the sticky Header.
    const clientResolvedMainClasses = cn(
      "flex-grow pt-16", // Ensures content starts below the sticky Header
      !isAdminPathClient && !isCheckinPathClient && defaultMainAnimationClass, // Animation for general pages
      isCheckinPathClient ? "px-0 pb-0 max-w-full" : // Specific classes for checkin page (pt-16 is already applied)
      isAdminPathClient ? "" : // Admin pages get no additional padding/container classes from here (pt-16 is applied)
      defaultMainContainerClasses // Default container classes for other general pages (pt-16 + container + px-4 + pb-8)
    );

    bodyContent = (
      <div className="flex flex-col min-h-screen">
        <Header /> {/* Header is now always rendered when mounted */}
        <main className={clientResolvedMainClasses}>
          {children}
        </main>
        {showFooterClient ? <Footer /> : null}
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
