import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { FacePurpose, SecurityTicket, User } from '../domain/types.js';
import { newId } from '../lib/clock.js';
import { sha256Hex } from '../lib/crypto.js';
import { AppError } from '../lib/errors.js';
import type { KycActionResult } from '../ports/index.js';
import type { AdminContext, AuditService } from './admin/audit.js';
import type { ServiceDeps } from './deps.js';
import { KycService } from './kyc.js';

/** Vigencia de una verificación facial iniciada desde la app (token SDK + resultado). */
export const FACE_ACTION_TTL_MS = 15 * 60_000;
/** Vigencia de la prueba facial (faceProof) de un solo uso. */
export const FACE_PROOF_TTL_MS = 5 * 60_000;

export const FACE_PENDING_MESSAGE = 'Estamos confirmando tu rostro. Intenta de nuevo en unos segundos.';
export const FACE_MISMATCH_MESSAGE = 'No pudimos confirmar que eres tú. Por tu seguridad, intenta de nuevo más tarde o escríbenos.';
export const FACE_REQUIRED_MESSAGE = 'Confirma tu identidad con tu rostro para continuar.';
export const IDENTITY_LOCKED_MESSAGE = 'Tu nombre está verificado con tu documento. Si hay un error, escríbenos.';

/** Nivel Sumsub de face authentication (tipo "Applicant actions"); null si no está configurado. */
export function faceLevelName(d: ServiceDeps): string | null {
  const v = d.config.SUMSUB_FACE_LEVEL_NAME?.trim();
  return v ? v : null;
}

/**
 * Regla única de "requiere rostro": nivel facial configurado + KYC aprobado + applicant en Sumsub
 * (la selfie de face authentication se compara contra la foto del KYC del applicant).
 */
export async function isFaceRequired(d: ServiceDeps, user: User): Promise<boolean> {
  if (!faceLevelName(d) || user.kycStatus !== 'approved') return false;
  const rec = await d.repos.kyc.byUser(user.id);
  return Boolean(rec?.applicantId);
}

const formatCop = (minor: bigint) => `$${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Number(minor / 100n))}`;

/**
 * Enfriamiento de dispositivo nuevo: durante NEW_DEVICE_COOLDOWN_HOURS desde el step-up, cada envío
 * queda topado en NEW_DEVICE_COOLDOWN_MAX_MINOR (por defecto $500.000 durante 24 h).
 */
export async function assertNewDeviceCooldown(d: ServiceDeps, deviceId: string | null | undefined, amountMinor: bigint): Promise<void> {
  if (!deviceId) return;
  const hours = d.config.NEW_DEVICE_COOLDOWN_HOURS;
  if (hours <= 0) return;
  const dev = await d.repos.devices.byId(deviceId);
  if (!dev?.cooldownFrom) return;
  const from = new Date(dev.cooldownFrom).getTime();
  const endsAt = from + hours * 3_600_000;
  if (d.clock.now().getTime() >= endsAt) return;
  const max = BigInt(d.config.NEW_DEVICE_COOLDOWN_MAX_MINOR);
  if (amountMinor > max) {
    throw new AppError(
      'NEW_DEVICE_COOLDOWN',
      `Por seguridad, durante las primeras ${hours} horas en un dispositivo nuevo puedes enviar hasta ${formatCop(max)} por operación.`,
      { maxAmountMinor: Number(max), cooldownEndsAt: new Date(endsAt).toISOString() },
    );
  }
}

/** Face authentication de Sumsub como applicant action ligada a nuestro id de ticket (externalActionId). */
export class FaceVerifier {
  constructor(private readonly d: ServiceDeps) {}

  async token(user: User, externalActionId: string): Promise<{ token: string; levelName: string }> {
    const levelName = faceLevelName(this.d);
    if (!levelName) throw new AppError('CONFLICT', 'La verificación con rostro no está disponible en este momento.');
    const { token } = await this.d.kyc.createSdkAccessToken({
      externalUserId: user.id,
      levelName,
      ttlInSecs: this.d.config.SUMSUB_TOKEN_TTL_SECONDS,
      externalActionId,
    });
    return { token, levelName };
  }

  async result(user: User, externalActionId: string): Promise<KycActionResult['status']> {
    const rec = await this.d.repos.kyc.byUser(user.id);
    if (!rec?.applicantId || !this.d.kyc.getActionResult) {
      throw new AppError('PROVIDER_ERROR', 'No pudimos consultar la verificación con rostro.', { provider: 'sumsub' });
    }
    const r = await this.d.kyc.getActionResult({ applicantId: rec.applicantId, externalActionId });
    return r.status;
  }

  /** Rostro que no coincide: registro de seguridad + alerta de cumplimiento (sin congelar automáticamente). */
  async reportMismatch(user: User, ticketId: string, context: 'login' | 'password_reset' | FacePurpose): Promise<void> {
    this.d.logger.warn({ security: 'face_mismatch', userId: user.id, ticketId, context }, 'security: face authentication RED');
    await this.d.events.publish({ type: 'security.face_mismatch', userId: user.id, ticketId, context });
  }
}

export interface KycMigrationReport {
  dryRun: boolean;
  synced: { id: string; name: string }[];
  reverify: { id: string; name: string; reason: string }[];
  errors: { id: string; name: string; error: string }[];
}

/**
 * Identidad bancaria: verificación con rostro para acciones sensibles (faceProof), resincronización
 * del perfil verificado y migración de clientes aprobados a Sumsub como fuente de verdad.
 */
export class IdentityService {
  readonly face: FaceVerifier;

  constructor(
    private readonly d: ServiceDeps,
    private readonly kyc: KycService,
    private readonly audit: AuditService,
  ) {
    this.face = new FaceVerifier(d);
  }

  faceRequired(user: User): Promise<boolean> {
    return isFaceRequired(this.d, user);
  }

  // ───────────── Rostro para acciones sensibles ─────────────

  async startFace(user: User, purpose: FacePurpose) {
    if (!(await this.faceRequired(user))) {
      throw new AppError('CONFLICT', 'La verificación con rostro no está disponible para tu cuenta.');
    }
    const now = this.d.clock.now();
    const ticket: SecurityTicket = {
      id: newId('fac', now),
      kind: 'face_action',
      userId: user.id,
      status: 'pending',
      purpose,
      requiresFace: true,
      attempts: 0,
      sendCount: 0,
      expiresAt: new Date(now.getTime() + FACE_ACTION_TTL_MS),
      createdAt: now,
      updatedAt: now,
    };
    await this.d.repos.securityTickets.create(ticket);
    const t = await this.face.token(user, ticket.id);
    return { actionId: ticket.id, token: t.token, levelName: t.levelName };
  }

  private async loadFaceAction(user: User, actionId: string): Promise<SecurityTicket> {
    const t = await this.d.repos.securityTickets.byId(actionId);
    if (!t || t.kind !== 'face_action' || t.userId !== user.id) throw new AppError('NOT_FOUND', 'Verificación no encontrada');
    if (t.status !== 'pending' || t.expiresAt <= this.d.clock.now()) {
      throw new AppError('STEP_UP_EXPIRED', 'La verificación con rostro venció. Vuelve a intentarlo.');
    }
    return t;
  }

  async faceToken(user: User, actionId: string) {
    const t = await this.loadFaceAction(user, actionId);
    return this.face.token(user, t.id);
  }

  async completeFace(user: User, actionId: string) {
    const t = await this.loadFaceAction(user, actionId);
    const result = await this.face.result(user, t.id);
    const now = this.d.clock.now();
    if (result === 'pending') throw new AppError('FACE_PENDING', FACE_PENDING_MESSAGE);
    if (result === 'red') {
      t.status = 'burned';
      t.updatedAt = now;
      await this.d.repos.securityTickets.update(t);
      await this.face.reportMismatch(user, t.id, t.purpose as FacePurpose);
      throw new AppError('FACE_MISMATCH', FACE_MISMATCH_MESSAGE);
    }
    t.status = 'completed';
    t.updatedAt = now;
    await this.d.repos.securityTickets.update(t);

    const secret = randomBytes(32).toString('base64url');
    const proof: SecurityTicket = {
      id: newId('fpr', now),
      kind: 'face_proof',
      userId: user.id,
      status: 'pending',
      purpose: t.purpose,
      attempts: 0,
      sendCount: 0,
      secretHash: sha256Hex(secret),
      sourceId: t.id,
      expiresAt: new Date(now.getTime() + FACE_PROOF_TTL_MS),
      createdAt: now,
      updatedAt: now,
    };
    await this.d.repos.securityTickets.create(proof);
    return { faceProof: `${proof.id}.${secret}`, expiresAt: proof.expiresAt };
  }

  /**
   * Valida (sin consumir) la prueba facial cuando el cliente la requiere. Devuelve el ticket a consumir
   * tras el éxito de la operación, o null si el cliente no requiere rostro.
   */
  async checkFaceProof(user: User, purpose: FacePurpose, faceProof: string | undefined | null): Promise<SecurityTicket | null> {
    if (!(await this.faceRequired(user))) return null;
    const fail = () => new AppError('FACE_REQUIRED', FACE_REQUIRED_MESSAGE, { purpose });
    if (!faceProof) throw fail();
    const dot = faceProof.indexOf('.');
    if (dot <= 0) throw fail();
    const t = await this.d.repos.securityTickets.byId(faceProof.slice(0, dot));
    if (
      !t ||
      t.kind !== 'face_proof' ||
      t.userId !== user.id ||
      t.purpose !== purpose ||
      t.status !== 'pending' ||
      t.expiresAt <= this.d.clock.now() ||
      !t.secretHash
    ) {
      throw fail();
    }
    const a = Buffer.from(t.secretHash, 'hex');
    const b = Buffer.from(sha256Hex(faceProof.slice(dot + 1)), 'hex');
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw fail();
    return t;
  }

  async consumeFaceProof(t: SecurityTicket | null): Promise<void> {
    if (!t) return;
    t.status = 'completed';
    t.updatedAt = this.d.clock.now();
    await this.d.repos.securityTickets.update(t);
  }

  // ───────────── Sumsub como fuente de verdad (admin) ─────────────

  private assertRealProvider() {
    if (this.d.kyc.isMock && this.d.config.PROVIDERS_MODE === 'live') {
      throw new AppError('PROVIDER_ERROR', 'Sumsub no está configurado (SUMSUB_APP_TOKEN / SUMSUB_SECRET_KEY)', { provider: 'sumsub' });
    }
    if (!this.d.kyc.getApplicantProfile) {
      throw new AppError('PROVIDER_ERROR', 'El proveedor KYC no permite consultar el perfil verificado', { provider: 'sumsub' });
    }
  }

  async resync(ctx: AdminContext, userId: string) {
    this.assertRealProvider();
    const user = await this.d.repos.users.byId(userId);
    if (!user) throw new AppError('NOT_FOUND', 'Cliente no encontrado');
    const rec = await this.d.repos.kyc.byUser(user.id);
    const profile = await this.d.kyc.getApplicantProfile!({ applicantId: rec?.applicantId ?? null, externalUserId: user.id });
    if (!profile) throw new AppError('NOT_FOUND', 'El cliente no tiene un applicant en Sumsub');
    const before = { firstName: user.firstName, lastName: user.lastName, documentType: rec?.documentType ?? null };
    const r = await this.kyc.syncVerifiedProfile(user, profile);
    const after = await this.d.repos.kyc.byUser(user.id);
    const result = {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      documentType: after?.documentType ?? null,
      documentNumberLast4: after?.documentNumber ? after.documentNumber.slice(-4) : null,
      dateOfBirth: after?.dateOfBirth ?? null,
      reviewAnswer: profile.reviewAnswer ?? null,
      isSandboxMockDocument: profile.isSandboxMockDocument,
      changed: r.changed,
    };
    await this.audit.record(ctx, {
      action: 'customer.kyc_resync',
      targetType: 'customer',
      targetId: user.id,
      reason: 'Re-sincronización con Sumsub',
      before,
      after: { firstName: user.firstName, lastName: user.lastName, documentType: result.documentType },
    });
    return result;
  }

  /**
   * Migración: todo cliente `approved` debe tener un applicant GREEN con documento en Sumsub.
   * Con documento → se sincronizan nombre y documento; sin él → `retry` (re-verificación obligatoria).
   */
  async migrate(ctx: AdminContext, dryRun: boolean): Promise<KycMigrationReport> {
    this.assertRealProvider();
    const report: KycMigrationReport = { dryRun, synced: [], reverify: [], errors: [] };
    const users = (await this.d.repos.users.listAll()).filter((u) => u.kycStatus === 'approved');
    for (const user of users) {
      const name = `${user.firstName} ${user.lastName}`.trim();
      try {
        const rec = await this.d.repos.kyc.byUser(user.id);
        const profile = await this.d.kyc.getApplicantProfile!({ applicantId: rec?.applicantId ?? null, externalUserId: user.id });
        let reason: string | null = null;
        if (!profile) reason = 'NO_APPLICANT';
        else if (String(profile.reviewAnswer ?? '').toUpperCase() !== 'GREEN') reason = 'NOT_GREEN';
        else if (!profile.hasIdDocument) reason = 'NO_ID_DOCUMENT';

        if (!reason && profile) {
          const target = dryRun ? { ...user } : user;
          if (dryRun) KycService.applyVerifiedIdentity(target, profile);
          else await this.kyc.syncVerifiedProfile(target, profile);
          report.synced.push({ id: user.id, name: `${target.firstName} ${target.lastName}`.trim() });
          continue;
        }
        report.reverify.push({ id: user.id, name, reason: reason! });
        if (!dryRun) await this.requireReverification(user);
      } catch (err) {
        report.errors.push({ id: user.id, name, error: (err as Error).message });
      }
    }
    await this.audit.record(ctx, {
      action: dryRun ? 'kyc.migrate.dry_run' : 'kyc.migrate',
      targetType: 'kyc',
      targetId: null,
      reason: 'Migración KYC a Sumsub como fuente de verdad',
      before: null,
      after: {
        synced: report.synced.length,
        reverify: report.reverify.map((r) => ({ id: r.id, reason: r.reason })),
        errors: report.errors.length,
      },
    });
    return report;
  }

  private async requireReverification(user: User): Promise<void> {
    const now = this.d.clock.now();
    const existing = await this.d.repos.kyc.byUser(user.id);
    await this.d.repos.kyc.upsert({
      provider: 'sumsub',
      levelName: this.d.config.SUMSUB_LEVEL_NAME,
      applicantId: null,
      reviewAnswer: null,
      ...(existing ?? {}),
      userId: user.id,
      status: 'retry',
      rejectLabels: ['REVERIFICATION_REQUIRED'],
      rejectType: 'RETRY',
      updatedAt: now,
    });
    user.kycStatus = 'retry';
    user.tier = 'basic';
    user.updatedAt = now;
    await this.d.repos.users.update(user);
    this.d.logger.warn({ userId: user.id }, 'kyc migration: re-verification required');
    await this.d.events.publish({ type: 'kyc.updated', userId: user.id, status: user.kycStatus, tier: user.tier });
  }
}
