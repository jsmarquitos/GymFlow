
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
import { usePathname } from 'next/navigation'; // Import usePathname

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

// The static metadata export has been removed as it's not allowed in Client Components.
// For setting a global title, you can add a <title> tag directly in the <head> below,
// or implement a more dynamic solution if needed.

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const showHeaderFooter = pathname !== '/checkin';

  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        {/* You can set a default title here if needed */}
        <title>GymFlow</title>
        <meta name="description" content="Sistema Completo de Gestión de Gimnasios" />
      </head>
      <body className={cn("min-h-screen bg-background font-sans antialiased", poppins.variable)}>
        <AuthProvider>
          <GymSettingsProvider>
            <ClassScheduleProvider>
              <InstructorProvider> 
                <HierarchyLevelProvider>
                  <ThemeProvider
                    attribute="class"
                    defaultTheme="system"
                    enableSystem
                    disableTransitionOnChange
                  >
                    <div className="flex flex-col min-h-screen">
                      {showHeaderFooter && <Header />}
                      <main className={cn(
                        "flex-grow container mx-auto px-4 py-8 animate-fadeInPage",
                        !showHeaderFooter && "px-0 py-0 max-w-full" // Adjust main for full-screen feel
                      )}>
                        {children}
                      </main>
                      {showHeaderFooter && <Footer />}
                    </div>
                    <Toaster />
                  </ThemeProvider>
                </HierarchyLevelProvider>
              </InstructorProvider>
            </ClassScheduleProvider>
          </GymSettingsProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
