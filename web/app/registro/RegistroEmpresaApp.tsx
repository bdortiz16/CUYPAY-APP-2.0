"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";
import { Isotype } from "@/components/site/Logo";
import { empresasApi, EmpresasApiError, type InviteInfo } from "@/lib/empresas/api";
import s from "../empresas/empresas.module.css";

const msg = (e: unknown) => (e instanceof EmpresasApiError || e instanceof Error ? e.message : "Ocurrió un error inesperado.");

/** Comprime la foto del documento en el navegador (máx. 1400 px, JPEG 0.82) para subida rápida y segura. */
async function compressImage(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("No se pudo leer la imagen."));
    r.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("Archivo de imagen inválido."));
    i.src = dataUrl;
  });
  const maxDim = 1400;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.82);
}

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function RegistroEmpresaApp() {
  const [token, setToken] = useState<string | null>(null);
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{ legalName: string } | null>(null);

  // Datos empresa y representante
  const [legalName, setLegalName] = useState("");
  const [nit, setNit] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [representativeName, setRepresentativeName] = useState("");
  const [docType, setDocType] = useState<"CC" | "CE" | "PA" | "NIT">("CC");
  const [docNumber, setDocNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [accept, setAccept] = useState(false);

  // Documentos frente y reverso
  const [frontUrl, setFrontUrl] = useState<string | null>(null);
  const [backUrl, setBackUrl] = useState<string | null>(null);

  // Verificación correo
  const [email, setEmail] = useState("");
  const [emailOtpId, setEmailOtpId] = useState<string | null>(null);
  const [emailCode, setEmailCode] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);

  // Verificación celular
  const [phone, setPhone] = useState("");
  const [phoneOtpId, setPhoneOtpId] = useState<string | null>(null);
  const [phoneCode, setPhoneCode] = useState("");
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [phoneBusy, setPhoneBusy] = useState(false);

  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const tk = sp.get("token")?.trim() || "";
    const t = setTimeout(() => {
      if (!tk) {
        setLoadErr("Falta el token de invitación. Solicita un enlace de registro a empresas@neolatam.com.");
        return;
      }
      setToken(tk);
      empresasApi
        .inviteInfo(tk)
        .then((res) => {
          setInfo(res);
          if (res.hintCompanyName) setLegalName(res.hintCompanyName);
          if (res.hintEmail) setEmail(res.hintEmail);
        })
        .catch((ex) => setLoadErr(msg(ex)));
    }, 0);
    return () => clearTimeout(t);
  }, []);

  async function sendEmailOtp() {
    if (!token || !email.trim()) return;
    setErr(null);
    setEmailBusy(true);
    try {
      const r = await empresasApi.inviteSendEmailOtp(token, email);
      setEmailOtpId(r.otpId);
      setEmailVerified(false);
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setEmailBusy(false);
    }
  }

  async function verifyEmailOtp() {
    if (!token || !emailOtpId || emailCode.length !== 6) return;
    setErr(null);
    setEmailBusy(true);
    try {
      await empresasApi.inviteVerifyEmailOtp(token, emailOtpId, email, emailCode);
      setEmailVerified(true);
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setEmailBusy(false);
    }
  }

  async function sendPhoneOtp() {
    if (!token || !phone.trim()) return;
    setErr(null);
    setPhoneBusy(true);
    try {
      const r = await empresasApi.inviteSendPhoneOtp(token, phone);
      setPhoneOtpId(r.otpId);
      setPhoneVerified(false);
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setPhoneBusy(false);
    }
  }

  async function verifyPhoneOtp() {
    if (!token || !phoneOtpId || phoneCode.length !== 6) return;
    setErr(null);
    setPhoneBusy(true);
    try {
      await empresasApi.inviteVerifyPhoneOtp(token, phoneOtpId, phone, phoneCode);
      setPhoneVerified(true);
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setPhoneBusy(false);
    }
  }

  async function onPickFile(side: "front" | "back", file?: File) {
    if (!file) return;
    setErr(null);
    try {
      const compressed = await compressImage(file);
      if (side === "front") setFrontUrl(compressed);
      else setBackUrl(compressed);
    } catch (ex) {
      setErr(msg(ex));
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setErr(null);
    if (!emailVerified || !emailOtpId) return setErr("Debes verificar tu correo con el código de 6 dígitos.");
    if (!phoneVerified || !phoneOtpId) return setErr("Debes verificar tu celular con el código de 6 dígitos.");
    if (!frontUrl || !backUrl) return setErr("Sube la foto del documento de identidad por ambos lados (frente y reverso).");
    if (password !== confirm) return setErr("Las contraseñas no coinciden.");
    if (!accept) return setErr("Debes aceptar los términos y la política de privacidad.");

    setBusy(true);
    try {
      const res = await empresasApi.inviteComplete(token, {
        legalName,
        nit,
        address,
        city,
        representativeName,
        representativeDocType: docType,
        representativeDocNumber: docNumber,
        email,
        emailOtpId,
        phone,
        phoneOtpId,
        password,
        idFrontDataUrl: frontUrl,
        idBackDataUrl: backUrl,
      });
      setSubmitted({ legalName: res.legalName });
    } catch (ex) {
      setErr(msg(ex));
    } finally {
      setBusy(false);
    }
  }

  const pwOkLen = password.length >= 8;
  const pwOkChars = /[A-Za-z]/.test(password) && /\d/.test(password);
  const pwMatch = password.length > 0 && password === confirm;

  return (
    <div className={s.shell}>
      <header className={s.top}>
        <Link href="/empresas/" className={s.brand}>
          <Isotype size={24} />
          <span>neo</span>
          <small>Empresas · Registro</small>
        </Link>
        <a href="https://www.neolatam.com" className={s.muted}>
          neolatam.com
        </a>
      </header>
      <main className={s.wrap} style={{ maxWidth: 740 }}>
        {loadErr ? (
          <section className={s.card}>
            <h2>Enlace no disponible</h2>
            <p className={s.muted}>{loadErr}</p>
            <Link href="/empresas/" className={s.btnGhost} style={{ display: "inline-block", marginTop: 10 }}>
              Ir a Iniciar sesión
            </Link>
          </section>
        ) : submitted ? (
          <section className={s.card}>
            <div className={s.eyebrow}>Solicitud enviada</div>
            <h1 style={{ fontSize: 28, margin: "8px 0 12px" }}>Recibimos los datos de {submitted.legalName}</h1>
            <p className={s.muted} style={{ fontSize: 15, lineHeight: 1.6 }}>
              Nuestro equipo revisará tu información y el documento de identidad. Cuando aprobemos tu cuenta te avisaremos para que
              ingreses en <strong>empresas.neolatam.com</strong> con tu correo y contraseña.
            </p>
            <Link href="/empresas/" className={s.btn} style={{ display: "inline-block", marginTop: 16, textDecoration: "none" }}>
              Ir a empresas.neolatam.com
            </Link>
          </section>
        ) : !info ? (
          <div className={s.muted}>Validando enlace de invitación…</div>
        ) : (
          <section className={s.card} style={{ padding: "28px 28px 32px" }}>
            <div className={s.eyebrow}>Invitación privada · Neo Empresas</div>
            <h1 style={{ fontSize: 26, margin: "6px 0 6px", letterSpacing: "-0.02em" }}>Completa el registro de tu empresa</h1>
            <p className={s.muted} style={{ margin: "0 0 22px", lineHeight: 1.5 }}>
              Diligencia los datos, verifica tu correo y celular, y adjunta el documento de identidad del representante por ambos lados.
            </p>

            <form className={s.form} onSubmit={submit}>
              <div className={`${s.sectionHead} ${s.sectionHeadFirst}`}>
                <span className={s.stepNum}>1</span>
                <h2 className={s.sectionTitle}>Datos de la empresa</h2>
              </div>
              <div className={s.row2}>
                <label className={s.field}>
                  Razón social
                  <input required value={legalName} onChange={(e) => setLegalName(e.target.value)} placeholder="Mi Empresa SAS" />
                </label>
                <label className={s.field}>
                  NIT
                  <input required value={nit} onChange={(e) => setNit(e.target.value)} placeholder="901234567-1" inputMode="numeric" />
                </label>
              </div>
              <div className={s.row2}>
                <label className={s.field}>
                  Dirección
                  <input required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Calle 93 # 14-20 Of 401" />
                </label>
                <label className={s.field}>
                  Ciudad
                  <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="Bogotá" />
                </label>
              </div>

              <div className={s.sectionHead}>
                <span className={s.stepNum}>2</span>
                <h2 className={s.sectionTitle}>Representante legal y documento</h2>
              </div>
              <label className={s.field}>
                Nombre completo (nombre y apellido)
                <input required value={representativeName} onChange={(e) => setRepresentativeName(e.target.value)} placeholder="Laura Martínez" />
              </label>
              <div className={s.row2}>
                <label className={s.field}>
                  Tipo de documento
                  <select value={docType} onChange={(e) => setDocType(e.target.value as "CC" | "CE" | "PA" | "NIT")}>
                    <option value="CC">Cédula de ciudadanía (CC)</option>
                    <option value="CE">Cédula de extranjería (CE)</option>
                    <option value="PA">Pasaporte (PA)</option>
                    <option value="NIT">NIT</option>
                  </select>
                </label>
                <label className={s.field}>
                  Número de documento
                  <input required value={docNumber} onChange={(e) => setDocNumber(e.target.value)} placeholder="1020304050" />
                </label>
              </div>

              <div className={s.row2}>
                <div className={s.field}>
                  <span>Documento — Frente (JPG/PNG)</span>
                  <div className={s.uploadBox}>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void onPickFile("front", e.target.files?.[0])} />
                    {frontUrl ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={frontUrl} alt="Vista previa frente" style={{ width: "100%", maxHeight: 150, objectFit: "cover", borderRadius: 8 }} />
                        <span className={s.muted} style={{ fontSize: 12 }}>Haz clic para cambiar la foto</span>
                      </>
                    ) : (
                      <>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--blue)" strokeWidth="1.8" aria-hidden>
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="17 8 12 3 7 8" />
                          <line x1="12" y1="3" x2="12" y2="15" />
                        </svg>
                        <strong style={{ fontSize: 13, color: "var(--blue)" }}>Subir foto del frente</strong>
                        <span className={s.muted} style={{ fontSize: 12 }}>JPG, PNG o WebP</span>
                      </>
                    )}
                  </div>
                </div>
                <div className={s.field}>
                  <span>Documento — Reverso (JPG/PNG)</span>
                  <div className={s.uploadBox}>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void onPickFile("back", e.target.files?.[0])} />
                    {backUrl ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={backUrl} alt="Vista previa reverso" style={{ width: "100%", maxHeight: 150, objectFit: "cover", borderRadius: 8 }} />
                        <span className={s.muted} style={{ fontSize: 12 }}>Haz clic para cambiar la foto</span>
                      </>
                    ) : (
                      <>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--blue)" strokeWidth="1.8" aria-hidden>
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="17 8 12 3 7 8" />
                          <line x1="12" y1="3" x2="12" y2="15" />
                        </svg>
                        <strong style={{ fontSize: 13, color: "var(--blue)" }}>Subir foto del reverso</strong>
                        <span className={s.muted} style={{ fontSize: 12 }}>JPG, PNG o WebP</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className={s.sectionHead}>
                <span className={s.stepNum}>3</span>
                <h2 className={s.sectionTitle}>Verificación de correo y celular</h2>
              </div>

              <div className={s.verifyCard}>
                <div className={s.verifyRow}>
                  <label className={s.field}>
                    <span>
                      Correo corporativo{" "}
                      {emailVerified ? <span className={`${s.pill} ${s.pillOk}`} style={{ marginLeft: 6 }}>Verificado ✓</span> : null}
                    </span>
                    <input
                      required
                      type="email"
                      value={email}
                      disabled={emailVerified}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setEmailOtpId(null);
                      }}
                      placeholder="gerencia@empresa.com"
                    />
                  </label>
                  {!emailVerified ? (
                    <button type="button" className={s.btnGhost} style={{ height: 42 }} disabled={emailBusy || !email.trim()} onClick={() => void sendEmailOtp()}>
                      {emailBusy ? "Enviando…" : emailOtpId ? "Reenviar código" : "Enviar código"}
                    </button>
                  ) : null}
                </div>
                {emailOtpId && !emailVerified ? (
                  <div className={s.verifyRow}>
                    <input
                      value={emailCode}
                      onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="Código de 6 dígitos"
                      inputMode="numeric"
                      style={{ padding: "10px 14px", borderRadius: 10, border: "1px solid var(--hairline-light)", letterSpacing: "0.2em", fontSize: 15, width: "100%", boxSizing: "border-box" }}
                    />
                    <button type="button" className={s.btn} style={{ padding: "10px 16px" }} disabled={emailBusy || emailCode.length !== 6} onClick={() => void verifyEmailOtp()}>
                      Verificar correo
                    </button>
                  </div>
                ) : null}
              </div>

              <div className={s.verifyCard}>
                <div className={s.verifyRow}>
                  <label className={s.field}>
                    <span>
                      Celular (10 dígitos){" "}
                      {phoneVerified ? <span className={`${s.pill} ${s.pillOk}`} style={{ marginLeft: 6 }}>Verificado ✓</span> : null}
                    </span>
                    <input
                      required
                      value={phone}
                      disabled={phoneVerified}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        setPhoneOtpId(null);
                      }}
                      placeholder="300 123 4567"
                      inputMode="tel"
                    />
                  </label>
                  {!phoneVerified ? (
                    <button type="button" className={s.btnGhost} style={{ height: 42 }} disabled={phoneBusy || phone.replace(/\D/g, "").length < 10} onClick={() => void sendPhoneOtp()}>
                      {phoneBusy ? "Enviando…" : phoneOtpId ? "Reenviar código" : "Enviar código"}
                    </button>
                  ) : null}
                </div>
                {phoneOtpId && !phoneVerified ? (
                  <div className={s.verifyRow}>
                    <input
                      value={phoneCode}
                      onChange={(e) => setPhoneCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="Código de 6 dígitos"
                      inputMode="numeric"
                      style={{ padding: "10px 14px", borderRadius: 10, border: "1px solid var(--hairline-light)", letterSpacing: "0.2em", fontSize: 15, width: "100%", boxSizing: "border-box" }}
                    />
                    <button type="button" className={s.btn} style={{ padding: "10px 16px" }} disabled={phoneBusy || phoneCode.length !== 6} onClick={() => void verifyPhoneOtp()}>
                      Verificar celular
                    </button>
                  </div>
                ) : null}
              </div>

              <div className={s.sectionHead}>
                <span className={s.stepNum}>4</span>
                <h2 className={s.sectionTitle}>Contraseña de acceso</h2>
              </div>
              <div className={s.row2}>
                <label className={s.field}>
                  Contraseña
                  <div className={s.pwWrap}>
                    <input
                      required
                      type={showPw ? "text" : "password"}
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Mínimo 8 caracteres"
                    />
                    <button
                      type="button"
                      className={s.pwToggle}
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? "Ocultar contraseña" : "Ver contraseña"}
                    >
                      <EyeIcon open={showPw} />
                    </button>
                  </div>
                </label>
                <label className={s.field}>
                  Confirmar contraseña
                  <div className={s.pwWrap}>
                    <input
                      required
                      type={showConfirm ? "text" : "password"}
                      minLength={8}
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Repite tu contraseña"
                    />
                    <button
                      type="button"
                      className={s.pwToggle}
                      onClick={() => setShowConfirm((v) => !v)}
                      aria-label={showConfirm ? "Ocultar confirmación" : "Ver confirmación"}
                    >
                      <EyeIcon open={showConfirm} />
                    </button>
                  </div>
                </label>
              </div>
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12 }}>
                <span style={{ color: pwOkLen ? "#0f7a3d" : "var(--ink-3)" }}>{pwOkLen ? "✓" : "•"} Mínimo 8 caracteres</span>
                <span style={{ color: pwOkChars ? "#0f7a3d" : "var(--ink-3)" }}>{pwOkChars ? "✓" : "•"} Letras y números</span>
                <span style={{ color: pwMatch ? "#0f7a3d" : "var(--ink-3)" }}>{pwMatch ? "✓" : "•"} Contraseñas coinciden</span>
              </div>

              <label className={s.muted} style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 4 }}>
                <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} style={{ marginTop: 3 }} />
                <span>
                  Acepto los <Link href="/terminos/">términos</Link> y la <Link href="/privacidad/">política de privacidad</Link> de Neo.
                </span>
              </label>

              {err ? <div className={s.error}>{err}</div> : null}
              <button className={s.btn} disabled={busy}>
                {busy ? "Enviando solicitud…" : "Enviar solicitud de registro"}
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
