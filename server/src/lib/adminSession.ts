import crypto from 'node:crypto';

export function getAdminSigningSecret(env: NodeJS.ProcessEnv = process.env): string {
  return (env.ADMIN_SESSION_SECRET || env.ADMIN_TOKEN || '').trim();
}

export function signAdminSessionToken(
  secret: string,
  ttlMs = 24 * 60 * 60 * 1000
): string {
  const now = Date.now();
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', iat: now, exp: now + ttlMs }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyAdminSessionToken(token: string, secret: string): boolean {
  if (!token || !secret || !token.includes('.')) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Boolean(parsed?.role === 'admin' && typeof parsed?.exp === 'number' && Date.now() < parsed.exp);
  } catch {
    return false;
  }
}

export function isAuthorizedAdminToken(
  rawToken: string | undefined,
  env: NodeJS.ProcessEnv = process.env
): boolean {
  if (!rawToken) return false;
  const adminToken = (env.ADMIN_TOKEN || '').trim();
  const adminApiKey = (env.ADMIN_API_KEY || '').trim();
  if (adminToken && rawToken === adminToken) return true;
  if (adminApiKey && rawToken === adminApiKey) return true;
  const signingSecret = getAdminSigningSecret(env);
  if (signingSecret && verifyAdminSessionToken(rawToken, signingSecret)) return true;
  return false;
}
