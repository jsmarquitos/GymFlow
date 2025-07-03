
import mercadopago from 'mercadopago';

const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;

if (!accessToken) {
    console.warn("*************************************************************************************");
    console.warn("* ADVERTENCIA: La variable de entorno MERCADOPAGO_ACCESS_TOKEN no está configurada. *");
    console.warn("* Las funciones de pago no funcionarán.                                             *");
    console.warn("*************************************************************************************");
}

export const mercadopagoClient = new mercadopago.MercadoPagoConfig({
    accessToken: accessToken || 'TEST-DUMMY-TOKEN-AVOIDS-CRASH',
});

export const preference = new mercadopago.Preference(mercadopagoClient);
export const payment = new mercadopago.Payment(mercadopagoClient);
