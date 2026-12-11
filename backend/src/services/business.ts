import { randomUUID } from 'node:crypto';
import type { BrebKey, BusinessStatus, Transaction, User } from '../domain/types.js';
import { newId } from '../lib/clock.js';
import { assertDeliverableEmail } from '../lib/email-validator.js';
import { AppError } from '../lib/errors.js';
import type { AuthService, AuthSessionResult } from './auth.js';
import type { AdminContext, AuditService } from './admin/audit.js';
import type { DepositService } from './deposits.js';
import type { ServiceDeps } from './deps.js';
import type { LedgerService } from './ledger.js';

export type BusinessKeyKind = 'name' | 'document' | 'number';

/** Sufijo de la llave Bre-B: 1-12 caracteres A-Z/0-9 (Mono antepone `@XT` + 8 caracteres aleatorios). */
export function normalizeBusinessKeySuffix(kind: BusinessKeyKind, raw: string): string {
  const base = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  if (kind === 'name') {
    const letters = base.replace(/[^A-Z0-9]/g, '');
    if (letters.length < 2) throw new AppError('VALIDATION_ERROR', 'Escribe un nombre de al menos 2 letras.', { field: 'value' });
    return letters.slice(0, 12);
  }
  const digits = base.replace(/\D/g, '');
  if (kind === 'document') {
    if (digits.length < 5 || digits.length > 12) {
      throw new AppError('VALIDATION_ERROR', 'La cédula o el NIT debe tener entre 5 y 12 dígitos.', { field: 'value' });
    }
    return digits;
  }
  const local = digits.length === 12 && digits.startsWith('57') ? digits.slice(2) : digits;
  if (local.length < 7 || local.length > 12) {
    throw new AppError('VALIDATION_ERROR', 'El número debe tener entre 7 y 12 dígitos.', { field: 'value' });
  }
  return local;
}

function normalizeNit(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  // "901.799.579-1" → 9017995791 (con DV) o 901799579 (sin DV): se guarda tal cual en dígitos.
  if (digits.length < 6 || digits.length > 12) throw new AppError('VALIDATION_ERROR', 'NIT inválido', { field: 'nit' });
  return digits;
}

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  const local = digits.length === 12 && digits.startsWith('57') ? digits.slice(2) : digits;
  if (!/^3\d{9}$/.test(local)) throw new AppError('VALIDATION_ERROR', 'Celular inválido (10 dígitos, empieza por 3)', { field: 'phone' });
  return `+57${local}`;
}

function assertPassword(pw: string) {
  if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) {
    throw new AppError('VALIDATION_ERROR', 'La contraseña debe tener mínimo 8 caracteres, con letras y números.', { field: 'password' });
  }
}

export interface BusinessKeyView {
  id: string;
  status: BrebKey['status'];
  /** Llave completa (`@XT…`) o null mientras Mono la aprovisiona. */
  key: string | null;
  kind: BusinessKeyKind | null;
  collectionId: string;
  createdAt: string;
}

/**
 * Cuentas de empresa creadas desde la web (Neo Empresas) y su llave Bre-B de recaudo en Mono.
 * La cuenta es un `User` con perfil `business`: reutiliza ledger, límites y movimientos.
 */
export class BusinessService {
  constructor(
    private readonly d: ServiceDeps,
    private readonly auth: AuthService,
    private readonly ledger: LedgerService,
    private readonly deposits: DepositService,
    private readonly audit: AuditService,
  ) {}

  // ───────────── Registro e ingreso ─────────────

  async signupStart(input: {
    legalName: string;
    nit: string;
    representativeName: string;
    email: string;
    phone: string;
    password: string;
  }): Promise<{ otpId: string; maskedEmail: string; expiresAt: Date }> {
    const legalName = input.legalName.trim().replace(/\s+/g, ' ');
    const representativeName = input.representativeName.trim().replace(/\s+/g, ' ');
    if (legalName.length < 3) throw new AppError('VALIDATION_ERROR', 'Razón social inválida', { field: 'legalName' });
    if (representativeName.split(' ').length < 2) {
      throw new AppError('VALIDATION_ERROR', 'Escribe nombre y apellido del representante', { field: 'representativeName' });
    }
    const nit = normalizeNit(input.nit);
    const phone = normalizePhone(input.phone);
    assertPassword(input.password);
    const email = await assertDeliverableEmail(input.email.trim().toLowerCase(), {
      isLive: this.d.config.PROVIDERS_MODE === 'live',
    });

    const now = this.d.clock.now();
    const byEmail = await this.d.repos.users.byEmail(email);
    let user: User;
    if (byEmail) {
      // Se permite reintentar el registro solo si nunca confirmó el correo.
      if (byEmail.business?.status !== 'email_pending') {
        throw new AppError('ACCOUNT_EXISTS', 'Ya existe una cuenta con este correo. Ingresa con tu contraseña.');
      }
      user = byEmail;
    } else {
      const byPhone = await this.d.repos.users.byPhone(phone);
      if (byPhone) throw new AppError('ACCOUNT_EXISTS', 'Ya existe una cuenta con este celular.');
      const duplicateNit = (await this.d.repos.users.listAll()).find(
        (u) => u.business && u.business.nit === nit && u.business.status !== 'rejected',
      );
      if (duplicateNit) throw new AppError('ACCOUNT_EXISTS', 'Ya existe una cuenta de empresa con este NIT.');
      const [first, ...rest] = representativeName.split(' ');
      user = {
        id: newId('usr', now),
        phone,
        email,
        firstName: first!,
        lastName: rest.join(' '),
        country: 'CO',
        kycStatus: 'pending',
        tier: 'basic',
        createdAt: now,
        updatedAt: now,
      } as User;
    }
    user.phone = phone;
    user.passwordHash = this.auth.passwordHashFor(user.id, input.password);
    user.business = { legalName, nit, representativeName, status: 'email_pending' };
    user.updatedAt = now;
    if (byEmail) await this.d.repos.users.update(user);
    else await this.d.repos.users.create(user);
    return this.auth.sendEmailCode(user, 'email_verify');
  }

  async signupVerify(input: { otpId: string; code: string }): Promise<AuthSessionResult> {
    const otp = await this.auth.consumeEmailCode(input.otpId, input.code, 'email_verify');
    const user = otp.userId ? await this.d.repos.users.byId(otp.userId) : null;
    if (!user?.business) throw new AppError('NOT_FOUND', 'Cuenta no encontrada');
    const now = this.d.clock.now();
    user.emailVerifiedAt = now;
    if (user.business.status === 'email_pending') user.business.status = 'pending_review';
    user.updatedAt = now;
    await this.d.repos.users.update(user);
    this.d.logger.info({ userId: user.id, nit: user.business.nit }, 'business signup verified (pending review)');
    return this.auth.issueWebSession(user);
  }

  /** Contraseña correcta → código al correo (segundo factor). */
  async loginStart(input: { email: string; password: string }) {
    const user = await this.d.repos.users.byEmail(input.email.trim().toLowerCase());
    if (!user?.business || !this.auth.checkPassword(user, input.password)) {
      throw new AppError('UNAUTHORIZED', 'Correo o contraseña incorrectos');
    }
    if (user.business.status === 'email_pending') return this.auth.sendEmailCode(user, 'email_verify');
    return this.auth.sendEmailCode(user, 'login_step_up');
  }

  async loginVerify(input: { otpId: string; code: string }): Promise<AuthSessionResult> {
    const otp = await this.d.repos.otps.byId(input.otpId);
    if (otp?.purpose === 'email_verify') return this.signupVerify(input);
    const consumed = await this.auth.consumeEmailCode(input.otpId, input.code, 'login_step_up');
    const user = consumed.userId ? await this.d.repos.users.byId(consumed.userId) : null;
    if (!user?.business) throw new AppError('UNAUTHORIZED', 'Cuenta no encontrada');
    return this.auth.issueWebSession(user);
  }

  // ───────────── Panel ─────────────

  private requireBusiness(user: User): asserts user is User & { business: NonNullable<User['business']> } {
    if (!user.business) throw new AppError('FORBIDDEN', 'Esta sesión no corresponde a una cuenta de empresa');
  }

  async overview(user: User) {
    this.requireBusiness(user);
    const wallet = await this.ledger.wallet(user.id, 'COP');
    const key = await this.currentKey(user);
    return {
      business: this.presentProfile(user),
      balance: { currency: 'COP' as const, availableMinor: wallet.availableMinor.toString(), heldMinor: wallet.heldMinor.toString() },
      key,
    };
  }

  async payments(user: User, limit = 50) {
    this.requireBusiness(user);
    const txns = await this.d.repos.transactions.listByUser(user.id, { currency: 'COP', limit: Math.min(limit, 200) });
    return txns.filter((t) => t.type === 'deposit').map((t) => this.presentPayment(t));
  }

  presentProfile(user: User) {
    const b = user.business!;
    return {
      id: user.id,
      legalName: b.legalName,
      nit: b.nit,
      representativeName: b.representativeName,
      email: user.email,
      phone: user.phone,
      status: b.status,
      reviewNote: b.reviewNote ?? null,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private presentPayment(t: Transaction) {
    return {
      id: t.id,
      payerName: t.title,
      amountMinor: t.amountMinor.toString(),
      currency: t.currency,
      status: t.status,
      flagged: t.flagged,
      providerRef: t.providerRef,
      createdAt: t.createdAt.toISOString(),
    };
  }

  // ───────────── Llave Bre-B (collection Mono) ─────────────

  private async monoKeyRecord(userId: string): Promise<BrebKey | null> {
    const keys = await this.d.repos.brebKeys.listByUser(userId);
    return keys.find((k) => k.provider === 'mono' && k.status !== 'replaced') ?? null;
  }

  private presentKey(k: BrebKey): BusinessKeyView {
    return {
      id: k.id,
      status: k.status,
      key: k.alias || null,
      kind: k.customKeyKind ?? null,
      collectionId: k.providerKeyId,
      createdAt: k.createdAt.toISOString(),
    };
  }

  /** Devuelve la llave; si sigue aprovisionándose, consulta a Mono si ya quedó lista. */
  async currentKey(user: User): Promise<BusinessKeyView | null> {
    const k = await this.monoKeyRecord(user.id);
    if (!k) return null;
    if (k.status === 'pending') await this.refreshKey(k).catch(() => undefined);
    return this.presentKey(k);
  }

  private async refreshKey(k: BrebKey): Promise<void> {
    if (!this.d.mono?.getCollection) return;
    const col = await this.d.mono.getCollection(k.providerKeyId);
    if (!col) return;
    if (col.keyValue && (k.alias !== col.keyValue || k.status !== 'active') && col.enabled) {
      k.alias = col.keyValue;
      k.status = 'active';
      await this.d.repos.brebKeys.update(k);
      this.d.logger.info({ userId: k.userId, collectionId: k.providerKeyId, key: k.alias }, 'business breb key ready');
    }
  }

  async createKey(user: User, input: { kind: BusinessKeyKind; value: string }): Promise<BusinessKeyView> {
    this.requireBusiness(user);
    if (user.business.status !== 'approved') {
      throw new AppError('KYC_PENDING', 'Tu empresa aún está en revisión. Podrás crear la llave cuando sea aprobada.');
    }
    if (!this.d.mono?.createCollection) {
      throw new AppError('PROVIDER_ERROR', 'El recaudo Bre-B no está disponible en este momento.', { provider: 'mono' });
    }
    if (await this.monoKeyRecord(user.id)) throw new AppError('BREB_KEY_EXISTS', 'Tu empresa ya tiene una llave Bre-B.');
    const suffix = normalizeBusinessKeySuffix(input.kind, input.value);
    const now = this.d.clock.now();
    const keyId = newId('brk', now);
    const col = await this.d.mono.createCollection({
      externalId: `neo_biz_${keyId}`,
      customKeyValue: suffix,
      merchantName: user.business.legalName,
      nickname: `Neo Empresas · ${user.business.nit}`,
      idempotencyKey: randomUUID(),
    });
    const key: BrebKey = {
      id: keyId,
      userId: user.id,
      type: 'alias',
      alias: col.keyValue && col.enabled ? col.keyValue : '',
      status: col.keyValue && col.enabled ? 'active' : 'pending',
      holderName: user.business.legalName,
      providerKeyId: col.collectionId,
      provider: 'mono',
      customKeyKind: input.kind,
      createdAt: now,
    };
    await this.d.repos.brebKeys.create(key);
    this.d.logger.info({ userId: user.id, collectionId: col.collectionId, suffix, state: col.state }, 'business breb key created');
    return this.presentKey(key);
  }

  /** Webhook de collection: Mono es la fuente de verdad (se consulta la API antes de acreditar). */
  async handleCollectionWebhook(evt: { eventName: string; collectionId: string | null }): Promise<void> {
    if (!evt.collectionId) return;
    const key = await this.d.repos.brebKeys.byProviderKeyId(evt.collectionId);
    if (!key || key.provider !== 'mono') {
      this.d.logger.warn({ collectionId: evt.collectionId, eventName: evt.eventName }, 'collection webhook for unknown key');
      return;
    }
    if (key.status === 'pending') await this.refreshKey(key).catch(() => undefined);
    if (evt.eventName.includes('attempt') || evt.eventName.endsWith('.paid') || evt.eventName.endsWith('.updated')) {
      const r = await this.deposits.syncMonoCollection(evt.collectionId);
      if (r.credited > 0) this.d.logger.info({ collectionId: evt.collectionId, ...r }, 'collection payments credited');
    }
  }

  /** Concilia la llave del usuario contra Mono (como máximo cada 15 s por llave). */
  private readonly lastSyncAt = new Map<string, number>();
  async syncUserKey(user: User): Promise<void> {
    const k = await this.monoKeyRecord(user.id);
    if (!k) return;
    const last = this.lastSyncAt.get(k.id) ?? 0;
    if (Date.now() - last < 15_000) return;
    this.lastSyncAt.set(k.id, Date.now());
    if (k.status === 'pending') await this.refreshKey(k).catch(() => undefined);
    await this.deposits.syncMonoCollection(k.providerKeyId);
  }

  /** Conciliación manual/periódica: revisa todas las llaves Mono. */
  async reconcileAll(): Promise<{ keys: number; credited: number }> {
    const users = (await this.d.repos.users.listAll()).filter((u) => u.business);
    let keys = 0;
    let credited = 0;
    for (const u of users) {
      const k = await this.monoKeyRecord(u.id);
      if (!k) continue;
      keys++;
      if (k.status === 'pending') await this.refreshKey(k).catch(() => undefined);
      const r = await this.deposits.syncMonoCollection(k.providerKeyId).catch(() => ({ credited: 0 }));
      credited += r.credited;
    }
    return { keys, credited };
  }

  // ───────────── Portal admin ─────────────

  async adminList(status?: BusinessStatus) {
    const users = (await this.d.repos.users.listAll()).filter((u) => u.business && (!status || u.business.status === status));
    users.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return Promise.all(
      users.map(async (u) => {
        const k = await this.monoKeyRecord(u.id);
        const wallet = await this.ledger.wallet(u.id, 'COP');
        return {
          ...this.presentProfile(u),
          key: k ? this.presentKey(k) : null,
          balanceMinor: wallet.availableMinor.toString(),
        };
      }),
    );
  }

  async adminReview(ctx: AdminContext, userId: string, decision: 'approved' | 'rejected', note?: string) {
    const user = await this.d.repos.users.byId(userId);
    if (!user?.business) throw new AppError('NOT_FOUND', 'Empresa no encontrada');
    if (user.business.status === 'email_pending') {
      throw new AppError('CONFLICT', 'La empresa todavía no confirmó su correo.');
    }
    const now = this.d.clock.now();
    user.business.status = decision;
    user.business.reviewedAt = now;
    user.business.reviewedBy = ctx.admin.email;
    user.business.reviewNote = note?.trim() || null;
    if (decision === 'approved') {
      user.kycStatus = 'approved';
      user.tier = 'full';
    } else {
      user.kycStatus = 'rejected';
    }
    user.updatedAt = now;
    await this.d.repos.users.update(user);
    await this.audit.record(ctx, {
      action: decision === 'approved' ? 'business.approve' : 'business.reject',
      targetType: 'customer',
      targetId: userId,
      reason: note?.trim() || decision,
    });
    return this.presentProfile(user);
  }

  /** Crea una cuenta de empresa ya aprobada desde el portal admin (sin autoregistro). */
  async adminCreate(
    ctx: AdminContext,
    input: {
      legalName: string;
      nit: string;
      representativeName: string;
      email: string;
      phone: string;
      password: string;
      note?: string;
    },
  ) {
    const legalName = input.legalName.trim().replace(/\s+/g, ' ');
    const representativeName = input.representativeName.trim().replace(/\s+/g, ' ');
    if (legalName.length < 3) throw new AppError('VALIDATION_ERROR', 'Razón social inválida', { field: 'legalName' });
    if (representativeName.split(' ').length < 2) {
      throw new AppError('VALIDATION_ERROR', 'Escribe nombre y apellido del representante', { field: 'representativeName' });
    }
    const nit = normalizeNit(input.nit);
    const phone = normalizePhone(input.phone);
    assertPassword(input.password);
    const email = await assertDeliverableEmail(input.email.trim().toLowerCase(), {
      isLive: this.d.config.PROVIDERS_MODE === 'live',
    });

    if (await this.d.repos.users.byEmail(email)) {
      throw new AppError('ACCOUNT_EXISTS', 'Ya existe una cuenta con este correo.');
    }
    if (await this.d.repos.users.byPhone(phone)) {
      throw new AppError('ACCOUNT_EXISTS', 'Ya existe una cuenta con este celular.');
    }
    const duplicateNit = (await this.d.repos.users.listAll()).find(
      (u) => u.business && u.business.nit === nit && u.business.status !== 'rejected',
    );
    if (duplicateNit) throw new AppError('ACCOUNT_EXISTS', 'Ya existe una cuenta de empresa con este NIT.');

    const now = this.d.clock.now();
    const [first, ...rest] = representativeName.split(' ');
    const userId = newId('usr', now);
    const user: User = {
      id: userId,
      phone,
      email,
      emailVerifiedAt: now,
      firstName: first!,
      lastName: rest.join(' '),
      country: 'CO',
      kycStatus: 'approved',
      tier: 'full',
      passwordHash: this.auth.passwordHashFor(userId, input.password),
      business: {
        legalName,
        nit,
        representativeName,
        status: 'approved',
        reviewedAt: now,
        reviewedBy: ctx.admin.email,
        reviewNote: input.note?.trim() || 'Creada desde portal admin',
      },
      createdAt: now,
      updatedAt: now,
    } as User;

    await this.d.repos.users.create(user);
    await this.audit.record(ctx, {
      action: 'business.create',
      targetType: 'customer',
      targetId: user.id,
      reason: input.note?.trim() || `Alta empresa ${legalName} (NIT ${nit})`,
    });
    this.d.logger.info({ userId: user.id, nit, admin: ctx.admin.email }, 'business created by admin');
    return { ...this.presentProfile(user), key: null, balanceMinor: '0' };
  }
}
