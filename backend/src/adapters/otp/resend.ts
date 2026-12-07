import type { Logger } from 'pino';
import type { EmailOtpSender } from '../../ports/index.js';
import { AppError } from '../../lib/errors.js';

export interface ResendEmailOtpOptions {
  apiKey: string;
  fromEmail: string;
  logger?: Logger;
  fetchImpl?: typeof fetch;
}

export class MockEmailOtpSender implements EmailOtpSender {
  readonly isConfigured = true;
  readonly sent: { email: string; code: string; purpose: 'verify_email' | 'change_contact' }[] = [];

  constructor(private readonly logger?: Logger) {}

  async sendEmailOtp(input: { email: string; code: string; purpose: 'verify_email' | 'change_contact' }): Promise<void> {
    this.sent.push({ email: input.email, code: input.code, purpose: input.purpose });
    this.logger?.info({ purpose: input.purpose }, 'email otp sent (mock)');
  }
}

export class UnconfiguredEmailOtpSender implements EmailOtpSender {
  readonly isConfigured = false;

  async sendEmailOtp(): Promise<void> {
    throw new AppError(
      'PROVIDER_ERROR',
      'El envío de códigos por correo (Resend) aún no está activo. Usa la confirmación por WhatsApp.',
      { provider: 'resend' },
    );
  }
}

/**
 * Envío real de códigos OTP al correo del cliente mediante Resend (dominio verificado cuypay.com).
 */
export class ResendEmailOtpSender implements EmailOtpSender {
  readonly isConfigured = true;
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly opts: ResendEmailOtpOptions) {
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  async sendEmailOtp(input: {
    email: string;
    code: string;
    purpose: 'verify_email' | 'change_contact';
    firstName?: string;
  }): Promise<void> {
    const greeting = input.firstName?.trim() ? `Hola ${input.firstName.trim()},` : 'Hola,';
    const actionText =
      input.purpose === 'change_contact'
        ? 'confirmar la actualización de tu correo electrónico en Neo'
        : 'verificar tu correo electrónico en Neo';

    const subject = `${input.code} es tu código de verificación de Neo`;
    const text = `${greeting}\n\nUsa el siguiente código para ${actionText}:\n\n${input.code}\n\nEste código vence en 10 minutos. Si no solicitaste este cambio, ignora este mensaje.\n\nEquipo Neo`;
    const html = `
      <div style="font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#ffffff;color:#0B1238;border:1px solid #EEF1FA;border-radius:20px;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:20px;">
          <span style="display:inline-block;width:10px;height:18px;border-radius:10px 0 0 10px;background:#2B3BFF;"></span>
          <span style="display:inline-block;width:10px;height:18px;border-radius:0 10px 10px 0;background:#FF6A3D;margin-left:-4px;margin-top:4px;"></span>
          <span style="font-size:24px;font-weight:800;letter-spacing:-0.04em;color:#0B1238;line-height:1;">neo</span>
        </div>
        <p style="font-size:15px;line-height:1.5;margin:0 0 16px;color:#0B1238;">${greeting}</p>
        <p style="font-size:15px;line-height:1.5;margin:0 0 20px;color:#333B63;">Ingresa este código de 6 dígitos en la app para ${actionText}:</p>
        <div style="background:#F6F8FF;border:1px solid #DCE2FF;border-radius:14px;padding:18px;text-align:center;font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#2B3BFF;margin-bottom:20px;">
          ${input.code}
        </div>
        <p style="font-size:13px;color:#626A8E;line-height:1.5;margin:0;">Válido por 10 minutos. Nunca compartas este código con nadie.</p>
      </div>
    `.trim();

    try {
      const res = await this.fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.opts.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.opts.fromEmail,
          to: [input.email.trim().toLowerCase()],
          subject,
          text,
          html,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        this.opts.logger?.error({ status: res.status, err: errBody }, 'Resend email OTP failed');
        throw new AppError('PROVIDER_ERROR', 'No pudimos enviar el código a ese correo electrónico. Verifica que esté bien escrito.', {
          provider: 'resend',
          status: res.status,
        });
      }

      this.opts.logger?.info({ purpose: input.purpose }, 'OTP enviado por correo con Resend');
    } catch (err) {
      if (err instanceof AppError) throw err;
      this.opts.logger?.error({ err }, 'Error de red llamando a Resend');
      throw new AppError('PROVIDER_ERROR', 'Error de conexión al enviar el correo de verificación.', { provider: 'resend' });
    }
  }
}
