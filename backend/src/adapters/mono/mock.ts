import { createHmac, randomUUID } from 'node:crypto';
import type { Clock } from '../../lib/clock.js';
import { AppError } from '../../lib/errors.js';
import type {
  BrebAliasHolder,
  MonoCollection,
  MonoCollectionAttempt,
  MonoCollectionQr,
  MonoGateway,
  MonoOutgoingTransferResult,
  MonoTenantAccount,
  MonoTransferLookup,
  MonoTransferState,
} from '../../ports/index.js';
import { verifyMonoWebhookSignature } from './webhook.js';

interface StoredMockTransfer {
  id: string;
  externalId: string;
  targetId: string | null;
  queryValue: string | null;
  amountMinor: bigint;
  state: MonoTransferState;
  failureReason: string | null;
  createdAt: Date;
}

/**
 * Mono (Bre-B Participant · Dispersiones) simulado para desarrollo, pruebas e integración sandbox.
 * Incluye las llaves determinísticas documentadas en `guia-xatech.md` y el directorio estándar de pruebas.
 */
export class MockMonoGateway implements MonoGateway {
  readonly tenantAccountId = 'bbtacc_mock_bancoomeva_cop';
  readonly directory = new Map<string, BrebAliasHolder>();
  readonly targetsById = new Map<string, BrebAliasHolder>();
  readonly transfersById = new Map<string, StoredMockTransfer>();
  readonly transfersByExternalId = new Map<string, StoredMockTransfer>();
  readonly idempotencyCache = new Map<string, { payloadHash: string; result: MonoOutgoingTransferResult }>();

  /** Estado inicial al crear una transferencia (tests pueden poner 'created' o 'sent_to_breb_provider'). */
  defaultCreateState: MonoTransferState = 'successful';
  /** Si es true, la próxima creación falla simulando caída. */
  failNextTransfer = false;
  /** Si es true, healthCheck falla. */
  down = false;
  /** Saldo inicial de la cuenta madre en Bancoomeva (centavos). */
  balanceAdjustmentMinor = 500_000_000_00n;
  webhookSecret = 'mono_mock_webhook_secret';

  constructor(private readonly clock: Clock) {
    const seed = (
      alias: string,
      firstName: string,
      lastName: string,
      documentType: string,
      documentNumber: string,
      bankName: string,
    ) => {
      const targetId = `bbtgt_mock_${alias.replace(/[^a-z0-9]/gi, '_')}`;
      const holder: BrebAliasHolder = {
        alias,
        firstName,
        lastName,
        documentType,
        documentNumber,
        bankName,
        targetId,
        paymentId: `pay_mock_${alias.replace(/[^a-z0-9]/gi, '_')}`,
        raw: { mock: true, provider: 'mono' },
      };
      this.directory.set(alias.toLowerCase(), holder);
      this.targetsById.set(targetId, holder);
    };

    seed('3001234567', 'Juan', 'Pérez', 'CC', '1023454321', 'Bancolombia');
    seed('3109876543', 'Camila', 'Rojas', 'CC', '52987654', 'Davivienda');
    seed('@mariarevision', 'María', 'Revision', 'CC', '1098765432', 'Nequi');
    seed('@pedrobloqueado', 'Pedro', 'Bloqueado', 'CC', '79123456', 'Banco de Bogotá');
    seed('0012345678', 'Café San Alberto', '', 'NIT', '900123456', 'Redeban Bre-B');
    seed('@panaderialapaz', 'Panadería La Paz SAS', '', 'NIT', '901654321', 'Credibanco Bre-B');
    seed('@joe123', 'Joe', 'Tester', 'CC', '1023711432', 'Bancoomeva');
    seed('@boo062', 'Boo', 'Sandbox', 'CC', '1023711499', 'Bancoomeva');
    seed('sandbox@key_target_creditor_mismatch.err', 'Otro', 'Titular', 'CC', '99999999', 'Bancoomeva');
  }

  private normalizeLookup(value: string): string {
    const trimmed = value.trim();
    if (trimmed.startsWith('@') || trimmed.includes('@')) return trimmed.toLowerCase();
    const compact = trimmed.replace(/[\s()-]/g, '');
    if (/^\+?573\d{9}$/.test(compact)) return compact.replace(/^\+?57/, '');
    return trimmed.replace(/[\s-]/g, '').toLowerCase();
  }

  async getTenantAccounts(): Promise<MonoTenantAccount[]> {
    if (this.down) throw new AppError('PROVIDER_ERROR', 'Mono (mock) caído', { provider: 'mono' });
    let disbursed = 0n;
    for (const t of this.transfersById.values()) {
      if (t.state === 'successful' || t.state === 'reapplied' || t.state === 'held' || t.state === 'sent_to_breb_provider') {
        disbursed += t.amountMinor;
      }
    }
    return [
      {
        id: this.tenantAccountId,
        balanceMinor: this.balanceAdjustmentMinor - disbursed,
        currency: 'COP',
        raw: { id: this.tenantAccountId, bank: 'Bancoomeva', mock: true },
      },
    ];
  }

  async resolveTarget(input: {
    value: string;
    format?: 'plain_key' | 'emvco_qr';
  }): Promise<BrebAliasHolder | null> {
    if (this.down) throw new AppError('PROVIDER_ERROR', 'Mono (mock) caído', { provider: 'mono' });
    const raw = input.value.trim().toLowerCase();
    if (raw === 'sandbox@key_not_found.err') return null;
    if (raw === 'sandbox@key_suspended.err') {
      throw new AppError('BREB_ALIAS_NOT_FOUND', 'La llave Bre-B está suspendida o inactiva', {
        provider: 'mono',
        code: 'key_suspended',
      });
    }
    const norm = this.normalizeLookup(input.value);
    return this.directory.get(norm) ?? null;
  }

  async createOutgoingTransfer(input: {
    targetId?: string | null;
    queryValue?: string | null;
    amountMinor: bigint;
    externalId: string;
    idempotencyKey: string;
    description?: string;
    expectedCreditor?: { documentType: string; documentNumber: string } | null;
  }): Promise<MonoOutgoingTransferResult> {
    if (this.down) throw new AppError('PROVIDER_ERROR', 'Mono (mock) caído', { provider: 'mono' });
    if (this.failNextTransfer) {
      this.failNextTransfer = false;
      throw new AppError('PROVIDER_ERROR', 'Mono (mock) rechazó temporalmente la dispersión', { provider: 'mono' });
    }

    const payloadFingerprint = JSON.stringify({
      targetId: input.targetId ?? null,
      queryValue: input.queryValue ?? null,
      amountMinor: input.amountMinor.toString(),
      externalId: input.externalId,
    });
    const cached = this.idempotencyCache.get(input.idempotencyKey);
    if (cached) {
      if (cached.payloadHash !== payloadFingerprint) {
        throw new AppError('CONFLICT', 'Conflicto de idempotencia en Mono (X-Idempotency-Key reutilizado con distinto payload)', {
          provider: 'mono',
          status: 409,
        });
      }
      return cached.result;
    }

    // Duplicado por external_id: Mono devuelve el existente en duplicated_transfers sin crear otro.
    const existing = this.transfersByExternalId.get(input.externalId);
    if (existing) {
      const dupResult: MonoOutgoingTransferResult = {
        transferId: existing.id,
        externalId: existing.externalId,
        state: existing.state,
        batchStatus: 'duplicated',
        raw: { mock: true, duplicated_transfers: [{ id: existing.id, external_id: existing.externalId, state: existing.state }] },
      };
      this.idempotencyCache.set(input.idempotencyKey, { payloadHash: payloadFingerprint, result: dupResult });
      return dupResult;
    }

    let resolvedHolder: BrebAliasHolder | null = null;
    if (input.targetId) {
      resolvedHolder = this.targetsById.get(input.targetId) ?? null;
      if (!resolvedHolder) {
        const rej: MonoOutgoingTransferResult = {
          transferId: '',
          externalId: input.externalId,
          state: 'failed',
          batchStatus: 'rejected',
          rejectionCode: 'target_not_found',
          rejectionReason: 'El target_id no existe o expiró',
          raw: { mock: true, rejected_transfers: [{ external_id: input.externalId, code: 'target_not_found' }] },
        };
        return rej;
      }
    } else if (input.queryValue) {
      resolvedHolder = await this.resolveTarget({ value: input.queryValue });
      if (!resolvedHolder) {
        return {
          transferId: '',
          externalId: input.externalId,
          state: 'failed',
          batchStatus: 'rejected',
          rejectionCode: 'key_not_found',
          rejectionReason: 'La llave Bre-B no existe',
          raw: { mock: true, rejected_transfers: [{ external_id: input.externalId, code: 'key_not_found' }] },
        };
      }
      if (
        input.expectedCreditor?.documentNumber &&
        resolvedHolder.documentNumber &&
        input.expectedCreditor.documentNumber !== resolvedHolder.documentNumber
      ) {
        return {
          transferId: '',
          externalId: input.externalId,
          state: 'failed',
          batchStatus: 'rejected',
          rejectionCode: 'target_creditor_mismatch',
          rejectionReason: 'El titular de la llave cambió y no coincide con expected_creditor',
          raw: { mock: true, rejected_transfers: [{ external_id: input.externalId, code: 'target_creditor_mismatch' }] },
        };
      }
    }

    const transferId = `bbot_mock_${randomUUID().slice(0, 12)}`;
    const record: StoredMockTransfer = {
      id: transferId,
      externalId: input.externalId,
      targetId: input.targetId ?? resolvedHolder?.targetId ?? null,
      queryValue: input.queryValue ?? null,
      amountMinor: input.amountMinor,
      state: this.defaultCreateState,
      failureReason: this.defaultCreateState === 'failed' ? 'mock_failed' : null,
      createdAt: this.clock.now(),
    };
    this.transfersById.set(record.id, record);
    this.transfersByExternalId.set(record.externalId, record);

    const out: MonoOutgoingTransferResult = {
      transferId: record.id,
      externalId: record.externalId,
      state: record.state,
      batchStatus: 'accepted',
      raw: { mock: true, accepted_transfers: [{ id: record.id, external_id: record.externalId, state: record.state }] },
    };
    this.idempotencyCache.set(input.idempotencyKey, { payloadHash: payloadFingerprint, result: out });
    return out;
  }

  setTransferState(transferId: string, state: MonoTransferState, failureReason: string | null = null) {
    const t = this.transfersById.get(transferId);
    if (t) {
      t.state = state;
      t.failureReason = failureReason;
    }
  }

  async getOutgoingTransfer(transferId: string): Promise<MonoTransferLookup | null> {
    const t = this.transfersById.get(transferId);
    if (!t) return null;
    return {
      transferId: t.id,
      externalId: t.externalId,
      state: t.state,
      amountMinor: t.amountMinor,
      failureReason: t.failureReason,
      raw: { mock: true, id: t.id, external_id: t.externalId, state: t.state },
    };
  }

  async findSuccessfulTransferByExternalId(
    externalId: string,
  ): Promise<{ found: true; transferId: string; state: 'successful'; raw: unknown } | { found: false; badState?: string; raw?: unknown }> {
    const t = this.transfersByExternalId.get(externalId);
    if (!t || t.state === 'failed' || t.state === 'canceled') return { found: false };
    if (t.state !== 'successful') return { found: false, badState: 'outgoing_transfer_bad_state', raw: { state: t.state } };
    return { found: true, transferId: t.id, state: 'successful', raw: { id: t.id, state: t.state } };
  }

  async listOutgoingTransfersByExternalId(externalId: string): Promise<MonoTransferLookup[]> {
    const t = this.transfersByExternalId.get(externalId);
    if (!t) return [];
    return [
      {
        transferId: t.id,
        externalId: t.externalId,
        state: t.state,
        amountMinor: t.amountMinor,
        failureReason: t.failureReason,
        raw: { mock: true, id: t.id, external_id: t.externalId, state: t.state },
      },
    ];
  }

  signWebhookPayload(rawBody: Buffer | string): string {
    return createHmac('sha256', this.webhookSecret).update(rawBody).digest('hex');
  }

  verifyWebhookSignature(rawBody: Buffer | undefined, signatureHeader: string | undefined): boolean {
    return verifyMonoWebhookSignature(this.webhookSecret, rawBody, signatureHeader);
  }

  async healthCheck(): Promise<void> {
    await this.getTenantAccounts();
  }

  // ── Recaudo (collections) simulado ──
  readonly collections = new Map<string, MonoCollection>();
  readonly attempts = new Map<string, MonoCollectionAttempt[]>();

  async createCollection(input: {
    externalId: string;
    customKeyValue: string;
    merchantName: string;
    nickname?: string;
    usageMode?: 'multiple_use' | 'single_use';
    amountMinor?: bigint;
    expiresAt?: string;
    idempotencyKey: string;
  }): Promise<MonoCollection> {
    const existing = [...this.collections.values()].find((c) => c.externalId === input.externalId);
    if (existing) return { ...existing };
    const id = `bbcol_mock_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const random = randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
    const col: MonoCollection = {
      collectionId: id,
      externalId: input.externalId,
      state: 'ready',
      enabled: true,
      keyValue: `@XT${random}${input.customKeyValue}`,
      customKeyValue: input.customKeyValue,
      merchantName: input.merchantName,
      raw: { mock: true, usage_mode: input.usageMode ?? 'multiple_use', expires_at: input.expiresAt ?? null },
    };
    this.collections.set(id, col);
    return { ...col };
  }

  async getCollection(collectionId: string): Promise<MonoCollection | null> {
    const c = this.collections.get(collectionId);
    return c ? { ...c } : null;
  }

  async listCollectionAttempts(collectionId: string): Promise<MonoCollectionAttempt[]> {
    return [...(this.attempts.get(collectionId) ?? [])];
  }

  /** Simula un pago entrante (equivalente a POST /api/v1/sandbox/collections/attempts). */
  simulateCollectionPayment(collectionId: string, amountMinor: bigint, payerName = 'Juan Garcia'): MonoCollectionAttempt {
    const attempt: MonoCollectionAttempt = {
      attemptId: `bbcolat_mock_${randomUUID().replace(/-/g, '').slice(0, 12)}`,
      collectionId,
      state: 'successful',
      amountMinor,
      payerName,
      payerDocument: '1234567890',
      keyValue: this.collections.get(collectionId)?.keyValue ?? null,
      endToEndId: randomUUID(),
      raw: { mock: true },
    };
    this.attempts.set(collectionId, [...(this.attempts.get(collectionId) ?? []), attempt]);
    return attempt;
  }

  private readonly qrs = new Map<string, MonoCollectionQr[]>();

  async createCollectionQr(
    collectionId: string,
    input: {
      usageMode: 'multiple_use' | 'single_use';
      amountMinor?: bigint;
      expirationSeconds?: number;
    },
  ): Promise<MonoCollectionQr> {
    const id = `bbqr_mock_${randomUUID().replace(/-/g, '').slice(0, 10)}`;
    const qr: MonoCollectionQr = {
      id,
      state: 'active',
      usageMode: input.usageMode,
      amountMinor: input.amountMinor ?? null,
      imageDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      expiresAt: input.expirationSeconds ? new Date(this.clock.now().getTime() + input.expirationSeconds * 1000).toISOString() : null,
      raw: { mock: true },
    };
    this.qrs.set(collectionId, [qr, ...(this.qrs.get(collectionId) ?? [])]);
    return qr;
  }

  async listCollectionQrs(collectionId: string): Promise<MonoCollectionQr[]> {
    return [...(this.qrs.get(collectionId) ?? [])];
  }

  async disableCollection(collectionId: string): Promise<void> {
    const c = this.collections.get(collectionId);
    if (c) this.collections.set(collectionId, { ...c, enabled: false });
  }
}
