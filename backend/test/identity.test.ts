import { afterEach, describe, expect, it } from 'vitest';
import type { MockSumsubProvider } from '../src/adapters/sumsub/provider.js';
import type { MockEmailOtpSender } from '../src/adapters/otp/resend.js';
import type { KycVerifiedProfile } from '../src/ports/index.js';
import { assertNewDeviceCooldown } from '../src/services/identity.js';
import { adminCall, adminLogin } from './admin-helpers.js';
import { addBeneficiary, approveKyc, fundedUser, makeEnv, registerUser, TestClient, TestDevice, type TestEnv } from './helpers.js';

const PASSWORD = 'Clave-Segura-2026';
const FACE_LEVEL = 'face-auth';

let env: TestEnv;
afterEach(async () => {
  await env?.close();
});

async function setPassword(c: TestClient) {
  const r = await c.call('POST', '/v1/me/password', { newPassword: PASSWORD });
  expect(r.status).toBe(200);
}

async function passwordLogin(phone: string, device?: TestDevice) {
  const res = await env.app.inject({
    method: 'POST',
    url: '/v1/auth/login/password',
    payload: { phone, password: PASSWORD, deviceName: 'iPhone nuevo', ...(device ? { devicePublicKey: device.publicKeyX963 } : {}) },
  });
  return { status: res.statusCode, body: res.json() };
}

async function post(url: string, payload: unknown) {
  const res = await env.app.inject({ method: 'POST', url, payload: payload as object });
  return { status: res.statusCode, body: res.json() };
}

async function phoneOf(c: TestClient) {
  return (await env.container.deps.repos.users.byId(c.session.userId))!.phone;
}

function clientFrom(session: any, device: TestDevice) { // eslint-disable-line @typescript-eslint/no-explicit-any
  return new TestClient(env, { accessToken: session.accessToken, refreshToken: session.refreshToken, deviceId: session.deviceId, userId: session.user.id, device });
}

function sumsub() {
  return env.container.deps.kyc as unknown as MockSumsubProvider;
}

function verifiedProfile(over: Partial<KycVerifiedProfile> = {}): KycVerifiedProfile {
  return {
    applicantId: 'app_1',
    firstName: 'BRYAN DAVID',
    lastName: 'ORTIZ OSPINA',
    birthdate: '1990-05-17',
    nationality: 'COL',
    documentCountry: 'COL',
    documentType: 'cedula_ciudadania',
    documentNumber: '1020304050',
    isSandboxMockDocument: false,
    email: null,
    phone: null,
    address: null,
    reviewAnswer: 'GREEN',
    hasIdDocument: true,
    ...over,
  };
}

/** Usuario con contraseña y (opcional) KYC aprobado, más un step-up abierto desde un dispositivo nuevo. */
async function stepUpFor(opts: { approve?: boolean } = {}) {
  const c = await registerUser(env);
  await setPassword(c);
  if (opts.approve) await approveKyc(env, c);
  const device = new TestDevice();
  const login = await passwordLogin(await phoneOf(c), device);
  expect(login.status).toBe(200);
  return { c, device, stepUp: login.body.stepUp };
}

describe('Identidad bancaria: step-up de dispositivo nuevo', () => {
  it('un dispositivo conocido entra directo con contraseña (sin cambios)', async () => {
    env = await makeEnv();
    const c = await registerUser(env);
    await setPassword(c);
    const r = await passwordLogin(await phoneOf(c), c.session.device);
    expect(r.status).toBe(200);
    expect(r.body.accessToken).toBeTruthy();
    expect(r.body.deviceId).toBe(c.session.deviceId);
    expect(r.body.stepUp).toBeUndefined();
  });

  it('dispositivo nuevo → stepUp con códigos al celular y al correo; no crea dispositivo', async () => {
    env = await makeEnv();
    const { c, stepUp } = await stepUpFor();
    expect(stepUp).toMatchObject({ requiresFace: false });
    expect(stepUp.ticketId).toMatch(/^lst_/);
    expect(stepUp.phoneMasked).toBeTruthy();
    expect(stepUp.emailMasked).toContain('@');
    expect(new Date(stepUp.expiresAt).getTime()).toBe(env.clock.now().getTime() + 10 * 60_000);
    const devices = await env.container.deps.repos.devices.listByUser(c.session.userId);
    expect(devices).toHaveLength(1);
    const mail = env.container.deps.emailOtp as unknown as MockEmailOtpSender;
    expect(mail.sent.some((s) => s.purpose === 'login')).toBe(true);

    // Sin llave pública también exige step-up
    const noKey = await passwordLogin(await phoneOf(c));
    expect(noKey.body.stepUp.ticketId).toMatch(/^lst_/);

    // Contraseña incorrecta sigue siendo 401
    const bad = await post('/v1/auth/login/password', { phone: await phoneOf(c), password: 'otra-clave' });
    expect(bad.status).toBe(401);
  });

  it('códigos incorrectos → OTP_INVALID con intentos restantes; al 5º intento el ticket se quema', async () => {
    env = await makeEnv();
    const { stepUp } = await stepUpFor();
    for (let i = 1; i <= 4; i++) {
      const r = await post('/v1/auth/login/step-up/verify', { ticketId: stepUp.ticketId, phoneCode: '123456', emailCode: '000000' });
      expect(r.status).toBe(401);
      expect(r.body.error.code).toBe('OTP_INVALID');
      expect(r.body.error.details.attemptsLeft).toBe(5 - i);
    }
    const fifth = await post('/v1/auth/login/step-up/verify', { ticketId: stepUp.ticketId, phoneCode: '000000', emailCode: '123456' });
    expect(fifth.status).toBe(410);
    expect(fifth.body.error.code).toBe('STEP_UP_EXPIRED');
    // Ni con los códigos correctos
    const after = await post('/v1/auth/login/step-up/verify', { ticketId: stepUp.ticketId, phoneCode: '123456', emailCode: '123456' });
    expect(after.body.error.code).toBe('STEP_UP_EXPIRED');
  });

  it('el ticket vence a los 10 minutos', async () => {
    env = await makeEnv();
    const { stepUp } = await stepUpFor();
    env.clock.advance(10 * 60_000 + 1);
    const r = await post('/v1/auth/login/step-up/verify', { ticketId: stepUp.ticketId, phoneCode: '123456', emailCode: '123456' });
    expect(r.status).toBe(410);
  });

  it('códigos correctos sin rostro configurado → sesión, dispositivo con enfriamiento y aviso por correo', async () => {
    env = await makeEnv();
    const { c, device, stepUp } = await stepUpFor({ approve: true });
    const r = await post('/v1/auth/login/step-up/verify', { ticketId: stepUp.ticketId, phoneCode: '123456', emailCode: '123456' });
    expect(r.status).toBe(200);
    expect(r.body.accessToken).toBeTruthy();
    expect(r.body.user.id).toBe(c.session.userId);
    const dev = await env.container.deps.repos.devices.byId(r.body.deviceId);
    expect(dev!.publicKey).toBe(device.publicKeyX963);
    expect(dev!.cooldownFrom).toBeTruthy();
    const mail = env.container.deps.emailOtp as unknown as MockEmailOtpSender;
    expect(mail.notices.at(-1)!.subject).toBe('Nuevo inicio de sesión en Neo');

    // Ticket de un solo uso
    const again = await post('/v1/auth/login/step-up/verify', { ticketId: stepUp.ticketId, phoneCode: '123456', emailCode: '123456' });
    expect(again.body.error.code).toBe('STEP_UP_EXPIRED');

    // Ahora el dispositivo es conocido → login directo
    const known = await passwordLogin(await phoneOf(c), device);
    expect(known.body.accessToken).toBeTruthy();
  });

  it('reenvío de códigos limitado (30 s entre envíos)', async () => {
    env = await makeEnv();
    const { stepUp } = await stepUpFor();
    const tooSoon = await post('/v1/auth/login/step-up/resend', { ticketId: stepUp.ticketId });
    expect(tooSoon.status).toBe(429);
    env.clock.advance(31_000);
    const ok = await post('/v1/auth/login/step-up/resend', { ticketId: stepUp.ticketId });
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ ok: true });
    const r = await post('/v1/auth/login/step-up/verify', { ticketId: stepUp.ticketId, phoneCode: '123456', emailCode: '123456' });
    expect(r.status).toBe(200);
  });

  it('con rostro configurado: códigos → token facial → complete GREEN → sesión', async () => {
    env = await makeEnv({ SUMSUB_FACE_LEVEL_NAME: FACE_LEVEL });
    const { c, stepUp } = await stepUpFor({ approve: true });
    expect(stepUp.requiresFace).toBe(true);

    // complete antes de los códigos → error de validación
    const early = await post('/v1/auth/login/step-up/complete', { ticketId: stepUp.ticketId });
    expect(early.status).toBe(400);

    const v = await post('/v1/auth/login/step-up/verify', { ticketId: stepUp.ticketId, phoneCode: '123456', emailCode: '123456' });
    expect(v.status).toBe(200);
    expect(v.body.face).toMatchObject({ ticketId: stepUp.ticketId, levelName: FACE_LEVEL });
    expect(v.body.face.token).toBeTruthy();
    expect(sumsub().issuedTokens.at(-1)).toEqual({ externalUserId: c.session.userId, levelName: FACE_LEVEL, externalActionId: stepUp.ticketId });

    const t = await post('/v1/auth/login/step-up/face-token', { ticketId: stepUp.ticketId });
    expect(t.status).toBe(200);
    expect(t.body).toMatchObject({ levelName: FACE_LEVEL });

    sumsub().actionResults.set(stepUp.ticketId, 'pending');
    const pending = await post('/v1/auth/login/step-up/complete', { ticketId: stepUp.ticketId });
    expect(pending.status).toBe(409);
    expect(pending.body.error.code).toBe('FACE_PENDING');

    sumsub().actionResults.set(stepUp.ticketId, 'green');
    const done = await post('/v1/auth/login/step-up/complete', { ticketId: stepUp.ticketId });
    expect(done.status).toBe(200);
    expect(done.body.accessToken).toBeTruthy();
  });

  it('rostro RED → FACE_MISMATCH, ticket quemado y alerta de cumplimiento (sin congelar)', async () => {
    env = await makeEnv({ SUMSUB_FACE_LEVEL_NAME: FACE_LEVEL });
    const { c, stepUp } = await stepUpFor({ approve: true });
    await post('/v1/auth/login/step-up/verify', { ticketId: stepUp.ticketId, phoneCode: '123456', emailCode: '123456' });
    sumsub().actionResults.set(stepUp.ticketId, 'red');
    const r = await post('/v1/auth/login/step-up/complete', { ticketId: stepUp.ticketId });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe('FACE_MISMATCH');
    const again = await post('/v1/auth/login/step-up/complete', { ticketId: stepUp.ticketId });
    expect(again.body.error.code).toBe('STEP_UP_EXPIRED');
    const alerts = await env.container.deps.repos.alerts.list();
    expect(alerts.some((a) => a.type === 'face_mismatch' && a.customerId === c.session.userId)).toBe(true);
    // El cliente no queda congelado: su dispositivo original sigue funcionando
    expect((await c.call('GET', '/v1/me')).status).toBe(200);
  });

  it('enfriamiento de 24 h en dispositivo nuevo: bloquea envíos > $500.000 y permite ≤ $500.000', async () => {
    env = await makeEnv();
    const c = await fundedUser(env, 200_000_000n);
    const ben = await addBeneficiary(c);
    expect(ben.status).toBe(201);
    await setPassword(c);
    const device = new TestDevice();
    const login = await passwordLogin(await phoneOf(c), device);
    const v = await post('/v1/auth/login/step-up/verify', { ticketId: login.body.stepUp.ticketId, phoneCode: '123456', emailCode: '123456' });
    expect(v.status).toBe(200);
    const nc = clientFrom(v.body, device);

    const blocked = await nc.call('POST', '/v1/transfers/preview', { beneficiaryId: ben.body.id, amountMinor: 50_000_100 });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('NEW_DEVICE_COOLDOWN');
    expect(blocked.body.error.message).toBe('Por seguridad, durante las primeras 24 horas en un dispositivo nuevo puedes enviar hasta $500.000 por operación.');
    const blockedExec = await nc.signed('POST', '/v1/transfers', { beneficiaryId: ben.body.id, amountMinor: 60_000_000, idempotencyKey: 'idem_cooldown_block_1' });
    expect(blockedExec.status).toBe(403);
    expect(blockedExec.body.error.code).toBe('NEW_DEVICE_COOLDOWN');

    const allowed = await nc.call('POST', '/v1/transfers/preview', { beneficiaryId: ben.body.id, amountMinor: 50_000_000 });
    expect(allowed.status).toBe(200);

    // El dispositivo original (registro) no tiene enfriamiento
    const orig = await c.call('POST', '/v1/transfers/preview', { beneficiaryId: ben.body.id, amountMinor: 60_000_000 });
    expect(orig.status).toBe(200);

    // Pasadas 24 h el dispositivo nuevo queda sin restricción (el access token ya venció: se valida la regla)
    env.clock.advance(24 * 3600_000 + 1);
    await expect(assertNewDeviceCooldown(env.container.deps, nc.session.deviceId, 60_000_000n)).resolves.toBeUndefined();
  });
});

describe('Identidad bancaria: nombre bloqueado y rostro para acciones sensibles', () => {
  it('IDENTITY_LOCKED al cambiar el nombre con KYC aprobado; identityLocked en /me', async () => {
    env = await makeEnv();
    const c = await registerUser(env, { firstName: 'Ana', lastName: 'Gómez' });
    const before = await c.call('GET', '/v1/me');
    expect(before.body.identityLocked).toBe(false);
    // Antes del KYC se puede corregir
    expect((await c.call('PUT', '/v1/me', { firstName: 'Ana María' })).status).toBe(200);
    await approveKyc(env, c);
    const me = await c.call('GET', '/v1/me');
    expect(me.body.identityLocked).toBe(true);
    const r = await c.call('PUT', '/v1/me', { firstName: 'Otra', lastName: 'Persona' });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe('IDENTITY_LOCKED');
    expect(r.body.error.message).toBe('Tu nombre está verificado con tu documento. Si hay un error, escríbenos.');
    // Mismo nombre → permitido
    expect((await c.call('PUT', '/v1/me', { firstName: 'Ana María', lastName: 'Gómez' })).status).toBe(200);
  });

  it('la aprobación KYC sobrescribe el nombre con el de Sumsub (Title Case) y guarda el documento', async () => {
    env = await makeEnv();
    const c = await registerUser(env, { firstName: 'bryan', lastName: 'ortiz' });
    sumsub().profiles.set(c.session.userId, verifiedProfile());
    await approveKyc(env, c);
    const me = await c.call('GET', '/v1/me');
    expect(me.body.firstName).toBe('Bryan David');
    expect(me.body.lastName).toBe('Ortiz Ospina');
    const rec = await env.container.deps.repos.kyc.byUser(c.session.userId);
    expect(rec).toMatchObject({ documentType: 'cedula_ciudadania', documentNumber: '1020304050', dateOfBirth: '1990-05-17' });
  });

  it('cambio de contraseña exige faceProof cuando faceRequired (prueba de un solo uso)', async () => {
    env = await makeEnv({ SUMSUB_FACE_LEVEL_NAME: FACE_LEVEL });
    const c = await registerUser(env);
    await setPassword(c);
    expect((await c.call('GET', '/v1/me/security')).body.faceRequired).toBe(false);
    await approveKyc(env, c);
    expect((await c.call('GET', '/v1/me/security')).body.faceRequired).toBe(true);

    const noProof = await c.call('POST', '/v1/me/password', { currentPassword: PASSWORD, newPassword: 'Nueva-Clave-1' });
    expect(noProof.status).toBe(403);
    expect(noProof.body.error.code).toBe('FACE_REQUIRED');
    expect(noProof.body.error.message).toBe('Confirma tu identidad con tu rostro para continuar.');

    const start = await c.call('POST', '/v1/me/face/start', { purpose: 'password_change' });
    expect(start.status).toBe(200);
    expect(start.body.actionId).toMatch(/^fac_/);
    expect(start.body.levelName).toBe(FACE_LEVEL);
    expect(start.body.token).toBeTruthy();
    const tok = await c.call('POST', '/v1/me/face/token', { actionId: start.body.actionId });
    expect(tok.status).toBe(200);

    sumsub().actionResults.set(start.body.actionId, 'pending');
    expect((await c.call('POST', '/v1/me/face/complete', { actionId: start.body.actionId })).body.error.code).toBe('FACE_PENDING');
    sumsub().actionResults.delete(start.body.actionId);
    const done = await c.call('POST', '/v1/me/face/complete', { actionId: start.body.actionId });
    expect(done.status).toBe(200);
    expect(done.body.faceProof).toBeTruthy();
    expect(new Date(done.body.expiresAt).getTime()).toBe(env.clock.now().getTime() + 5 * 60_000);

    // Prueba de otro propósito no sirve
    const wrongPurpose = await c.call('POST', '/v1/me/contact/confirm', { otpId: 'otp_x', otpCode: '123456', faceProof: done.body.faceProof });
    expect([400, 403]).toContain(wrongPurpose.status);

    const ok = await c.call('POST', '/v1/me/password', { currentPassword: PASSWORD, newPassword: 'Nueva-Clave-1', faceProof: done.body.faceProof });
    expect(ok.status).toBe(200);
    const reuse = await c.call('POST', '/v1/me/password', { currentPassword: 'Nueva-Clave-1', newPassword: 'Nueva-Clave-2', faceProof: done.body.faceProof });
    expect(reuse.status).toBe(403);
    expect(reuse.body.error.code).toBe('FACE_REQUIRED');
  });

  it('rostro RED en acción sensible → FACE_MISMATCH', async () => {
    env = await makeEnv({ SUMSUB_FACE_LEVEL_NAME: FACE_LEVEL });
    const c = await registerUser(env);
    await approveKyc(env, c);
    const start = await c.call('POST', '/v1/me/face/start', { purpose: 'contact_change' });
    sumsub().actionResults.set(start.body.actionId, 'red');
    const r = await c.call('POST', '/v1/me/face/complete', { actionId: start.body.actionId });
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe('FACE_MISMATCH');
  });
});

describe('Identidad bancaria: migración KYC a Sumsub (admin)', () => {
  it('dry-run no cambia nada; ejecución sincroniza o exige re-verificación', async () => {
    env = await makeEnv();
    const good = await registerUser(env, { firstName: 'bryan', lastName: 'o' });
    const bad = await registerUser(env, { firstName: 'Sin', lastName: 'Documento' });
    const red = await registerUser(env, { firstName: 'Rojo', lastName: 'Applicant' });
    await approveKyc(env, good);
    await approveKyc(env, bad);
    await approveKyc(env, red);
    sumsub().profiles.set(good.session.userId, verifiedProfile());
    sumsub().profiles.set(red.session.userId, verifiedProfile({ reviewAnswer: 'RED', firstName: 'X', lastName: 'Y' }));

    const support = await adminLogin(env, 'support');
    expect((await adminCall(env, support.token, 'POST', '/v1/admin/kyc/migrate', { dryRun: true })).status).toBe(403);

    const owner = await adminLogin(env, 'owner');
    const dry = await adminCall(env, owner.token, 'POST', '/v1/admin/kyc/migrate', { dryRun: true });
    expect(dry.status).toBe(200);
    expect(dry.body.dryRun).toBe(true);
    expect(dry.body.synced).toEqual([{ id: good.session.userId, name: 'Bryan David Ortiz Ospina' }]);
    expect(dry.body.reverify).toEqual(
      expect.arrayContaining([
        { id: bad.session.userId, name: 'Sin Documento', reason: 'NO_APPLICANT' },
        { id: red.session.userId, name: 'Rojo Applicant', reason: 'NOT_GREEN' },
      ]),
    );
    expect((await good.call('GET', '/v1/me')).body.firstName).toBe('bryan');
    expect((await bad.call('GET', '/v1/me')).body.kycStatus).toBe('approved');

    const real = await adminCall(env, owner.token, 'POST', '/v1/admin/kyc/migrate', { dryRun: false });
    expect(real.status).toBe(200);
    expect(real.body.dryRun).toBe(false);
    expect(real.body.synced).toHaveLength(1);
    expect(real.body.reverify).toHaveLength(2);

    const g = (await good.call('GET', '/v1/me')).body;
    expect(g).toMatchObject({ firstName: 'Bryan David', lastName: 'Ortiz Ospina', kycStatus: 'approved' });
    const b = (await bad.call('GET', '/v1/me')).body;
    expect(b.kycStatus).toBe('retry');
    expect(b.identityLocked).toBe(false);
    const rec = await env.container.deps.repos.kyc.byUser(bad.session.userId);
    expect(rec!.rejectLabels).toEqual(['REVERIFICATION_REQUIRED']);
    const u = await env.container.deps.repos.users.byId(bad.session.userId);
    expect(u!.tier).toBe('basic');

    // El cliente en retry puede volver a hacer el KYC
    const tok = await bad.call('POST', '/v1/kyc/sumsub/token');
    expect(tok.status).toBe(200);
    expect(tok.body.token).toBeTruthy();

    const audit = await env.container.deps.repos.audit.list();
    expect(audit.some((a) => a.action === 'kyc.migrate')).toBe(true);
    expect(audit.some((a) => a.action === 'kyc.migrate.dry_run')).toBe(true);
  });

  it('re-sincronizar un cliente con Sumsub', async () => {
    env = await makeEnv();
    const c = await registerUser(env, { firstName: 'bryan', lastName: 'o' });
    await approveKyc(env, c);
    sumsub().profiles.set(c.session.userId, verifiedProfile());
    const owner = await adminLogin(env, 'owner');
    const r = await adminCall(env, owner.token, 'POST', `/v1/admin/customers/${c.session.userId}/kyc/resync`);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ firstName: 'Bryan David', lastName: 'Ortiz Ospina', documentType: 'cedula_ciudadania', documentNumberLast4: '4050', changed: true });
    const missing = await registerUser(env);
    const nf = await adminCall(env, owner.token, 'POST', `/v1/admin/customers/${missing.session.userId}/kyc/resync`);
    expect(nf.status).toBe(404);
  });
});
