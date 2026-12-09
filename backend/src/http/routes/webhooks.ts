import type { FastifyInstance } from 'fastify';
import type { Container } from '../../container.js';

export function registerWebhookRoutes(app: FastifyInstance, { services }: Container) {
  /**
   * Webhooks de Mono (Bre-B Participant · Target Resolutions & Outgoing Transfers).
   * Autenticado mediante firma HMAC-SHA256 en el header `Mono-Signature` sobre el cuerpo crudo.
   */
  const handleMono = async (req: { headers: Record<string, string | string[] | undefined>; rawBody?: Buffer; body: unknown }) => {
    const header = (name: string) => {
      const v = req.headers[name];
      return typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined;
    };
    const sig = header('mono-signature') ?? header('x-mono-signature');
    return services.transfers.handleMonoWebhook(req.rawBody, sig, req.body);
  };

  app.post('/webhooks/mono', handleMono);
  app.post('/Webhook', handleMono);
  app.post('/webhook', handleMono);
}
