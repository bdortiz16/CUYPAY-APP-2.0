import { presentTransaction } from '../domain/presenters.js';
import type { PixKey, PixKeyType, Transaction, User } from '../domain/types.js';
import { newId } from '../lib/clock.js';
import { AppError } from '../lib/errors.js';
import { applySpread, convertMinor, invertRate, rateToNumber, toSafeNumber } from '../lib/money.js';
import type { AdminContext, AuditService } from './admin/audit.js';
import type { AdminPresenter } from './admin/presenters.js';
import type { KeyedMutex, ServiceDeps } from './deps.js';
import { requireKycApproved } from './kyc.js';
import type { LedgerService } from './ledger.js';
import type { LimitsService } from './limits.js';
import { assertNotFrozen, getCustomerControl, getFxSettings } from './runtime-config.js';

/**
 * Recepción de BRL por Pix.
 *
 * Fase 1 (sin API de socio Pix — ver TODO(brl-partner) en adapters/brl/provider.ts):
 *  1. El cliente solicita una llave Pix desde la app (`requested`).
 *  2. Un admin asigna manualmente una llave de la cuenta del negocio en Brasil (`active`).
 *  3. Cuando llega un pago Pix, el admin lo registra en el portal; el backend convierte
 *     BRL→COP con la tasa media y el spread configurado (en contra del cliente) y acredita COP.
 *
 * TODO(pix-partner): reemplazar el registro manual por webhook/sondeo del socio Pix, con
 * asignación automática de llaves (EVP) por cliente.
 */

export type PixKeyStatusJson = 'none' | 'requested' | 'active' | 'rejected';

/** Contrato `GET /v1/pix/key` y `POST /v1/pix/key/request` (la app iOS depende de esta forma). */
export function presentPixKey(k: PixKey | null) {
  const visible = k && k.status !== 'revoked' ? k : null;
  const active = visible?.status === 'active';
  return {
    status: (visible ? visible.status : 'none') as PixKeyStatusJson,
    id: visible?.id ?? null,
    key: active ? visible!.keyValue : null,
    keyType: active ? visible!.keyType : null,
    holderName: active ? visible!.holderName : null,
    bankName: active ? visible!.bankName : null,
    requestedAt: visible ? visible.requestedAt.toISOString() : null,
    assignedAt: active && visible!.assignedAt ? visible!.assignedAt.toISOString() : null,
    rejectionReason: visible?.status === 'rejected' ? visible.rejectionReason : null,
  };
}
export type PixKeyJson = ReturnType<typeof presentPixKey>;

export interface PixAssignInput {
  key: string;
  keyType: PixKeyType;
  holderName: string;
  bankName?: string | null;
}

export interface PixDepositInput {
  amountBrlMinor: number;
  payerName?: string | null;
  reference: string;
}

export class PixService {
  constructor(
    private readonly d: ServiceDeps,
    private readonly ledger: LedgerService,
    private readonly limits: LimitsService,
    private readonly audit: AuditService,
    private readonly mutex: KeyedMutex,
  ) {}

  // ───────────── Cliente ─────────────

  async get(userId: string): Promise<PixKeyJson> {
    return presentPixKey(await this.d.repos.pixKeys.latestByUser(userId));
  }

  /** Idempotente: si ya hay una solicitud o llave activa la devuelve; si no, crea una nueva solicitud. */
  async request(user: User): Promise<PixKeyJson> {
    requireKycApproved(user);
    await assertNotFrozen(this.d, user.id);
    return this.mutex.run(user.id, async () => {
      const latest = await this.d.repos.pixKeys.latestByUser(user.id);
      if (latest && (latest.status === 'requested' || latest.status === 'active')) return presentPixKey(latest);
      const now = this.d.clock.now();
      const k: PixKey = {
        id: newId('pix', now),
        userId: user.id,
        status: 'requested',
        keyValue: null,
        keyType: null,
        holderName: null,
        bankName: null,
        rejectionReason: null,
        requestedAt: now,
        assignedAt: null,
        assignedBy: null,
        updatedAt: now,
      };
      await this.d.repos.pixKeys.create(k);
      this.d.logger.info({ userId: user.id, pixKeyId: k.id }, 'pix key requested');
      return presentPixKey(k);
    });
  }

  // ───────────── Portal admin ─────────────

  private async mustGet(id: string): Promise<PixKey> {
    const k = await this.d.repos.pixKeys.byId(id);
    if (!k) throw new AppError('NOT_FOUND', 'Llave Pix no encontrada');
    return k;
  }

  async presentAdmin(k: PixKey, p: AdminPresenter) {
    const u = await p.user(k.userId);
    return {
      id: k.id,
      customerId: k.userId,
      customerName: await p.customerName(k.userId),
      customerEmail: u ? p.email(u.email) : null,
      customerPhone: u ? p.phone(u.phone) : null,
      kycStatus: u?.kycStatus ?? null,
      status: k.status,
      key: k.keyValue,
      keyType: k.keyType,
      holderName: k.holderName,
      bankName: k.bankName,
      rejectionReason: k.rejectionReason,
      requestedAt: k.requestedAt.toISOString(),
      assignedAt: k.assignedAt?.toISOString() ?? null,
      assignedBy: k.assignedBy,
      updatedAt: k.updatedAt.toISOString(),
    };
  }

  async adminList(status: PixKey['status'] | undefined, p: AdminPresenter) {
    const all = await this.d.repos.pixKeys.listAll();
    const rows = status ? all.filter((k) => k.status === status) : all;
    const items = [];
    for (const k of rows.slice(0, 500)) items.push(await this.presentAdmin(k, p));
    const counts = { requested: 0, active: 0, rejected: 0, revoked: 0 };
    for (const k of all) counts[k.status]++;
    return { items, counts };
  }

  async assign(ctx: AdminContext, id: string, input: PixAssignInput, p: AdminPresenter) {
    const k = await this.mustGet(id);
    if (k.status !== 'requested' && k.status !== 'active') {
      throw new AppError('CONFLICT', 'Solo se puede asignar una llave a solicitudes pendientes o llaves activas', { status: k.status });
    }
    const keyValue = input.key.trim();
    // Una misma llave Pix no puede quedar activa para dos clientes: los depósitos se atribuyen por llave.
    const clash = (await this.d.repos.pixKeys.listAll()).find(
      (x) => x.id !== k.id && x.status === 'active' && x.keyValue?.toLowerCase() === keyValue.toLowerCase(),
    );
    if (clash) throw new AppError('CONFLICT', 'Esa llave Pix ya está asignada a otro cliente', { pixKeyId: clash.id });
    const before = { ...k };
    const now = this.d.clock.now();
    k.status = 'active';
    k.keyValue = keyValue;
    k.keyType = input.keyType;
    k.holderName = input.holderName.trim();
    k.bankName = input.bankName?.trim() || null;
    k.rejectionReason = null;
    k.assignedAt = now;
    k.assignedBy = ctx.admin.email;
    k.updatedAt = now;
    await this.d.repos.pixKeys.update(k);
    await this.audit.record(ctx, {
      action: before.status === 'active' ? 'pix_key.update' : 'pix_key.assign',
      targetType: 'pix_key',
      targetId: k.id,
      reason: null,
      before,
      after: k,
    });
    return this.presentAdmin(k, p);
  }

  async reject(ctx: AdminContext, id: string, reason: string, p: AdminPresenter) {
    const k = await this.mustGet(id);
    if (k.status !== 'requested') throw new AppError('CONFLICT', 'Solo se pueden rechazar solicitudes pendientes', { status: k.status });
    const before = { ...k };
    k.status = 'rejected';
    k.rejectionReason = reason;
    k.updatedAt = this.d.clock.now();
    await this.d.repos.pixKeys.update(k);
    await this.audit.record(ctx, { action: 'pix_key.reject', targetType: 'pix_key', targetId: k.id, reason, before, after: k });
    return this.presentAdmin(k, p);
  }

  async revoke(ctx: AdminContext, id: string, reason: string | null, p: AdminPresenter) {
    const k = await this.mustGet(id);
    if (k.status !== 'active' && k.status !== 'requested') {
      throw new AppError('CONFLICT', 'Solo se pueden revocar llaves activas o solicitudes pendientes', { status: k.status });
    }
    const before = { ...k };
    k.status = 'revoked';
    k.updatedAt = this.d.clock.now();
    await this.d.repos.pixKeys.update(k);
    await this.audit.record(ctx, { action: 'pix_key.revoke', targetType: 'pix_key', targetId: k.id, reason, before, after: k });
    return this.presentAdmin(k, p);
  }

  /**
   * Cotización BRL→COP en contra del cliente: mid COP→BRL invertido (COP por 1 BRL) menos el spread.
   * Mismo spread que la conversión COP→BRL de la app (editable en Tesorería).
   */
  async quoteBrlToCop(amountBrlMinor: bigint) {
    const fx = (await getFxSettings(this.d)).value;
    const mid = await this.d.brl.getMidRate('COP', 'BRL');
    const midCopPerBrl = invertRate(mid.rateScaled);
    const rate = applySpread(midCopPerBrl, fx.spreadBps);
    const copMinor = convertMinor(amountBrlMinor, 0n, rate);
    return { copMinor, rateScaled: rate, midRateScaled: midCopPerBrl, spreadBps: fx.spreadBps, rateUpdatedAt: mid.updatedAt };
  }

  private presentQuote(amountBrlMinor: bigint, q: Awaited<ReturnType<PixService['quoteBrlToCop']>>) {
    return {
      amountBrlMinor: toSafeNumber(amountBrlMinor),
      amountCopMinor: toSafeNumber(q.copMinor),
      /** COP por 1 BRL aplicado al cliente (después del spread). */
      rate: rateToNumber(q.rateScaled),
      midRate: rateToNumber(q.midRateScaled),
      spreadBps: q.spreadBps,
      rateUpdatedAt: q.rateUpdatedAt.toISOString(),
    };
  }

  async previewDeposit(id: string, amountBrlMinor: number) {
    const k = await this.mustGet(id);
    if (k.status !== 'active') throw new AppError('CONFLICT', 'La llave Pix no está activa', { status: k.status });
    const amount = BigInt(amountBrlMinor);
    return this.presentQuote(amount, await this.quoteBrlToCop(amount));
  }

  /**
   * Registra un pago Pix recibido y lo acredita en COP. Como un depósito Bre-B: no se puede
   * rechazar por límites (el dinero ya llegó) — se marca `flagged`; si la cuenta está congelada
   * queda retenido. Dedupe por `pix:<reference>` en processedDeposits.
   */
  async registerDeposit(ctx: AdminContext, id: string, input: PixDepositInput) {
    const k = await this.mustGet(id);
    if (k.status !== 'active' || !k.keyValue) throw new AppError('CONFLICT', 'La llave Pix no está activa', { status: k.status });
    const amountBrl = BigInt(input.amountBrlMinor);
    const reference = input.reference.trim();
    const providerRef = `pix:${reference}`;
    const keyValue = k.keyValue;
    return this.mutex.run(k.userId, async () => {
      const user = await this.d.repos.users.byId(k.userId);
      if (!user) throw new AppError('NOT_FOUND', 'Cliente no encontrado');
      const q = await this.quoteBrlToCop(amountBrl);
      if (q.copMinor <= 0n) throw new AppError('VALIDATION_ERROR', 'Monto demasiado pequeño para convertir', { field: 'amountBrlMinor' });
      const now = this.d.clock.now();
      const txnId = newId('txn', now);
      const fresh = await this.d.repos.processedDeposits.tryInsert({
        providerDepositId: providerRef,
        userId: user.id,
        transactionId: txnId,
        processedAt: now,
        note: 'pix_manual',
      });
      if (!fresh) throw new AppError('CONFLICT', 'Ya se registró un depósito Pix con esa referencia', { reference });
      const exceeded = await this.limits.firstExceeded(user, 'deposit_in', q.copMinor);
      const txn: Transaction = {
        id: txnId,
        userId: user.id,
        type: 'deposit',
        direction: 'in',
        currency: 'COP',
        amountMinor: q.copMinor,
        feeMinor: 0n,
        status: 'completed',
        title: input.payerName?.trim() || 'Depósito Pix',
        subtitle: `Pix · ${keyValue}`,
        description: null,
        conversion: {
          fromCurrency: 'BRL',
          fromAmountMinor: amountBrl,
          toCurrency: 'COP',
          toAmountMinor: q.copMinor,
          rateScaled: q.rateScaled,
        },
        beneficiaryId: null,
        quoteId: null,
        providerRef,
        flagged: Boolean(exceeded),
        failureReason: null,
        createdAt: now,
        updatedAt: now,
      };
      await this.d.repos.transactions.create(txn);
      // Contrapartida: liquidez BRL/Pix (cuenta del negocio en Brasil), no la cuenta Bre-B en Coinsenda.
      await this.ledger.credit(user.id, 'COP', q.copMinor, txn.id, 'fx_clearing');
      await this.limits.record(user.id, 'deposit_in', q.copMinor, txn.id);
      const control = await getCustomerControl(this.d, user.id);
      if (control.status === 'frozen') {
        await this.ledger.hold(user.id, 'COP', q.copMinor, txn.id);
        control.heldDepositTxnIds.push(txn.id);
        control.updatedAt = now;
        await this.d.repos.customerControls.upsert(control);
        this.d.logger.warn({ userId: user.id, txnId }, 'pix deposit to frozen account held');
      }
      await this.d.events.publish({ type: 'transaction.created', txn });
      if (exceeded) {
        this.d.logger.warn({ userId: user.id, txnId, period: exceeded.period }, 'deposit_in limit exceeded (flagged, pix)');
      }
      await this.audit.record(ctx, {
        action: 'pix_deposit.register',
        targetType: 'transaction',
        targetId: txn.id,
        reason: `Depósito Pix ref. ${reference}`,
        after: { pixKeyId: k.id, customerId: user.id, amountBrlMinor: amountBrl, amountCopMinor: q.copMinor, rateScaled: q.rateScaled, reference },
      });
      return {
        transaction: { ...presentTransaction(txn), flagged: txn.flagged, providerRef },
        quote: this.presentQuote(amountBrl, q),
      };
    });
  }
}
