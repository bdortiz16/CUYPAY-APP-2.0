import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifyMonoWebhookSignature } from '../src/adapters/mono/webhook.js';

describe('verifyMonoWebhookSignature con varios secretos (prod + sandbox)', () => {
  const body = Buffer.from(JSON.stringify({ event: 'collection.paid', data: { id: 'col_1' } }));
  const sign = (secret: string) => {
    const t = '1797010000';
    return `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body.toString()}`).digest('hex')}`;
  };

  it('acepta la firma de cualquiera de los secretos configurados', () => {
    expect(verifyMonoWebhookSignature(['prod_secret', 'sandbox_secret'], body, sign('sandbox_secret'))).toBe(true);
    expect(verifyMonoWebhookSignature(['prod_secret', 'sandbox_secret'], body, sign('prod_secret'))).toBe(true);
  });

  it('rechaza firmas de secretos desconocidos e ignora secretos vacíos', () => {
    expect(verifyMonoWebhookSignature(['prod_secret', undefined, ''], body, sign('otro'))).toBe(false);
    expect(verifyMonoWebhookSignature([undefined], body, sign('otro'))).toBe(false);
  });
});
