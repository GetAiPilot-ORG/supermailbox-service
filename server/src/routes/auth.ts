import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { getAdminSigningSecret, signAdminSessionToken } from '../lib/adminSession.js';

export async function registerAuthRoutes(fastify: FastifyInstance) {
  fastify.post('/v1/auth/login', async (request: FastifyRequest<{ Body: { password?: string } }>, reply: FastifyReply) => {
    const { password } = request.body || {};
    const validPassword = process.env.ADMIN_PASSWORD;
    const signingSecret = getAdminSigningSecret();

    if (!validPassword || !signingSecret) {
      return reply.status(503).send({ success: false, error: 'Admin authentication is not configured' });
    }

    if (!password || password !== validPassword) {
      return reply.status(401).send({ success: false, error: 'Invalid password' });
    }

    const sessionToken = signAdminSessionToken(signingSecret);
    return reply.send({ success: true, token: sessionToken });
  });
}
