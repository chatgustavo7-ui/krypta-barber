import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Inter, Space_Grotesk } from "next/font/google";
import { ServiceWorker } from "@/components/service-worker";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// Trio da marca Krypta: Space Grotesk para voz e display, Inter para produto e
// leitura, IBM Plex Mono para número, horário e identificador.
const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-mono",
  weight: ["400", "500"],
  subsets: ["latin"],
});

const SITE = process.env.NEXT_PUBLIC_APP_URL ?? "https://barber.krypta.online";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: "Krypta Barber — agenda, clientes e Pix para barbearia",
    template: "%s · Krypta Barber",
  },
  description:
    "Sistema de barbearia com agendamento online, ficha de clientes, sinal por Pix para o cliente não furar e relatório de faturamento. Instala como app no celular, sem loja de aplicativo.",
  applicationName: "Krypta Barber",
  keywords: [
    "sistema para barbearia",
    "agendamento online barbearia",
    "app de barbearia",
    "agenda para barbeiro",
    "programa para barbearia",
    "pix para barbearia",
    "controle de clientes barbearia",
  ],
  authors: [{ name: "Krypta", url: "https://krypta.online" }],
  creator: "Krypta",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: SITE,
    siteName: "Krypta Barber",
    title: "Sua agenda cheia sem largar a máquina para responder mensagem",
    description:
      "Agenda online, ficha de clientes, sinal por Pix e relatórios. Feito para barbearia brasileira, por menos do que um corte por semana.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Krypta Barber — sistema para barbearia",
    description:
      "Agendamento online, ficha de clientes, sinal por Pix e relatórios de faturamento.",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Krypta Barber",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F8FA" },
    { media: "(prefers-color-scheme: dark)", color: "#071A2D" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${spaceGrotesk.variable} ${plexMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        {children}
        <ServiceWorker />
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
