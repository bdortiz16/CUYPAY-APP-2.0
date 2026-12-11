import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Container } from '../../container.js';
import { AppError } from '../../lib/errors.js';
import type { AuthSessionResult } from '../../services/auth.js';
import { parse, type RouteHelpers } from '../app.js';

/**
 * Neo Empresas (web): registro con verificación de correo, ingreso con contraseña + código,
 * panel con saldo, llave Bre-B de recaudo (Mono collections) y pagos recibidos.
 * Las sesiones web no tienen llave de dispositivo: no pueden usar endpoints con firma (🔐).
 */
const SignupBody = z.object({
  legalName: z.string().trim().min(3).max(120),
  nit: z.string().trim().min(6).max(20),
  representativeName: z.string().trim().min(5).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(10).max(20),
  password: z.string().min(8).max(200),
});
const CodeBody = z.object({ otpId: z.string().min(1).max(64), code: z.string().trim().regex(/^\d{6}$/, 'Código de 6 dígitos') });
const LoginBody = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(200) });
const KeyBody = z.object({ kind: z.enum(['name', 'document', 'number']), value: z.string().trim().min(1).max(120) });

function presentWebSession(s: AuthSessionResult) {
  return { accessToken: s.accessToken, refreshToken: s.refreshToken, expiresIn: s.expiresIn };
}

export function registerBusinessRoutes(app: FastifyInstance, { services }: Container, h: RouteHelpers) {
  const rl = { config: h.authRateLimit };
  const auth = { preHandler: [h.authenticate] };
  const presentCode = (r: { otpId: string; maskedEmail: string; expiresAt: Date }) => ({
    otpId: r.otpId,
    maskedEmail: r.maskedEmail,
    expiresAt: r.expiresAt.toISOString(),
  });

  app.post('/business/signup', rl, async (req) => presentCode(await services.business.signupStart(parse(SignupBody, req.body))));
  app.post('/business/signup/verify', rl, async (req) => presentWebSession(await services.business.signupVerify(parse(CodeBody, req.body))));
  app.post('/business/login', rl, async (req) => presentCode(await services.business.loginStart(parse(LoginBody, req.body))));
  app.post('/business/login/verify', rl, async (req) => presentWebSession(await services.business.loginVerify(parse(CodeBody, req.body))));

  app.get('/business/me', auth, async (req) => services.business.overview(await h.currentUser(req)));
  app.get('/business/payments', auth, async (req) => {
    const user = await h.currentUser(req);
    // Conciliación oportunista: si un webhook se perdió, el panel igual muestra el pago.
    await services.business.syncUserKey(user).catch(() => undefined);
    return { items: await services.business.payments(user) };
  });
  app.post('/business/key', auth, async (req) => {
    const user = await h.currentUser(req);
    if (!user.business) throw new AppError('FORBIDDEN', 'Solo para cuentas de empresa');
    return services.business.createKey(user, parse(KeyBody, req.body));
  });

  // ───────────── Registro por invitación única (con verificación correo/celular y documento) ─────────────
  const TokenParam = z.object({ token: z.string().min(10).max(128) });
  const EmailReq = z.object({ email: z.string().trim().email().max(254) });
  const EmailVerifyReq = z.object({ otpId: z.string().min(1).max(64), email: z.string().trim().email().max(254), code: z.string().trim().regex(/^\d{6}$/) });
  const PhoneReq = z.object({ phone: z.string().trim().min(10).max(20) });
  const PhoneVerifyReq = z.object({ otpId: z.string().min(1).max(64), phone: z.string().trim().min(10).max(20), code: z.string().trim().regex(/^\d{6}$/) });
  const CompleteInviteReq = z.object({
    legalName: z.string().trim().min(3).max(120),
    nit: z.string().trim().min(6).max(20),
    address: z.string().trim().min(5).max(200),
    city: z.string().trim().min(2).max(80),
    representativeName: z.string().trim().min(5).max(120),
    representativeDocType: z.enum(['CC', 'CE', 'PA', 'NIT']),
    representativeDocNumber: z.string().trim().min(5).max(30),
    email: z.string().trim().email().max(254),
    emailOtpId: z.string().min(1).max(64),
    phone: z.string().trim().min(10).max(20),
    phoneOtpId: z.string().min(1).max(64),
    password: z.string().min(8).max(200),
    idFrontDataUrl: z.string().min(50).max(5_000_000),
    idBackDataUrl: z.string().min(50).max(5_000_000),
  });

  app.get('/business/invites/:token', rl, async (req) => {
    const { token } = parse(TokenParam, req.params);
    return services.business.getInviteInfo(token);
  });
  app.post('/business/invites/:token/email-otp', rl, async (req) => {
    const { token } = parse(TokenParam, req.params);
    const { email } = parse(EmailReq, req.body);
    return presentCode(await services.business.inviteSendEmailOtp(token, email));
  });
  app.post('/business/invites/:token/email-otp/verify', rl, async (req) => {
    const { token } = parse(TokenParam, req.params);
    const b = parse(EmailVerifyReq, req.body);
    return services.business.inviteVerifyEmailOtp(token, b.otpId, b.email, b.code);
  });
  app.post('/business/invites/:token/phone-otp', rl, async (req) => {
    const { token } = parse(TokenParam, req.params);
    const { phone } = parse(PhoneReq, req.body);
    const r = await services.business.inviteSendPhoneOtp(token, phone);
    return { otpId: r.otpId, maskedPhone: r.maskedPhone, expiresAt: r.expiresAt.toISOString() };
  });
  app.post('/business/invites/:token/phone-otp/verify', rl, async (req) => {
    const { token } = parse(TokenParam, req.params);
    const b = parse(PhoneVerifyReq, req.body);
    return services.business.inviteVerifyPhoneOtp(token, b.otpId, b.phone, b.code);
  });
  app.post('/business/invites/:token/complete', { ...rl, bodyLimit: 10 * 1024 * 1024 }, async (req) => {
    const { token } = parse(TokenParam, req.params);
    return services.business.completeInviteRegistration(token, parse(CompleteInviteReq, req.body));
  });
}
