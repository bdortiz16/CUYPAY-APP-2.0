import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { convertMinor, invertRate } from '../src/lib/money.js';
import { approveKyc, registerUser, makeEnv, type TestEnv, type TestClient } from './helpers.js';
import { adminCall, adminLogin } from './admin-helpers.js';

describe('Pix: solicitud, asignación y depósitos BRL → COP', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = await makeEnv();
  });
  afterEach(() => env.close());

  async function kycUser(): Promise<TestClient> {
    const c = await registerUser(env);
    await approveKyc(env, c);
    return c;
  }

  async function activeKey(c: TestClient, token: string) {
    const req = await c.call('POST', '/v1/pix/key/request', {});
    expect(req.status).toBe(200);
    const a = await adminCall(env, token, 'POST', `/v1/admin/pix-keys/${req.body.id}/assign`, {
      key: 'pix@neo.com.br',
      keyType: 'email',
      holderName: 'Neo Pagamentos Ltda',
      bankName: 'Banco Inter',
    });
    expect(a.status).toBe(200);
    return req.body.id as string;
  }

  it('GET /v1/pix/key sin registros responde status none', async () => {
    const c = await kycUser();
    const r = await c.call('GET', '/v1/pix/key');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({
      status: 'none',
      id: null,
      key: null,
      keyType: null,
      holderName: null,
      bankName: null,
      requestedAt: null,
      assignedAt: null,
      rejectionReason: null,
    });
  });

  it('exige KYC aprobado para solicitar', async () => {
    const c = await registerUser(env);
    const r = await c.call('POST', '/v1/pix/key/request', {});
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe('KYC_REQUIRED');
    expect((await c.call('GET', '/v1/pix/key')).body.status).toBe('none');
  });

  it('la solicitud es idempotente y tras rechazo se puede volver a pedir', async () => {
    const c = await kycUser();
    const r1 = await c.call('POST', '/v1/pix/key/request', {});
    expect(r1.status).toBe(200);
    expect(r1.body.status).toBe('requested');
    expect(r1.body.id).toMatch(/^pix_/);
    expect(r1.body.key).toBeNull();
    expect(typeof r1.body.requestedAt).toBe('string');
    const r2 = await c.call('POST', '/v1/pix/key/request', {});
    expect(r2.body.id).toBe(r1.body.id);
    expect((await env.container.deps.repos.pixKeys.listAll()).length).toBe(1);

    const owner = await adminLogin(env, 'owner');
    const rej = await adminCall(env, owner.token, 'POST', `/v1/admin/pix-keys/${r1.body.id}/reject`, { reason: 'Datos incompletos' });
    expect(rej.status).toBe(200);
    const g = await c.call('GET', '/v1/pix/key');
    expect(g.body.status).toBe('rejected');
    expect(g.body.rejectionReason).toBe('Datos incompletos');

    env.clock.advance(1000);
    const r3 = await c.call('POST', '/v1/pix/key/request', {});
    expect(r3.body.status).toBe('requested');
    expect(r3.body.id).not.toBe(r1.body.id);
  });

  it('admin asigna la llave y el cliente la ve activa; revocada vuelve a none', async () => {
    const c = await kycUser();
    const owner = await adminLogin(env, 'owner');
    const id = await activeKey(c, owner.token);

    const list = await adminCall(env, owner.token, 'GET', '/v1/admin/pix-keys?status=active');
    expect(list.status).toBe(200);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0]).toMatchObject({ id, status: 'active', key: 'pix@neo.com.br', kycStatus: 'approved', customerName: 'Ana Gómez' });

    const g = await c.call('GET', '/v1/pix/key');
    expect(g.body).toMatchObject({ status: 'active', id, key: 'pix@neo.com.br', keyType: 'email', holderName: 'Neo Pagamentos Ltda', bankName: 'Banco Inter' });
    expect(typeof g.body.assignedAt).toBe('string');

    // Solicitar de nuevo con llave activa devuelve la misma.
    expect((await c.call('POST', '/v1/pix/key/request', {})).body.id).toBe(id);

    // RBAC: soporte no puede asignar.
    const support = await adminLogin(env, 'support');
    expect((await adminCall(env, support.token, 'POST', `/v1/admin/pix-keys/${id}/revoke`, {})).status).toBe(403);

    const rev = await adminCall(env, owner.token, 'POST', `/v1/admin/pix-keys/${id}/revoke`, {});
    expect(rev.status).toBe(200);
    expect((await c.call('GET', '/v1/pix/key')).body.status).toBe('none');

    const audit = await env.container.deps.repos.audit.list();
    expect(audit.map((e) => e.action)).toEqual(expect.arrayContaining(['pix_key.assign', 'pix_key.revoke']));
  });

  it('depósito Pix convierte BRL → COP con spread en contra del cliente y acredita COP', async () => {
    const c = await kycUser();
    const owner = await adminLogin(env, 'owner');
    const id = await activeKey(c, owner.token);
    const amountBrlMinor = 100_00; // R$ 100,00

    const prev = await adminCall(env, owner.token, 'GET', `/v1/admin/pix-keys/${id}/deposits/preview?amountBrlMinor=${amountBrlMinor}`);
    expect(prev.status).toBe(200);
    const mid = await env.brl.getMidRate('COP', 'BRL');
    const atMid = convertMinor(BigInt(amountBrlMinor), 0n, invertRate(mid.rateScaled));
    expect(prev.body.amountCopMinor).toBeGreaterThan(0);
    expect(BigInt(prev.body.amountCopMinor)).toBeLessThan(atMid); // spread en contra del cliente
    expect(prev.body.rate).toBeLessThan(prev.body.midRate);

    const dep = await adminCall(env, owner.token, 'POST', `/v1/admin/pix-keys/${id}/deposits`, {
      amountBrlMinor,
      payerName: 'João Silva',
      reference: 'E2E-PIX-0001',
    });
    expect(dep.status).toBe(201);
    expect(dep.body.transaction).toMatchObject({
      type: 'deposit',
      direction: 'in',
      currency: 'COP',
      amountMinor: prev.body.amountCopMinor,
      title: 'João Silva',
      subtitle: 'Pix · pix@neo.com.br',
      providerRef: 'pix:E2E-PIX-0001',
      conversion: { fromCurrency: 'BRL', fromAmountMinor: amountBrlMinor, toCurrency: 'COP', toAmountMinor: prev.body.amountCopMinor },
    });
    expect(dep.body.quote.amountCopMinor).toBe(prev.body.amountCopMinor);

    const wallets = (await c.call('GET', '/v1/wallets')).body.items;
    const cop = wallets.find((w: { currency: string }) => w.currency === 'COP');
    expect(cop.availableMinor).toBe(prev.body.amountCopMinor);

    const feed = await c.call('GET', '/v1/transactions?currency=COP');
    expect(feed.status).toBe(200);
    expect(feed.body.items[0].subtitle).toBe('Pix · pix@neo.com.br');

    // Referencia duplicada → 409 y sin doble crédito.
    const dup = await adminCall(env, owner.token, 'POST', `/v1/admin/pix-keys/${id}/deposits`, { amountBrlMinor, reference: 'E2E-PIX-0001' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('CONFLICT');
    const after = (await c.call('GET', '/v1/wallets')).body.items.find((w: { currency: string }) => w.currency === 'COP');
    expect(after.availableMinor).toBe(prev.body.amountCopMinor);
  });

  it('depósito sobre cuenta congelada queda retenido', async () => {
    const c = await kycUser();
    const owner = await adminLogin(env, 'owner');
    const id = await activeKey(c, owner.token);
    expect((await adminCall(env, owner.token, 'POST', `/v1/admin/customers/${c.session.userId}/freeze`, { reason: 'Revisión' })).status).toBe(200);
    const dep = await adminCall(env, owner.token, 'POST', `/v1/admin/pix-keys/${id}/deposits`, { amountBrlMinor: 50_00, reference: 'FRZ-1' });
    expect(dep.status).toBe(201);
    const cop = (await c.call('GET', '/v1/wallets')).body.items.find((w: { currency: string }) => w.currency === 'COP');
    expect(cop.availableMinor).toBe(0);
    expect(cop.heldMinor).toBe(dep.body.transaction.amountMinor);
  });

  it('rechaza depósitos sobre llaves que no están activas', async () => {
    const c = await kycUser();
    const owner = await adminLogin(env, 'owner');
    const req = await c.call('POST', '/v1/pix/key/request', {});
    const id = req.body.id;
    const r1 = await adminCall(env, owner.token, 'POST', `/v1/admin/pix-keys/${id}/deposits`, { amountBrlMinor: 10_00, reference: 'X-1' });
    expect(r1.status).toBe(409);
    expect((await adminCall(env, owner.token, 'GET', `/v1/admin/pix-keys/${id}/deposits/preview?amountBrlMinor=1000`)).status).toBe(409);
    await activeKey(c, owner.token);
    await adminCall(env, owner.token, 'POST', `/v1/admin/pix-keys/${id}/revoke`, {});
    const r2 = await adminCall(env, owner.token, 'POST', `/v1/admin/pix-keys/${id}/deposits`, { amountBrlMinor: 10_00, reference: 'X-2' });
    expect(r2.status).toBe(409);
    const cop = (await c.call('GET', '/v1/wallets')).body.items.find((w: { currency: string }) => w.currency === 'COP');
    expect(cop.balanceMinor).toBe(0);
  });
});
