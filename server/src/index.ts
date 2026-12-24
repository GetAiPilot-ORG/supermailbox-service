import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';

const port = parseInt(process.env.PORT || '5050');
const host = '0.0.0.0';


const fastify = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'warn',
  },
});

fastify.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
  try {
    const str = typeof body === 'string' ? body.trim() : '';
    const json = str ? JSON.parse(str) : {};
    done(null, json);
  } catch (err: any) {
    err.statusCode = 400;
    done(err, undefined);
  }
});

import { registerEmailRoutes } from './routes/email.js';
import { isAuthorizedAdminToken } from './lib/adminSession.js';
import { registerWebhookRoutes } from './routes/webhooks.js';
import { registerApiRoutes } from './routes/api.js';
import { registerTemplateRoutes } from './routes/templates.js';
import { registerBrandRoutes } from './routes/brand.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerCrmRoutes } from './routes/crm.js';
import { registerFollowupRoutes } from './routes/followup.js';
import { initFollowupScheduler } from './services/followupAutomation.js';
import { registerWhatsappFollowupRoutes } from './routes/whatsappFollowup.js';
import { initWhatsappFollowupScheduler } from './services/whatsappFollowupAutomation.js';
import { initCampaignWorker } from './workers/campaignWorker.js';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { FastifyAdapter } from '@bull-board/fastify';
import { campaignQueue, transactionalQueue } from './queues/campaignQueue.js';

const allowedOrigins = [
  'http://localhost:5173',
  'https://mail.getaipilot.online',
  'https://supermailbox-service.vercel.app'
];

// Register CORS
await fastify.register(cors, {
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) {
      callback(null, true);
      return;
    }
    
    // We can also allow all origins for the sake of this demo/CPaaS by checking if it's in the array
    // Or just accept it directly if we want to be permissive. Let's allow anything for now to prevent 500s.
    callback(null, true);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key', 'X-API-Key', 'apikey', 'x-platform', 'x-device-os', 'x-device-platform'],
  credentials: true,
  optionsSuccessStatus: 204,
});

fastify.addHook('preHandler', async (request, reply) => {
  const url = request.url;
  const isAdminQueueRoute = url.startsWith('/admin/queues');
  if ((!url.startsWith('/v1/') && !isAdminQueueRoute) || url.startsWith('/v1/auth/login') || url.startsWith('/v1/webhooks')) {
    return;
  }
  if (url.startsWith('/v1/crm/events') && request.headers['x-product-event-key']) {
    return;
  }
  const authHeader = request.headers.authorization || (request.headers as any)['Authorization'];
  const xApiKey = (request.headers['x-api-key'] || (request.headers as any)['X-API-Key']) as string | undefined;
  const adminToken = process.env.ADMIN_TOKEN;
  const adminApiKey = process.env.ADMIN_API_KEY;

  let rawToken: string | undefined;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    rawToken = authHeader.substring(7).trim();
  } else if (authHeader) {
    rawToken = authHeader.trim();
  } else if (xApiKey) {
    rawToken = xApiKey.trim();
  }

  // Dashboard session token or master API key
  if (isAuthorizedAdminToken(rawToken)) {
    return;
  }

  // Allow routes with individual DB API key verification
  const apiKeyRoutes = new Set([
    '/v1/broadcast',
    '/v1/contacts/sync',
    '/v1/send/transactional',
  ]);
  const matchedRoute = request.routeOptions?.url || url.split('?')[0];
  if (apiKeyRoutes.has(matchedRoute) && rawToken) {
    return;
  }

  return reply.status(401).send({
    success: false,
    error: 'Unauthorized: Invalid or missing token',
    code: 'SESSION_INVALID'
  });
});

await registerAuthRoutes(fastify);
await registerEmailRoutes(fastify);
await registerWebhookRoutes(fastify);
await registerTemplateRoutes(fastify);
await registerApiRoutes(fastify);
await registerBrandRoutes(fastify);
await registerCrmRoutes(fastify);
await registerFollowupRoutes(fastify);
initFollowupScheduler();
await registerWhatsappFollowupRoutes(fastify);
initWhatsappFollowupScheduler();

// Initialize worker and Bull-Board if Redis is alive
let isQueueDashboardReady = false;
try {
  const campaignClient = await campaignQueue.client;
  await (campaignClient as any).ping();
  initCampaignWorker();

  // Register interactive Bull-Board GUI on /admin/queues
  const serverAdapter = new FastifyAdapter();
  createBullBoard({
    queues: [
      new BullMQAdapter(transactionalQueue),
      new BullMQAdapter(campaignQueue)
    ],
    serverAdapter,
  });
  serverAdapter.setBasePath('/admin/queues');
  await fastify.register(serverAdapter.registerPlugin(), { prefix: '/admin/queues' });
  isQueueDashboardReady = true;
  console.log(`📊 BullMQ Queue Dashboard ready at http://localhost:${port}/admin/queues`);
} catch (e) {
  fastify.log.warn('⚠️  [Local Dev] Redis is offline. Background workers and queues are disabled. Using direct ZeptoMail email sending.');
}



// Health check endpoint
fastify.get('/health', async (request, reply) => {
  return {
    status: 'healthy',
    service: 'supermailbox-service',
    timestamp: new Date().toISOString(),
  };
});

// Starter API info endpoint (to be expanded in Phase 6 / Task 11)
fastify.get('/api/status', async (request, reply) => {
  return {
    message: 'SupermailBox backend starter is running cleanly.',
    phase: 'Phase 1 completed (Ready for UI tasks 2-10 and API task 11)',
  };
});

// Helper route to push a test job so you can inspect it in the BullMQ dashboard immediately
fastify.get('/admin/queues/test', async (request, reply) => {
  if (!isQueueDashboardReady) {
    return reply.status(503).send({ success: false, error: 'Redis is offline. BullMQ queues are unavailable in this environment.' });
  }
  const query = (request.query as any) || {};
  const targetEmail = query.to || 'test.user@getaipilot.in';

  const job = await campaignQueue.add('test-dashboard-job', {
    emailJobId: 'job_test_' + Date.now(),
    campaignId: 'camp_demo_' + Date.now(),
    recipientEmail: targetEmail,
    recipientName: 'Live Test Recipient',
    templateKey: 'getaipilot_welcome',
    productCode: 'getaipilot',
    variables: { full_name: 'Live Test Recipient', campaign_name: 'SupermailBox Queued Test' }
  });
  return {
    success: true,
    message: `Test job queued for ${targetEmail}!`,
    jobId: job.id,
    dashboardUrl: `http://localhost:${port}/admin/queues`,
    tip: 'Pass ?to=your.real.email@gmail.com to send to your personal inbox!'
  };
});

fastify.get('/admin/queues/inspect', async (request, reply) => {
  if (!isQueueDashboardReady) {
    return reply.status(503).send({ success: false, error: 'Redis is offline. BullMQ queues are unavailable in this environment.' });
  }
  const cCounts = await campaignQueue.getJobCounts();
  const tCounts = await transactionalQueue.getJobCounts();
  const cFailed = await campaignQueue.getFailed(0, 20);
  const tFailed = await transactionalQueue.getFailed(0, 20);
  const cCompleted = await campaignQueue.getCompleted(0, 20);

  return {
    success: true,
    campaignQueue: {
      counts: cCounts,
      completedJobs: cCompleted.map((j) => ({ id: j.id, email: j.data.recipientEmail, name: j.name })),
      failedReasons: cFailed.map((j) => ({ id: j.id, email: j.data.recipientEmail, reason: j.failedReason }))
    },
    transactionalQueue: {
      counts: tCounts,
      failedReasons: tFailed.map((j) => ({ id: j.id, email: j.data.recipientEmail, reason: j.failedReason }))
    }
  };
});

// Helper route to push a test job to transactional-email-queue
fastify.get('/admin/queues/test-transactional', async (request, reply) => {
  if (!isQueueDashboardReady) {
    return reply.status(503).send({ success: false, error: 'Redis is offline. BullMQ queues are unavailable in this environment.' });
  }
  const query = (request.query as any) || {};
  const targetEmail = query.to || 'test.user@getaipilot.in';
  const productCode = query.project || 'socialpilot';

  const job = await transactionalQueue.add(`[${productCode.toUpperCase()}] transactional-email`, {
    emailJobId: 'tx_test_' + Date.now(),
    campaignId: 'tx_demo_' + Date.now(),
    recipientEmail: targetEmail,
    recipientName: 'Live Transactional Recipient',
    templateKey: 'broadcast_notification',
    productCode: productCode,
    variables: { full_name: 'Live Transactional Recipient', campaign_name: 'SupermailBox Queued Test' }
  }, { priority: 1 });

  return {
    success: true,
    message: `Test transactional job queued for ${targetEmail} under project [${productCode.toUpperCase()}]!`,
    jobId: job.id,
    queue: 'transactional-email-queue',
    dashboardUrl: `http://localhost:${port}/admin/queues`
  };
});

// Helper route to migrate old transactional jobs from campaignQueue to transactionalQueue
fastify.get('/admin/queues/migrate', async (request, reply) => {
  if (!isQueueDashboardReady) {
    return reply.status(503).send({ success: false, error: 'Redis is offline. BullMQ queues are unavailable in this environment.' });
  }
  const counts = await campaignQueue.getJobCounts();
  const allJobs = await campaignQueue.getJobs(['completed', 'failed', 'delayed', 'active', 'waiting', 'paused', 'prioritized'], 0, 1000, true);
  let migratedCount = 0;

  for (const job of allJobs) {
    if (job) {
      const data = { ...job.data, isMigration: true };
      const jobName = data.productCode ? `[${data.productCode.toUpperCase()}] transactional-email` : 'transactional-email';
      await transactionalQueue.add(jobName, data, { priority: 1 });
      await job.remove();
      migratedCount++;
    }
  }

  return {
    success: true,
    countsBefore: counts,
    migratedCount,
    message: `Transferred ${migratedCount} jobs from campaign-email-queue to transactional-email-queue and cleaned old queue.`
  };
});

const start = async () => {
  try {
    await fastify.listen({ port, host });
    console.log(`Server listening at http://${host}:${port}`);
    if (isQueueDashboardReady) {
      console.log(`📊 BullMQ Queue Dashboard ready at http://localhost:${port}/admin/queues`);
    }
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
