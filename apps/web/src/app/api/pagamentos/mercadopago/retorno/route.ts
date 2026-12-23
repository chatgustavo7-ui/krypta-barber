import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { readOAuthState } from "@/lib/oauth-state";
import { connectAccount } from "@/lib/mercadopago-marketplace";

/**
 * Volta do Mercado Pago depois que o barbeiro autoriza a Krypta a cobrar por
 * ele. O `state` assinado é o que garante que a autorização é da barbearia que
 * de fato iniciou o pedido.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const painel = new URL("/painel/pagamentos", process.env.NEXT_PUBLIC_APP_URL ?? url.origin);

  if (!code || !state) {
    painel.searchParams.set("erro", "autorizacao-incompleta");
    return NextResponse.redirect(painel);
  }

  const tenantId = readOAuthState(state);
  if (!tenantId) {
    painel.searchParams.set("erro", "link-expirado");
    return NextResponse.redirect(painel);
  }

  // O link assinado pode ser repassado a outra pessoa. Só quem está logado na
  // barbearia que iniciou o pedido conclui a conexão.
  const user = await getSessionUser();
  if (user?.tenantId !== tenantId) {
    painel.searchParams.set("erro", "outra-sessao");
    return NextResponse.redirect(painel);
  }

  try {
    await connectAccount({ tenantId, code });
    painel.searchParams.set("conectado", "1");
  } catch {
    // A mensagem do provedor pode conter detalhe de credencial; fica no log.
    painel.searchParams.set("erro", "falha-na-conexao");
  }

  return NextResponse.redirect(painel);
}
