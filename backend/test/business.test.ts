import { afterEach, describe, expect, it } from 'vitest';
import { MockMonoGateway } from '../src/adapters/mono/mock.js';
import { normalizeBusinessKeySuffix } from '../src/services/business.js';
import { adminCall, adminLogin } from './admin-helpers.js';
import { makeEnv, type TestEnv } from './helpers.js';

let env: TestEnv;
afterEach(async () => env?.close());

async function json(method: 'GET' | 'POST', url: string, body?: unknown, token?: string) {
  const res = await env.app.inject({
    method,
    url,
    payload: body === undefined ? undefined : JSON.stringify(body),
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
  });
  return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : undefined };
}

const signup = {
  legalName: 'Panadería La Esquina SAS',
  nit: '901.234.567-1',
  representativeName: 'María Gómez',
  email: 'maria@laesquina.co',
  phone: '3001234567',
  password: 'Clave12345',
};

async function signupAndVerify() {
  const s = await json('POST', '/v1/business/signup', signup);
  expect(s.status).toBe(200);
  const v = await json('POST', '/v1/business/signup/verify', { otpId: s.body.otpId, code: '123456' });
  expect(v.status).toBe(200);
  return v.body.accessToken as string;
}

describe('normalizeBusinessKeySuffix', () => {
  it('normaliza nombre, documento y número', () => {
    expect(normalizeBusinessKeySuffix('name', 'Panadería Ñoña')).toBe('PANADERIANON');
    expect(normalizeBusinessKeySuffix('document', '901.234.567-1')).toBe('9012345671');
    expect(normalizeBusinessKeySuffix('number', '+57 300 123 4567')).toBe('3001234567');
    expect(() => normalizeBusinessKeySuffix('document', '12')).toThrow();
    expect(() => normalizeBusinessKeySuffix('name', '!')).toThrow();
  });
});

describe('Neo Empresas', () => {
  it('registro → revisión admin → llave Mono → pago acreditado una sola vez', async () => {
    env = await makeEnv({ BREB_PAYOUT_PROVIDER: 'mono' });
    const mono = env.container.deps.mono as MockMonoGateway;
    expect(mono).toBeInstanceOf(MockMonoGateway);

    const token = await signupAndVerify();
    const me = await json('GET', '/v1/business/me', undefined, token);
    expect(me.status).toBe(200);
    expect(me.body.business.status).toBe('pending_review');
    expect(me.body.business.nit).toBe('9012345671');
    expect(me.body.key).toBeNull();

    // Sin aprobación no puede crear llave.
    const early = await json('POST', '/v1/business/key', { kind: 'name', value: 'La Esquina' }, token);
    expect(early.status).toBeGreaterThanOrEqual(400);
    expect(early.body.error?.code ?? early.body.code).toBe('KYC_PENDING');

    // Login con contraseña + código.
    const l = await json('POST', '/v1/business/login', { email: signup.email, password: signup.password });
    expect(l.status).toBe(200);
    const lv = await json('POST', '/v1/business/login/verify', { otpId: l.body.otpId, code: '123456' });
    expect(lv.status).toBe(200);
    const bad = await json('POST', '/v1/business/login', { email: signup.email, password: 'otra-clave1' });
    expect(bad.status).toBe(401);

    // Admin aprueba.
    const admin = await adminLogin(env, 'owner');
    const list = await adminCall(env, admin.token, 'GET', '/v1/admin/businesses?status=pending_review');
    expect(list.status).toBe(200);
    expect(list.body.items.length).toBe(1);
    const id = list.body.items[0].id as string;
    const rev = await adminCall(env, admin.token, 'POST', `/v1/admin/businesses/${id}/review`, { decision: 'approved', reason: 'RUT y cámara OK' });
    expect(rev.status).toBe(200);
    expect(rev.body.status).toBe('approved');

    // Crea llave.
    const key = await json('POST', '/v1/business/key', { kind: 'name', value: 'La Esquina' }, token);
    expect(key.status).toBe(200);
    expect(key.body.status).toBe('active');
    expect(key.body.key).toMatch(/^@XT[A-Z0-9]{8}LAESQUINA$/);
    const dup = await json('POST', '/v1/business/key', { kind: 'number', value: '3001234567' }, token);
    expect(dup.status).toBeGreaterThanOrEqual(400);

    // Pago entrante → webhook → acreditado.
    mono.simulateCollectionPayment(key.body.collectionId, 2_500_000n, 'Juan Pérez');
    await env.container.services.business.handleCollectionWebhook({ eventName: 'collection.attempt_successful', collectionId: key.body.collectionId });
    // Repetir webhook y conciliación no duplica.
    await env.container.services.business.handleCollectionWebhook({ eventName: 'collection.paid', collectionId: key.body.collectionId });
    await env.container.services.business.reconcileAll();

    const after = await json('GET', '/v1/business/me', undefined, token);
    expect(after.body.balance.availableMinor).toBe('2500000');
    const pays = await json('GET', '/v1/business/payments', undefined, token);
    expect(pays.status).toBe(200);
    expect(pays.body.items).toHaveLength(1);
    expect(pays.body.items[0].amountMinor).toBe('2500000');
  });

  it('la sesión web no puede usar endpoints firmados ni registrarse dos veces', async () => {
    env = await makeEnv({ BREB_PAYOUT_PROVIDER: 'mono' });
    const token = await signupAndVerify();
    const signed = await json('POST', '/v1/breb/key', { type: 'phone' }, token);
    expect([401, 403]).toContain(signed.status);
    const again = await json('POST', '/v1/business/signup', signup);
    expect(again.status).toBe(409);
  });

  it('el admin puede crear una empresa ya aprobada y el cliente entra directo a crear su llave', async () => {
    env = await makeEnv({ BREB_PAYOUT_PROVIDER: 'mono' });
    const admin = await adminLogin(env, 'owner');
    const created = await adminCall(env, admin.token, 'POST', '/v1/admin/businesses', {
      legalName: 'Importadora Norte SAS',
      nit: '901.555.666-2',
      representativeName: 'Carlos Pérez',
      email: 'carlos@norte.co',
      phone: '3112223344',
      password: 'ClaveSegura2026',
    });
    expect(created.status).toBe(200);
    expect(created.body.status).toBe('approved');

    const l = await json('POST', '/v1/business/login', { email: 'carlos@norte.co', password: 'ClaveSegura2026' });
    expect(l.status).toBe(200);
    const lv = await json('POST', '/v1/business/login/verify', { otpId: l.body.otpId, code: '123456' });
    expect(lv.status).toBe(200);

    const key = await json('POST', '/v1/business/key', { kind: 'name', value: 'Norte' }, lv.body.accessToken);
    expect(key.status).toBe(200);
    expect(key.body.key).toMatch(/^@XT[A-Z0-9]{8}NORTE$/);
  });
});
