"use client";

import Link from "next/link";
import { useState } from "react";
import { formatDateTime } from "@/lib/format";
import { useSession } from "@/lib/admin/session";
import { useLoad } from "@/lib/admin/useLoad";
import type { AdminBusiness, BusinessStatus } from "@/lib/admin/types";
import { Badge, css as s, Empty, ErrorBox, errorMessage, GuardedButton, Kpi, Money, PageHead, Panel, ReasonDialog, Skeleton, useToast } from "../ui";

const STATUS: Record<BusinessStatus, { label: string; tone: "neutral" | "warn" | "ok" | "bad" }> = {
  email_pending: { label: "Correo sin confirmar", tone: "neutral" },
  pending_review: { label: "En revisión", tone: "warn" },
  approved: { label: "Aprobada", tone: "ok" },
  rejected: { label: "Rechazada", tone: "bad" },
};

const KIND: Record<string, string> = { name: "Nombre", document: "Cédula/NIT", number: "Número" };

/** Cuentas de empresa creadas en neolatam.com/empresas: aprobación manual y llave Bre-B (Mono). */
export function BusinessesAdminView() {
  const { api, can } = useSession();
  const toast = useToast();
  const [status, setStatus] = useState<BusinessStatus | "">("pending_review");
  const [reviewing, setReviewing] = useState<{ b: AdminBusiness; decision: "approved" | "rejected" } | null>(null);
  const [syncing, setSyncing] = useState(false);
  const { data, error, loading, reload } = useLoad((a) => a.businesses(status || undefined), [status]);
  const all = useLoad((a) => a.businesses(), [status, reviewing === null]);

  const counts = (all.data?.items ?? []).reduce<Record<string, number>>((acc, b) => {
    acc[b.status] = (acc[b.status] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <>
      <PageHead
        title="Neo Empresas"
        sub="Empresas registradas en empresas.neolatam.com. Revisa RUT/cámara de comercio por fuera y aprueba: al aprobarla, la empresa puede crear su llave Bre-B de recaudo (Mono) y los pagos se acreditan a su saldo COP."
        actions={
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
        }
      />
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
