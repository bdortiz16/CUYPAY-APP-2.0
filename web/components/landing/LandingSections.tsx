"use client";

import { FormEvent, useState } from "react";
import { TESTFLIGHT_URL } from "@/components/site/SiteChrome";
import s from "@/app/landing.module.css";

const FAQ_ITEMS: { q: string; a: string }[] = [
  {
    q: "¿Qué es Neo?",
    a: "Neo es una plataforma financiera tecnológica desarrollada por XATECH SERVICES S.A.S. que conecta pagos inmediatos en Colombia (Bre-B) y Brasil (PIX), bolsillos multimoneda COP y BRL y emisión de tarjetas virtuales con Apple Pay.",
  },
  {
    q: "¿Qué productos ofrece Neo actualmente?",
    a: "Puedes crear tu propia llave Bre-B para recibir pesos colombianos 24/7 sin costo, convertir COP a BRL con cotización transparente bloqueada por 30 segundos, enviar transferencias inmediatas a beneficiarios verificados y gestionar tu tarjeta virtual internacional.",
  },
  {
    q: "¿Cómo funciona la llave Bre-B en Neo?",
    a: "Una vez completas tu verificación biométrica de identidad (KYC), generas una llave Bre-B vinculada a tu cuenta COP. Cualquier transferencia enviada a esa llave desde bancos o billeteras de Colombia se acredita en segundos, todos los días del año.",
  },
  {
    q: "¿Cuánto tardan las transferencias y conversiones?",
    a: "Tanto los recaudos por Bre-B como las dispersiones por rieles inmediatos se procesan en cuestión de segundos. Antes de confirmar cualquier conversión COP → BRL ves el tipo de cambio exacto y la comisión de forma anticipada.",
  },
  {
    q: "¿Cómo protege Neo mi cuenta y mis operaciones?",
    a: "La verificación inicial y los cambios de dispositivo se validan con prueba de vida facial a través de Sumsub. Además, cada transferencia o movimiento sensible se firma localmente con ECDSA P-256 mediante Face ID en el Secure Enclave de tu iPhone.",
  },
  {
    q: "¿Neo es un banco o una entidad financiera vigilada?",
    a: "No. Neo no es un banco. Es una plataforma tecnológica operada por XATECH SERVICES S.A.S. (NIT 901799579), y el procesamiento de fondos, rieles de pago y emisión de tarjetas se ejecuta a través de aliados financieros autorizados.",
  },
];

const USE_CASES = [
  {
    tag: "Pagos Colombia ↔ Brasil",
    title: "Conversiones al instante sin costos Swift",
    summary:
      "Convierte pesos colombianos a reales brasileños viendo la comisión real y la tasa bloqueada antes de confirmar, evitando comisiones ocultas de banca corresponsal.",
    footerLeft: "COP → BRL",
    footerRight: "Tasa fija 30s",
  },
  {
    tag: "Recaudo Inmediato 24/7",
    title: "Recibe desde cualquier banco con llave Bre-B",
    summary:
      "Comparte tu llave Bre-B sin dictar números de cuenta largos. Los fondos ingresan directo a tu bolsillo COP con conciliación y notificaciones en tiempo real.",
    footerLeft: "Riel Bre-B",
    footerRight: "Acreditación 24/7",
  },
  {
    tag: "Tarjetas & Apple Pay",
    title: "Emisión virtual y control biométrico por tarjeta",
    summary:
      "Genera tarjetas virtuales, agrégalas a Apple Wallet en segundos y congela o reactiva tu medio de pago desde la app con firma en el Secure Enclave.",
    footerLeft: "Visa Virtual",
    footerRight: "Control instantáneo",
  },
  {
    tag: "Tesorería & Cumplimiento",
    title: "Beneficiarios validados y monitoreo continuo",
    summary:
      "Inscribe destinatarios con verificación de titularidad Bre-B y validación automática en listas restrictivas SARLAFT antes de cada dispersión.",
    footerLeft: "SARLAFT & KYC",
    footerRight: "Trazabilidad total",
  },
];

export function FaqAccordion() {
  const [openIndices, setOpenIndices] = useState<number[]>([0]);

  const allOpen = openIndices.length === FAQ_ITEMS.length;

  const toggleItem = (idx: number) => {
    setOpenIndices((prev) =>
      prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx],
    );
  };

  const toggleAll = () => {
    setOpenIndices(allOpen ? [] : FAQ_ITEMS.map((_, idx) => idx));
  };

  return (
    <section id="faq" className={s.faqSection}>
      <div className="container">
        <div className={s.faqContainer}>
          <div className={s.faqHeaderRow}>
            <h2>Preguntas frecuentes</h2>
            <button type="button" onClick={toggleAll} className={s.expandAllBtn}>
              {allOpen ? "Contraer todas" : "Expandir todas"}
            </button>
          </div>

          <div className={s.faqList}>
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndices.includes(idx);
              return (
                <div key={item.q} className={s.faqRow}>
                  <button
                    type="button"
                    className={s.faqTrigger}
                    aria-expanded={isOpen}
                    onClick={() => toggleItem(idx)}
                  >
                    <span>{item.q}</span>
                    <svg
                      className={`${s.faqChevron} ${isOpen ? s.faqChevronOpen : ""}`}
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      aria-hidden
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>
                  {isOpen && <div className={s.faqAnswer}>{item.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export function UseCasesCarousel() {
  const [startIdx, setStartIdx] = useState(0);

  const visibleCards = [0, 1, 2].map((offset) => USE_CASES[(startIdx + offset) % USE_CASES.length]);

  const prev = () => setStartIdx((idx) => (idx - 1 + USE_CASES.length) % USE_CASES.length);
  const next = () => setStartIdx((idx) => (idx + 1) % USE_CASES.length);

  return (
    <section className={s.useCasesSection}>
      <div className="container">
        <div className={s.useCasesHeader}>
          <h3>Infraestructura lista para pagos locales e internacionales</h3>
        </div>

        <div className={s.carouselRow}>
          <button
            type="button"
            className={s.carouselBtn}
            aria-label="Casos anteriores"
            onClick={prev}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          <div className={s.useCasesGrid}>
            {visibleCards.map((card) => (
              <article key={card.title} className={s.useCaseCard}>
                <div>
                  <span className={s.useCaseTag}>{card.tag}</span>
                  <h4>{card.title}</h4>
                  <p>{card.summary}</p>
                </div>
                <div className={s.useCaseMeta}>
                  <span>{card.footerLeft}</span>
                  <span>{card.footerRight}</span>
                </div>
              </article>
            ))}
          </div>

          <button
            type="button"
            className={`${s.carouselBtn} ${s.carouselBtnDark}`}
            aria-label="Siguientes casos"
            onClick={next}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}

export function ContactDemoSection() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [segment, setSegment] = useState("Personas · App iOS (COP / BRL)");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  const handleStepTwoSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setStep(3);
  };

  const mailtoHref = `mailto:info@neolatam.com?subject=${encodeURIComponent(
    `Solicitud Neo · ${segment}`,
  )}&body=${encodeURIComponent(`Hola equipo Neo,\n\nSoy ${name} (${email}) y me interesa: ${segment}.\n`)}`;

  return (
    <section id="contacto" className={s.contactSection}>
      <div className="container">
        <div className={s.contactBox}>
          <div className={s.contactCopy}>
            <h2>¿Tus pagos internacionales siguen siendo lentos y costosos?</h2>
            <p>
              Activa tu cuenta en iPhone o conversa con el equipo de Neo para integrar recaudos Bre-B, dispersiones y conversión COP ↔ BRL.
            </p>
            <p>
              Completa el formulario y te responderemos en menos de 24 horas hábiles.
            </p>

            <div className={s.metricsList}>
              <div className={s.metricItem}>
                <span className={s.metricStat}>&lt; 5s</span>
                <span className={s.metricDesc}>acreditación promedio en rieles inmediatos Bre-B y PIX.</span>
              </div>
              <div className={s.metricItem}>
                <span className={s.metricStat}>24/7</span>
                <span className={s.metricDesc}>operación continua los 365 días, sin horarios de corte bancario.</span>
              </div>
              <div className={s.metricItem}>
                <span className={s.metricStat}>$ 0</span>
                <span className={s.metricDesc}>comisiones Swift ocultas; conoces tasa y comisión antes de confirmar.</span>
              </div>
            </div>
          </div>

          <div className={s.contactFormCard}>
            {step === 1 && (
              <div>
                <label htmlFor="neo-segment" className={s.formLabel}>
                  ¿Cómo planeas operar con Neo?*
                </label>
                <select
                  id="neo-segment"
                  className={s.formSelect}
                  value={segment}
                  onChange={(e) => setSegment(e.target.value)}
                >
                  <option value="Personas · App iOS (COP / BRL)">
                    Personas · Billetera iOS, Bre-B y Apple Pay
                  </option>
                  <option value="Empresas · Alto volumen COP / BRL">
                    Empresas · Pagos inmediatos y conversión COP ↔ BRL
                  </option>
                  <option value="Comercio Exterior · Pagos PIX Brasil">
                    Comercio Exterior · Pagos y proveedores en Brasil
                  </option>
                  <option value="Alianzas / Integración API">
                    Alianzas fintech / Integración empresarial
                  </option>
                </select>
                <div className={s.formActionsRow}>
                  <button
                    type="button"
                    className={s.btnFormPrimary}
                    onClick={() => setStep(2)}
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <form onSubmit={handleStepTwoSubmit}>
                <label htmlFor="neo-name" className={s.formLabel}>
                  Nombre completo o empresa*
                </label>
                <input
                  id="neo-name"
                  type="text"
                  required
                  className={s.formInput}
                  placeholder="Ej. Laura Gómez · Importadora Andes"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />

                <label htmlFor="neo-email" className={s.formLabel}>
                  Correo electrónico*
                </label>
                <input
                  id="neo-email"
                  type="email"
                  required
                  className={s.formInput}
                  placeholder="nombre@empresa.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />

                <div className={s.formActionsRow}>
                  <button
                    type="button"
                    className={s.btnFormBack}
                    onClick={() => setStep(1)}
                  >
                    Atrás
                  </button>
                  <button type="submit" className={s.btnFormPrimary}>
                    Enviar solicitud
                  </button>
                </div>
              </form>
            )}

            {step === 3 && (
              <div>
                <h3 className={s.formSuccessTitle}>Solicitud preparada</h3>
                <p className={s.formSuccessDesc}>
                  Gracias, {name}. Seleccionaste <strong>{segment}</strong>. Envía tu solicitud directa a{" "}
                  <strong>info@neolatam.com</strong> o descarga la beta iOS ahora mismo.
                </p>
                <div className={s.formActionsRow}>
                  <a href={mailtoHref} className={s.btnFormPrimary} style={{ textDecoration: "none" }}>
                    Abrir correo a Neo
                  </a>
                  <a
                    href={TESTFLIGHT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={s.btnFormBack}
                    style={{ textDecoration: "none" }}
                  >
                    Descargar TestFlight
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
