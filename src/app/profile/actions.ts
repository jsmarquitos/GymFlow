
'use server';

import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebaseConfig';
import { preference } from '@/lib/mercadopago';
import type { AdminMember, SubscriptionPlan } from '@/types';

const MEMBERS_COLLECTION = 'members';
const PLANS_COLLECTION = 'subscriptionPlans';

export async function createPreference(memberId: string, planId: string): Promise<{ init_point?: string, error?: string }> {
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;
    if (!baseUrl) {
        throw new Error("La URL base de la aplicación (NEXT_PUBLIC_BASE_URL) no está configurada en las variables de entorno.");
    }

    try {
        const memberDocRef = doc(db, MEMBERS_COLLECTION, memberId);
        const planDocRef = doc(db, PLANS_COLLECTION, planId);

        const [memberDoc, planDoc] = await Promise.all([
            getDoc(memberDocRef),
            getDoc(planDocRef)
        ]);

        if (!memberDoc.exists() || !planDoc.exists()) {
            return { error: 'No se encontró el miembro o el plan.' };
        }

        const member = memberDoc.data() as AdminMember;
        const plan = planDoc.data() as SubscriptionPlan;

        const preferenceData = {
            items: [
                {
                    id: planId,
                    title: `Suscripción: ${plan.name}`,
                    description: `Acceso al gimnasio por ${plan.duration}`,
                    quantity: 1,
                    unit_price: plan.price,
                    currency_id: 'ARS',
                },
            ],
            payer: {
                name: member.name.split(' ')[0],
                surname: member.name.split(' ').slice(1).join(' '),
                email: member.email!,
            },
            back_urls: {
                success: `${baseUrl}/profile?payment_status=success`,
                failure: `${baseUrl}/profile?payment_status=failure`,
                pending: `${baseUrl}/profile?payment_status=pending`,
            },
            auto_return: 'approved' as const,
            notification_url: `${baseUrl}/api/mercadopago/webhook`,
            external_reference: memberId,
        };

        const result = await preference.create({ body: preferenceData });

        return { init_point: result.init_point };
    } catch (error: any) {
        console.error('Error creating Mercado Pago preference:', error);
        return { error: error.message || 'Error desconocido al crear la preferencia de pago.' };
    }
}
