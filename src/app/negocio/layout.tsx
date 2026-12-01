import type { Metadata } from "next";

// Panel privado del negocio: fuera de los buscadores (también en robots.txt).
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function LayoutNegocio({ children }: LayoutProps<"/negocio">) {
  return children;
}
