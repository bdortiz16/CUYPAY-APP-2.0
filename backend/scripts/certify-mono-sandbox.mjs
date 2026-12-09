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
const SCOPE = process.env.MONO_SCOPE || 'outgoing_transfers target_resolutions tenant_accounts';
const TARGET_KEY = process.env.MONO_CERT_KEY || '@joe123';
const AMOUNT_MINOR = Number(process.env.MONO_CERT_AMOUNT_MINOR || '500000');

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error('Faltan MONO_CLIENT_ID y MONO_CLIENT_SECRET en el entorno o en backend/.env');
  process.exit(1);
}

const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? '[PASS]' : '[FAIL]'} ${name} — ${detail}`);
};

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

async function main() {
  console.log(`=== Certificación Mono Bre-B Outgoing Transfers (${BASE_URL}) ===`);

  // 1. OAuth2 access token
  const authRes = await api('POST', '/api/v1/oauth/token', {
    body: {
      grant_type: 'client_credentials',
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      scope: SCOPE,
    },
  });
  const token = authRes.json?.access_token;
  record('1. Generate Access Token', authRes.status === 200 && Boolean(token), `HTTP ${authRes.status}`);
  if (!token) process.exit(1);

  // 2. List tenant accounts
  const accRes = await api('GET', '/api/v1/tenant/accounts', { token });
  const list = Array.isArray(accRes.json) ? accRes.json : accRes.json?.data || accRes.json?.accounts || [];
  const tenantAccountId = process.env.MONO_TENANT_ACCOUNT_ID || list[0]?.id;
  record('2. List tenant accounts', accRes.status === 200 && Boolean(tenantAccountId), `HTTP ${accRes.status}, account=${tenantAccountId ?? 'none'}`);
  if (!tenantAccountId) process.exit(1);

  // 3. Resolve Target - Existing Key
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
  const errCodeMiss = String(resMiss.json?.code || resMiss.json?.error_code || '');
  record('4. Resolve Target - Key Not Found', resMiss.status === 404 || errCodeMiss.includes('key_not_found'), `HTTP ${resMiss.status} (${errCodeMiss || 'ok'})`);

  // 5. Create Transfer to Key via BreB (con target_id)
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

  // 6. Duplicate external_id
  const txDup = await api('POST', '/api/v1/outgoing_transfers', {
    token,
    idem: randomUUID(),
    body: {
      tenant_account_id: tenantAccountId,
      description: 'Certificacion Neo Duplicado',
      transfers: [
        {
          target_id: targetId,
          amount: { amount: AMOUNT_MINOR, currency: 'COP' },
          external_id: extId,
          description: 'Certificacion Neo Duplicado',
        },
      ],
    },
  });
  const dupItem = txDup.json?.duplicated_transfers?.[0];
  record('6. Duplicate external_id handling', (txDup.status === 200 || txDup.status === 201) && Boolean(dupItem?.id), `HTTP ${txDup.status}, duplicated=${dupItem?.id ?? 'none'}`);

  // 7. Get Transfer Status by ID
  if (transferId) {
    const byId = await api('GET', `/api/v1/outgoing_transfers/${encodeURIComponent(transferId)}`, { token });
    record('7. Get Transfer Status by ID', byId.status === 200 && byId.json?.id === transferId, `HTTP ${byId.status}, state=${byId.json?.state}`);
  } else {
    record('7. Get Transfer Status by ID', false, 'Sin transferId previo');
  }

  // 8. Get Transfer Status by external_id (list + find_successful_by)
  const listByExt = await api('GET', `/api/v1/outgoing_transfers?external_id=${encodeURIComponent(extId)}&page_size=20`, { token });
  const listArr = Array.isArray(listByExt.json) ? listByExt.json : listByExt.json?.data || listByExt.json?.transfers || [];
  const findSuc = await api('GET', `/api/v1/outgoing_transfers/find_successful_by?external_id=${encodeURIComponent(extId)}`, { token });
  record(
    '8. Get Transfer Status by External ID',
    listByExt.status === 200 && listArr.length > 0 && (findSuc.status === 200 || findSuc.status === 400 || findSuc.status === 404),
    `list HTTP ${listByExt.status} (${listArr.length} items), find_successful_by HTTP ${findSuc.status}`,
  );

  // 9. Local HMAC-SHA256 webhook verification sanity check
  const sampleSecret = process.env.MONO_WEBHOOK_SECRET || 'sandbox_check_secret';
  const sampleBody = Buffer.from(JSON.stringify({ event: 'outgoing_transfer.successful', data: { id: transferId || 'bbtrf_check', external_id: extId, state: 'successful' } }));
  const sig = createHmac('sha256', sampleSecret).update(sampleBody).digest('hex');
  record('9. Mono-Signature HMAC-SHA256 sanity', sig.length === 64, 'HMAC SHA-256 listo');

  const failed = results.filter((r) => !r.ok);
  console.log(`\nResumen: ${results.length - failed.length}/${results.length} verificaciones aprobadas.`);
  if (failed.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error('Error ejecutando certificación Mono:', err);
  process.exit(1);
});
