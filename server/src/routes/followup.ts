import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  executeFollowupRule,
  getFollowupOverview,
  getRuleMatches,
  runAllEnabledFollowupRules,
  saveFollowupConfig,
  sendSingleFollowupEmail,
  type FollowupRule,
} from '../services/followupAutomation.js';

async function safe(reply: FastifyReply, fn: () => Promise<any>) {
  try {
    const data = await fn();
    return reply.send({ success: true, ...data });
  } catch (err: any) {
    const code = Number(err?.statusCode || 500);
    return reply.status(code).send({ success: false, error: err?.message || 'Internal Server Error' });
  }
}

export async function registerFollowupRoutes(fastify: FastifyInstance) {
  fastify.get('/v1/followup/overview', async (request, reply) =>
    safe(reply, () => getFollowupOverview(String((request.query as any)?.sync || '') === '1'))
  );

  fastify.post('/v1/followup/sync-users', async (_request, reply) =>
    safe(reply, () => getFollowupOverview(true))
  );

  fastify.put(
    '/v1/followup/rules',
    async (
      request: FastifyRequest<{
        Body: {
          autoRunEnabled?: boolean;
          dailySendLimitPerRule?: number;
          rules?: FollowupRule[];
        };
      }>,
      reply
    ) =>
      safe(reply, async () => {
        await saveFollowupConfig({
          autoRunEnabled: request.body?.autoRunEnabled,
          dailySendLimitPerRule: request.body?.dailySendLimitPerRule,
          rules: request.body?.rules,
        });
        return getFollowupOverview(false);
      })
  );

  fastify.post(
    '/v1/followup/rules/:ruleId/matches',
    async (
      request: FastifyRequest<{
        Params: { ruleId: string };
        Body?: Partial<FollowupRule>;
      }>,
      reply
    ) => safe(reply, () => getRuleMatches(request.params.ruleId, request.body || undefined))
  );

  fastify.post(
    '/v1/followup/rules/:ruleId/run',
    async (
      request: FastifyRequest<{
        Params: { ruleId: string };
        Body?: { emails?: string[]; limit?: number; dryRun?: boolean; force?: boolean };
      }>,
      reply
    ) =>
      safe(reply, () =>
        executeFollowupRule(request.params.ruleId, {
          emails: request.body?.emails,
          limit: request.body?.limit,
          dryRun: Boolean(request.body?.dryRun),
          force: Boolean(request.body?.force),
        })
      )
  );

  fastify.post(
    '/v1/followup/run-all',
    async (
      request: FastifyRequest<{
        Body?: { limitPerRule?: number; dryRun?: boolean };
      }>,
      reply
    ) =>
      safe(reply, () =>
        runAllEnabledFollowupRules({
          limitPerRule: request.body?.limitPerRule,
          dryRun: Boolean(request.body?.dryRun),
        })
      )
  );

  fastify.post(
    '/v1/followup/send-one',
    async (
      request: FastifyRequest<{
        Body: { ruleId?: string; templateKey?: string; email: string };
      }>,
      reply
    ) =>
      safe(reply, async () => {
        const log = await sendSingleFollowupEmail(request.body || { email: '' });
        return { log };
      })
  );
}
