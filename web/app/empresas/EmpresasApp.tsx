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
  type CodeChallenge,
  type KeyKind,
  type Overview,
  type Payment,
  type SignupInput,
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

// ───────────── Registro / ingreso ─────────────

function Access({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [challenge, setChallenge] = useState<{ kind: "signup" | "login"; c: CodeChallenge } | null>(null);

  return (
    <div className={s.hero}>
      <section>
        <div className={s.eyebrow}>Neo Empresas · Recaudo Bre-B</div>
        <h1>Recibe pagos de cualquier banco con tu propia llave Bre-B</h1>
        <p>
          Crea la cuenta de tu empresa, elige tu llave y comparte el código con tus clientes. Cada pago llega al instante, 24/7, y lo ves
          reflejado en tu saldo.
        </p>
        <ul className={s.bullets}>
          <li>Llave Bre-B a nombre de tu empresa: con tu nombre, NIT o número.</li>
          <li>Pagos inmediatos desde Nequi, Daviplata, Bancolombia y cualquier entidad Bre-B.</li>
          <li>Panel con saldo y detalle de cada pago recibido.</li>
          <li>Revisamos tu empresa en menos de 24 horas hábiles.</li>
        </ul>
      </section>
      <section className={s.card}>
        {challenge ? (
          <CodeStep
            kind={challenge.kind}
            challenge={challenge.c}
            onBack={() => setChallenge(null)}
            onDone={onDone}
          />
        ) : (
          <>
            <div className={s.tabs} role="tablist">
              <button role="tab" aria-selected={mode === "login"} className={`${s.tab} ${mode === "login" ? s.tabOn : ""}`} onClick={() => setMode("login")}>
                Iniciar sesión
              </button>
              <button role="tab" aria-selected={mode === "signup"} className={`${s.tab} ${mode === "signup" ? s.tabOn : ""}`} onClick={() => setMode("signup")}>
                Crear cuenta
              </button>
            </div>
            {mode === "login" ? (
              <LoginForm onCode={(c) => setChallenge({ kind: "login", c })} />
            ) : (
              <SignupForm onCode={(c) => setChallenge({ kind: "signup", c })} />
            )}
          </>
        )}
      </section>
    </div>
  );
}

function SignupForm({ onCode }: { onCode: (c: CodeChallenge) => void }) {
  const [f, setF] = useState<SignupInput & { confirm: string; accept: boolean }>({
    legalName: "",
    nit: "",
    representativeName: "",
    email: "",
    phone: "",
    password: "",
    confirm: "",
    accept: false,
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF((p) => ({ ...p, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    if (f.password !== f.confirm) return setErr("Las contraseñas no coinciden.");
    if (!f.accept) return setErr("Debes aceptar los términos y la política de privacidad.");
    setBusy(true);
    try {
      const { confirm: _c, accept: _a, ...input } = f;
      void _c;
      void _a;
      onCode(await empresasApi.signup(input));
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={s.form} onSubmit={submit}>
      <div>
        <h2>Crea la cuenta de tu empresa</h2>
        <div className={s.muted}>Te enviaremos un código a tu correo para confirmarlo.</div>
      </div>
      <label className={s.field}>
        Razón social
        <input required value={f.legalName} onChange={set("legalName")} placeholder="Mi Empresa SAS" autoComplete="organization" />
      </label>
      <div className={s.row2}>
        <label className={s.field}>
          NIT
          <input required value={f.nit} onChange={set("nit")} placeholder="901234567-1" inputMode="numeric" />
        </label>
        <label className={s.field}>
          Celular
          <input required value={f.phone} onChange={set("phone")} placeholder="300 123 4567" inputMode="tel" autoComplete="tel" />
        </label>
      </div>
      <label className={s.field}>
        Representante legal (nombre y apellido)
        <input required value={f.representativeName} onChange={set("representativeName")} autoComplete="name" />
      </label>
      <label className={s.field}>
        Correo
        <input required type="email" value={f.email} onChange={set("email")} autoComplete="email" />
      </label>
      <div className={s.row2}>
        <label className={s.field}>
          Contraseña
          <input required type="password" minLength={8} value={f.password} onChange={set("password")} autoComplete="new-password" />
        </label>
        <label className={s.field}>
          Confirmar
          <input required type="password" minLength={8} value={f.confirm} onChange={set("confirm")} autoComplete="new-password" />
        </label>
      </div>
      <div className={s.muted}>Mínimo 8 caracteres, con letras y números.</div>
      <label className={s.muted} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
        <input type="checkbox" checked={f.accept} onChange={set("accept")} style={{ marginTop: 3 }} />
        <span>
          Acepto los <Link href="/terminos/">términos</Link> y la <Link href="/privacidad/">política de privacidad</Link> de Neo.
        </span>
      </label>
      {err ? <div className={s.error}>{err}</div> : null}
      <button className={s.btn} disabled={busy}>
        {busy ? "Enviando código…" : "Crear cuenta"}
      </button>
    </form>
  );
}

function LoginForm({ onCode }: { onCode: (c: CodeChallenge) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
        <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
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
  approved: { t: "Aprobada", c: s.pillOk },
  rejected: { t: "Rechazada", c: s.pillBad },
} as const;

function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [data, setData] = useState<Overview | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [o, p] = await Promise.all([empresasApi.me(), empresasApi.payments()]);
      setData(o);
      setPayments(p.items);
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
          Estamos revisando tu empresa. Escríbenos a <a href="mailto:empresas@neolatam.com">empresas@neolatam.com</a> con el RUT, el certificado
          de cámara de comercio (máx. 30 días) y la cédula del representante legal. Cuando la aprobemos podrás crear tu llave Bre-B aquí mismo.
        </div>
      ) : null}
      {b.status === "rejected" ? (
        <div className={s.error} style={{ marginTop: 20 }}>
          No pudimos aprobar tu empresa{b.reviewNote ? `: ${b.reviewNote}` : "."} Escríbenos a empresas@neolatam.com.
        </div>
      ) : null}

      <div className={s.grid}>
        <section className={s.card}>
          <div className={s.muted}>Saldo disponible</div>
          <div className={s.balance}>{formatCop(data.balance.availableMinor)}</div>
          {Number(data.balance.heldMinor) > 0 ? <div className={s.muted}>En revisión: {formatCop(data.balance.heldMinor)}</div> : null}
          <hr style={{ border: 0, borderTop: "1px solid var(--hairline-light)", margin: "18px 0" }} />
          {data.key ? <KeyCard k={data.key} /> : b.status === "approved" ? <CreateKey legalName={b.legalName} nit={b.nit} onCreated={load} /> : (
            <div className={s.muted}>Tu llave Bre-B estará disponible cuando aprobemos tu empresa.</div>
          )}
        </section>
        <section className={s.card}>
          <div className={s.spread}>
            <h2>Pagos recibidos</h2>
            <button className={s.btnGhost} onClick={() => void load()}>
              Actualizar
            </button>
          </div>
          {payments.length === 0 ? (
            <p className={s.muted}>Aún no has recibido pagos.</p>
          ) : (
            <table className={s.table} style={{ marginTop: 12 }}>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Pagador</th>
                  <th className={s.right}>Valor</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td>{new Date(p.createdAt).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}</td>
                    <td>
                      {p.payerName}
                      {p.flagged ? <div className={s.muted}>En revisión</div> : null}
                    </td>
                    <td className={s.right}>{formatCop(p.amountMinor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </>
  );
}

function KeyCard({ k }: { k: NonNullable<Overview["key"]> }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <h2>Tu llave Bre-B</h2>
      <div className={s.keyBox}>
        {k.key ? (
          <>
            <div style={{ opacity: 0.7, fontSize: 13 }}>Comparte esta llave con tus clientes</div>
            <div className={s.keyValue}>{k.key}</div>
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
