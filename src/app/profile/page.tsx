
'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useMembers } from '@/hooks/useMembers';
import { useSubscriptionPlans } from '@/hooks/useSubscriptionPlans';
import { usePayments } from '@/hooks/usePayments';
import { createPreference } from './actions';
import { useRouter } from 'next/navigation';

import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Loader2, UserCircle, ShieldCheck, FileText, CalendarClock, History, CreditCard, AlertTriangle } from 'lucide-react';
import type { AdminMember, SubscriptionPlan, PaymentRecord } from '@/types';
import { formatDate } from '@/lib/constants';

function ProfilePage() {
    const { user, isLoading: authLoading } = useAuth();
    const { getMemberById, isLoading: membersLoading } = useMembers();
    const { getPlanById, isLoading: plansLoading } = useSubscriptionPlans();
    const { getPaymentsByMemberId, isLoading: paymentsLoading } = usePayments();
    const [member, setMember] = useState<AdminMember | null>(null);
    const [plan, setPlan] = useState<SubscriptionPlan | null>(null);
    const [payments, setPayments] = useState<PaymentRecord[]>([]);
    const [isCreatingPreference, setIsCreatingPreference] = useState(false);
    const router = useRouter();

    useEffect(() => {
        if (!authLoading && !user) {
            router.replace('/login');
        }
    }, [user, authLoading, router]);

    useEffect(() => {
        if (user?.memberId && !membersLoading) {
            const currentMember = getMemberById(user.memberId);
            setMember(currentMember || null);

            if (currentMember?.subscriptionPlanId && !plansLoading) {
                const memberPlan = getPlanById(currentMember.subscriptionPlanId);
                setPlan(memberPlan || null);
            } else {
                setPlan(null);
            }
        }
    }, [user, membersLoading, plansLoading, getMemberById, getPlanById]);

    useEffect(() => {
        if (user?.memberId && !paymentsLoading) {
            const memberPayments = getPaymentsByMemberId(user.memberId)
                .sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime());
            setPayments(memberPayments);
        }
    }, [user, paymentsLoading, getPaymentsByMemberId]);

    const handlePayment = async () => {
        if (!member || !plan) {
            alert('No se puede procesar el pago sin información del miembro o del plan.');
            return;
        }
        setIsCreatingPreference(true);
        try {
            const result = await createPreference(member.id, plan.id);
            if (result.init_point) {
                window.location.href = result.init_point;
            } else {
                throw new Error('No se recibió el punto de inicio de Mercado Pago.');
            }
        } catch (error) {
            console.error('Error creating Mercado Pago preference:', error);
            alert('Hubo un error al intentar iniciar el pago. Por favor, inténtalo de nuevo.');
            setIsCreatingPreference(false);
        }
    };
    
    const isLoading = authLoading || membersLoading || plansLoading || paymentsLoading;

    if (isLoading) {
        return (
            <div className="flex justify-center items-center h-64">
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
            </div>
        );
    }
    
    if (!user) {
        return null; // or a login prompt
    }
    
    if (!member) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle>Error de Perfil</CardTitle>
                </CardHeader>
                <CardContent>
                    <p>No se pudo cargar la información de tu perfil de miembro. Por favor, contacta con la administración.</p>
                </CardContent>
            </Card>
        )
    }

    return (
        <div className="space-y-8">
            <Card className="shadow-lg">
                <CardHeader>
                    <CardTitle className="flex items-center text-2xl">
                        <UserCircle className="mr-3 h-8 w-8 text-primary" />
                        Bienvenido, {member.name}
                    </CardTitle>
                    <CardDescription>Este es tu resumen como miembro de nuestro gimnasio.</CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                        <div className="flex items-center"><ShieldCheck className="mr-2 h-4 w-4 text-muted-foreground" /> <strong>Estado:</strong> <Badge variant={member.status === 'Activo' ? 'default' : 'destructive'} className="ml-2">{member.status}</Badge></div>
                        <div className="flex items-center"><FileText className="mr-2 h-4 w-4 text-muted-foreground" /> <strong>Plan Actual:</strong> <span className="ml-2">{plan?.name || 'No tienes un plan asignado'}</span></div>
                        <div className="flex items-center"><CalendarClock className="mr-2 h-4 w-4 text-muted-foreground" /> <strong>Miembro desde:</strong> <span className="ml-2">{formatDate(member.joinDate)}</span></div>
                    </div>
                    {plan ? (
                        <Card className="bg-secondary/50">
                            <CardHeader className="pb-4">
                               <CardTitle className="text-lg">Tu Suscripción: {plan.name}</CardTitle>
                               <CardDescription>${plan.price.toFixed(2)} / {plan.duration}</CardDescription>
                            </CardHeader>
                            <CardFooter>
                                <Button onClick={handlePayment} disabled={isCreatingPreference} className="w-full">
                                    {isCreatingPreference ? (
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    ) : (
                                        <CreditCard className="mr-2 h-4 w-4" />
                                    )}
                                    Pagar con Mercado Pago
                                </Button>
                            </CardFooter>
                        </Card>
                    ) : (
                        <div className="flex items-center justify-center bg-muted/50 p-6 rounded-lg">
                            <AlertTriangle className="mr-3 h-6 w-6 text-amber-500"/>
                            <p className="text-muted-foreground">No tienes un plan de suscripción activo. <br/> Por favor, acércate a recepción para inscribirte.</p>
                        </div>
                    )}
                </CardContent>
            </Card>
            
            <Card className="shadow-lg">
                <CardHeader>
                    <CardTitle className="flex items-center"><History className="mr-2 h-5 w-5 text-primary" /> Historial de Pagos</CardTitle>
                </CardHeader>
                <CardContent>
                    {payments.length > 0 ? (
                        <ul className="space-y-3">
                            {payments.map(p => (
                                <li key={p.id} className="flex justify-between items-center p-3 bg-muted/30 rounded-lg">
                                    <div>
                                        <p className="font-semibold">{formatDate(p.paymentDate)} - ${p.amount.toFixed(2)}</p>
                                        <p className="text-sm text-muted-foreground">Cubre del {formatDate(p.coveredPeriodStart, 'dd/MM/yy')} al {formatDate(p.coveredPeriodEnd, 'dd/MM/yy')} - {p.paymentMethod}</p>
                                    </div>
                                    <Badge>{p.status}</Badge>
                                </li>
                            ))}
                        </ul>
                    ) : (
                       <p className="text-muted-foreground text-center py-4">No tienes pagos registrados.</p>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

export default ProfilePage;
