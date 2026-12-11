"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Isotype } from "@/components/site/Logo";
import {
  empresasApi,
  EmpresasApiError,
  formatCop,
  hasSession,
  logout,
  previewSuffix,
  type BrebTarget,
  type BusinessCard,
  type BusinessQr,
  type CodeChallenge,
  type KeyKind,
  type Overview,
  type Payment,
} from "@/lib/empresas/api";
import s from "./empresas.module.css";

const msg = (e: unknown) => (e instanceof EmpresasApiError || e instanceof Error ? e.message : "Ocurrió un error inesperado.");

export function EmpresasApp() {
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  useEffect(() => {
    // localStorage solo existe en el navegador (export estático): se lee tras montar.
    const t = setTimeout(() => {
      setAuthed(hasSession());
      setReady(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className={s.shell}>
      <header className={s.top}>
        <Link href="/empresas/" className={s.brand}>
          <Isotype size={24} />
          <span>neo</span>
          <small>Empresas</small>
        </Link>
        {authed ? (
          <button
            className={s.btnGhost}
            onClick={() => {
              logout();
              setAuthed(false);
            }}
          >
            Salir
          </button>
        ) : (
          <a href="https://www.neolatam.com" className={s.muted}>
            neolatam.com
          </a>
        )}
      </header>
      <main className={s.wrap}>{!ready ? null : authed ? <Dashboard onLogout={() => setAuthed(false)} /> : <Access onDone={() => setAuthed(true)} />}</main>
    </div>
  );
}

// ───────────── Ingreso ─────────────

function Access({ onDone }: { onDone: () => void }) {
  const [challenge, setChallenge] = useState<CodeChallenge | null>(null);

  return (
    <div className={s.hero}>
      <section>
        <div className={s.eyebrow}>Neo Empresas · Recaudo Bre-B</div>
        <h1>Recibe pagos de cualquier banco con tu propia llave Bre-B</h1>
        <p>
          Ingresa a la cuenta de tu empresa, gestiona tus llaves y QRs Bre-B, envía dinero y revisa cada movimiento en tiempo real.
        </p>
        <ul className={s.bullets}>
          <li>Llave Bre-B y múltiples QRs (reutilizables o de cobro fijo) para tus clientes.</li>
          <li>Pagos inmediatos 24/7 desde Nequi, Daviplata, Bancolombia y cualquier entidad Bre-B.</li>
          <li>Envíos por Bre-B y emisión de tarjetas virtuales con saldo asignado.</li>
          <li>¿Aún no tienes cuenta de empresa? Escríbenos a <a href="mailto:empresas@neolatam.com">empresas@neolatam.com</a>.</li>
        </ul>
      </section>
      <section className={s.card}>
        {challenge ? (
          <CodeStep
            kind="login"
            challenge={challenge}
            onBack={() => setChallenge(null)}
            onDone={onDone}
          />
        ) : (
          <LoginForm onCode={setChallenge} />
        )}
      </section>
    </div>
  );
}

function LoginForm({ onCode }: { onCode: (c: CodeChallenge) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      onCode(await empresasApi.login(email, password));
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className={s.form} onSubmit={submit}>
      <div>
        <h2>Ingresa a tu empresa</h2>
        <div className={s.muted}>Después te pediremos el código que llega a tu correo.</div>
      </div>
      <label className={s.field}>
        Correo
        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </label>
      <label className={s.field}>
        Contraseña
        <div className={s.pwWrap}>
          <input
            required
            type={showPw ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
          <button
            type="button"
            className={s.pwToggle}
            onClick={() => setShowPw((v) => !v)}
            aria-label={showPw ? "Ocultar contraseña" : "Ver contraseña"}
          >
            {showPw ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>
      </label>
      {err ? <div className={s.error}>{err}</div> : null}
      <button className={s.btn} disabled={busy}>
        {busy ? "Verificando…" : "Continuar"}
      </button>
    </form>
  );
}

function CodeStep({ kind, challenge, onBack, onDone }: { kind: "signup" | "login"; challenge: CodeChallenge; onBack: () => void; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await empresasApi.verify(kind, challenge.otpId, code);
      onDone();
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className={s.form} onSubmit={submit}>
      <div>
        <h2>Revisa tu correo</h2>
        <div className={s.muted}>Enviamos un código de 6 dígitos a {challenge.maskedEmail}.</div>
      </div>
      <label className={s.field}>
        Código
        <input
          required
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          style={{ letterSpacing: "0.3em", fontSize: 20, textAlign: "center" }}
        />
      </label>
      {err ? <div className={s.error}>{err}</div> : null}
      <button className={s.btn} disabled={busy || code.length !== 6}>
        {busy ? "Verificando…" : "Confirmar"}
      </button>
      <button type="button" className={s.btnGhost} onClick={onBack}>
        Volver
      </button>
    </form>
  );
}

// ───────────── Panel ─────────────

const STATUS_LABEL = {
  email_pending: { t: "Correo sin confirmar", c: s.pill },
  pending_review: { t: "En revisión", c: s.pillWarn },
  approved: { t: "Activa", c: s.pillOk },
  rejected: { t: "Rechazada", c: s.pillBad },
  suspended: { t: "Suspendida", c: s.pillWarn },
  blocked: { t: "Bloqueada", c: s.pillBad },
} as const;

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [data, setData] = useState<Overview | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [qrs, setQrs] = useState<BusinessQr[]>([]);
  const [cards, setCards] = useState<BusinessCard[]>([]);
  const [tab, setTab] = useState<"home" | "qrs" | "send" | "cards">("home");
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [o, p, q, c] = await Promise.all([
        empresasApi.me(),
        empresasApi.payments(),
        empresasApi.qrs().catch(() => ({ items: [] })),
        empresasApi.cards().catch(() => ({ items: [] })),
      ]);
      setData(o);
      setPayments(p.items);
      setQrs(q.items);
      setCards(c.items);
      setErr(null);
    } catch (ex) {
      if (ex instanceof EmpresasApiError && ex.status === 401) {
        logout();
        onLogout();
        return;
      }
      setErr(msg(ex));
    }
  }, [onLogout]);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    const t = setInterval(() => void load(), 20_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [load]);

  if (err && !data) return <div className={s.error}>{err}</div>;
  if (!data) return <div className={s.muted}>Cargando…</div>;
  const b = data.business;
  const st = STATUS_LABEL[b.status];
  const feat = b.features ?? { receiveBreb: true, sendBreb: false, issueCards: false };

  return (
    <>
      <div className={s.spread}>
        <div>
          <div className={s.eyebrow}>Neo Empresas</div>
          <h1 style={{ margin: "4px 0", fontSize: 30 }}>{b.legalName}</h1>
          <div className={s.muted}>
            NIT {b.nit} · {b.email}
          </div>
        </div>
        <span className={`${s.pill} ${st.c}`}>{st.t}</span>
      </div>

      {b.status === "pending_review" ? (
        <div className={s.notice} style={{ marginTop: 20 }}>
          Estamos revisando los documentos de tu empresa. Cuando la aprobemos podrás crear tu llave y QRs Bre-B aquí mismo.
        </div>
      ) : null}
      {b.status === "rejected" || b.status === "suspended" || b.status === "blocked" ? (
        <div className={s.error} style={{ marginTop: 20 }}>
          Tu cuenta no está activa ({st.t}){b.reviewNote ? `: ${b.reviewNote}` : "."} Escríbenos a empresas@neolatam.com.
        </div>
      ) : null}

      <div style={{ display: "flex", gap: 8, marginTop: 20, flexWrap: "wrap" }}>
        <button type="button" className={tab === "home" ? s.btn : s.btnGhost} onClick={() => setTab("home")}>
          Resumen y movimientos
        </button>
        {feat.receiveBreb ? (
          <button type="button" className={tab === "qrs" ? s.btn : s.btnGhost} onClick={() => setTab("qrs")}>
            QRs Bre-B ({qrs.length})
          </button>
        ) : null}
        {feat.sendBreb ? (
          <button type="button" className={tab === "send" ? s.btn : s.btnGhost} onClick={() => setTab("send")}>
            Enviar por Bre-B
          </button>
        ) : null}
        {feat.issueCards ? (
          <button type="button" className={tab === "cards" ? s.btn : s.btnGhost} onClick={() => setTab("cards")}>
            Tarjetas ({cards.filter((c) => c.status !== "canceled").length})
          </button>
        ) : null}
      </div>

      {tab === "home" ? (
        <div className={s.grid}>
          <section className={s.card}>
            <div className={s.muted}>Saldo disponible</div>
            <div className={s.balance}>{formatCop(data.balance.availableMinor)}</div>
            {Number(data.balance.heldMinor) > 0 ? <div className={s.muted}>En proceso: {formatCop(data.balance.heldMinor)}</div> : null}
            <hr style={{ border: 0, borderTop: "1px solid var(--hairline-light)", margin: "18px 0" }} />
            {data.key ? (
              <KeyCard k={data.key} onOpenQrs={feat.receiveBreb ? () => setTab("qrs") : undefined} />
            ) : b.status === "approved" && feat.receiveBreb ? (
              <CreateKey legalName={b.legalName} nit={b.nit} onCreated={load} />
            ) : (
              <div className={s.muted}>El recaudo Bre-B se habilitará cuando tu cuenta esté activa.</div>
            )}
          </section>
          <section className={s.card}>
            <div className={s.spread}>
              <h2>Movimientos</h2>
              <button className={s.btnGhost} onClick={() => void load()}>
                Actualizar
              </button>
            </div>
            {payments.length === 0 ? (
              <p className={s.muted}>Aún no tienes movimientos.</p>
            ) : (
              <table className={s.table} style={{ marginTop: 12 }}>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Detalle</th>
                    <th className={s.right}>Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => {
                    const isOut = p.direction === "out";
                    return (
                      <tr key={p.id}>
                        <td>{new Date(p.createdAt).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}</td>
                        <td>
                          {p.payerName}
                          {p.subtitle ? <div className={s.muted}>{p.subtitle}</div> : null}
                          {p.flagged ? <div className={s.muted}>En revisión</div> : null}
                        </td>
                        <td className={s.right} style={{ color: isOut ? "var(--negative)" : "#0f7a3d", fontWeight: 700 }}>
                          {isOut ? "−" : "+"}
                          {formatCop(p.amountMinor)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        </div>
      ) : tab === "qrs" ? (
        <QrsPanel hasKey={Boolean(data.key?.key)} keyVal={data.key?.key ?? null} qrs={qrs} onCreated={load} />
      ) : tab === "send" ? (
        <SendBrebPanel availableMinor={data.balance.availableMinor} onSent={load} />
      ) : (
        <CardsPanel availableMinor={data.balance.availableMinor} cards={cards} onChanged={load} />
      )}
    </>
  );
}

function CardsPanel({
  availableMinor,
  cards,
  onChanged,
}: {
  availableMinor: string;
  cards: BusinessCard[];
  onChanged: () => Promise<void>;
}) {
  const [recipientName, setRecipientName] = useState("");
  const [label, setLabel] = useState("");
  const [amountCop, setAmountCop] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [fundAmount, setFundAmount] = useState<Record<string, string>>({});

  async function issue(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    const amountMinor = Math.round(Number(amountCop.replace(/\D/g, "")) * 100);
    if (!amountMinor || amountMinor < 100_000) return setErr("El saldo inicial mínimo es $1.000 COP.");
    if (amountMinor > Number(availableMinor)) return setErr("El monto supera tu saldo disponible.");
    setBusy(true);
    try {
      await empresasApi.issueCard({
        recipientName: recipientName.trim(),
        label: label.trim() || undefined,
        amountMinor,
      });
      setRecipientName("");
      setLabel("");
      setAmountCop("");
      await onChanged();
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setBusy(false);
    }
  }

  async function fund(cardId: string) {
    setErr(null);
    const raw = fundAmount[cardId] ?? "";
    const amountMinor = Math.round(Number(raw.replace(/\D/g, "")) * 100);
    if (!amountMinor || amountMinor < 100_000) return setErr("Monto mínimo de recarga: $1.000 COP.");
    setActionId(cardId);
    try {
      await empresasApi.fundCard(cardId, amountMinor);
      setFundAmount((p) => ({ ...p, [cardId]: "" }));
      await onChanged();
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setActionId(null);
    }
  }

  async function changeState(cardId: string, state: "active" | "frozen" | "canceled") {
    setErr(null);
    setActionId(cardId);
    try {
      await empresasApi.setCardState(cardId, state);
      await onChanged();
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setActionId(null);
    }
  }

  async function openLook(cardId: string) {
    setErr(null);
    setActionId(cardId);
    try {
      const r = await empresasApi.cardLookUrl(cardId);
      window.open(r.url, "_blank", "noopener,noreferrer");
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setActionId(null);
    }
  }

  return (
    <div className={s.grid}>
      <section className={s.card}>
        <h2>Generar tarjeta para cliente</h2>
        <p className={s.muted}>
          Crea una tarjeta virtual y establécele su saldo desde tu disponible (<strong>{formatCop(availableMinor)}</strong>).
        </p>
        <form className={s.form} onSubmit={issue} style={{ marginTop: 14 }}>
          <label className={s.field}>
            Nombre del cliente o beneficiario
            <input required value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Sofía Pérez" />
          </label>
          <label className={s.field}>
            Etiqueta (opcional)
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Viáticos · Cliente VIP" maxLength={30} />
          </label>
          <label className={s.field}>
            Saldo inicial en COP
            <input required inputMode="numeric" value={amountCop} onChange={(e) => setAmountCop(e.target.value.replace(/\D/g, ""))} placeholder="100000" />
          </label>
          {err ? <div className={s.error}>{err}</div> : null}
          <button className={s.btn} disabled={busy}>
            {busy ? "Generando tarjeta…" : "Generar tarjeta y asignar saldo"}
          </button>
        </form>
      </section>

      <section className={s.card}>
        <h2>Tarjetas emitidas ({cards.length})</h2>
        {cards.length === 0 ? (
          <p className={s.muted}>Aún no has emitido tarjetas virtuales.</p>
        ) : (
          <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
            {cards.map((c) => {
              const isCanceled = c.status === "canceled";
              const isFrozen = c.status === "frozen";
              return (
                <div key={c.id} style={{ border: "1px solid var(--hairline-light)", borderRadius: 14, padding: 14 }}>
                  <div className={s.spread}>
                    <div>
                      <strong>{c.recipientName}</strong>
                      <div className={s.muted}>
                        {c.brand} •••• {c.lastFour} · {c.label}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontWeight: 800, fontSize: 18 }}>{formatCop(c.allocatedMinor)}</div>
                      <span className={`${s.pill} ${isCanceled ? s.pillBad : isFrozen ? s.pillWarn : s.pillOk}`}>
                        {isCanceled ? "Cancelada" : isFrozen ? "Congelada" : "Activa"}
                      </span>
                    </div>
                  </div>
                  {!isCanceled ? (
                    <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap", alignItems: "center" }}>
                      <input
                        inputMode="numeric"
                        placeholder="Recargar COP"
                        value={fundAmount[c.id] ?? ""}
                        onChange={(e) => setFundAmount((p) => ({ ...p, [c.id]: e.target.value.replace(/\D/g, "") }))}
                        style={{ padding: "7px 10px", borderRadius: 8, border: "1px solid var(--hairline-light)", width: 130 }}
                      />
                      <button type="button" className={s.btnGhost} disabled={actionId === c.id} onClick={() => void fund(c.id)}>
                        + Recargar
                      </button>
                      <button type="button" className={s.btnGhost} disabled={actionId === c.id} onClick={() => void openLook(c.id)}>
                        Ver datos
                      </button>
                      <button
                        type="button"
                        className={s.btnGhost}
                        disabled={actionId === c.id}
                        onClick={() => void changeState(c.id, isFrozen ? "active" : "frozen")}
                      >
                        {isFrozen ? "Reactivar" : "Congelar"}
                      </button>
                      <button
                        type="button"
                        className={s.btnGhost}
                        style={{ color: "var(--negative)" }}
                        disabled={actionId === c.id}
                        onClick={() => void changeState(c.id, "canceled")}
                      >
                        Cancelar y devolver saldo
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function QrsPanel({
  hasKey,
  keyVal,
  qrs,
  onCreated,
}: {
  hasKey: boolean;
  keyVal: string | null;
  qrs: BusinessQr[];
  onCreated: () => Promise<void>;
}) {
  const [usageMode, setUsageMode] = useState<"multiple_use" | "single_use">("multiple_use");
  const [amountCop, setAmountCop] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!hasKey) {
    return (
      <section className={s.card} style={{ marginTop: 20 }}>
        <h2>Primero crea tu llave Bre-B</h2>
        <p className={s.muted}>Ve a “Resumen y movimientos” para crear tu llave Bre-B. Luego podrás generar todos los QRs que necesites.</p>
      </section>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    const amountMinor = amountCop.trim() ? Math.round(Number(amountCop.replace(/\D/g, "")) * 100) : undefined;
    if (usageMode === "single_use" && (!amountMinor || amountMinor < 10_000)) {
      return setErr("Ingresa un monto en COP (mínimo $100).");
    }
    setBusy(true);
    try {
      await empresasApi.createQr({
        usageMode,
        amountMinor,
        expirationSeconds: usageMode === "single_use" ? 86_400 : undefined,
        label: label.trim() || undefined,
      });
      setAmountCop("");
      setLabel("");
      await onCreated();
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={s.grid}>
      <section className={s.card}>
        <h2>Generar nuevo QR Bre-B</h2>
        <p className={s.muted}>Crea QRs reutilizables (para cajas o puntos de venta) o QRs de cobro único con valor fijo para un cliente.</p>
        <form className={s.form} onSubmit={submit} style={{ marginTop: 14 }}>
          <div className={s.tabs}>
            <button type="button" className={`${s.tab} ${usageMode === "multiple_use" ? s.tabOn : ""}`} onClick={() => setUsageMode("multiple_use")}>
              Reutilizable
            </button>
            <button type="button" className={`${s.tab} ${usageMode === "single_use" ? s.tabOn : ""}`} onClick={() => setUsageMode("single_use")}>
              Cobro único (monto fijo)
            </button>
          </div>
          <label className={s.field}>
            Etiqueta / cliente / sucursal (opcional)
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={usageMode === "multiple_use" ? "Caja 1 · Sede Norte" : "Factura #1042"} />
          </label>
          {usageMode === "single_use" ? (
            <label className={s.field}>
              Monto en COP
              <input
                required
                inputMode="numeric"
                value={amountCop}
                onChange={(e) => setAmountCop(e.target.value.replace(/\D/g, ""))}
                placeholder="50000"
              />
            </label>
          ) : null}
          {err ? <div className={s.error}>{err}</div> : null}
          <button className={s.btn} disabled={busy}>
            {busy ? "Generando QR…" : "Generar QR"}
          </button>
        </form>
      </section>

      <section className={s.card}>
        <h2>Tus QRs activos ({qrs.length})</h2>
        {keyVal ? <div className={s.muted} style={{ marginBottom: 12 }}>Llave asociada: <strong>{keyVal}</strong></div> : null}
        {qrs.length === 0 ? (
          <p className={s.muted}>Aún no has generado ningún QR. Crea tu primer QR a la izquierda.</p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 14 }}>
            {qrs.map((q) => (
              <div key={q.id} style={{ border: "1px solid var(--hairline-light)", borderRadius: 14, padding: 14, textAlign: "center" }}>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>
                  {q.label || (q.usageMode === "single_use" ? "Cobro único" : "QR reutilizable")}
                </div>
                {q.amountMinor ? <div style={{ color: "var(--blue)", fontWeight: 800, marginBottom: 8 }}>{formatCop(q.amountMinor)}</div> : null}
                {q.imageDataUrl ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={q.imageDataUrl} alt="QR Bre-B" style={{ width: 170, height: 170, margin: "0 auto", display: "block" }} />
                    <a
                      href={q.imageDataUrl}
                      download={`neo-qr-${q.id}.png`}
                      className={s.btnGhost}
                      style={{ display: "inline-block", marginTop: 10, textDecoration: "none", fontSize: 13 }}
                    >
                      Descargar PNG
                    </a>
                  </>
                ) : (
                  <div className={s.muted}>QR sin imagen</div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SendBrebPanel({ availableMinor, onSent }: { availableMinor: string; onSent: () => Promise<void> }) {
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<BrebTarget | null>(null);
  const [amountCop, setAmountCop] = useState("");
  const [description, setDescription] = useState("");
  const [otp, setOtp] = useState<CodeChallenge | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  async function resolve(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    setDoneMsg(null);
    setBusy(true);
    try {
      const r = await empresasApi.resolveBreb(query.trim());
      setTarget(r);
      setOtp(null);
      setCode("");
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setBusy(false);
    }
  }

  async function requestOtp(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    const amountMinor = Math.round(Number(amountCop.replace(/\D/g, "")) * 100);
    if (!amountMinor || amountMinor < 10_000) return setErr("Monto mínimo: $100 COP.");
    if (amountMinor > Number(availableMinor)) return setErr("El monto supera tu saldo disponible.");
    setBusy(true);
    try {
      setOtp(await empresasApi.sendBrebOtp());
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setBusy(false);
    }
  }

  async function confirmSend(e: FormEvent) {
    e.preventDefault();
    if (!target || !otp) return;
    setErr(null);
    const amountMinor = Math.round(Number(amountCop.replace(/\D/g, "")) * 100);
    setBusy(true);
    try {
      await empresasApi.sendBreb({
        targetKey: target.key,
        targetId: target.targetId,
        holderName: target.holderName,
        amountMinor,
        description: description.trim() || undefined,
        otpId: otp.otpId,
        code,
      });
      setDoneMsg(`Envío de ${formatCop(amountMinor)} a ${target.holderName} iniciado correctamente.`);
      setTarget(null);
      setOtp(null);
      setCode("");
      setQuery("");
      setAmountCop("");
      setDescription("");
      await onSent();
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={s.card} style={{ marginTop: 20, maxWidth: 560 }}>
      <h2>Enviar dinero por Bre-B</h2>
      <div className={s.muted} style={{ marginBottom: 14 }}>
        Saldo disponible: <strong>{formatCop(availableMinor)}</strong>
      </div>
      {doneMsg ? <div className={s.notice} style={{ marginBottom: 14 }}>{doneMsg}</div> : null}

      {!target ? (
        <form className={s.form} onSubmit={resolve}>
          <label className={s.field}>
            Llave Bre-B destino (celular, correo, @llave o NIT)
            <input required value={query} onChange={(e) => setQuery(e.target.value)} placeholder="@ejemplo o 3001234567" />
          </label>
          {err ? <div className={s.error}>{err}</div> : null}
          <button className={s.btn} disabled={busy}>
            {busy ? "Consultando titular…" : "Consultar llave"}
          </button>
        </form>
      ) : !otp ? (
        <form className={s.form} onSubmit={requestOtp}>
          <div className={s.notice}>
            <strong>{target.holderName}</strong>
            <div className={s.muted}>
              {target.key} · {target.bankName}
            </div>
          </div>
          <label className={s.field}>
            Monto en COP
            <input required inputMode="numeric" value={amountCop} onChange={(e) => setAmountCop(e.target.value.replace(/\D/g, ""))} placeholder="50000" />
          </label>
          <label className={s.field}>
            Concepto (opcional)
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Pago proveedor" />
          </label>
          {err ? <div className={s.error}>{err}</div> : null}
          <button className={s.btn} disabled={busy}>
            {busy ? "Enviando código…" : "Solicitar código de autorización al correo"}
          </button>
          <button type="button" className={s.btnGhost} onClick={() => setTarget(null)}>
            Cambiar destinatario
          </button>
        </form>
      ) : (
        <form className={s.form} onSubmit={confirmSend}>
          <div className={s.notice}>
            Enviando <strong>{formatCop(Number(amountCop.replace(/\D/g, "")) * 100)}</strong> a <strong>{target.holderName}</strong> ({target.key}).
            <div className={s.muted}>Ingresa el código de 6 dígitos enviado a {otp.maskedEmail}.</div>
          </div>
          <label className={s.field}>
            Código de autorización
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              placeholder="000000"
              style={{ letterSpacing: "0.3em", fontSize: 20, textAlign: "center" }}
            />
          </label>
          {err ? <div className={s.error}>{err}</div> : null}
          <button className={s.btn} disabled={busy || code.length !== 6}>
            {busy ? "Enviando…" : "Confirmar y enviar"}
          </button>
          <button type="button" className={s.btnGhost} onClick={() => setOtp(null)}>
            Volver
          </button>
        </form>
      )}
    </section>
  );
}

function KeyCard({ k, onOpenQrs }: { k: NonNullable<Overview["key"]>; onOpenQrs?: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <h2>Tu llave Bre-B</h2>
      <div className={s.keyBox}>
        {k.key ? (
          <>
            <div style={{ opacity: 0.7, fontSize: 13 }}>Comparte esta llave con tus clientes</div>
            <div className={s.keyValue}>{k.key}</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                className={s.btnGhost}
                onClick={async () => {
                  await navigator.clipboard.writeText(k.key!);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
              >
                {copied ? "¡Copiada!" : "Copiar llave"}
              </button>
              {onOpenQrs ? (
                <button className={s.btnGhost} onClick={onOpenQrs}>
                  Ver / generar QRs
                </button>
              ) : null}
            </div>
          </>
        ) : (
          <>
            <div className={s.keyValue}>Creando tu llave…</div>
            <div style={{ opacity: 0.7, fontSize: 13 }}>Suele tardar unos segundos. Esta página se actualiza sola.</div>
          </>
        )}
      </div>
    </div>
  );
}

function CreateKey({ legalName, nit, onCreated }: { legalName: string; nit: string; onCreated: () => Promise<void> }) {
  const [kind, setKind] = useState<KeyKind>("name");
  const [value, setValue] = useState(legalName.replace(/\b(S\.?A\.?S\.?|LTDA\.?|S\.?A\.?)\b/gi, "").trim());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const p = previewSuffix(kind, value);

  const pick = (k: KeyKind) => {
    setKind(k);
    setValue(k === "document" ? nit : k === "number" ? "" : legalName.replace(/\b(S\.?A\.?S\.?|LTDA\.?|S\.?A\.?)\b/gi, "").trim());
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!p.ok) return;
    setErr(null);
    setBusy(true);
    try {
      await empresasApi.createKey(kind, value);
      await onCreated();
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={s.form} onSubmit={submit}>
      <div>
        <h2>Crea tu llave Bre-B</h2>
        <div className={s.muted}>Elige con qué quieres que la reconozcan tus clientes.</div>
      </div>
      <div className={s.kinds}>
        {(
          [
            ["name", "Nombre"],
            ["document", "NIT / cédula"],
            ["number", "Número"],
          ] as const
        ).map(([k, label]) => (
          <button type="button" key={k} className={`${s.kind} ${kind === k ? s.kindOn : ""}`} onClick={() => pick(k)}>
            {label}
          </button>
        ))}
      </div>
      <label className={s.field}>
        {kind === "name" ? "Nombre o marca" : kind === "document" ? "NIT o cédula" : "Número (por ejemplo tu celular)"}
        <input value={value} onChange={(e) => setValue(e.target.value)} inputMode={kind === "name" ? "text" : "numeric"} required />
      </label>
      <div className={s.preview}>
        {p.ok ? (
          <>
            Tu llave será: <strong>@XT••••••••{p.value}</strong>
          </>
        ) : (
          <span style={{ color: "var(--negative)" }}>{p.error}</span>
        )}
      </div>
      <div className={s.muted}>
        Bre-B asigna 8 caracteres aleatorios antes de tu texto para que la llave sea única. Máximo 12 letras o números; tildes y espacios se
        eliminan. La llave no se puede cambiar después.
      </div>
      {err ? <div className={s.error}>{err}</div> : null}
      <button className={s.btn} disabled={busy || !p.ok}>
        {busy ? "Creando…" : "Crear llave"}
      </button>
    </form>
  );
}
