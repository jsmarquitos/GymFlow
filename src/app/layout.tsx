
'use client'; // Already a client component, which is good for usePathname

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
import { usePathname } from 'next/navigation'; // Import usePathname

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
  const showHeaderFooter = pathname !== '/checkin' && !pathname.startsWith('/admin');
  const isAdminPath = pathname.startsWith('/admin');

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
                            <main className={cn(
                              "flex-grow", // Base class
                              !isAdminPath && "animate-fadeInPage", // Apply animation only if NOT admin path
                              pathname === '/checkin' ? "px-0 py-0 max-w-full" : 
                              isAdminPath ? "p-0" : "container mx-auto px-4 py-8" // Admin layout handles its own padding
                            )}>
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
