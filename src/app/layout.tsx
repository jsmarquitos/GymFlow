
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
import { AccountingProvider } from '@/contexts/AccountingContext';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react'; 
import { useGymSettings } from '@/hooks/useGymSettings';
import { NotificationProvider } from '@/contexts/NotificationContext'; // Import new provider

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

function PageTitleManager() {
  const { settings, isLoading } = useGymSettings();
  const defaultTitle = "Sistema de Gimnasio";
  const gymName = !isLoading && settings?.gymName ? settings.gymName : defaultTitle;

  useEffect(() => {
    document.title = gymName;
  }, [gymName]);

  return null;
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname(); 

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <html lang="es" suppressHydrationWarning>
        <head>
          <title>Sistema de Gimnasio</title>
          <meta name="description" content="Sistema Completo de Gestión de Gimnasios" />
          <meta name="robots" content="noindex, nofollow" />
        </head>
        <body className={cn("min-h-screen bg-background font-sans antialiased", poppins.variable)}>
          <div className="fixed inset-0 flex flex-col justify-center items-center bg-background z-[9999]">
            <Loader2 className="h-16 w-16 animate-spin text-primary mb-4" />
            <p className="text-xl text-primary font-semibold">Cargando Sistema...</p>
          </div>
        </body>
      </html>
    );
  }

  const isAdminPathClient = pathname.startsWith('/admin');
  const isCheckinPathClient = pathname === '/checkin';
  
  const showMainHeaderClient = !isCheckinPathClient; 
  const showFooterClient = !isCheckinPathClient && !isAdminPathClient; 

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
        {/* The title will be dynamically set by PageTitleManager */}
        <meta name="description" content="Sistema Completo de Gestión de Gimnasios" />
        <meta name="robots" content="noindex, nofollow" />
      </head>
      <body className={cn("min-h-screen bg-background font-sans antialiased", poppins.variable)}>
        <AuthProvider>
          <GymSettingsProvider>
            <SubscriptionPlanProvider>
              <HierarchyLevelProvider>
                <MemberProvider>
                  <InstructorProvider>
                    <ClassScheduleProvider>
                      <AccountingProvider>
                        <PaymentProvider>
                          <NotificationProvider>
                            <ThemeProvider
                              attribute="class"
                              defaultTheme="system"
                              enableSystem
                              disableTransitionOnChange
                            >
                              <PageTitleManager />
                              {bodyContent}
                              <Toaster />
                            </ThemeProvider>
                          </NotificationProvider>
                        </PaymentProvider>
                      </AccountingProvider>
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
