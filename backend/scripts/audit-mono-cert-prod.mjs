// Auditoría solo lectura: lista transferencias de certificación (neo_cert_*) en producción.
const BASE = 'https://breb-participant.mono.la';
const pairs = [
  [process.env.MONO_CLIENT_ID, process.env.MONO_CLIENT_SECRET, 'DEFAULT'],
];
let token;
for (const [id, secret, label] of pairs) {
  if (!id || !secret) continue;
  const r = await fetch(`${BASE}/api/v1/oauth/token`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ grant_type: 'client_credentials', client_id: id, client_secret: secret, scope: 'collections outgoing_transfers target_resolutions tenant_accounts' }),
  });
  const j = await r.json().catch(() => ({}));
  console.log(`auth ${label}: ${r.status}`);
  if (j.access_token) { token = j.access_token; break; }
}
if (!token) process.exit(1);
const get = async (p) => { const r = await fetch(`${BASE}${p}`, { headers: { Authorization: `Bearer ${token}` } }); return { status: r.status, json: await r.json().catch(() => null) }; };
const acc = await get('/api/v1/tenant/accounts');
console.log('accounts', acc.status, JSON.stringify(acc.json).slice(0, 600));
const all = [];
let cursor = null;
for (let i = 0; i < 20; i++) {
  const q = new URLSearchParams({ page_size: '100' });
  if (cursor) q.set('cursor', cursor);
  const r = await get(`/api/v1/outgoing_transfers?${q}`);
  if (i === 0) console.log('list status', r.status, 'keys', r.json && Object.keys(r.json));
  const arr = Array.isArray(r.json) ? r.json : r.json?.data || r.json?.transfers || [];
  all.push(...arr);
  cursor = r.json?.next_cursor || r.json?.pagination?.next_cursor || r.json?.meta?.next_cursor;
  if (!cursor || arr.length === 0) break;
}
console.log('total transfers listed', all.length);
if (all[0]) console.log('sample keys', Object.keys(all[0]).join(','));
const rows = all.filter((t) => String(t.external_id || '').startsWith('neo_cert') || /Certificacion/i.test(t.description || ''));
let sum = 0;
for (const t of rows) {
  const amt = t.amount?.amount ?? t.amount;
  if (t.state === 'successful') sum += Number(amt) || 0;
  console.log([t.inserted_at, t.id, t.external_id, t.state, t.state_reason || '', amt, t.amount?.currency || ''].join(' | '));
}
console.log(`cert transfers: ${rows.length}, successful sum (minor units): ${sum}`);
