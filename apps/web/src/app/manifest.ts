import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Krypta Barber — gestão para barbearias",
    short_name: "Krypta Barber",
    description:
      "Agenda, clientes, marketing e faturamento da sua barbearia, no celular e no computador.",
    // Opens straight into the panel: whoever installs the app is the barber, and
    // the landing page is for someone who has not signed up yet.
    start_url: "/painel",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#071A2D",
    theme_color: "#071A2D",
    lang: "pt-BR",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "Agenda de hoje", url: "/painel/agenda" },
      { name: "Clientes", url: "/painel/clientes" },
    ],
  };
}
