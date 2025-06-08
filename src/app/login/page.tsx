
import { LoginClient } from '@/components/auth/LoginClient';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
// Link no longer needed as register page is removed
// import Link from 'next/link'; 

export default function LoginPage() {
  return (
    <div className="flex justify-center items-center min-h-[calc(100vh-200px)]">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold text-primary">Iniciar Sesión como Administrador</CardTitle>
          <CardDescription>Ingresa para administrar GymFlow.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* LoginForm removed, LoginClient provides the admin login button */}
          {/* 
          <p className="text-center text-sm text-muted-foreground">
            ¿No tienes cuenta?{' '}
            <Link href="/register" className="font-medium text-primary hover:underline">
              Regístrate aquí
            </Link>
          </p> 
          */}
          {/* <hr className="my-2" /> */}
          {/* <p className="text-center text-xs text-muted-foreground mb-2">O inicia sesión rápidamente como:</p> */}
          <LoginClient /> 
        </CardContent>
      </Card>
    </div>
  );
}
