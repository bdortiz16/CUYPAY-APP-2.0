import type { Metadata } from "next";
import { RegistroEmpresaApp } from "./RegistroEmpresaApp";

export const metadata: Metadata = {
  title: "Registro de Empresa · Neo Empresas",
  description: "Completa el registro privado de tu empresa en Neo.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <RegistroEmpresaApp />;
}
