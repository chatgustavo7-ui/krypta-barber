# Ligar o Mercado Pago

Esta é uma referência de configuração. O aceite atual de assinatura, migração,
conciliação, identificação do fornecedor e operação está em
[billing-release.md](billing-release.md); a presença do código não comprova conta
habilitada ou pagamento recebido. São duas integrações diferentes:

| O quê | Conta usada | Quem recebe |
| --- | --- | --- |
| Assinatura do Krypta Barber | Conta da **Krypta** | Gustavo |
| Sinal e Pix do cliente da barbearia | Conta **do barbeiro**, conectada por OAuth | O barbeiro (Krypta retém taxa) |

O serviço da barbearia é cobrado na conta conectada do barbeiro, com a taxa da
aplicação separada pelo provedor. Esse recebimento não é mensalidade da KRYPTA.

## 1. Criar a conta e a aplicação

1. Crie (ou use) uma conta Mercado Pago **da Krypta**, CNPJ de preferência.
2. Vá em <https://www.mercadopago.com.br/developers/panel/app> e clique em
   **Criar aplicação**.
3. Nome: `Krypta Barber`. Modelo de integração: **Pagamentos online** +
   **Marketplace** (é o marketplace que libera o `application_fee`).
4. Anote da aplicação criada:
   - **Client ID** e **Client Secret** (aba Credenciais de produção)
   - **Access Token** e **Public Key** (mesma aba)

## 2. Configurar o retorno do OAuth

Ainda no painel da aplicação, em **Redirect URI**, cadastre exatamente:

```
https://barber.krypta.online/api/pagamentos/mercadopago/retorno
```

Sem isso o barbeiro consegue autorizar mas não volta para o sistema.

## 3. Configurar o webhook

Em **Webhooks / Notificações**, cadastre:

```
https://barber.krypta.online/api/webhooks/mercadopago
```

Eventos: **Pagamentos** e **Assinaturas**. O Mercado Pago mostra uma
**chave secreta** ali — é ela que valida a assinatura das notificações. Sem essa
chave o sistema recusa toda notificação, de propósito: quem descobrisse a URL
poderia marcar cobrança como paga e furar agenda de graça.

## 4. Colocar no servidor

As variáveis já existem em `/etc/krypta-barber/app.env`, vazias. Preencher:

```bash
ssh root@<SERVIDOR>
nano /etc/krypta-barber/app.env
```

```ini
# Assinatura que a Krypta cobra do barbeiro
MERCADOPAGO_ACCESS_TOKEN="APP_USR-..."
MERCADOPAGO_WEBHOOK_SECRET="..."
NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY="APP_USR-..."

# Marketplace: barbeiro conecta a conta dele
MERCADOPAGO_CLIENT_ID="..."
MERCADOPAGO_CLIENT_SECRET="..."

# Taxa da Krypta por transação, em porcentagem
PLATFORM_FEE_PERCENT="2"
```

Depois de preencher, basta reiniciar — todas as variáveis que o fluxo usa hoje são lidas
no servidor:

```bash
systemctl restart krypta-barber
```

> **Sobre a chave pública:** nenhum código do produto lê
> `NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY` hoje — conferido em 14/09/2026, a variável só
> aparece neste documento. O Pix é criado inteiro no servidor e o cliente recebe o QR
> pronto, então o navegador não precisa da chave. Ela fica preenchida para quando existir
> pagamento com cartão tokenizado no navegador (Checkout Bricks); só aí um build novo
> passa a ser necessário, porque o Next injeta `NEXT_PUBLIC_*` no bundle em tempo de
> build. Até lá, `systemctl restart` resolve.

**Não commite nenhum desses valores.** O arquivo fica fora do repositório de
propósito.

## 5. Conferir

1. Entre no painel de uma barbearia → **Recebimentos**. O aviso de "não ativado"
   deve sumir e o botão **Conectar Mercado Pago** ficar clicável.
2. Conecte uma conta de teste, ligue o sinal e faça um agendamento pela página
   pública: o QR do Pix deve aparecer.
3. Pague com uma conta de teste do Mercado Pago; a tela confirma sozinha e o
   agendamento vira **confirmado**.

Enquanto as credenciais forem de teste, `liveMode` fica falso e o painel avisa
que os Pix não movimentam dinheiro de verdade.

## Onde isso vive no código

| Arquivo | Papel |
| --- | --- |
| `apps/web/src/lib/mercadopago.ts` | Assinatura da Krypta |
| `apps/web/src/lib/mercadopago-marketplace.ts` | OAuth do barbeiro, Pix com taxa |
| `apps/web/src/lib/secrets.ts` | Cifra o token do barbeiro no banco |
| `apps/web/src/app/actions/payments.ts` | Conectar conta, cobrar, conciliar |
| `apps/web/src/app/api/webhooks/mercadopago/route.ts` | Confirmação assíncrona |
