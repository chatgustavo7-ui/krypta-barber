import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  Check,
  Clock,
  MessageCircle,
  Smartphone,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";
import { formatMoney } from "@/lib/format";

const problems = [
  {
    icon: Clock,
    title: "Parou o corte para responder mensagem",
    body: "Cada “tem horário hoje?” interrompe o serviço. Com o link de agendamento, o cliente marca sozinho enquanto a máquina continua ligada.",
  },
  {
    icon: Users,
    title: "O cliente sumiu e você nem viu",
    body: "Quem cortava a cada quinze dias parou de aparecer e ninguém notou. O sistema mostra quem está atrasado enquanto ainda dá para chamar de volta.",
  },
  {
    icon: BarChart3,
    title: "O caderno não responde quanto entrou",
    body: "Anotação vira pilha, não vira decisão. Aqui você vê faturamento, ticket médio e o horário que mais rende — sem fechar nada na mão.",
  },
];

const features = [
  {
    icon: CalendarCheck,
    title: "Agenda que não deixa furo",
    body: "Cada profissional com a própria agenda, almoço, folga e bloqueio. O sistema não deixa marcar dois clientes na mesma cadeira no mesmo minuto.",
  },
  {
    icon: Wallet,
    title: "Sinal por Pix, dinheiro na sua conta",
    body: "Quem marca pela internet paga uma parte antes. Quem pagou, aparece. O Pix cai direto na sua conta do Mercado Pago — a Krypta não segura seu dinheiro em momento nenhum.",
    destaque: true,
  },
  {
    icon: Smartphone,
    title: "Link próprio para a bio do Instagram",
    body: "Sua barbearia ganha uma página com seus serviços, seus preços e seus horários livres. O cliente marca em menos de um minuto, de madrugada se quiser.",
  },
  {
    icon: Users,
    title: "A ficha do cliente antes dele sentar",
    body: "O que ele cortou da última vez, quanto já gastou, de quantos em quantos dias volta e o que ele gosta. Atendimento que parece memória, mas é registro.",
  },
  {
    icon: BarChart3,
    title: "Números que viram decisão",
    body: "Faturamento por período, ticket médio, taxa de falta, horário de pico e desempenho por profissional. É com isso que se decide preço e horário de abrir.",
  },
  {
    icon: MessageCircle,
    title: "WhatsApp a um toque",
    body: "Lembrete e confirmação com a mensagem já escrita, do seu número. O envio automático entra em seguida.",
    emBreve: true,
  },
];

const steps = [
  {
    numero: "01",
    title: "Cadastre a barbearia",
    body: "Serviços, preços, horário de funcionamento e quem atende. Cinco minutos, do celular mesmo.",
  },
  {
    numero: "02",
    title: "Compartilhe seu link",
    body: "Na bio do Instagram e no grupo dos clientes. A partir daí eles marcam sozinhos, a qualquer hora.",
  },
  {
    numero: "03",
    title: "Deixe o histórico trabalhar",
    body: "A agenda enche, a ficha de cada cliente se forma sozinha e os relatórios mostram onde está o dinheiro.",
  },
];

const perguntas = [
  {
    q: "Preciso entender de tecnologia?",
    a: "Não. Se você usa WhatsApp, usa o Krypta Barber. O cadastro inicial leva cinco minutos e o dia a dia é abrir a agenda e ver quem vem.",
  },
  {
    q: "Preciso instalar alguma coisa?",
    a: "Não. Funciona no navegador do celular e do computador. Se quiser o ícone na tela inicial, dá para instalar pelo próprio navegador — sem passar por loja de aplicativo e sem ocupar espaço.",
  },
  {
    q: "O dinheiro do Pix passa pela Krypta?",
    a: "Não. Você conecta a sua conta do Mercado Pago e o valor cai direto nela. A Krypta é só a intermediária da cobrança e retém uma taxa por transação. Quando o cliente paga em dinheiro na cadeira, não há taxa nenhuma.",
  },
  {
    q: "E os dados dos meus clientes?",
    a: "São seus. Cada barbearia fica isolada no banco de dados por uma trava do próprio Postgres, não só pelo código do sistema — nenhuma outra barbearia alcança sua base, e a Krypta não vende nem cede esses dados.",
  },
  {
    q: "Tem fidelidade ou multa?",
    a: `Não. São ${TRIAL_DAYS} dias grátis sem cartão e, depois, mensalidade que você cancela quando quiser.`,
  },
  {
    q: "Funciona para mais de um profissional?",
    a: "Sim. Cada um com a própria agenda, os próprios serviços e a própria comissão. O relatório mostra quanto cada cadeira rendeu.",
  },
];

/** Rótulo de abertura de seção: mono, caixa alta, ciano. É a assinatura da marca. */
function Kicker({ children }: { children: string }) {
  return (
    <span className="text-kr-accent block font-mono text-xs tracking-[0.2em] uppercase">
      {children}
    </span>
  );
}

/** Pílula de estado: mesma peça que o krypta.online usa para mostrar operação viva. */
function Pill({ children }: { children: string }) {
  return (
    <span className="border-kr-rule text-kr-muted inline-flex items-center gap-2 rounded-full border bg-[rgb(4_14_25/0.76)] px-3.5 py-1.5 font-mono text-xs tracking-[0.05em]">
      <span className="bg-kr-ok size-[7px] shrink-0 rounded-full shadow-[0_0_8px_#2fd98b]" />
      {children}
    </span>
  );
}

// Raio de 8px e o movimento mínimo do sistema: sobe 1px e a borda vira ciano.
// Nada de sombra — profundidade aqui é cor e linha.
const CTA_PRIMARIO =
  "bg-kr-accent text-kr-bg rounded-[8px] font-mono font-semibold transition hover:-translate-y-px hover:bg-kr-accent";
const CTA_SECUNDARIO =
  "border-kr-line text-kr-strong rounded-[8px] border bg-transparent font-mono transition hover:-translate-y-px hover:border-kr-accent hover:bg-transparent hover:text-kr-strong";

export default function LandingPage() {
  return (
    <div className="bg-kr-bg text-kr-text flex min-h-full flex-col">
      <header className="border-kr-rule sticky top-0 z-50 border-b bg-[rgb(7_26_45/0.84)] backdrop-blur-[10px]">
        <div className="mx-auto flex h-15 max-w-[1080px] items-center justify-between px-6">
          <Logo />
          <nav className="text-kr-muted hidden items-center gap-[22px] font-mono text-[0.86rem] tracking-[0.04em] md:flex">
            <a href="#recursos" className="hover:text-kr-accent transition">
              Recursos
            </a>
            <a href="#como-funciona" className="hover:text-kr-accent transition">
              Como funciona
            </a>
            <a href="#planos" className="hover:text-kr-accent transition">
              Planos
            </a>
            <a href="#perguntas" className="hover:text-kr-accent transition">
              Dúvidas
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Button
              render={<Link href="/entrar" />}
              nativeButton={false}
              variant="ghost"
              className="text-kr-muted hover:text-kr-accent hidden font-mono hover:bg-transparent sm:inline-flex"
            >
              Entrar
            </Button>
            <Button
              render={<Link href="/criar-conta" />}
              nativeButton={false}
              className={`${CTA_PRIMARIO} rounded-[6px] px-3.5 py-1.5`}
            >
              Testar grátis
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* ---------------------------------------------------------- hero */}
        <section
          className="relative overflow-hidden"
          style={{
            background:
              "radial-gradient(52rem 30rem at 82% -8%, rgb(0 229 255 / 0.13), transparent 60%), radial-gradient(40rem 26rem at 8% 16%, rgb(18 48 74 / 0.65), transparent 65%)",
          }}
        >
          <div className="relative mx-auto max-w-[1080px] px-6 pt-24 pb-26 md:pt-28">
            <div className="max-w-3xl">
              <Kicker>Agenda e recebimento</Kicker>
              <h1 className="font-display text-kr-strong mt-[18px] max-w-[16ch] text-4xl leading-[1.12] font-bold tracking-tight text-balance md:text-[3.6rem]">
                Sua agenda cheia sem largar a máquina para responder mensagem.
              </h1>
              <p className="text-kr-muted mt-[22px] max-w-[56ch] text-[1.06rem] leading-[1.65]">
                O Krypta Barber cuida da agenda, da ficha dos clientes e dos números da
                sua barbearia. Você corta; o sistema marca, cobra o sinal por Pix e
                mostra quanto entrou no fim do dia.
              </p>
              <div className="mt-[34px] flex flex-col gap-3.5 sm:flex-row">
                <Button
                  render={<Link href="/criar-conta" />}
                  nativeButton={false}
                  size="lg"
                  className={`h-12 px-7 ${CTA_PRIMARIO}`}
                >
                  Começar {TRIAL_DAYS} dias grátis
                  <ArrowRight className="ml-1 size-4" />
                </Button>
                <Button
                  render={<Link href="/b/barbearia-vertice" />}
                  nativeButton={false}
                  size="lg"
                  className={`h-12 px-7 ${CTA_SECUNDARIO}`}
                >
                  Ver uma agenda de exemplo
                </Button>
              </div>
              <div className="mt-11 flex flex-wrap gap-2.5">
                <Pill>{`${TRIAL_DAYS} dias grátis — sem cartão`}</Pill>
                <Pill>sem fidelidade</Pill>
                <Pill>sua base isolada no banco</Pill>
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------ problema */}
        <section className="border-kr-rule bg-kr-alt border-y">
          <div className="mx-auto max-w-[1080px] px-6 py-22">
            <Kicker>Rotina</Kicker>
            <h2 className="font-display text-kr-strong mt-3.5 max-w-[26ch] text-[1.6rem] leading-[1.2] font-bold tracking-tight text-balance md:text-[2.3rem]">
              O que a barbearia perde sem perceber.
            </h2>
            <div className="mt-11 grid gap-[18px] md:grid-cols-3">
              {problems.map((p) => (
                <div
                  key={p.title}
                  className="border-kr-rule bg-kr-surface rounded-[12px] border p-[26px]"
                >
                  <p.icon className="text-kr-accent size-6" strokeWidth={1.75} />
                  <h3 className="font-display text-kr-strong mt-4 text-[1.06rem] font-bold">
                    {p.title}
                  </h3>
                  <p className="text-kr-muted mt-2.5 text-[0.93rem] leading-[1.65]">
                    {p.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------- diferencial */}
        <section className="mx-auto max-w-[1080px] px-6 py-22">
          <div className="grid items-center gap-12 md:grid-cols-2">
            <div>
              <Kicker>Sinal</Kicker>
              <h2 className="font-display text-kr-strong mt-3.5 max-w-[26ch] text-[1.6rem] leading-[1.2] font-bold tracking-tight text-balance md:text-[2.3rem]">
                Quem paga o sinal, aparece.
              </h2>
              <p className="text-kr-muted mt-3.5 max-w-[62ch] leading-[1.65]">
                Marcar de graça é fácil demais — por isso o cliente esquece. Você escolhe
                uma parte do valor, o cliente paga por Pix na hora de marcar e o horário
                só fica preso depois que o dinheiro cai.
              </p>
              <p className="text-kr-muted mt-4 max-w-[62ch] leading-[1.65]">
                Não pagou dentro do prazo? O horário volta sozinho para a agenda e outra
                pessoa pode pegar. Nada de cadeira vazia esperando quem não vem.
              </p>
              <ul className="mt-7 space-y-3">
                {[
                  "O dinheiro cai direto na sua conta do Mercado Pago",
                  "Você define quanto cobrar de sinal, de 10% a 100%",
                  "Também dá para cobrar por Pix na hora de fechar a comanda",
                  "Cliente que paga em dinheiro continua sem taxa nenhuma",
                ].map((item) => (
                  <li key={item} className="text-kr-text flex gap-3 leading-[1.65]">
                    <Check
                      className="text-kr-ok mt-1 size-4 shrink-0"
                      strokeWidth={2.5}
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-kr-rule bg-kr-surface rounded-[12px] border p-[26px]">
              <div className="border-kr-rule flex items-baseline justify-between border-b pb-5">
                <span className="text-kr-muted font-mono text-[0.82rem]">
                  Corte + Barba
                </span>
                <span className="text-kr-text font-mono text-lg tabular-nums">
                  R$ 70,00
                </span>
              </div>
              <div className="flex items-baseline justify-between py-5">
                <span className="text-kr-muted font-mono text-[0.82rem]">
                  Sinal no agendamento (50%)
                </span>
                <span className="text-kr-accent font-mono text-2xl font-medium tabular-nums">
                  R$ 35,00
                </span>
              </div>
              <div className="border-kr-rule flex items-baseline justify-between border-t pt-5">
                <span className="text-kr-muted font-mono text-[0.82rem]">Na cadeira</span>
                <span className="text-kr-text font-mono text-lg tabular-nums">
                  R$ 35,00
                </span>
              </div>
              <p className="text-kr-muted mt-6 font-mono text-xs leading-relaxed opacity-80">
                O cliente recebe o QR na tela, paga pelo banco dele e a confirmação
                aparece na sua agenda em segundos.
              </p>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------- recursos */}
        <section id="recursos" className="border-kr-rule bg-kr-alt border-y">
          <div className="mx-auto max-w-[1080px] px-6 py-22">
            <Kicker>Recursos</Kicker>
            <h2 className="font-display text-kr-strong mt-3.5 max-w-[26ch] text-[1.6rem] leading-[1.2] font-bold tracking-tight text-balance md:text-[2.3rem]">
              Tudo que a barbearia precisa, num lugar só.
            </h2>
            <p className="text-kr-muted mt-3.5 max-w-[62ch] leading-[1.65]">
              Nada de planilha, caderno e três aplicativos diferentes.
            </p>

            <div className="mt-11 grid gap-[18px] md:grid-cols-2 lg:grid-cols-3">
              {features.map((feature) => (
                <div
                  key={feature.title}
                  className={`rounded-[12px] border p-[26px] ${
                    feature.destaque
                      ? "border-kr-accent/40 bg-[rgb(0_229_255/0.06)]"
                      : "border-kr-rule bg-kr-surface"
                  }`}
                >
                  <feature.icon className="text-kr-accent size-5" strokeWidth={1.75} />
                  <h3 className="font-display text-kr-strong mt-4 flex flex-wrap items-center gap-2 text-[1.06rem] font-bold">
                    {feature.title}
                    {feature.emBreve && (
                      <span className="border-kr-rule text-kr-muted rounded-full border px-2.5 py-0.5 font-mono text-[0.68rem] tracking-[0.1em] uppercase">
                        em breve
                      </span>
                    )}
                  </h3>
                  <p className="text-kr-muted mt-2.5 text-[0.93rem] leading-[1.65]">
                    {feature.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* -------------------------------------------------- como funciona */}
        <section id="como-funciona" className="mx-auto max-w-[1080px] px-6 py-22">
          <Kicker>Implantação</Kicker>
          <h2 className="font-display text-kr-strong mt-3.5 max-w-[26ch] text-[1.6rem] leading-[1.2] font-bold tracking-tight text-balance md:text-[2.3rem]">
            Começa hoje, funciona hoje.
          </h2>
          <div className="mt-11 grid gap-[18px] md:grid-cols-3">
            {steps.map((step) => (
              <div
                key={step.numero}
                className="border-kr-accent border-l-2 py-1 pl-5"
              >
                <span className="text-kr-accent font-mono text-[0.78rem] tracking-[0.15em]">
                  {step.numero}
                </span>
                <h3 className="font-display text-kr-strong mt-1.5 text-[1.05rem] font-bold">
                  {step.title}
                </h3>
                <p className="text-kr-muted mt-2 text-[0.92rem] leading-[1.65]">
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------------------------------------------------------- preço */}
        <section id="planos" className="border-kr-rule bg-kr-alt border-y">
          <div className="mx-auto max-w-[1080px] px-6 py-22">
            <Kicker>Planos</Kicker>
            <h2 className="font-display text-kr-strong mt-3.5 max-w-[26ch] text-[1.6rem] leading-[1.2] font-bold tracking-tight text-balance md:text-[2.3rem]">
              Preço de barbearia, não de software.
            </h2>
            <p className="text-kr-muted mt-3.5 max-w-[62ch] leading-[1.65]">
              {TRIAL_DAYS} dias grátis. Depois, menos do que um corte por semana.
            </p>

            <div className="mt-11 grid gap-[18px] md:grid-cols-2">
              {PLANS.map((plan) => (
                <div
                  key={plan.id}
                  className={`relative rounded-[12px] border p-[26px] ${
                    plan.highlight
                      ? "border-kr-accent/40 bg-[rgb(0_229_255/0.06)]"
                      : "border-kr-rule bg-kr-surface"
                  }`}
                >
                  {plan.highlight && (
                    <span className="bg-kr-accent text-kr-bg absolute top-[18px] right-[18px] rounded-full px-2.5 py-0.5 font-mono text-[0.68rem] font-semibold tracking-[0.1em] uppercase">
                      Mais escolhido
                    </span>
                  )}
                  <h3 className="font-display text-kr-strong text-[1.06rem] font-bold">
                    {plan.name}
                  </h3>
                  <p className="text-kr-muted mt-1 text-[0.93rem]">{plan.tagline}</p>
                  <p
                    className={`mt-6 font-mono text-[2rem] font-medium tabular-nums ${
                      plan.highlight ? "text-kr-accent" : "text-kr-text"
                    }`}
                  >
                    {formatMoney(plan.priceCents)}
                    <span className="text-kr-muted text-sm font-normal">/mês</span>
                  </p>

                  <ul className="mt-7 space-y-3">
                    {plan.features.map((feature) => (
                      <li
                        key={feature}
                        className="text-kr-text flex gap-3 text-[0.93rem] leading-[1.6]"
                      >
                        <Check
                          className="text-kr-ok mt-0.5 size-4 shrink-0"
                          strokeWidth={2.5}
                        />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <Button
                    render={<Link href={`/criar-conta?plano=${plan.id.toLowerCase()}`} />}
                    nativeButton={false}
                    className={`mt-8 h-11 w-full ${
                      plan.highlight ? CTA_PRIMARIO : CTA_SECUNDARIO
                    }`}
                  >
                    Testar {plan.name}
                  </Button>
                </div>
              ))}
            </div>

            <p className="text-kr-muted mt-8 font-mono text-xs opacity-80">
              Pagamento por Pix ou cartão, via Mercado Pago. Cancela quando quiser, sem
              multa.
            </p>
          </div>
        </section>

        {/* ------------------------------------------------------- perguntas */}
        <section id="perguntas" className="mx-auto max-w-[1080px] px-6 py-22">
          <Kicker>Dúvidas</Kicker>
          <h2 className="font-display text-kr-strong mt-3.5 max-w-[26ch] text-[1.6rem] leading-[1.2] font-bold tracking-tight text-balance md:text-[2.3rem]">
            O que todo barbeiro pergunta antes.
          </h2>
          <div className="border-kr-rule bg-kr-surface mt-10 max-w-3xl overflow-hidden rounded-[12px] border">
            {perguntas.map((item) => (
              <details
                key={item.q}
                className="border-kr-rule group border-b last:border-b-0"
              >
                <summary className="font-display text-kr-strong flex cursor-pointer list-none items-center justify-between gap-4 px-[22px] py-[18px] text-[0.98rem] font-bold [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span
                    aria-hidden
                    className="text-kr-accent shrink-0 font-mono text-lg leading-none"
                  >
                    <span className="group-open:hidden">+</span>
                    <span className="hidden group-open:inline">−</span>
                  </span>
                </summary>
                <p className="text-kr-muted px-[22px] pb-[18px] text-[0.92rem] leading-[1.65]">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------ fechamento */}
        <section className="border-kr-rule bg-kr-alt border-t">
          <div className="mx-auto max-w-[1080px] px-6 py-22">
            <Kicker>Começar</Kicker>
            <div className="mt-3.5 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className="font-display text-kr-strong max-w-[26ch] text-[1.6rem] leading-[1.2] font-bold tracking-tight text-balance md:text-[2.3rem]">
                  Sua barbearia parando de depender de memória.
                </h2>
                <p className="text-kr-muted mt-3.5 max-w-[62ch] leading-[1.65]">
                  Comece pelos {TRIAL_DAYS} dias grátis. Se não fizer diferença na sua
                  semana, é só não continuar.
                </p>
              </div>
              <Button
                render={<Link href="/criar-conta" />}
                nativeButton={false}
                size="lg"
                className={`h-12 shrink-0 px-8 ${CTA_PRIMARIO}`}
              >
                Criar minha conta
                <ArrowRight className="ml-1 size-4" />
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-kr-rule bg-kr-sunken border-t">
        <div className="mx-auto flex max-w-[1080px] flex-col gap-5 px-6 py-9 md:flex-row md:items-center md:justify-between">
          <Logo />
          <nav className="text-kr-muted flex flex-wrap gap-x-[18px] gap-y-2 text-[0.84rem]">
            <Link href="/privacidade" className="hover:text-kr-accent transition">
              Privacidade
            </Link>
            <Link href="/termos" className="hover:text-kr-accent transition">
              Termos de uso
            </Link>
            <a
              href="https://krypta.online"
              target="_blank"
              rel="noreferrer"
              className="hover:text-kr-accent transition"
            >
              Sobre a Krypta
            </a>
          </nav>
          <p className="text-kr-muted w-full font-mono text-[0.76rem] opacity-70 md:w-auto">
            Um produto Krypta — engenharia que protege o crescimento. Cascavel/PR.
          </p>
        </div>
      </footer>
    </div>
  );
}
