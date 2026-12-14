import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  executeWhatsappFollowupRule,
  getWhatsappFollowupOverview,
  getWhatsappRuleMatches,
  runAllEnabledWhatsappFollowupRules,
  saveWhatsappFollowupConfig,
  sendSingleWhatsappFollowup,
  testWhatsappConnectionWithOverrides,
  type WhatsappFollowupRule,
} from '../services/whatsappFollowupAutomation.js';

async function safe(reply: FastifyReply, fn: () => Promise<any>) {
  try {
    const data = await fn();
    return reply.send({ success: true, ...data });
  } catch (err: any) {
    const code = Number(err?.statusCode || 500);
    return reply.status(code).send({ success: false, error: err?.message || 'Internal Server Error' });
  }
}

export async function registerWhatsappFollowupRoutes(fastify: FastifyInstance) {
  fastify.get('/v1/whatsapp-followup/overview', async (request, reply) =>
    safe(reply, () => getWhatsappFollowupOverview(String((request.query as any)?.sync || '') === '1'))
  );

  fastify.post('/v1/whatsapp-followup/sync-users', async (_request, reply) =>
    safe(reply, () => getWhatsappFollowupOverview(true))
  );

  fastify.post(
    '/v1/whatsapp-followup/test-connection',
    async (
      request: FastifyRequest<{
        Body?: {
          gapApiUrl?: string;
          gapApiKey?: string;
          waAccountId?: string | null;
        };
      }>,
      reply
    ) =>
      safe(reply, () => testWhatsappConnectionWithOverrides(request.body || undefined))
  );

  fastify.put(
    '/v1/whatsapp-followup/rules',
    async (
      request: FastifyRequest<{
        Body: {
          autoRunEnabled?: boolean;
          dailySendLimitPerRule?: number;
          gapApiUrl?: string;
          gapApiKey?: string;
          waAccountId?: string | null;
          rules?: WhatsappFollowupRule[];
        };
      }>,
      reply
    ) =>
      safe(reply, async () => {
        await saveWhatsappFollowupConfig({
          autoRunEnabled: request.body?.autoRunEnabled,
          dailySendLimitPerRule: request.body?.dailySendLimitPerRule,
          gapApiUrl: request.body?.gapApiUrl,
          gapApiKey: request.body?.gapApiKey,
          waAccountId: request.body?.waAccountId,
          rules: request.body?.rules,
        });
        return getWhatsappFollowupOverview(false);
      })
  );

  fastify.post(
    '/v1/whatsapp-followup/rules/:ruleId/matches',
    async (
      request: FastifyRequest<{
        Params: { ruleId: string };
        Body?: Partial<WhatsappFollowupRule>;
      }>,
      reply
    ) => safe(reply, () => getWhatsappRuleMatches(request.params.ruleId, request.body || undefined))
  );

  fastify.post(
    '/v1/whatsapp-followup/rules/:ruleId/run',
    async (
      request: FastifyRequest<{
        Params: { ruleId: string };
        Body?: { phones?: string[]; limit?: number; dryRun?: boolean; force?: boolean };
      }>,
      reply
    ) =>
      safe(reply, () =>
        executeWhatsappFollowupRule(request.params.ruleId, {
          phones: request.body?.phones,
          limit: request.body?.limit,
          dryRun: Boolean(request.body?.dryRun),
          force: Boolean(request.body?.force),
        })
      )
  );

  fastify.post(
    '/v1/whatsapp-followup/run-all',
    async (
      request: FastifyRequest<{
        Body?: { limitPerRule?: number; dryRun?: boolean };
      }>,
      reply
    ) =>
      safe(reply, () =>
        runAllEnabledWhatsappFollowupRules({
          limitPerRule: request.body?.limitPerRule,
          dryRun: Boolean(request.body?.dryRun),
        })
      )
  );

  fastify.post(
    '/v1/whatsapp-followup/send-one',
    async (
      request: FastifyRequest<{
        Body: { ruleId?: string; phone: string; ruleOverride?: Partial<WhatsappFollowupRule> };
      }>,
      reply
    ) =>
      safe(reply, async () => {
        const log = await sendSingleWhatsappFollowup(request.body || { phone: '' });
        return { log };
      })
  );
}
