<img src=".github/assets/capa.png" alt="Krypta Barber: Agenda, clientes e Pix para barbearias." width="100%">

# Krypta Barber

**SaaS multi-tenant de gestão para barbearias** — agenda, ficha de clientes, agendamento online com sinal por Pix, relatórios de faturamento e pagamento em modelo marketplace via Mercado Pago. Instalável como app (PWA) no iPhone, Android e desktop, sem loja de aplicativos.

> 🇬🇧 *Multi-tenant SaaS for barbershops: scheduling, CRM, online booking with Pix deposit, revenue reports and marketplace-style payments (Mercado Pago). Installable PWA. Tenant isolation enforced by PostgreSQL Row-Level Security, not just application filters.*

Em produção em [barber.krypta.online](https://barber.krypta.online). Este repositório é uma **cópia pública para portfólio**, sem credenciais nem dados reais (histórico recomeçado do zero). Construído por [Gustavo Vitória de Camargo](https://github.com/chatgustavo7-ui) — [KRYPTA](https://krypta.online).

![Next.js](https://img.shields.io/badge/Next.js_16-000?logo=nextdotjs) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL_RLS-4169E1?logo=postgresql&logoColor=white) ![Prisma](https://img.shields.io/badge/Prisma-2D3748?logo=prisma) ![Mercado Pago](https://img.shields.io/badge/Mercado_Pago-00B1EA)

## Decisões técnicas que valem a leitura

| Problema | Decisão |
|---|---|
| Uma barbearia nunca pode ver dado de outra | Banco único com `tenantId` em toda tabela **e** Row-Level Security. A consulta que esquecer o filtro devolve zero linhas, não dado alheio. |
| RLS "passa" mas não protege | A aplicação conecta como `krypta_app`, papel sem superusuário (superusuário ignora RLS em silêncio). Migrations usam outra conexão (owner). `npm run db:verify` prova o isolamento. |
| Dinheiro do barbeiro não pode passar pela plataforma | Marketplace: o barbeiro conecta a conta dele por OAuth do Mercado Pago e o valor do corte cai direto lá; a plataforma retém só a taxa (`PLATFORM_FEE_PERCENT`). |
| Tokens de pagamento no banco | Cifrados em repouso (`PAYMENTS_ENCRYPTION_KEY`); o servidor guarda só identificadores, nunca dado de cartão. |
| Agendamento sem conflito | Cálculo de disponibilidade por horário de funcionamento, duração do serviço e profissional (`apps/web/src/lib/availability.ts`). |
| Confiar que funciona | Teste e2e em navegador real (agendamento online → agenda do barbeiro), teste de PWA/offline e teste de pagamentos. |

Onde olhar primeiro:
- `packages/db/src/index.ts` — `withTenant()`, a transação que fixa o tenant.
- `packages/db/prisma/migrations/*_tenant_rls/` — as políticas de RLS.
- `packages/db/scripts/verify-rls.ts` — prova de isolamento entre barbearias.
- `apps/web/src/lib/mercadopago-marketplace.ts` — OAuth, cobrança e split.

## Como rodar

Precisa de Node 20+. Não precisa de Docker nem de Postgres instalado — o banco de
desenvolvimento roda a partir de binários dentro de `node_modules`.

```bash
npm install
cp .env.example .env          # ajuste se quiser; os padrões servem para desenvolvimento

npm run db:dev                # deixe rodando: sobe o Postgres local na porta 55432
npm run db:deploy             # aplica as migrations
npm run db:seed               # duas barbearias de exemplo
npm run dev                   # http://localhost:3000
```

Contas do seed (senha `barbeiro123`):

| Quem | E-mail | Onde entra |
| --- | --- | --- |
| Dono da Barbearia Vértice | `marcos@vertice.com.br` | `/painel` |
| Dono da Corte Real | `tiago@cortereal.com.br` | `/painel` |
| Krypta (super-admin) | `admin@krypta.online` | `/krypta-admin` |

Página pública de agendamento: `/b/barbearia-vertice`.

## Verificação

```bash
npm run typecheck
npm run lint
npm run db:verify     # prova que uma barbearia não enxerga dados de outra
npm run test:e2e      # navegador de verdade: agendamento online → agenda do barbeiro

npm run build && (cd apps/web && PORT=3001 npx next start)
npm run test:pwa      # service worker, manifesto e tela offline
```

`test:pwa` precisa do build de produção: em desenvolvimento o service worker não
é registrado de propósito, para não atrapalhar o hot reload.

## Estrutura

```
apps/web/        Next.js (App Router): site de vendas, painel, agendamento público, PWA
packages/db/     Schema Prisma, migrations, seed e o Postgres de desenvolvimento
```

## Isolamento entre barbearias

Toda leitura e escrita de dado de barbearia passa por `withTenant()`, que abre uma transação com `app.current_tenant_id`. Ficam fora do RLS, por serem da camada de plataforma: `tenants`, `users`, `sessions` e `subscriptions`.

## Pagamento

A assinatura que a plataforma cobra do barbeiro e o recebimento online do cliente final usam o Mercado Pago (Pix ou cartão). Sem `MERCADOPAGO_ACCESS_TOKEN`, o painel mostra o estado da assinatura e avisa que o checkout não está ativo, em vez de quebrar. Guia de integração em [`docs/mercado-pago.md`](docs/mercado-pago.md).

## Colocando no ar

Defina fora do repositório: `SESSION_SECRET`, `DATABASE_URL`, `DATABASE_MIGRATE_URL`, `PAYMENTS_ENCRYPTION_KEY` e as chaves do Mercado Pago; crie o papel `krypta_app` com senha própria (a migration cria o papel sem login); aponte o webhook do Mercado Pago para `/api/webhooks/mercadopago`.

## Licença

Código publicado para avaliação e estudo. Todos os direitos reservados; para uso comercial, fale com [contato@krypta.online](mailto:contato@krypta.online).
