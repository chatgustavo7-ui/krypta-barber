import { NextResponse } from "next/server";
import { getAuthorizedPayment, searchAuthorizedPayments, verifyWebhookSignature } from "@/lib/mercadopago";
import { reconcileProviderSubscription } from "@/lib/subscription-reconciler";
import {
  getPixPayment,
  routeCharge,
} from "@/lib/mercadopago-marketplace";
import { settleVerifiedAppointmentPayment } from "@/lib/appointment-payments";

/**
 * Webhook do Mercado Pago.
 *
 * Atende dois assuntos: a assinatura que a Krypta cobra do barbeiro e as
 * cobranças Pix que o barbeiro faz ao cliente dele. Em nenhum dos dois o
 * servidor movimenta valor — só lê o estado e espelha no banco.
 *
 * Notificação sem assinatura válida é descartada: sem isso, quem descobrisse a
 * URL poderia marcar cobrança como paga e furar a agenda de graça.
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const dataId = url.searchParams.get("data.id");

  const valid = verifyWebhookSignature({
    signatureHeader: request.headers.get("x-signature"),
    requestId: request.headers.get("x-request-id"),
    dataId,
  });

  if (!valid) {
    return NextResponse.json({ error: "assinatura inválida" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    type?: string;
    action?: string;
    data?: { id?: string };
  } | null;

  // Never verify one resource and consume another resource from the body.
  if (!dataId || body?.data?.id == null || String(body.data.id) !== dataId || !/^[a-zA-Z0-9_-]{1,128}$/.test(dataId)) return NextResponse.json({ error: "recurso inválido" }, { status: 400 });
  const id = dataId;

  try {
    if (body?.type === "subscription_preapproval") {
      const result = await reconcileProviderSubscription(id);
      return NextResponse.json(result ? { ok: true } : { ignored: true });
    }
    if (body?.type === "subscription_authorized_payment") {
      const invoice = await getAuthorizedPayment(id);
      if (String(invoice.id) !== id) return NextResponse.json({ error: "fatura inválida" }, { status: 400 });
      const result = await reconcileProviderSubscription(invoice.preapproval_id);
      return NextResponse.json(result ? { ok: true } : { ignored: true });
    }
    if (body?.type === "payment") {
      return await handlePayment(id);
    }
    // Responder 200 para o resto evita reenvio infinito.
    return NextResponse.json({ ignored: true });
  } catch {
    return NextResponse.json({ error: "falha ao processar" }, { status: 500 });
  }
}

/**
 * Pix de sinal ou de comanda. A notificação chega sem dizer de qual barbearia
 * é, então o vínculo vem da tabela de roteamento — e só depois disso o contexto
 * daquela loja é aberto.
 */
async function handlePayment(paymentId: string) {
  const route = await routeCharge(paymentId);
  if (!route) {
    // A platform subscription payment has no marketplace charge route. Resolve
    // its provider invoice and verify it instead of silently losing revenue.
    const invoices = await searchAuthorizedPayments({ paymentId });
    const matching = invoices.filter((invoice) => String(invoice.payment?.id) === paymentId);
    const ids = [...new Set(matching.map((invoice) => invoice.preapproval_id))];
    if (ids.length !== 1) return NextResponse.json({ ignored: true });
    const result = await reconcileProviderSubscription(ids[0]);
    return NextResponse.json(result ? { ok: true } : { ignored: true });
  }

  const payment = await getPixPayment(route.tenantId, paymentId);
  if (!payment) return NextResponse.json({ ignored: true });
  if (String(payment.id) !== paymentId) return NextResponse.json({ error: "pagamento inválido" }, { status: 400 });
  if (!await settleVerifiedAppointmentPayment(route.tenantId, route.chargeId, payment)) return NextResponse.json({ error: "vínculo do pagamento inválido" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
