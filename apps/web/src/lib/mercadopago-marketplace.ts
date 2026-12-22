import "server-only";

import { prisma, withTenant } from "@krypta-barber/db";
import { decryptSecret, encryptSecret } from "@/lib/secrets";

/**
 * Mercado Pago no modo marketplace.
 *
 * O barbeiro conecta a conta dele por OAuth e o dinheiro do corte cai lá — quem
 * vende o serviço é ele. A Krypta entra como intermediária e retém uma taxa por
 * transação (`application_fee`). O caminho contrário, dinheiro do cliente final
 * caindo na conta da Krypta para depois ser repassado, exigiria operar como
 * instituição de pagamento; não é esse o negócio.
 *
 * Complementa `mercadopago.ts`, que cuida da assinatura que a Krypta cobra do
 * barbeiro e usa a conta da própria Krypta.
 */

const API = "https://api.mercadopago.com";
const AUTH = "https://auth.mercadopago.com.br";

/** Percentual que a Krypta retém de cada cobrança feita pela plataforma. */
export const PLATFORM_FEE_PERCENT = Number(process.env.PLATFORM_FEE_PERCENT ?? "2");

/** Minutos de validade do Pix do sinal — o horário fica preso enquanto isso. */
export const PIX_EXPIRY_MINUTES = 20;

export function isMarketplaceConfigured() {
  return Boolean(process.env.MERCADOPAGO_CLIENT_ID && process.env.MERCADOPAGO_CLIENT_SECRET);
}

function redirectUri() {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return `${base}/api/pagamentos/mercadopago/retorno`;
}

/**
 * URL para onde o barbeiro é mandado para autorizar a Krypta a cobrar por ele.
 * O `state` volta intacto e é o que amarra a autorização à barbearia certa.
 */
export function authorizeUrl(state: string) {
  const params = new URLSearchParams({
    client_id: process.env.MERCADOPAGO_CLIENT_ID ?? "",
    response_type: "code",
    platform_id: "mp",
    state,
    redirect_uri: redirectUri(),
  });
  return `${AUTH}/authorization?${params}`;
}

type OAuthTokens = {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  user_id?: number | string;
  public_key?: string;
  live_mode?: boolean;
};

async function oauthToken(body: Record<string, string>) {
  const response = await fetch(`${API}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.MERCADOPAGO_CLIENT_ID,
      client_secret: process.env.MERCADOPAGO_CLIENT_SECRET,
      ...body,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Mercado Pago recusou a autorização (${response.status}): ${text.slice(0, 200)}`);
  }
  return (await response.json()) as OAuthTokens;
}

/** Troca o código de autorização pelos tokens e guarda a conta cifrada. */
export async function connectAccount(params: { tenantId: string; code: string }) {
  const tokens = await oauthToken({
    grant_type: "authorization_code",
    code: params.code,
    redirect_uri: redirectUri(),
  });

  const data = {
    providerUserId: String(tokens.user_id ?? ""),
    accessTokenCipher: encryptSecret(tokens.access_token),
    refreshTokenCipher: tokens.refresh_token ? encryptSecret(tokens.refresh_token) : null,
    tokenExpiresAt: tokens.expires_in
      ? new Date(Date.now() + tokens.expires_in * 1000)
      : null,
    publicKey: tokens.public_key ?? null,
    liveMode: tokens.live_mode ?? false,
    revokedAt: null,
  };

  return withTenant(params.tenantId, (tx) =>
    tx.paymentAccount.upsert({
      where: { tenantId: params.tenantId },
      create: { tenantId: params.tenantId, ...data },
      update: data,
    }),
  );
}

/**
 * Token de cobrança da barbearia, renovado quando está perto de vencer.
 * Devolve `null` quando a loja ainda não conectou conta — quem chama decide o
 * que fazer, em vez de estourar no meio de um agendamento.
 */
export async function accessTokenFor(tenantId: string): Promise<string | null> {
  const account = await withTenant(tenantId, (tx) =>
    tx.paymentAccount.findUnique({ where: { tenantId } }),
  );
  if (!account || account.revokedAt) return null;

  const expiring =
    account.tokenExpiresAt && account.tokenExpiresAt.getTime() - Date.now() < 10 * 60 * 1000;

  if (expiring && account.refreshTokenCipher) {
    const tokens = await oauthToken({
      grant_type: "refresh_token",
      refresh_token: decryptSecret(account.refreshTokenCipher),
    });

    await withTenant(tenantId, (tx) =>
      tx.paymentAccount.update({
        where: { tenantId },
        data: {
          accessTokenCipher: encryptSecret(tokens.access_token),
          refreshTokenCipher: tokens.refresh_token
            ? encryptSecret(tokens.refresh_token)
            : account.refreshTokenCipher,
          tokenExpiresAt: tokens.expires_in
            ? new Date(Date.now() + tokens.expires_in * 1000)
            : null,
        },
      }),
    );
    return tokens.access_token;
  }

  return decryptSecret(account.accessTokenCipher);
}

type MpPayment = {
  id: number | string;
  status: string;
  external_reference?: string;
  transaction_amount?: number;
  transaction_amount_refunded?: number;
  currency_id?: string;
  collector_id?: number | string;
  live_mode?: boolean;
  date_approved?: string | null;
  status_detail?: string;
  date_of_expiration?: string;
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string;
      qr_code_base64?: string;
      ticket_url?: string;
    };
  };
};

/**
 * Cria um Pix na conta do barbeiro, retendo a taxa da Krypta.
 *
 * `application_fee` é o mecanismo do Mercado Pago para marketplace: o valor
 * cheio entra na conta do vendedor e a taxa é creditada para a aplicação.
 */
export async function createPixCharge(params: {
  tenantId: string;
  amountCents: number;
  description: string;
  payerEmail?: string;
  payerName?: string;
  externalReference: string;
}) {
  const token = await accessTokenFor(params.tenantId);
  if (!token) throw new Error("Esta barbearia ainda não conectou uma conta de recebimento.");

  const feeCents = Math.round((params.amountCents * PLATFORM_FEE_PERCENT) / 100);
  const expires = new Date(Date.now() + PIX_EXPIRY_MINUTES * 60 * 1000);

  const response = await fetch(`${API}/v1/payments`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      // Impede cobrança duplicada se a requisição for repetida.
      "X-Idempotency-Key": params.externalReference,
    },
    body: JSON.stringify({
      transaction_amount: params.amountCents / 100,
      description: params.description,
      payment_method_id: "pix",
      external_reference: params.externalReference,
      application_fee: feeCents / 100,
      date_of_expiration: expires.toISOString(),
      notification_url: `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/mercadopago`,
      payer: {
        email: params.payerEmail || "cliente@krypta.online",
        first_name: params.payerName?.split(" ")[0],
      },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Mercado Pago recusou a cobrança (${response.status}): ${text.slice(0, 200)}`);
  }

  const payment = (await response.json()) as MpPayment;
  const data = payment.point_of_interaction?.transaction_data;

  return {
    providerId: String(payment.id),
    payment,
    status: payment.status,
    feeCents,
    pixCode: data?.qr_code ?? null,
    pixQrBase64: data?.qr_code_base64 ?? null,
    ticketUrl: data?.ticket_url ?? null,
    expiresAt: payment.date_of_expiration ? new Date(payment.date_of_expiration) : expires,
  };
}

/** Consulta um pagamento na conta do barbeiro. */
export async function getPixPayment(tenantId: string, providerId: string) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(providerId)) return null;
  const token = await accessTokenFor(tenantId);
  if (!token) return null;

  const response = await fetch(`${API}/v1/payments/${encodeURIComponent(providerId)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) return null;
  return (await response.json()) as MpPayment;
}

export function mapChargeStatus(status: string) {
  switch (status) {
    case "approved":
      return "PAID" as const;
    case "cancelled":
      return "CANCELLED" as const;
    case "refunded":
    case "charged_back":
      return "REFUNDED" as const;
    default:
      return "PENDING" as const;
  }
}

/**
 * Descobre a barbearia dona de um pagamento a partir do id do provedor.
 *
 * O webhook do Mercado Pago chega só com o id do pagamento, sem dizer de qual
 * loja é — e `charges` tem isolamento por barbearia, então uma consulta sem
 * contexto não enxergaria nada. `ChargeRoute` existe só para esse salto: é
 * tabela de plataforma, guarda apenas o vínculo pagamento → loja, e nunca dado
 * de cliente.
 */
export async function routeCharge(providerId: string) {
  return prisma.chargeRoute.findUnique({ where: { providerId } });
}
