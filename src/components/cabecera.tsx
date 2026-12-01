import Link from "next/link";
import { Suspense } from "react";
import { LogOut, Store } from "lucide-react";
import { salir } from "@/app/mis-reservas/acciones";
import { Marca } from "@/components/marca";
import { rolesActuales } from "@/lib/roles";

// Todas las píldoras miden 40 px de alto (zona táctil cómoda) y nunca parten su texto.
const base = "inline-flex min-h-10 shrink-0 items-center whitespace-nowrap rounded-full text-sm font-semibold";
const pildora = `${base} bg-secondary px-4 text-secondary-foreground transition-colors hover:bg-secondary/70`;
const contorno = `${base} border border-primary/30 bg-card px-3.5 text-primary`;
const principal = `${base} bg-primary px-4 text-primary-foreground`;
// Llamado principal para negocios sin cuenta: color de acento, ícono y sombra para invitar al clic.
const destacado = `${base} gap-1.5 bg-accent px-4 font-extrabold text-accent-foreground shadow-card ring-2 ring-accent/30 transition-transform hover:-translate-y-0.5`;

// En celular, si no caben junto al logo, las opciones bajan a su propia fila y se desplazan de lado.
const nav = "-mx-5 flex max-w-[calc(100%+2.5rem)] gap-2 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:max-w-none sm:px-0";

async function Acceso() {
  const { usuario, roles } = await rolesActuales();
  if (!usuario) {
    return (
      <nav className={nav}>
        <Link href="/entrar" className={destacado}>
          <Store className="size-4" aria-hidden /> Abrir negocio
        </Link>
        <Link href="/entrar" className={pildora}>
          Entrar
        </Link>
      </nav>
    );
  }
  const esAdmin = roles.includes("admin");
  const operador = roles.includes("negocio") || esAdmin;
  return (
    <nav className={nav}>
      {esAdmin && (
        <Link href="/admin" className={contorno}>
          Admin
        </Link>
      )}
      {operador && (
        <Link href="/negocio" className={principal}>
          Mi negocio
        </Link>
      )}
      {esAdmin ? (
        // El equipo Salvori no compra: sin «Mis reservas» ni «Perfil»; sale desde aquí.
        <form action={salir}>
          <button className={pildora}>
            <LogOut className="mr-1.5 size-4" aria-hidden /> Salir
          </button>
        </form>
      ) : (
        <>
          <Link href="/mis-reservas" className={pildora}>
            Mis reservas
          </Link>
          <Link href="/perfil" className={pildora} aria-label="Mi perfil">
            Perfil
          </Link>
        </>
      )}
    </nav>
  );
}

export function Cabecera() {
  return (
    <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-4 sm:py-5">
      <Link href="/" aria-label="Salvori, ir al inicio" className="shrink-0">
        <Marca />
      </Link>
      <Suspense fallback={<span className="h-10 w-24" aria-hidden />}>
        <Acceso />
      </Suspense>
    </header>
  );
}
