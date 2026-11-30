import type { Metadata } from "next";
import { TRIAL_DAYS } from "@/lib/plans";
import { PLATFORM_FEE_PERCENT } from "@/lib/mercadopago-marketplace";
import { SUPPLIER } from "@/lib/supplier";

export const metadata: Metadata = {
  title: "Termos de uso",
  description:
    "As regras do Krypta Barber: assinatura, cobranças por Pix, cancelamento e responsabilidades.",
};

export default function TermsPage() {
  return (
    <article className="space-y-8">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          Termos de uso
        </h1>
        <p className="mt-3 font-mono text-xs text-white/40">
          Atualizado em 7 de outubro de 2026
        </p>
        <p className="mt-5 leading-relaxed text-white/70">
          O combinado entre a sua barbearia e a Krypta, escrito para ser lido.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">O que você contrata</h2>
        <p className="leading-relaxed text-white/70">
          O plano Essencial custa R$ 49 por mês para um profissional: agenda, cadastro
          de clientes, página pública de agendamento, relatórios e cobrança por Pix do serviço, quando a conta do barbeiro estiver conectada. O
          acesso é pela internet, sem instalação obrigatória.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Teste e cancelamento</h2>
        <p className="leading-relaxed text-white/70">
          São {TRIAL_DAYS} dias de teste sem cartão. O checkout da mensalidade fica disponível somente depois do teste; os meios de pagamento são os disponibilizados pelo Mercado Pago. Criar a conta ou autorizar uma assinatura não comprova pagamento. Não há fidelidade nem multa: o responsável cancela no painel de assinatura
          quando quiser e o acesso continua até o fim do período já pago. Um pagamento devolvido ou contestado pode interromper o período correspondente. Após o teste, sem pagamento confirmado, o painel de assinatura e a exportação continuam acessíveis, mas a agenda operacional fica indisponível.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">
          O dinheiro dos seus clientes é seu
        </h2>
        <p className="leading-relaxed text-white/70">
          Quando você conecta sua conta do Mercado Pago, os pagamentos dos seus clientes
          caem <strong>nela</strong>, não em conta da Krypta. Em nenhum momento a Krypta
          segura, guarda ou repassa dinheiro seu — quem processa é o Mercado Pago, e a
          relação de recebimento é entre você e ele.
        </p>
        <p className="leading-relaxed text-white/70">
          Por intermediar a cobrança, a Krypta retém {PLATFORM_FEE_PERCENT}% de cada
          transação feita pelo sistema, além das tarifas do próprio Mercado Pago.
          Pagamento em dinheiro na barbearia não tem taxa da Krypta.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">
          Devolução de sinal é decisão sua
        </h2>
        <p className="leading-relaxed text-white/70">
          A política de sinal é da sua barbearia: você define quanto cobrar e o que fazer
          quando o cliente desmarca. Deixe isso claro para ele. Qualquer devolução é feita
          por você, pela sua conta do Mercado Pago — a Krypta não decide nem executa
          estorno no seu lugar.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">O que se espera de você</h2>
        <ul className="space-y-2 leading-relaxed text-white/70">
          <li>Usar o sistema para a sua atividade, sem repassar seu acesso a terceiros.</li>
          <li>
            Só cadastrar dados de clientes que você tem o direito de tratar, e avisá-los
            quando for mandar mensagem.
          </li>
          <li>Manter seus dados de acesso em segurança.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">O que se espera da Krypta</h2>
        <ul className="space-y-2 leading-relaxed text-white/70">
          <li>Manter o sistema no ar e corrigir falhas com prioridade.</li>
          <li>Avisar antes de mudanças relevantes de preço ou de funcionamento.</li>
          <li>Manter seus dados isolados dos de qualquer outra barbearia.</li>
          <li>Permitir ao responsável exportar sua base em JSON e seus clientes em CSV, inclusive por até 60 dias após o fim do acesso. Depois desse prazo, consulte o suporte.</li>
        </ul>
        <p className="leading-relaxed text-white/70">
          Nenhum sistema fica no ar cem por cento do tempo. Havendo interrupção, o
          compromisso é restabelecer o mais rápido possível e ser honesto sobre o que
          aconteceu.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">Falar com a gente</h2>
        <p className="leading-relaxed text-white/70">
          {SUPPLIER.legalName ? `Responsável pelo fornecimento: ${SUPPLIER.legalName}. ` : "KRYPTA — atendimento em Cascavel/PR. A identificação do responsável será confirmada antes da contratação. "}
          {SUPPLIER.registration && `Identificação cadastral: ${SUPPLIER.registration}. `}
          {SUPPLIER.address && `Endereço: ${SUPPLIER.address}. `}
          O atendimento humano ocorre em dias úteis; o recebimento de um pedido não comprova sua resolução. Para cobrança, cancelamento ou dados, escreva para{" "}
          <a href="mailto:contato@krypta.online" className="text-[#00E5FF] hover:underline">
            contato@krypta.online
          </a>
        </p>
      </section>
    </article>
  );
}
