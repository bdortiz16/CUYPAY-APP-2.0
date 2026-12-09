import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});
const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono-jb",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.neolatam.com"),
  title: {
    default: "Neo — Recibe pesos con Bre-B y conviértelos a reales",
    template: "%s · Neo",
  },
  description:
    "Billetera para iPhone: recibe COP con tu propia llave Bre-B, convierte a BRL con tasa transparente y envía por Bre-B. Face ID, KYC y límites claros.",
  applicationName: "Neo",
  keywords: ["Bre-B", "COP a BRL", "pesos a reales", "billetera", "Colombia", "Brasil", "llave Bre-B", "Neo"],
  authors: [{ name: "XATECH SERVICES S.A.S." }],
  alternates: { canonical: "/" },
  icons: {
    icon: [{ url: "/brand/neo-isotipo.svg", type: "image/svg+xml" }],
    apple: "/brand/neo-isotipo.png",
  },
  openGraph: {
    type: "website",
    locale: "es_CO",
    url: "https://www.neolatam.com/",
    siteName: "Neo",
    title: "Neo — Tus pesos, en reales, sin vueltas",
    description:
      "Recibe COP con tu llave Bre-B, conviértelos a BRL con comisión visible y envía cuando quieras. Desde tu iPhone.",
    images: [{ url: "/brand/neo-isotipo.png", width: 1024, height: 1024, alt: "Neo" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Neo — Tus pesos, en reales, sin vueltas",
    description: "Recibe COP con tu llave Bre-B y conviértelos a BRL desde tu iPhone.",
    images: ["/brand/neo-isotipo.png"],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0B1238",
  colorScheme: "dark light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CO" className={`${jakarta.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
