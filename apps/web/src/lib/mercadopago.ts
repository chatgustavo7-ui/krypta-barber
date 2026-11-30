import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const API = "https://api.mercadopago.com";
const ACCOUNT_API = "https://api.mercadolibre.com";
export function isConfigured() { return Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN); }

export type Preapproval = {
  id: string;
  status: string;
  init_point?: string;
  external_reference?: string;
  collector_id?: number | string;
  last_modified?: string;
  auto_recurring?: { frequency?: number; frequency_type?: string; transaction_amount?: number; currency_id?: string };
};
export type AuthorizedPayment = {
  id: number | string;
  preapproval_id: string;
  currency_id?: string;
  transaction_amount?: number | string;
  debit_date?: string;
  payment?: { id?: number | string; status?: string };
};
export type SubscriptionPayment = {
  id: number | string;
  status: string;
  currency_id?: string;
  transaction_amount?: number;
  transaction_amount_refunded?: number;
  collector_id?: number | string;
  date_approved?: string | null;
  live_mode?: boolean;
};

function resourceId(value: string) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(value)) throw new Error("Identificador do provedor inválido.");
  return encodeURIComponent(value);
}
async function request<T>(path: string, init?: RequestInit, origin = API): Promise<T> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) throw new Error("Integração de pagamentos indisponível.");
  const response = await fetch(`${origin}${path}`, {
    ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init?.headers },
    cache: "no-store", signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`Consulta ao provedor indisponível (${response.status}).`);
  return response.json() as Promise<T>;
}

export async function createSubscriptionCheckout(params: {
  tenantId: string; attemptId: string; planName: string; priceCents: number; payerEmail: string; backUrl: string;
}) {
  return request<Preapproval>("/preapproval", {
    method: "POST", body: JSON.stringify({
      reason: `Krypta Barber — plano ${params.planName}`, external_reference: `${params.tenantId}:${params.attemptId}`,
      payer_email: params.payerEmail, back_url: params.backUrl, status: "pending",
      auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: params.priceCents / 100, currency_id: "BRL" },
    }),
  });
}
export async function getPreapproval(id: string) { return request<Preapproval>(`/preapproval/${resourceId(id)}`); }
export async function cancelPreapproval(id: string) {
  return request<Preapproval>(`/preapproval/${resourceId(id)}`, { method: "PUT", body: JSON.stringify({ status: "cancelled" }) });
}
export async function getAuthorizedPayment(id: string) { return request<AuthorizedPayment>(`/authorized_payments/${resourceId(id)}`); }
export async function getSubscriptionPayment(id: string) { return request<SubscriptionPayment>(`/v1/payments/${resourceId(id)}`); }
export async function getPlatformAccount() {
  // The provider's credential guide documents users/me on Mercado Libre's
  // account API; subscription/payment resources use Mercado Pago's API.
  const account = await request<{ id: number | string }>("/users/me", undefined, ACCOUNT_API);
  if (!/^\d+$/.test(String(account.id))) throw new Error("Recebedor da plataforma não verificado.");
  return account;
}

export async function searchAuthorizedPayments(filter: { preapprovalId?: string; paymentId?: string }): Promise<AuthorizedPayment[]> {
  if (!filter.preapprovalId && !filter.paymentId) throw new Error("Filtro de fatura obrigatório.");
  const results: AuthorizedPayment[] = [];
  for (let offset = 0; offset < 500; offset += 100) {
    const query = new URLSearchParams({ limit: "100", offset: String(offset) });
    if (filter.preapprovalId) query.set("preapproval_id", filter.preapprovalId);
    if (filter.paymentId) query.set("payment_id", filter.paymentId);
    const page = await request<{ results: AuthorizedPayment[]; paging: { total: number } }>(`/authorized_payments/search?${query}`);
    if (!Array.isArray(page.results) || !Number.isSafeInteger(page.paging?.total)) throw new Error("Resposta de faturas inválida.");
    results.push(...page.results);
    if (offset + page.results.length >= page.paging.total) return results;
    if (!page.results.length) throw new Error("Consulta de faturas incompleta.");
  }
  throw new Error("Conciliação precisa de revisão: limite de faturas atingido.");
}

export function verifyWebhookSignature(params: { signatureHeader: string | null; requestId: string | null; dataId: string | null }) {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret || !params.signatureHeader || !params.requestId || !params.dataId) return false;
  const parts = Object.fromEntries(params.signatureHeader.split(",").map((part) => part.trim().split("=")));
  if (!/^\d+$/.test(parts.ts ?? "") || !/^[a-fA-F0-9]{64}$/.test(parts.v1 ?? "")) return false;
  const manifest = `id:${params.dataId.toLowerCase()};request-id:${params.requestId};ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest();
  const actual = Buffer.from(parts.v1, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Permission to charge is not proof of payment. */
export function mapStatus(status: string) {
  if (status === "cancelled" || status === "canceled") return "CANCELLED" as const;
  return "PAST_DUE" as const;
}
