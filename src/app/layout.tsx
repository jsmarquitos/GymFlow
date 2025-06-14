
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
import { useEffect, useState } from 'react'; // Import useEffect and useState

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

  // Variables for conditional rendering, calculated after mount
  const showHeaderFooter = mounted ? (pathname !== '/checkin' && !pathname.startsWith('/admin')) : false;
  const isAdminPath = mounted ? pathname.startsWith('/admin') : false;
  const isCheckinPath = mounted ? pathname === '/checkin' : false;

  // Define default classes for server-render and initial client-render (before mount)
  const defaultMainContainerClasses = "container mx-auto px-4 py-8";
  const defaultMainAnimationClass = "animate-fadeInPage";
  
  const mainClasses = cn(
    "flex-grow",
    mounted
      ? (!isAdminPath && !isCheckinPath && defaultMainAnimationClass) // Apply animation only if mounted and not admin/checkin
      : defaultMainAnimationClass, // Default animation for pre-mount/SSR
    mounted
      ? (isCheckinPath ? "px-0 py-0 max-w-full" : isAdminPath ? "p-0" : defaultMainContainerClasses)
      : defaultMainContainerClasses // Default container classes for pre-mount/SSR
  );
  
  // If not mounted, render a minimal layout. This ensures server and initial client render match.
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
                              <main className={mainClasses}>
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
                            <main className={mainClasses}>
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
