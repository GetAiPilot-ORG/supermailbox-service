import test from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import { registerAuthRoutes } from './routes/auth.js';
import { registerEmailRoutes } from './routes/email.js';
import { isAuthorizedAdminToken } from './lib/adminSession.js';

function buildTestServer() {
  const app = Fastify();
  app.addHook('preHandler', async (request, reply) => {
    const url = request.url;
    const isAdminQueueRoute = url.startsWith('/admin/queues');
    if ((!url.startsWith('/v1/') && !isAdminQueueRoute) || url.startsWith('/v1/auth/login') || url.startsWith('/v1/webhooks')) {
      return;
    }
    const authHeader = request.headers.authorization;
    const rawToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : authHeader?.trim();
    if (isAuthorizedAdminToken(rawToken)) return;
    return reply.status(401).send({ success: false, error: 'Unauthorized' });
  });
  app.get('/admin/queues/inspect', async () => ({ success: true }));
  return app;
}

test('GM-01/02/03 behaviour: login issues signed session token (not ADMIN_TOKEN), rejects arbitrary >=8 char tokens, gates /admin/queues, and strips mailer secrets', async () => {
  process.env.ADMIN_PASSWORD = 'super-secret-password';
  process.env.ADMIN_TOKEN = 'static-server-admin-token';
  process.env.ADMIN_SESSION_SECRET = 'signing-secret-for-test';

  const app = buildTestServer();
  await registerAuthRoutes(app);
  await registerEmailRoutes(app);

  // GM-01: arbitrary >=8 char token must be rejected with 401
  const badRes = await app.inject({
    method: 'GET',
    url: '/v1/mailer/config',
    headers: { authorization: 'Bearer 12345678' },
  });
  assert.equal(badRes.statusCode, 401);

  // GM-02: /admin/queues/inspect without auth must be rejected with 401
  const queueRes = await app.inject({
    method: 'GET',
    url: '/admin/queues/inspect',
  });
  assert.equal(queueRes.statusCode, 401);

  // Login issues a signed session token that is NOT equal to ADMIN_TOKEN
  const loginRes = await app.inject({
    method: 'POST',
    url: '/v1/auth/login',
    payload: { password: 'super-secret-password' },
  });
  assert.equal(loginRes.statusCode, 200);
  const loginBody = loginRes.json();
  assert.equal(loginBody.success, true);
  assert.ok(loginBody.token);
  assert.notEqual(loginBody.token, process.env.ADMIN_TOKEN);

  // Signed session token grants access to /admin/queues/inspect and /v1/mailer/config
  const authedQueueRes = await app.inject({
    method: 'GET',
    url: '/admin/queues/inspect',
    headers: { authorization: `Bearer ${loginBody.token}` },
  });
  assert.equal(authedQueueRes.statusCode, 200);

  // GM-03: POST /v1/mailer/config must not echo secrets back
  const configRes = await app.inject({
    method: 'POST',
    url: '/v1/mailer/config',
    headers: { authorization: `Bearer ${loginBody.token}` },
    payload: { zeptoApiKey: 'secret-zepto-key', smtpPass: 'secret-smtp-pass', fromEmail: 'test@getaipilot.com' },
  });
  assert.equal(configRes.statusCode, 200);
  const cfgBody = configRes.json();
  assert.equal(cfgBody.config.zeptoApiKey, '');
  assert.equal(cfgBody.config.smtpPass, undefined);
  assert.equal(cfgBody.config.hasZeptoKey, true);

  await app.close();
});
