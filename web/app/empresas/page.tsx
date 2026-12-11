import type { Metadata } from "next";
import { EmpresasApp } from "./EmpresasApp";

export const metadata: Metadata = {
  title: "Neo Empresas — Recibe pagos con tu llave Bre-B",
  description: "Crea la cuenta de tu empresa, elige tu llave Bre-B y recibe pagos inmediatos de cualquier banco en Colombia.",
  alternates: { canonical: "/empresas/" },
};

export default function Page() {
  return <EmpresasApp />;
}
