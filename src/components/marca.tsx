import Image from "next/image";
import logo from "../../public/brand/logo-principal.png";

// Logo oficial de Salvori (archivo original de la marca, recortado y optimizado). No redibujarlo.
export function Marca({ alto = 36 }: { alto?: number }) {
  return (
    <Image
      src={logo}
      alt="Salvori"
      priority
      style={{ height: alto, width: "auto" }}
      sizes={`${Math.round((alto * logo.width) / logo.height)}px`}
    />
  );
}
