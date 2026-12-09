import {
  ContactDemoSection,
  FaqAccordion,
  UseCasesCarousel,
} from "@/components/landing/LandingSections";
import {
  ApplePayLogo,
  BreBLogo,
  MonoLogo,
  PixLogo,
  SumsubLogo,
} from "@/components/site/PartnerLogos";
import { APP_IOS_URL, SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import s from "./landing.module.css";

const LATAM_MAP_DOTS: [number, number][] = [
  [54, 18], [62, 18], [70, 18],
  [46, 26], [54, 26], [62, 26], [70, 26], [78, 26],
  [54, 34], [62, 34], [70, 34], [78, 34], [86, 34],
  [54, 42], [62, 42], [70, 42], [78, 42], [86, 42], [94, 42],
  [62, 50], [70, 50], [78, 50], [86, 50], [94, 50],
  [62, 58], [70, 58], [78, 58], [86, 58],
  [62, 66], [70, 66], [78, 66],
  [62, 74], [70, 74],
  [62, 82], [70, 82],
  [62, 90],
];

export default function Home() {
  return (
    <div className={s.pageWrapper}>
      <SiteHeader />

      <main>
        {/* 1. HERO OSCURO NEO */}
        <section className={s.heroSection}>
          <svg
            className={s.heroArcSvg}
            viewBox="0 0 1440 360"
            fill="none"
            aria-hidden
          >
            <path
              d="M -60 220 C 120 40, 210 260, 220 20 M 410 -10 C 440 270, 860 320, 1080 120 C 1220 -10, 1340 40, 1490 210"
              stroke="rgba(11,18,56,0.09)"
              strokeWidth="1.2"
            />
            <path
              d="M 960 202 C 1020 170, 1070 130, 1110 92"
              stroke="url(#neoHeroArc)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient id="neoHeroArc" x1="960" y1="202" x2="1110" y2="92" gradientUnits="userSpaceOnUse">
                <stop stopColor="#2B3BFF" stopOpacity="0" />
                <stop offset="0.5" stopColor="#2B3BFF" />
                <stop offset="1" stopColor="#FF6A3D" stopOpacity="0.35" />
              </linearGradient>
            </defs>
          </svg>

          <div className="container">
            <div className={s.heroInner}>
              <h1 className={s.heroTitle}>
                Pagos inmediatos
                <br />
                sin fronteras en Latinoamérica
              </h1>
              <p className={s.heroSubtitle}>
                Centraliza tu operación en COP y BRL con llaves Bre-B, PIX directo y tarjetas virtuales en una sola plataforma.
              </p>

              <div className={s.heroActions}>
                <a href="#contacto" className={s.btnCreamPill}>
                  <span>Comienza hoy</span>
                  <span aria-hidden>&gt;</span>
                </a>
                <a
                  href={APP_IOS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={s.btnDarkOutlinePill}
                >
                  Descargar App iOS
                </a>
              </div>
            </div>

            <div className={s.trustStrip} aria-label="Rieles e infraestructura integrados">
              <span className={s.trustLabel}>Rieles e infraestructura integrados</span>
              <span className={s.trustItem}><BreBLogo /></span>
              <span className={s.trustItem}><PixLogo /></span>
              <span className={s.trustItem}><ApplePayLogo /></span>
              <span className={s.trustItem}><SumsubLogo /></span>
              <span className={s.trustItem}><MonoLogo /></span>
            </div>
          </div>
        </section>

        {/* 2. PRODUCT SHOWCASE BENTO 2x2 ASIMÉTRICO */}
        <section id="productos" className={s.bentoSection}>
          <div className="container">
            {/* Fila 1: 42% / 58% */}
            <div className={s.bentoRowTop}>
              <article id="cross-border" className={s.bentoCard}>
                <div className={s.bentoContent}>
                  <h2 className={s.bentoTitle}>Cross Border Payments</h2>
                  <p className={s.bentoLead}>
                    Opera entre Colombia y Brasil sin fricción ni intermediarios Swift
                  </p>
                  <ul className={s.bentoBullets}>
                    <li>Mueve fondos entre rieles regionales con liquidación inmediata.</li>
                    <li>Opera 24/7 entre Colombia y Brasil con menor costo operativo.</li>
                    <li>Costos transparentes y trazabilidad completa en cada envío.</li>
                    <li>Elimina corresponsales y gana control total sobre tu liquidez.</li>
                  </ul>
                  <a href="#contacto" className={s.btnCreamPill}>
                    <span>Conoce más</span>
                    <span aria-hidden>&gt;</span>
                  </a>
                </div>
              </article>

              <article id="billetera" className={s.bentoCard}>
                <svg className={s.dottedMapSvg} viewBox="0 0 110 110" fill="none" aria-hidden>
                  {LATAM_MAP_DOTS.map(([cx, cy]) => (
                    <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2.2" fill="#2B3BFF" />
                  ))}
                </svg>
                <div className={s.bentoContent}>
                  <span className={s.onChainBadge}>Pagos en tiempo real</span>
                  <h2 className={s.bentoTitle}>Billetera Multimoneda</h2>
                  <p className={s.bentoLead}>
                    Bolsillos COP y BRL diseñados para mover liquidez regional al instante.
                  </p>
                  <ul className={s.bentoBullets}>
                    <li>Recibe pesos colombianos sin costo directo a tu bolsillo COP.</li>
                    <li>Mantén saldo disponible en reales brasileños (BRL) cuando lo necesites.</li>
                    <li>Aprueba cada envío o movimiento mediante firma biométrica Face ID.</li>
                  </ul>
                  <a href="#contacto" className={s.btnCreamPill}>
                    <span>Conoce más</span>
                    <span aria-hidden>&gt;</span>
                  </a>
                  <p className={s.bentoFooterCaption}>LatAm instant rails by Neo</p>
                </div>
              </article>
            </div>

            {/* Fila 2: 58% / 42% */}
            <div className={s.bentoRowBottom}>
              <article id="local-payments" className={s.bentoCard}>
                <div className={s.bentoCardGrid}>
                  <div className={s.bentoContent}>
                    <h2 className={s.bentoTitle}>Local Payments &amp; Bre-B</h2>
                    <p className={s.bentoLead}>
                      Pagos y recaudos inmediatos 24/7 en Colombia
                    </p>
                    <ul className={s.bentoBullets}>
                      <li>Crea tu propia llave Bre-B personalizada y compártela con un toque.</li>
                      <li>Recibe transferencias inmediatas desde cualquier banco o billetera local.</li>
                      <li>Dispersa a beneficiarios inscritos validando titularidad antes de enviar.</li>
                    </ul>
                    <a href="#contacto" className={s.btnCreamPill}>
                      <span>Conoce más</span>
                      <span aria-hidden>&gt;</span>
                    </a>
                  </div>

                  <div className={s.microWidget} aria-label="Indicador de velocidad Bre-B">
                    <div className={s.microHeader}>
                      <span className={s.microPill}>Instantáneo</span>
                      <span className={s.microLatency}>&lt; 5s</span>
                    </div>
                    <div className={s.speedBars} aria-hidden>
                      <span style={{ height: "45%" }} data-active="true" />
                      <span style={{ height: "68%" }} data-active="true" />
                      <span style={{ height: "54%" }} data-active="true" />
                      <span style={{ height: "86%" }} data-active="true" />
                      <span style={{ height: "100%" }} data-active="true" />
                      <span style={{ height: "42%" }} />
                      <span style={{ height: "34%" }} />
                    </div>
                    <div className={s.microRow}>
                      <span>Llave Bre-B</span>
                      <strong>Activa 24/7</strong>
                    </div>
                  </div>
                </div>
              </article>

              <article id="connect" className={s.bentoCard}>
                <div className={s.bentoContent}>
                  <h2 className={s.bentoTitle}>Tarjetas &amp; App iOS</h2>
                  <p className={s.bentoLead}>
                    Emite tarjetas virtuales y consolida tus saldos al instante
                  </p>
                  <ul className={s.bentoBullets}>
                    <li>Genera tu tarjeta virtual internacional y añádela a Apple Wallet.</li>
                    <li>Congela, reactiva o gestiona tus consumos desde un solo portal.</li>
                  </ul>

                  <div className={s.balanceWidget} aria-label="Resumen de tarjeta y saldo">
                    <div className={s.balanceTop}>
                      <span>Bolsillo COP · Neo</span>
                      <span>Visa •••• 9587</span>
                    </div>
                    <div className={s.balanceAmt}>$ 2.480.500 COP</div>
                    <div className={s.balanceSubRow}>
                      <span>Apple Pay habilitado</span>
                      <span>Face ID activo</span>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 3. EMPRESAS Y ALTO FLUJO TRANSACCIONAL */}
        <section id="empresas" className={s.enterpriseSection}>
          <div className="container">
            <div className={s.enterpriseGrid}>
              <div>
                <h2 className={s.sectionSerifTitle}>
                  Para personas y empresas con alto flujo transaccional
                </h2>
                <p className={s.sectionSubtitle}>
                  Optimiza tus recaudos Bre-B, dispersiones directas y pagos regionales COP ↔ BRL con visibilidad total.
                </p>

                <div className={s.enterpriseList}>
                  <div className={s.enterpriseRow}>
                    <span className={s.tealLineIcon} aria-hidden>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
                      </svg>
                    </span>
                    <span>Mueve dinero entre Colombia y Brasil sin demoras bancarias</span>
                  </div>
                  <div className={s.enterpriseRow}>
                    <span className={s.tealLineIcon} aria-hidden>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <rect x="3" y="3" width="18" height="18" rx="3" />
                        <path d="M8 15v-3M12 15V9M16 15v-5" />
                      </svg>
                    </span>
                    <span>Centraliza saldos COP/BRL, beneficiarios y conciliación en un lugar</span>
                  </div>
                  <div className={s.enterpriseRow}>
                    <span className={s.tealLineIcon} aria-hidden>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <rect x="4" y="4" width="6" height="6" rx="1" />
                        <rect x="14" y="14" width="6" height="6" rx="1" />
                        <path d="M10 7h4a3 3 0 0 1 3 3v4" />
                      </svg>
                    </span>
                    <span>Garantiza trazabilidad, validación de titulares y control por límite</span>
                  </div>
                  <div className={s.enterpriseRow}>
                    <span className={s.tealLineIcon} aria-hidden>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <polyline points="8 8 4 12 8 16" />
                        <polyline points="16 8 20 12 16 16" />
                        <line x1="13.5" y1="6" x2="10.5" y2="18" />
                      </svg>
                    </span>
                    <span>Opera desde iOS o integra tu tesorería con nuestro portal y webhooks</span>
                  </div>
                </div>

                <a href="#contacto" className={s.btnDarkPill}>
                  <span>Contacta a ventas</span>
                  <span aria-hidden>&gt;</span>
                </a>
              </div>

              <div className={s.enterpriseVisualCol} aria-label="Flujo operativo Neo">
                <div className={s.enterprisePanelCard}>
                  <div className={s.panelHeader}>
                    <span className={s.panelEyebrow}>Operación en vivo · Neo</span>
                    <span className={s.panelStatusBadge}>24/7 Activo</span>
                  </div>

                  <div className={s.panelTxList}>
                    <div className={s.panelTxCard}>
                      <div>
                        <strong>Recaudo Bre-B · Llave @tienda.neo</strong>
                        <span>Acreditación inmediata en COP</span>
                      </div>
                      <div className={s.panelTxRight}>
                        <strong className="num">+$ 4.850.000</strong>
                        <span>Confirmado · 3s</span>
                      </div>
                    </div>

                    <div className={s.panelTxCard}>
                      <div>
                        <strong>Dispersión directa · Mono Bre-B</strong>
                        <span>Titular verificado y firmado con Face ID</span>
                      </div>
                      <div className={s.panelTxRight}>
                        <strong className="num">-$ 1.250.000</strong>
                        <span>Liquidado · 4s</span>
                      </div>
                    </div>

                    <div className={s.panelTxCard}>
                      <div>
                        <strong>Pago regional · PIX Brasil</strong>
                        <span>Sin intermediación corresponsal Swift</span>
                      </div>
                      <div className={s.panelTxRight}>
                        <strong className="num">R$ 3.420,00</strong>
                        <span>Enviado · 24/7</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. SEGURIDAD Y CUMPLIMIENTO (AZUL MARINO NEO) */}
        <section id="seguridad" className={s.securitySection}>
          <div className="container">
            <div className={s.securityHeader}>
              <h2>Seguridad y cumplimiento desde el diseño</h2>
              <p>
                Protege cada operación con verificación biométrica Sumsub, llaves en Secure Enclave y controles SARLAFT.
              </p>
            </div>

            <div className={s.securityGrid3}>
              <article className={s.securityCard}>
                <div className={s.securityIconWrap} aria-hidden>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <path d="M9 12l2 2 4-4" />
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                </div>
                <h3>KYC &amp; Biometría Sumsub</h3>
                <p>
                  Validación documental y prueba de vida facial para registro y autorizaciones de nuevos dispositivos.
                </p>
              </article>

              <article className={s.securityCard}>
                <div className={s.securityIconWrap} aria-hidden>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <rect x="5" y="11" width="14" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </svg>
                </div>
                <h3>Secure Enclave &amp; Face ID</h3>
                <p>
                  Cada operación sensible se firma con llaves ECDSA P-256 locales; tus datos biométricos nunca salen del iPhone.
                </p>
              </article>

              <article className={s.securityCard}>
                <div className={s.securityIconWrap} aria-hidden>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <circle cx="11" cy="11" r="7" />
                    <path d="M21 21l-4.35-4.35" />
                    <path d="M11 8v6M8 11h6" />
                  </svg>
                </div>
                <h3>Controles SARLAFT</h3>
                <p>
                  Verificación automática de beneficiarios en listas restrictivas, auditoría inmutable y límites por perfil.
                </p>
              </article>
            </div>

            <div className={s.aiProtectionCard}>
              <h3 className={s.aiProtectionHeading}>
                Protección integral en cada capa de operación
              </h3>

              <div className={s.aiColumns}>
                <div className={s.aiCol}>
                  <div className={s.aiGlyph} aria-hidden>
                    <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
                      <rect x="7" y="7" width="28" height="28" rx="8" fill="#F6F8FF" stroke="#8FA0FF" />
                      <path d="M21 12l8 3v6c0 4.8-3.4 8.7-8 10-4.6-1.3-8-5.2-8-10v-6l8-3z" fill="#2B3BFF" stroke="#2B3BFF" strokeWidth="1.5" />
                      <path d="M18 21l2.2 2.2 4-4.2" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                  <h4>Cumplimiento preventivo</h4>
                  <p>
                    Resuelve el nombre del titular en el directorio Bre-B antes de transferir para prevenir envíos erróneos o riesgosos.
                  </p>
                </div>

                <div className={s.aiCol}>
                  <div className={s.aiGlyph} aria-hidden>
                    <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
                      <rect x="7" y="7" width="28" height="28" rx="8" fill="#F6F8FF" stroke="#8FA0FF" />
                      <rect x="13" y="13" width="16" height="16" rx="3" fill="#2B3BFF" stroke="#2B3BFF" strokeWidth="1.5" />
                      <path d="M17 18h8M17 22h8M17 26h5" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </div>
                  <h4>Decisión por operación</h4>
                  <p>
                    Evalúa límites diarios, mensuales y anuales en tiempo real con desafíos criptográficos de un solo uso por transacción.
                  </p>
                </div>

                <div className={s.aiCol}>
                  <div className={s.aiGlyph} aria-hidden>
                    <svg width="42" height="42" viewBox="0 0 42 42" fill="none">
                      <rect x="7" y="7" width="28" height="28" rx="8" fill="#F6F8FF" stroke="#8FA0FF" />
                      <path d="M13 27l5-6 4 3 7-9" stroke="#2B3BFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                      <circle cx="29" cy="15" r="2.5" fill="#FF6A3D" />
                    </svg>
                  </div>
                  <h4>Monitoreo continuo 24/7</h4>
                  <p>
                    Webhooks verificados con HMAC-SHA256, conciliación automática y alertas en vivo sobre el estado de cada pago.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. ¿POR QUÉ ELEGIR NEO? */}
        <section className={s.whySection}>
          <div className="container">
            <div className={s.whyLayout}>
              <div className={s.whySidebar}>
                <h2>¿Por qué elegir Neo?</h2>
                <a href="#contacto" className={s.btnDarkPill}>
                  <span>Agenda una demo</span>
                  <span aria-hidden>&gt;</span>
                </a>
              </div>

              <div className={s.whyGrid}>
                <div className={s.whyBlock}>
                  <span className={s.tealLineIcon} aria-hidden>
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <rect x="3" y="3" width="7" height="7" rx="1.5" />
                      <rect x="14" y="3" width="7" height="7" rx="1.5" />
                      <rect x="3" y="14" width="7" height="7" rx="1.5" />
                      <rect x="14" y="14" width="7" height="7" rx="1.5" />
                    </svg>
                  </span>
                  <h3>Plataforma modular y directa</h3>
                  <p>
                    Integra en una sola experiencia llaves Bre-B, envíos PIX, dispersiones y tarjetas virtuales sin fricción operativa.
                  </p>
                </div>

                <div className={s.whyBlock}>
                  <span className={s.tealLineIcon} aria-hidden>
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                    </svg>
                  </span>
                  <h3>Ejecución en tiempo real 24/7</h3>
                  <p>
                    Procesa pagos y recaudos en segundos cualquier día del año sobre redes de pago inmediato sin ventanas bancarias.
                  </p>
                </div>

                <div className={s.whyBlock}>
                  <span className={s.tealLineIcon} aria-hidden>
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
                      <path d="M22 12A10 10 0 0 0 12 2v10z" />
                    </svg>
                  </span>
                  <h3>Visibilidad y control centralizados</h3>
                  <p>
                    Consulta saldos COP y BRL, movimientos y trazabilidad por operación con reportes y conciliación inmediata.
                  </p>
                </div>

                <div className={s.whyBlock}>
                  <span className={s.tealLineIcon} aria-hidden>
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <rect x="4" y="4" width="16" height="16" rx="2" />
                      <rect x="9" y="9" width="6" height="6" />
                      <line x1="9" y1="1" x2="9" y2="4" />
                      <line x1="15" y1="1" x2="15" y2="4" />
                      <line x1="9" y1="20" x2="9" y2="23" />
                      <line x1="15" y1="20" x2="15" y2="23" />
                    </svg>
                  </span>
                  <h3>Sin intermediarios Swift</h3>
                  <p>
                    Conecta directamente sobre rieles inmediatos regionales con transparencia total y cero cobros sorpresa de corresponsalía.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. PREGUNTAS FRECUENTES */}
        <FaqAccordion />

        {/* 7. CASOS DE USO */}
        <UseCasesCarousel />

        {/* 8. CTA CONTACTO & MÉTRICAS */}
        <ContactDemoSection />
      </main>

      <SiteFooter />
    </div>
  );
}
