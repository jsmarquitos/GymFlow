
import { NextResponse } from 'next/server';
import { payment } from '@/lib/mercadopago';
import { db } from '@/lib/firebaseConfig';
import { collection, doc, getDoc, addDoc, query, where, getDocs, writeBatch, Timestamp } from 'firebase/firestore';
import { format, addMonths, addYears } from 'date-fns';
import type { AdminMember, SubscriptionPlan, PaymentRecord, TransactionType, IncomeCategory } from '@/types';

const PAYMENTS_COLLECTION = 'payments';
const MEMBERS_COLLECTION = 'members';
const PLANS_COLLECTION = 'subscriptionPlans';
const ACCOUNTING_COLLECTION = 'accountingEntries';

export async function POST(request: Request) {
    console.log('[Webhook] Received a request from Mercado Pago.');

    try {
        const body = await request.json();
        
        if (body.type !== 'payment') {
            console.log(`[Webhook] Ignoring notification of type: ${body.type}`);
            return NextResponse.json({ success: true, message: 'Notification ignored' }, { status: 200 });
        }

        const paymentId = body.data.id;
        console.log(`[Webhook] Processing payment notification for ID: ${paymentId}`);

        const paymentResponse = await payment.get({ id: paymentId });

        if (paymentResponse.status !== 'approved') {
            console.log(`[Webhook] Payment ${paymentId} is not approved. Status: ${paymentResponse.status}.`);
            return NextResponse.json({ success: true, message: 'Payment not approved' }, { status: 200 });
        }
        
        const memberId = paymentResponse.external_reference;
        if (!memberId) {
            console.error(`[Webhook] Error: Payment ${paymentId} is missing external_reference (memberId).`);
            return NextResponse.json({ error: 'Missing external_reference' }, { status: 400 });
        }

        // --- Idempotency Check ---
        const existingPaymentQuery = query(collection(db, PAYMENTS_COLLECTION), where('mercadoPagoPaymentId', '==', paymentId));
        const existingPaymentSnapshot = await getDocs(existingPaymentQuery);

        if (!existingPaymentSnapshot.empty) {
            console.log(`[Webhook] Payment ${paymentId} has already been processed. Ignoring duplicate.`);
            return NextResponse.json({ success: true, message: 'Duplicate webhook ignored' }, { status: 200 });
        }
        // --- End Idempotency Check ---

        const memberDocRef = doc(db, MEMBERS_COLLECTION, memberId);
        const memberDoc = await getDoc(memberDocRef);

        if (!memberDoc.exists()) {
            console.error(`[Webhook] Error: Member with ID ${memberId} not found.`);
            return NextResponse.json({ error: 'Member not found' }, { status: 404 });
        }
        const member = memberDoc.data() as AdminMember;

        const planId = paymentResponse.items?.[0]?.id;
        if (!planId) {
            console.error(`[Webhook] Error: Payment ${paymentId} is missing planId in items.`);
            return NextResponse.json({ error: 'Missing planId in items' }, { status: 400 });
        }

        const planDocRef = doc(db, PLANS_COLLECTION, planId);
        const planDoc = await getDoc(planDocRef);
        if (!planDoc.exists()) {
             console.error(`[Webhook] Error: Plan with ID ${planId} not found.`);
             return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
        }
        const plan = planDoc.data() as SubscriptionPlan;

        // --- Calculate Coverage Period ---
        const lastPaymentQuery = query(
            collection(db, PAYMENTS_COLLECTION),
            where('memberId', '==', memberId),
            where('status', '==', 'Pagado'),
            // orderBy('coveredPeriodEnd', 'desc'), // This would require an index
            // limit(1)
        );
        const lastPaymentSnapshot = await getDocs(lastPaymentQuery);
        let lastEndDate = new Date(); // Default to today if no previous payments

        if (!lastPaymentSnapshot.empty) {
             const latestPayment = lastPaymentSnapshot.docs
                .map(d => d.data() as PaymentRecord)
                .sort((a, b) => new Date(b.coveredPeriodEnd).getTime() - new Date(a.coveredPeriodEnd).getTime())[0];
            
            const lastDate = new Date(latestPayment.coveredPeriodEnd + 'T00:00:00');
            if (lastDate > lastEndDate) {
                lastEndDate = lastDate;
            }
        }
        
        const startDate = new Date(lastEndDate.getTime() + (24 * 60 * 60 * 1000)); // Day after last period ends
        let endDate;
        switch(plan.duration) {
            case 'Mensual':
                endDate = addMonths(startDate, 1);
                break;
            case 'Trimestral':
                endDate = addMonths(startDate, 3);
                break;
            case 'Anual':
                endDate = addYears(startDate, 1);
                break;
            default:
                endDate = addMonths(startDate, 1); // Default to 1 month
        }
        // --- End Calculate Coverage Period ---

        const batch = writeBatch(db);

        // 1. Create Payment Record
        const paymentRecord: Omit<PaymentRecord, 'id'> = {
            memberId,
            memberName: member.name,
            paymentDate: format(new Date(paymentResponse.date_approved!), 'yyyy-MM-dd'),
            amount: paymentResponse.transaction_amount!,
            paymentMethod: 'Mercado Pago',
            coveredPeriodStart: format(startDate, 'yyyy-MM-dd'),
            coveredPeriodEnd: format(endDate, 'yyyy-MM-dd'),
            status: 'Pagado',
            notes: `Pago automático via Mercado Pago. ID: ${paymentId}`,
            mercadoPagoPaymentId: paymentId,
        };
        const newPaymentRef = doc(collection(db, PAYMENTS_COLLECTION));
        batch.set(newPaymentRef, paymentRecord);

        // 2. Create Accounting Entry
        const accountingEntry = {
            date: paymentRecord.paymentDate,
            type: 'Ingreso' as TransactionType,
            category: 'Cuota de Membresía' as IncomeCategory,
            description: `Pago cuota de ${member.name} (Mercado Pago)`,
            amount: paymentRecord.amount,
            memberId: memberId,
            memberName: member.name,
            relatedPaymentId: newPaymentRef.id,
            notes: `Registro automático por pago de cuota via MP. ID: ${paymentId}`,
            supplier: null,
            invoiceNumber: `MP-${paymentId}`,
        };
        const newAccountingRef = doc(collection(db, ACCOUNTING_COLLECTION));
        batch.set(newAccountingRef, accountingEntry);
        
        await batch.commit();

        console.log(`[Webhook] Successfully processed payment ${paymentId} for member ${memberId}.`);
        return NextResponse.json({ success: true, message: 'Payment processed successfully' }, { status: 200 });

    } catch (error: any) {
        console.error('[Webhook] Error processing Mercado Pago webhook:', error);
        return NextResponse.json({ error: 'Internal Server Error', details: error.message }, { status: 500 });
    }
}
