import { ImageResponse } from "next/og";

// Imagem de prévia usada por LinkedIn, WhatsApp e afins. Sem ela o card do link
// sai sem imagem. O Next injeta og:image e twitter:image a partir deste arquivo.
export const alt = "Krypta Barber — agenda, clientes e Pix para barbearia";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "#071A2D",
          color: "#F6F8FA",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", fontSize: 30, letterSpacing: 4 }}>
          <div style={{ width: 18, height: 18, background: "#00E5FF", marginRight: 18 }} />
          KRYPTA BARBER
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.1, maxWidth: 960 }}>
            Sua agenda cheia sem largar a máquina para responder mensagem
          </div>
          <div style={{ fontSize: 30, marginTop: 28, color: "#9FB3C8" }}>
            Agendamento online · ficha de clientes · sinal por Pix · relatórios
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#00E5FF" }}>barber.krypta.online</div>
      </div>
    ),
    size,
  );
}
