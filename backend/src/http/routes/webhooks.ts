import type { FastifyInstance } from 'fastify';
import type { Container } from '../../container.js';

export function registerWebhookRoutes(app: FastifyInstance, { services }: Container) {
  /**
   * Webhooks de Mono (Bre-B Participant · Target Resolutions & Outgoing Transfers).
   * Autenticado mediante firma HMAC-SHA256 en el header `Mono-Signature` sobre el cuerpo crudo.
   */
  app.post('/webhooks/mono', async (req) => {
    const header = (name: string) => {
      const v = req.headers[name];
      return typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined;
    };
    const sig = header('mono-signature') ?? header('x-mono-signature');
    return services.transfers.handleMonoWebhook(req.rawBody, sig, req.body);
  });
}
