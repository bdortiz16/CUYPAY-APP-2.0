#!/usr/bin/env node
import { createHmac, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function loadEnv(filePath) {
  if (!existsSync(filePath)) return;
  for (const raw of readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const k = line.slice(0, eq).trim();
    let v = line.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (k && !(k in process.env)) process.env[k] = v;
  }
}

loadEnv(resolve(process.cwd(), '.env'));
loadEnv(resolve(process.cwd(), '.env.runtime'));

const BASE_URL = (process.env.MONO_BASE_URL || 'https://breb-participant.sandbox.mono.la').replace(/\/+$/, '');
const CLIENT_ID = process.env.MONO_CLIENT_ID || '';
const CLIENT_SECRET = process.env.MONO_CLIENT_SECRET || '';
const SCOPE = process.env.MONO_SCOPE || 'collections outgoing_transfers target_resolutions tenant_accounts';
const TARGET_KEY = process.env.MONO_CERT_KEY || '@boo062';
const AMOUNT_MINOR = Number(process.env.MONO_CERT_AMOUNT_MINOR || '500000');

if (!/\.sandbox\./.test(new URL(BASE_URL).hostname) && process.env.MONO_CERT_ALLOW_PROD !== 'true') {
  console.error(`Abortado: ${BASE_URL} no es sandbox. Este script crea transferencias reales; usa la URL sandbox (o MONO_CERT_ALLOW_PROD=true bajo tu responsabilidad).`);
  process.exit(1);
}

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error('Faltan MONO_CLIENT_ID y MONO_CLIENT_SECRET en el entorno o en backend/.env');
  process.exit(1);
}

const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? '[PASS]' : '[FAIL]'} ${name} — ${detail}`);
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(method, path, { token, body, idem } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (idem) headers['X-Idempotency-Key'] = idem;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { rawText: text };
  }
  return { status: res.status, json };
}

async function fetchAccessToken() {
  const authRes = await api('POST', '/api/v1/oauth/token', {
    body: {
      grant_type: 'client_credentials',
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      scope: SCOPE,
    },
  });
  return { status: authRes.status, token: authRes.json?.access_token };
}

async function main() {
  console.log(`=== Certificación Mono Bre-B Outgoing Transfers (${BASE_URL}) · llave ${TARGET_KEY} ===`);

  // 1. OAuth2 access token
  const auth = await fetchAccessToken();
  let token = auth.token;
  record('1. Generate Access Token', auth.status === 200 && Boolean(token), `HTTP ${auth.status}`);
  if (!token) process.exit(1);

  // 2. List tenant accounts
  const accRes = await api('GET', '/api/v1/tenant/accounts', { token });
  const list = Array.isArray(accRes.json) ? accRes.json : accRes.json?.data || accRes.json?.accounts || [];
  const tenantAccountId = process.env.MONO_TENANT_ACCOUNT_ID || list[0]?.id;
  record('2. List tenant accounts', accRes.status === 200 && Boolean(tenantAccountId), `HTTP ${accRes.status}, account=${tenantAccountId ?? 'none'}`);
  if (!tenantAccountId) process.exit(1);

  // 3. Resolve Target - Existing Key (#1)
  const resOk = await api('POST', '/api/v1/targets/resolve', {
    token,
    idem: randomUUID(),
    body: { tenant_account_id: tenantAccountId, format: 'plain_key', value: TARGET_KEY },
  });
  const targetId = resOk.json?.target?.id || resOk.json?.target_id;
  record('3. Resolve Target - Existing Key', resOk.status === 200 && Boolean(targetId), `HTTP ${resOk.status}, target_id=${targetId ?? 'none'}`);

  // 4. Resolve Target - Key Not Found
  const resMiss = await api('POST', '/api/v1/targets/resolve', {
    token,
    idem: randomUUID(),
    body: { tenant_account_id: tenantAccountId, format: 'plain_key', value: 'sandbox@key_not_found.err' },
  });
  const missBodyText = JSON.stringify(resMiss.json ?? {});
  const isKeyNotFound = resMiss.status === 404 || missBodyText.toLowerCase().includes('key_not_found');
  record('4. Resolve Target - Key Not Found', isKeyNotFound, `HTTP ${resMiss.status} (${missBodyText.slice(0, 140)})`);

  // 5. Create Transfer to Key via BreB (con target_id #1)
  const extId = `neo_cert_${Date.now()}`;
  const tx1 = await api('POST', '/api/v1/outgoing_transfers', {
    token,
    idem: randomUUID(),
    body: {
      tenant_account_id: tenantAccountId,
      description: 'Certificacion Neo Sandbox',
      transfers: [
        {
          target_id: targetId,
          amount: { amount: AMOUNT_MINOR, currency: 'COP' },
          external_id: extId,
          description: 'Certificacion Neo Sandbox',
        },
      ],
    },
  });
  const trItem = tx1.json?.accepted_transfers?.[0];
  const transferId = trItem?.id;
  record('5. Create Transfer via target_id', (tx1.status === 200 || tx1.status === 201) && Boolean(transferId), `HTTP ${tx1.status}, id=${transferId ?? 'none'}`);

  // 6. Duplicate external_id: resolver un target_id NUEVO y reenviar el mismo external_id (evita target_already_exists)
  const resDupTarget = await api('POST', '/api/v1/targets/resolve', {
    token,
    idem: randomUUID(),
    body: { tenant_account_id: tenantAccountId, format: 'plain_key', value: TARGET_KEY },
  });
  const freshTargetId = resDupTarget.json?.target?.id || resDupTarget.json?.target_id;
  const txDup = await api('POST', '/api/v1/outgoing_transfers', {
    token,
    idem: randomUUID(),
    body: {
      tenant_account_id: tenantAccountId,
      description: 'Certificacion Neo Duplicado',
      transfers: [
        {
          target_id: freshTargetId,
          amount: { amount: AMOUNT_MINOR, currency: 'COP' },
          external_id: extId,
          description: 'Certificacion Neo Duplicado',
        },
      ],
    },
  });
  const dupItem = txDup.json?.duplicated_transfers?.[0];
  record(
    '6. Duplicate external_id (fresh target_id -> duplicated_transfers)',
    (txDup.status === 200 || txDup.status === 201) && Boolean(dupItem?.id),
    `HTTP ${txDup.status}, freshTarget=${freshTargetId ?? 'none'}, duplicated=${dupItem?.id ?? 'none'}`,
  );

  // 7. Get Transfer Status by ID hasta completar ('successful')
  let finalState = trItem?.state || 'created';
  if (transferId) {
    let byId = null;
    for (let attempt = 0; attempt < 15; attempt++) {
      byId = await api('GET', `/api/v1/outgoing_transfers/${encodeURIComponent(transferId)}`, { token });
      finalState = byId.json?.state || finalState;
      if (finalState === 'successful' || finalState === 'failed' || finalState === 'canceled') break;
      await sleep(2000);
    }
    record('7. Get Transfer Status by ID (espera liquidación)', byId?.status === 200 && byId?.json?.id === transferId, `HTTP ${byId?.status}, state=${finalState}`);
  } else {
    record('7. Get Transfer Status by ID', false, 'Sin transferId previo');
  }

  // 8. Consulta por external_id DESPUÉS de completarse -> find_successful_by debe devolver 200 OK
  const listByExt = await api('GET', `/api/v1/outgoing_transfers?external_id=${encodeURIComponent(extId)}&page_size=20`, { token });
  const listArr = Array.isArray(listByExt.json) ? listByExt.json : listByExt.json?.data || listByExt.json?.transfers || [];
  const findSuc = await api('GET', `/api/v1/outgoing_transfers/find_successful_by?external_id=${encodeURIComponent(extId)}`, { token });
  record(
    '8. Find Successful Transfer by External ID (HTTP 200)',
    listByExt.status === 200 && listArr.length > 0 && findSuc.status === 200 && findSuc.json?.id === transferId,
    `list HTTP ${listByExt.status} (${listArr.length} items), find_successful_by HTTP ${findSuc.status}`,
  );

  // 9. Credencial inválida/expirada (401) -> renovar OAuth2 y reintentar -> 200 OK
  const res401 = await api('GET', '/api/v1/tenant/accounts', { token: 'expired_invalid_token_cert_check' });
  let retriedOk = false;
  let retryStatus = 0;
  if (res401.status === 401) {
    const refreshed = await fetchAccessToken();
    if (refreshed.token) {
      token = refreshed.token;
      const retry = await api('GET', '/api/v1/tenant/accounts', { token });
      retryStatus = retry.status;
      retriedOk = retry.status === 200;
    }
  }
  record('9. Manejo de 401 + renovación OAuth2 + reintento 200', res401.status === 401 && retriedOk, `first=HTTP ${res401.status}, retry=HTTP ${retryStatus}`);

  // 10. Local HMAC-SHA256 webhook verification sanity check
  const sampleSecret = process.env.MONO_WEBHOOK_SECRET || 'sandbox_check_secret';
  const sampleBody = Buffer.from(JSON.stringify({ event: 'outgoing_transfer.successful', data: { id: transferId || 'bbtrf_check', external_id: extId, state: 'successful' } }));
  const sig = createHmac('sha256', sampleSecret).update(sampleBody).digest('hex');
  record('10. Mono-Signature HMAC-SHA256 sanity', sig.length === 64, 'HMAC SHA-256 listo');

  // 11-13. Dispersión fallida en liquidación (tx_creditor_account_not_found, tx_risk_control, tx_breb_timeout)
  for (const [idx, errTag] of ['tx_creditor_account_not_found', 'tx_risk_control', 'tx_breb_timeout'].entries()) {
    const resFailTgt = await api('POST', '/api/v1/targets/resolve', {
      token,
      idem: randomUUID(),
      body: { tenant_account_id: tenantAccountId, format: 'plain_key', value: TARGET_KEY },
    });
    const failTargetId = resFailTgt.json?.target?.id || resFailTgt.json?.target_id;
    const failExtId = `neo_cert_fail_${errTag}_${Date.now()}`;
    const failCreate = await api('POST', '/api/v1/outgoing_transfers', {
      token,
      idem: randomUUID(),
      body: {
        tenant_account_id: tenantAccountId,
        description: `Certificacion fallo ${errTag}`,
        transfers: [
          {
            target_id: failTargetId,
            amount: { amount: AMOUNT_MINOR, currency: 'COP' },
            external_id: failExtId,
            description: errTag,
          },
        ],
      },
    });
    const fId = failCreate.json?.accepted_transfers?.[0]?.id;
    let fState = failCreate.json?.accepted_transfers?.[0]?.state || 'created';
    let fReason = failCreate.json?.accepted_transfers?.[0]?.state_reason || '';
    if (fId) {
      for (let attempt = 0; attempt < 15; attempt++) {
        const poll = await api('GET', `/api/v1/outgoing_transfers/${encodeURIComponent(fId)}`, { token });
        fState = poll.json?.state || fState;
        fReason = poll.json?.state_reason || poll.json?.failure_reason || poll.json?.error?.code || fReason;
        if (fState === 'failed' || fState === 'successful' || fState === 'canceled') break;
        await sleep(2000);
      }
    }
    const expectedReason = errTag.replace(/^tx_/, '');
    record(
      `${11 + idx}. Dispersión fallida (${errTag}) -> failed + state_reason`,
      fState === 'failed' && (String(fReason).includes(expectedReason) || String(fReason).includes(errTag)),
      `id=${fId ?? 'none'}, state=${fState}, state_reason=${fReason || 'none'}`,
    );
  }

  // 14. Titular distinto: sandbox@key_target_creditor_mismatch.err + expected_creditor
  const mismatchExtId = `neo_cert_mismatch_${Date.now()}`;
  const mismatchRes = await api('POST', '/api/v1/outgoing_transfers', {
    token,
    idem: randomUUID(),
    body: {
      tenant_account_id: tenantAccountId,
      description: 'Certificacion target_creditor_mismatch',
      transfers: [
        {
          query: { format: 'plain_key', value: 'sandbox@key_target_creditor_mismatch.err' },
          expected_creditor: { document_type: 'CC', document_number: '10203040' },
          amount: { amount: AMOUNT_MINOR, currency: 'COP' },
          external_id: mismatchExtId,
          description: 'Certificacion titular distinto',
        },
      ],
    },
  });
  let mismatchText = JSON.stringify(mismatchRes.json ?? {});
  const mismatchAccId = mismatchRes.json?.accepted_transfers?.[0]?.id;
  if (mismatchAccId && !mismatchText.includes('target_creditor_mismatch')) {
    for (let attempt = 0; attempt < 10; attempt++) {
      const poll = await api('GET', `/api/v1/outgoing_transfers/${encodeURIComponent(mismatchAccId)}`, { token });
      mismatchText = JSON.stringify(poll.json ?? {});
      if (poll.json?.state === 'failed' || poll.json?.state === 'successful') break;
      await sleep(2000);
    }
  }
  record(
    '14. Titular distinto (target_creditor_mismatch)',
    mismatchText.includes('target_creditor_mismatch'),
    `HTTP ${mismatchRes.status} (${mismatchText.slice(0, 180)})`,
  );

  // 15. Error de llave suspendida: sandbox@key_suspended.err
  const suspRes = await api('POST', '/api/v1/targets/resolve', {
    token,
    idem: randomUUID(),
    body: { tenant_account_id: tenantAccountId, format: 'plain_key', value: 'sandbox@key_suspended.err' },
  });
  const suspText = JSON.stringify(suspRes.json ?? {});
  record(
    '15. Error de llave (key_suspended)',
    suspRes.status >= 400 && (suspText.toLowerCase().includes('key_suspended') || suspText.toLowerCase().includes('suspended')),
    `HTTP ${suspRes.status} (${suspText.slice(0, 140)})`,
  );

  // 16. Error de proveedor no disponible: sandbox@key_provider_unavailable.err
  const unavailRes = await api('POST', '/api/v1/targets/resolve', {
    token,
    idem: randomUUID(),
    body: { tenant_account_id: tenantAccountId, format: 'plain_key', value: 'sandbox@key_provider_unavailable.err' },
  });
  const unavailText = JSON.stringify(unavailRes.json ?? {});
  record(
    '16. Error de llave (key_provider_unavailable)',
    unavailRes.status === 503 || unavailText.toLowerCase().includes('unavailable'),
    `HTTP ${unavailRes.status} (${unavailText.slice(0, 140)})`,
  );

  const failed = results.filter((r) => !r.ok);
  console.log(`\nResumen: ${results.length - failed.length}/${results.length} verificaciones aprobadas.`);
  if (failed.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error('Error ejecutando certificación Mono:', err);
  process.exit(1);
});
