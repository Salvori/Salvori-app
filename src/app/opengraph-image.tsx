import { ImageResponse } from "next/og";

// Imagen para compartir el sitio (WhatsApp, Facebook, X, LinkedIn).
export const alt = "Salvori: Lo bueno se aprovecha. Combos con descuento en Popayán";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function ImagenOpenGraph() {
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
          background: "#174C3C",
          color: "#F8F5EA",
        }}
      >
        <div style={{ display: "flex", fontSize: 56, fontWeight: 800, letterSpacing: -1 }}>Salvori</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 112, fontWeight: 800, lineHeight: 1.02, letterSpacing: -3 }}>
            Lo bueno se aprovecha.
          </div>
          <div style={{ display: "flex", marginTop: 36 }}>
            <div
              style={{
                display: "flex",
                background: "#F57A35",
                color: "#242824",
                borderRadius: 999,
                padding: "16px 36px",
                fontSize: 40,
                fontWeight: 700,
              }}
            >
              Combos con descuento en Popayán
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
