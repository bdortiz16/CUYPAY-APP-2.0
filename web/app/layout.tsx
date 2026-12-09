import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});
const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-serif",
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
    default: "Neo — Pagos inmediatos Bre-B, PIX y divisas sin fronteras",
    template: "%s · Neo",
  },
  description:
    "Plataforma de pagos inmediatos y conversión COP ↔ BRL: recibe con llave Bre-B, dispersa 24/7, paga por PIX y gestiona tarjetas virtuales con Apple Pay y Face ID.",
  applicationName: "Neo",
  keywords: ["Bre-B", "COP a BRL", "PIX", "pagos inmediatos", "Colombia", "Brasil", "llave Bre-B", "Neo"],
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
    title: "Neo — Pagos inmediatos Bre-B, PIX y divisas sin fronteras",
    description:
      "Centraliza tu operación en COP y BRL con llaves Bre-B, PIX, tarjetas virtuales y firma biométrica.",
    images: [{ url: "/brand/neo-isotipo.png", width: 1024, height: 1024, alt: "Neo" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Neo — Pagos inmediatos Bre-B, PIX y divisas sin fronteras",
    description: "Recibe COP con llave Bre-B, convierte a BRL al instante y opera 24/7.",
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
    <html lang="es-CO" className={`${jakarta.variable} ${newsreader.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
