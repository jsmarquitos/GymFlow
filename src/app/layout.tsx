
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
  const [mounted, setMounted] = useState(false);

  // This useEffect ensures that 'mounted' is true only on the client-side after initial render.
  useEffect(() => {
    setMounted(true);
  }, []);

  let bodyContent;

  if (!mounted) {
    // This block runs on the server and during the initial client render BEFORE useEffect.
    // It must render a consistent structure to avoid hydration errors.
    // Header and Footer are NOT rendered here.
    // Main tag gets a minimal, path-agnostic class.
    bodyContent = (
      <div className="flex flex-col min-h-screen">
        <main className="flex-grow"> {/* Minimal classes for server/initial client render */}
          {children}
        </main>
      </div>
    );
  } else {
    // This block runs ONLY ON THE CLIENT, after 'mounted' is true.
    // It's safe to use client-side hooks like usePathname here for conditional rendering.
    const pathname = usePathname(); // Get current path on client
    const isAdminPathClient = pathname.startsWith('/admin');
    const isCheckinPathClient = pathname === '/checkin';
    
    // Determine if the main Header and Footer should be shown
    const showHeaderFooterClient = !isCheckinPathClient && !isAdminPathClient;

    // Define default classes for the main content area (used for non-admin/non-checkin pages)
    const defaultMainContainerClasses = "container mx-auto px-4 py-8";
    const defaultMainAnimationClass = "animate-fadeInPage";

    // Determine the classes for the <main> tag based on the current path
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
