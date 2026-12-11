"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/admin/session";
import { useLoad } from "@/lib/admin/useLoad";
import type { AdminBusiness, BusinessStatus, CreateBusinessInput } from "@/lib/admin/types";
import { Badge, css as s, Empty, ErrorBox, errorMessage, GuardedButton, Kpi, Money, PageHead, Panel, ReasonDialog, Skeleton, useToast } from "../ui";

const STATUS: Record<BusinessStatus, { label: string; tone: "neutral" | "warn" | "ok" | "bad" }> = {
  email_pending: { label: "Correo sin confirmar", tone: "neutral" },
  pending_review: { label: "En revisión", tone: "warn" },
  approved: { label: "Aprobada", tone: "ok" },
  rejected: { label: "Rechazada", tone: "bad" },
};

const KIND: Record<string, string> = { name: "Nombre", document: "Cédula/NIT", number: "Número" };

const EMPTY_FORM: CreateBusinessInput = {
  legalName: "",
  nit: "",
  representativeName: "",
  email: "",
  phone: "",
  password: "",
  note: "",
};

/** Cuentas de empresa de empresas.neolatam.com: alta desde admin, aprobación y llave Bre-B (Mono). */
export function BusinessesAdminView() {
  const { api, can } = useSession();
  const toast = useToast();
  const [status, setStatus] = useState<BusinessStatus | "">("");
  const [reviewing, setReviewing] = useState<{ b: AdminBusiness; decision: "approved" | "rejected" } | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<CreateBusinessInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const { data, error, loading, reload } = useLoad((a) => a.businesses(status || undefined), [status, refreshTick]);
  const all = useLoad((a) => a.businesses(), [status, reviewing === null, refreshTick]);

  const counts = (all.data?.items ?? []).reduce<Record<string, number>>((acc, b) => {
    acc[b.status] = (acc[b.status] ?? 0) + 1;
    return acc;
  }, {});

  async function submitNew(e: FormEvent) {
    e.preventDefault();
    if (!api) return;
    setFormErr(null);
    setSaving(true);
    try {
      const created = await api.createBusiness(form);
      toast(`Empresa ${created.legalName} creada y aprobada`);
      setForm(EMPTY_FORM);
      setCreating(false);
      setRefreshTick((t) => t + 1);
    } catch (ex) {
      setFormErr(errorMessage(ex));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHead
        title="Neo Empresas"
        sub="Crea cuentas de empresa (quedan aprobadas de inmediato) para que ingresen en empresas.neolatam.com, generen su llave Bre-B (Mono) y reciban pagos en su saldo COP."
        actions={
          <>
            <GuardedButton
              allowed={can("compliance:decide")}
              className={s.btnPrimary}
              onClick={() => {
                setFormErr(null);
                setCreating((v) => !v);
              }}
            >
              {creating ? "Cerrar formulario" : "+ Nueva empresa"}
            </GuardedButton>
            <GuardedButton
              allowed={can("treasury:write")}
              disabled={syncing}
              onClick={async () => {
                if (!api) return;
                setSyncing(true);
                try {
                  const r = await api.reconcileBusinesses();
                  toast(`Conciliado: ${r.keys} llaves, ${r.credited} pagos nuevos`);
                  void reload(true);
                } catch (ex) {
                  toast(errorMessage(ex));
                } finally {
                  setSyncing(false);
                }
              }}
            >
              {syncing ? "Conciliando…" : "Conciliar pagos con Mono"}
            </GuardedButton>
          </>
        }
      />
      {creating ? (
        <Panel title="Crear cuenta de empresa (aprobada de inmediato)">
          <form onSubmit={submitNew} style={{ display: "grid", gap: 12, maxWidth: 720 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label className={s.field}>
                <span>Razón social</span>
                <input
                  className={s.input}
                  required
                  value={form.legalName}
                  onChange={(e) => setForm((p) => ({ ...p, legalName: e.target.value }))}
                  placeholder="Mi Empresa SAS"
                />
              </label>
              <label className={s.field}>
                <span>NIT</span>
                <input
                  className={s.input}
                  required
                  value={form.nit}
                  onChange={(e) => setForm((p) => ({ ...p, nit: e.target.value }))}
                  placeholder="901234567-1"
                />
              </label>
              <label className={s.field}>
                <span>Representante legal (nombre y apellido)</span>
                <input
                  className={s.input}
                  required
                  value={form.representativeName}
                  onChange={(e) => setForm((p) => ({ ...p, representativeName: e.target.value }))}
                  placeholder="Juan Pérez"
                />
              </label>
              <label className={s.field}>
                <span>Celular (10 dígitos)</span>
                <input
                  className={s.input}
                  required
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="3001234567"
                />
              </label>
              <label className={s.field}>
                <span>Correo (recibirá códigos OTP al ingresar)</span>
                <input
                  className={s.input}
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="pagos@empresa.com"
                />
              </label>
              <label className={s.field}>
                <span>Contraseña inicial (mín. 8, letras y números)</span>
                <input
                  className={s.input}
                  type="text"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Empresa2026!"
                />
              </label>
            </div>
            <label className={s.field}>
              <span>Nota interna (opcional)</span>
              <input
                className={s.input}
                value={form.note ?? ""}
                onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
                placeholder="RUT y cámara verificados"
              />
            </label>
            {formErr ? <ErrorBox message={formErr} /> : null}
            <div className={s.row}>
              <button type="submit" className={`${s.btn} ${s.btnPrimary}`} disabled={saving}>
                {saving ? "Creando…" : "Crear empresa"}
              </button>
              <button type="button" className={s.btn} onClick={() => setCreating(false)}>
                Cancelar
              </button>
            </div>
          </form>
        </Panel>
      ) : null}
      <div className={s.kpis}>
        <Kpi label="En revisión" value={counts.pending_review ?? 0} />
        <Kpi label="Aprobadas" value={counts.approved ?? 0} />
        <Kpi label="Con llave Bre-B" value={(all.data?.items ?? []).filter((b) => b.key).length} />
        <Kpi label="Correo sin confirmar" value={counts.email_pending ?? 0} />
      </div>
      <Panel bodyless>
        <div className={s.filters}>
          <select className={s.select} value={status} onChange={(e) => setStatus(e.target.value as BusinessStatus | "")} aria-label="Estado">
            <option value="">Estado: todas</option>
            {Object.entries(STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
        {error ? (
          <div style={{ padding: 16 }}>
            <ErrorBox message={error} onRetry={() => void reload()} />
          </div>
        ) : loading && !data ? (
          <Skeleton rows={6} />
        ) : data && data.items.length === 0 ? (
          <Empty>No hay empresas con ese estado.</Empty>
        ) : data ? (
          <div className={s.tableWrap} style={{ opacity: loading ? 0.6 : 1 }}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Empresa</th>
                  <th>Representante</th>
                  <th>Estado</th>
                  <th>Llave Bre-B</th>
                  <th className={s.right}>Saldo</th>
                  <th>Registro</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <Link href={`/admin-portal/customers/?id=${b.id}`}>
                        <strong>{b.legalName}</strong>
                      </Link>
                      <div className={s.faint} style={{ fontSize: 12 }}>NIT {b.nit}</div>
                    </td>
                    <td>
                      {b.representativeName}
                      <div className={s.faint} style={{ fontSize: 12 }}>
                        {b.email} · {b.phone}
                      </div>
                    </td>
                    <td>
                      <Badge tone={STATUS[b.status].tone}>{STATUS[b.status].label}</Badge>
                      {b.reviewNote ? <div className={s.faint} style={{ fontSize: 12 }}>{b.reviewNote}</div> : null}
                    </td>
                    <td>
                      {b.key ? (
                        <>
                          <span className={s.num}>{b.key.key ?? "Aprovisionando…"}</span>
                          <div className={s.faint} style={{ fontSize: 12 }}>
                            {b.key.kind ? KIND[b.key.kind] : ""} · {b.key.collectionId}
                          </div>
                        </>
                      ) : (
                        <span className={s.faint}>—</span>
                      )}
                    </td>
                    <td className={s.right}>
                      <Money minor={Number(b.balanceMinor)} currency="COP" />
                    </td>
                    <td className={s.faint}>{formatDateTime(b.createdAt)}</td>
                    <td className={s.right}>
                      {b.status === "pending_review" || b.status === "rejected" ? (
                        <GuardedButton allowed={can("compliance:decide")} onClick={() => setReviewing({ b, decision: "approved" })}>
                          Aprobar
                        </GuardedButton>
                      ) : null}{" "}
                      {b.status === "pending_review" ? (
                        <GuardedButton allowed={can("compliance:decide")} className={s.btnDanger} onClick={() => setReviewing({ b, decision: "rejected" })}>
                          Rechazar
                        </GuardedButton>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </Panel>
      <ReasonDialog
        open={reviewing !== null}
        title={reviewing?.decision === "approved" ? "Aprobar empresa" : "Rechazar empresa"}
        description={
          reviewing ? (
            <>
              <strong>{reviewing.b.legalName}</strong> (NIT {reviewing.b.nit}).{" "}
              {reviewing.decision === "approved"
                ? "Podrá crear su llave Bre-B y recibir pagos. Confirma que verificaste RUT, cámara de comercio y cédula del representante."
                : "No podrá crear llave ni recibir pagos. El motivo se le muestra en su panel."}
            </>
          ) : null
        }
        confirmLabel={reviewing?.decision === "approved" ? "Aprobar" : "Rechazar"}
        danger={reviewing?.decision === "rejected"}
        onClose={() => setReviewing(null)}
        onConfirm={async (reason) => {
          if (!api || !reviewing) return;
          await api.reviewBusiness(reviewing.b.id, reviewing.decision, reason);
          toast(reviewing.decision === "approved" ? "Empresa aprobada" : "Empresa rechazada");
          setReviewing(null);
          void reload(true);
        }}
      />
    </>
  );
}
