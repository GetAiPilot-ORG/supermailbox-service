import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { supabase } from '../supabase.js';
import { campaignQueue, transactionalQueue } from '../queues/campaignQueue.js';
import { addResponsiveEmailFixes } from '../services/responsiveEmail.js';
import { fetchGetAiPilotUsers } from '../services/getaipilotUsers.js';
import { addSuppression, removeSuppression } from '../services/suppression.js';
import { renderTemplate } from '../services/templates.js';
import { resolveProductDisplayName, resolveSenderName } from '../services/productBranding.js';

const normalizeProjectCode = (value?: string | null) => {
  if (!value) return 'unknown';
  const val = value.trim().toLowerCase();
  if (!val) return 'unknown';
  if (val === 'socialpilot' || val === 'quickpost') return 'socialpilot';
  if (val === 'likeitout' || val === 'like_it_out' || val === 'like it out') return 'likeitout';
  if (val === 'gap_whatsapp' || val === 'gap whatsapp' || val === 'whatsapp') return 'GAP_WHATSAPP';
  if (val === 'getaipilot' || val.includes('getaipilot')) return 'getaipilot';
  return value.trim();
};

const extractEmailFromIdempotencyKey = (idempotencyKey?: string | null) => {
  if (!idempotencyKey) return null;
  const emailParts = idempotencyKey
    .split(/[\s|,;]+/)
    .flatMap((part) => part.split('_'))
    .filter((part) => part.includes('@'));

  const candidate = emailParts.find((part) => /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(part));
  if (candidate) return candidate.replace(/^camp_[a-z0-9]+_/i, '');

  const match = idempotencyKey.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match?.[0]?.replace(/^camp_[a-z0-9]+_/i, '') || null;
};

const extractProjectFromIdempotencyKey = (idempotencyKey?: string | null) => {
  if (!idempotencyKey) return 'unknown';
  const bracketMatch = idempotencyKey.match(/^\[([^\]]+)\]/);
  if (bracketMatch?.[1]) return normalizeProjectCode(bracketMatch[1]);
  const lower = idempotencyKey.toLowerCase();
  if (lower.includes('socialpilot') || lower.includes('quickpost')) return 'socialpilot';
  if (lower.includes('likeitout') || lower.includes('like_it_out')) return 'likeitout';
  if (lower.includes('gap_whatsapp') || lower.includes('whatsapp') || lower.includes('wap')) return 'GAP_WHATSAPP';
  if (lower.includes('getaipilot') || lower.startsWith('tx_gap') || lower.includes('_gap_')) return 'getaipilot';
  return 'unknown';
};

const formatDashboardJobStatus = (status?: string | null) => {
  const normalized = String(status || '').toLowerCase();
  if (normalized === 'sent' || normalized === 'delivered') return 'Delivered';
  if (normalized === 'bounced') return 'Bounced';
  if (normalized === 'queued' || normalized === 'waiting' || normalized === 'active' || normalized === 'delayed') return 'Queued';
  if (normalized === 'failed') return 'Failed';
  return 'Queued';
};

const formatSuppression = (s: any) => ({
  id: s.id,
  email: s.email,
  reason: s.reason,
  dateAdded: s.created_at ? new Date(s.created_at).toISOString() : new Date().toISOString(),
  linkedIdentities: [],
  type: s.type || 'Sending',
  associatedAgent: s.associated_agent || 'Metabull',
  category: s.category || (s.reason === 'manual' ? 'Manual' : s.reason === 'bounce' ? 'Bounce' : s.reason === 'complaint' ? 'Spam' : 'Opt-out'),
  description: s.description || `Added from SuperMailBox: ${s.reason || 'manual'}`
});

const listLocalSuppressions = async () => {
  const { data: suppressions, error } = await supabase
    .from('suppression_list')
    .select('id, email, reason, created_at')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (suppressions || []).map(formatSuppression);
};

const getZeptoApiBaseUrl = () => {
  const configuredUrl = process.env.ZEPTOMAIL_SUPPRESSIONS_URL || process.env.ZEPTOMAIL_URL || 'https://api.zeptomail.in/v1.1/email';
  return configuredUrl.replace(/\/v1\.1\/email\/?$/, '/v1.1').replace(/\/$/, '');
};

let cachedZeptoOAuthToken: { token: string; expiresAt: number } | null = null;

const getZohoAccountsBaseUrl = () => (process.env.ZOHO_ACCOUNTS_URL || 'https://accounts.zoho.in').replace(/\/$/, '');

const refreshZeptoOAuthToken = async () => {
  const refreshToken = process.env.ZEPTOMAIL_REFRESH_TOKEN || process.env.ZEPTO_REFRESH_TOKEN;
  const clientId = process.env.ZOHO_CLIENT_ID || process.env.ZEPTOMAIL_CLIENT_ID;
  const clientSecret = process.env.ZOHO_CLIENT_SECRET || process.env.ZEPTOMAIL_CLIENT_SECRET;

  if (!refreshToken || !clientId || !clientSecret) return null;
  if (cachedZeptoOAuthToken && Date.now() < cachedZeptoOAuthToken.expiresAt) {
    return cachedZeptoOAuthToken.token;
  }

  const params = new URLSearchParams({
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'refresh_token'
  });

  const response = await fetch(`${getZohoAccountsBaseUrl()}/oauth/v2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString()
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.access_token) {
    throw new Error(`Zoho OAuth refresh failed (${response.status}): ${JSON.stringify(payload)}`);
  }

  cachedZeptoOAuthToken = {
    token: payload.access_token,
    expiresAt: Date.now() + Math.max(Number(payload.expires_in || 3600) - 120, 60) * 1000
  };

  return cachedZeptoOAuthToken.token;
};

const getZeptoSuppressionAuthHeader = async () => {
  const refreshedToken = await refreshZeptoOAuthToken();
  const oauthToken = refreshedToken || process.env.ZEPTOMAIL_OAUTH_TOKEN || process.env.ZEPTO_OAUTH_TOKEN;
  if (oauthToken) {
    return oauthToken.startsWith('Zoho-oauthtoken') ? oauthToken : `Zoho-oauthtoken ${oauthToken}`;
  }

  const apiKey = process.env.ZEPTOMAIL_SUPPRESSIONS_API_KEY;
  if (!apiKey) return null;
  return apiKey.startsWith('Zoho-enczapikey') ? apiKey : `Zoho-enczapikey ${apiKey}`;
};

const normalizeZeptoSuppressionEntry = (entry: any, fallbackIndex: number) => {
  const email = String(
    entry.email ||
    entry.value ||
    entry.values?.[0] ||
    entry.address ||
    entry.email_address ||
    ''
  ).toLowerCase().trim();

  if (!email || !email.includes('@')) return null;

  const categoryText = String(entry.category || entry.reason || entry.description || '').toLowerCase();
  const reason =
    categoryText.includes('complaint') || categoryText.includes('spam') ? 'complaint' :
    categoryText.includes('unsubscribe') || categoryText.includes('opt') ? 'unsubscribe' :
    categoryText.includes('manual') ? 'manual' :
    'bounce';

  const createdAt =
    entry.created_at ||
    entry.createdTime ||
    entry.created_time ||
    entry.modified_at ||
    entry.modifiedTime ||
    entry.modified_time ||
    new Date().toISOString();

  const rawCategory = entry.category || (reason === 'manual' ? 'Manual' : reason === 'bounce' ? 'Bounce' : reason === 'complaint' ? 'Spam' : 'Opt-out');
  const rawDescription = entry.description || `Added from SuperMailBox: ${reason}`;

  return {
    id: `zepto_${entry.id || entry.zoid || entry.mailagent_key || fallbackIndex}_${email}`,
    email,
    reason,
    dateAdded: new Date(createdAt).toISOString(),
    linkedIdentities: [],
    type: entry.suppression_type || entry.type || 'Sending',
    associatedAgent: entry.associated_agent || 'Metabull',
    category: String(rawCategory).charAt(0).toUpperCase() + String(rawCategory).slice(1),
    description: rawDescription
  };
};

const extractZeptoSuppressionEntries = (payload: any): any[] => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.suppressions)) return payload.data.suppressions;
  if (Array.isArray(payload?.data?.values)) return payload.data.values;
  if (Array.isArray(payload?.suppressions)) return payload.suppressions;
  if (Array.isArray(payload?.values)) return payload.values.map((value: string) => ({ value }));
  return [];
};

const fetchZeptoSuppressions = async () => {
  const authHeader = await getZeptoSuppressionAuthHeader();
  if (!authHeader) return null;

  const params = new URLSearchParams({ limit: '500', offset: '0' });
  
  // We intentionally do not pass mailagent_key here because we want to fetch 
  // account-level suppressions (Associated Agent: "All") as well.

  const response = await fetch(`${getZeptoApiBaseUrl()}/suppressions/email?${params.toString()}`, {
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json'
    },
    signal: AbortSignal.timeout(4000)
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`ZeptoMail suppression sync failed (${response.status}): ${detail}`);
  }

  const payload = await response.json();
  return extractZeptoSuppressionEntries(payload)
    .map(normalizeZeptoSuppressionEntry)
    .filter(Boolean);
};

const getZeptoMailAgentKeys = () => {
  const mailAgentKey = process.env.ZEPTOMAIL_MAIL_AGENT_KEY || process.env.ZEPTOMAIL_AGENT_KEY;
  return mailAgentKey ? [mailAgentKey] : [];
};

const addZeptoSuppression = async (email: string, reason: string) => {
  const authHeader = await getZeptoSuppressionAuthHeader();
  if (!authHeader) {
    throw new Error('ZEPTOMAIL_OAUTH_TOKEN or ZEPTOMAIL_REFRESH_TOKEN is required to add suppressions in ZeptoMail.');
  }

  const payload: Record<string, any> = {
    action: 'suppress',
    values: [email],
    description: reason === 'manual' ? 'Added from SuperMailBox audience tab' : `Added from SuperMailBox: ${reason}`
  };

  const mailAgentKeys = getZeptoMailAgentKeys();
  if (mailAgentKeys.length > 0) {
    payload.mailagent_keys = mailAgentKeys;
  }

  const response = await fetch(`${getZeptoApiBaseUrl()}/suppressions/email`, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (response.ok) return;

  const detail = await response.text();
  if (response.status === 409 || detail.includes('DND_101')) return;
  throw new Error(`ZeptoMail add suppression failed (${response.status}): ${detail}`);
};

const deleteZeptoSuppression = async (email: string) => {
  const authHeader = await getZeptoSuppressionAuthHeader();
  if (!authHeader) {
    throw new Error('ZEPTOMAIL_OAUTH_TOKEN or ZEPTOMAIL_REFRESH_TOKEN is required to remove suppressions in ZeptoMail.');
  }

  const response = await fetch(`${getZeptoApiBaseUrl()}/suppressions/email`, {
    method: 'DELETE',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ values: [email] })
  });

  if (response.ok || response.status === 204) return;

  const detail = await response.text();
  if (response.status === 404 || detail.includes('DND_102')) return;
  throw new Error(`ZeptoMail remove suppression failed (${response.status}): ${detail}`);
};

const syncLocalSuppressionsToZepto = async (zeptoSuppressions: any[]) => {
  const liveEmails = new Set(zeptoSuppressions.map((item) => item.email));

  await Promise.all(
    zeptoSuppressions.map((item) => addSuppression(item.email, item.reason))
  );

  const { data: localSuppressions, error } = await supabase
    .from('suppression_list')
    .select('id, email')
    .is('product_id', null);

  if (error) throw error;

  const staleIds = (localSuppressions || [])
    .filter((item: any) => !liveEmails.has(String(item.email).toLowerCase().trim()))
    .map((item: any) => item.id);

  if (staleIds.length > 0) {
    const { error: deleteError } = await supabase
      .from('suppression_list')
      .delete()
      .in('id', staleIds);

    if (deleteError) throw deleteError;
  }
};

const parseZeptoExportDate = (value?: string | null) => {
  if (!value) return new Date().toISOString();
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})\s+(AM|PM)$/i);
  if (!match) return new Date(value).toISOString();

  const [, day, month, year, hourText, minute, second, meridiem] = match;
  let hour = Number(hourText);
  if (meridiem.toUpperCase() === 'PM' && hour < 12) hour += 12;
  if (meridiem.toUpperCase() === 'AM' && hour === 12) hour = 0;

  return new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    hour,
    Number(minute),
    Number(second)
  ).toISOString();
};

const classifyBounceReason = (reason: string, bounceType: 'hard' | 'soft') => {
  const text = reason.toLowerCase();
  if (text.includes('overquota') || text.includes('quota') || text.includes('storage') || text.includes('mailbox full')) {
    return 'Over quota';
  }
  if (text.includes('nxdomain') || text.includes('domain not found') || text.includes('host not reachable')) {
    return bounceType === 'hard' ? 'Domain not found' : 'Connection issue';
  }
  if (text.includes('no mailbox') || text.includes('5.1.1') || text.includes('user unknown')) {
    return 'User not found';
  }
  if (text.includes('policy') || text.includes('rejected')) {
    return 'Policy failure';
  }
  return bounceType === 'hard' ? 'Permanent failure' : 'Temporary failure';
};

const formatBounceRecord = (record: any, fallbackId: string) => {
  const bounceType = record.bounceType === 'soft' ? 'soft' : 'hard';
  const reason = record.reason || record.diagnostic || '';
  const processedAt = record.processedAt || record.timestamp || new Date().toISOString();
  const displayTime = new Date(processedAt).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  return {
    id: record.id || fallbackId,
    email: String(record.email || '').toLowerCase().trim(),
    bounceType,
    category: record.category || classifyBounceReason(reason, bounceType),
    reason,
    subject: record.subject || 'Unknown subject',
    source: record.source || 'ZeptoMail',
    processedAt,
    displayTime
  };
};

export async function registerApiRoutes(fastify: FastifyInstance) {
  fastify.get('/v1/getaipilot/users', async (_request, reply) => {
    try {
      const users = await fetchGetAiPilotUsers();
      return reply.send({ success: true, users });
    } catch (err: any) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // ==========================
  // TEMPLATES
  // ==========================
  fastify.get('/v1/templates', async (_request, reply) => {
    try {
      // Fetch templates with their versions (excluding hidden system state records)
      const { data: templatesData, error } = await supabase
        .from('email_templates')
        .select('id, key, category')
        .neq('key', '__system_category_defaults__')
        .neq('key', '__system_followup_automation__')
        .is('deleted_at', null);

      if (error) throw error;

      const { data: versionsData, error: vError } = await supabase
        .from('template_versions')
        .select('template_id, version_number, subject, html_source, mjml_source, status, created_at, created_by');

      if (vError) throw vError;

      // Map to frontend expected format
      const templates = (templatesData || []).map((t: any) => {
        const tVersions = (versionsData || [])
          .filter((v: any) => v.template_id === t.id)
          .sort((a: any, b: any) => (b.version_number || 0) - (a.version_number || 0));
        
        return {
          key: t.key,
          name: t.key.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
          category: t.category,
          versions: tVersions.map((v: any) => ({
          version: `v${v.version_number} (${v.status})`,
          author: v.created_by || 'Admin',
          status: v.status === 'live' ? 'Live' : (v.status === 'approved' ? 'Approved' : 'Draft'),
          date: new Date(v.created_at).toISOString().replace('T', ' ').substring(0, 16),
          subject: v.subject,
          html: v.html_source,
          design: (() => {
            if (!v.mjml_source) return null;
            try { return JSON.parse(v.mjml_source); } catch (e) { return v.mjml_source; }
          })(),
          variables: [] // Variables could be parsed from HTML if needed
        }))
        };
      });

      return reply.send({ success: true, templates });
    } catch (err: any) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: err.message });
    }
  });
    
  fastify.post('/v1/templates', async (request: FastifyRequest<{ Body: any }>, reply) => {
    try {
      const { key, name, category, html, subject, design } = request.body as any;
      const responsiveHtml = addResponsiveEmailFixes(html || '');
      const designString = design ? (typeof design === 'string' ? design : JSON.stringify(design)) : null;
      
      let { data: product } = await supabase.from('products').select('id').eq('code', 'getaipilot').single();
      
      // Upsert template
      const { data: tmpl, error: tmplErr } = await supabase
        .from('email_templates')
        .insert({ product_id: product?.id, key, category })
        .select('id').single();

      if (tmplErr && tmplErr.code !== '23505') throw tmplErr; // ignore unique constraint if exists
      
      const templateId = tmpl?.id || (await supabase.from('email_templates').select('id').eq('key', key).single()).data?.id;

      // Get latest version number
      const { data: versions } = await supabase.from('template_versions').select('version_number').eq('template_id', templateId).order('version_number', { ascending: false }).limit(1);
      const nextVersion = versions && versions.length > 0 ? versions[0].version_number + 1 : 1;

      // Insert version
      const { data: versionRow, error: versionInsertError } = await supabase.from('template_versions').insert({
        template_id: templateId,
        version_number: nextVersion,
        subject: subject,
        html_source: responsiveHtml,
        mjml_source: designString,
        status: 'live',
        created_by: 'Admin'
      }).select('id').single();

      if (versionInsertError) throw versionInsertError;

      if (versionRow?.id) {
        await supabase
          .from('email_templates')
          .update({ current_version_id: versionRow.id })
          .eq('id', templateId);
      }

      return reply.send({ success: true });
    } catch (err: any) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: err.message });
    }
  });


  // ==========================
  // CAMPAIGNS (handled in email.ts)
  // ==========================


  // ==========================
  // SUPPRESSIONS
  // ==========================
  fastify.get('/v1/suppressions', async (_request, reply) => {
    try {
      try {
        const zeptoSuppressions = await fetchZeptoSuppressions();
        if (zeptoSuppressions) {
          await syncLocalSuppressionsToZepto(zeptoSuppressions);
          const formatted = await listLocalSuppressions();
          return reply.send({ success: true, suppressions: formatted, source: 'zeptomail' });
        }
      } catch (syncErr: any) {
        fastify.log.warn(`[Suppressions] ZeptoMail sync skipped: ${syncErr.message}`);
      }

      const formatted = await listLocalSuppressions();

      return reply.send({ success: true, suppressions: formatted, source: 'local' });
    } catch (err: any) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  fastify.post('/v1/suppressions', async (request: FastifyRequest<{ Body: any }>, reply: FastifyReply) => {
    try {
      const { email, reason } = (request.body as any) || {};
      if (!email) {
        return reply.status(400).send({ success: false, error: 'Email is required' });
      }

      const normalizedEmail = String(email).toLowerCase().trim();
      await addZeptoSuppression(normalizedEmail, reason || 'manual');

      const suppression = await addSuppression(normalizedEmail, reason || 'manual');
      if (!suppression) {
        return reply.status(500).send({ success: false, error: 'Unable to save suppression entry' });
      }

      return reply.send({ success: true, suppression: formatSuppression(suppression), syncedToZepto: true });
    } catch (err: any) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  fastify.delete('/v1/suppressions/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    try {
      const { data: existing, error: lookupError } = await supabase
        .from('suppression_list')
        .select('email')
        .eq('id', request.params.id)
        .single();

      if (lookupError) throw lookupError;
      if (!existing?.email) {
        return reply.status(404).send({ success: false, error: 'Suppression entry not found' });
      }

      await deleteZeptoSuppression(String(existing.email).toLowerCase().trim());

      const deleted = await removeSuppression(request.params.id);
      if (!deleted) {
        return reply.status(500).send({ success: false, error: 'Unable to remove suppression entry' });
      }

      return reply.send({ success: true, syncedToZepto: true });
    } catch (err: any) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  fastify.get('/v1/bounce-reports', async (_request, reply) => {
    try {
      const { data: logs, error } = await supabase
        .from('webhook_logs')
        .select('id, provider, raw_payload, received_at')
        .in('provider', ['zeptomail_export', 'zeptomail'])
        .order('received_at', { ascending: false })
        .limit(500);

      if (error) throw error;

      const bounceReports = (logs || []).flatMap((log: any) => {
        if (log.provider === 'zeptomail') {
           const events = Array.isArray(log.raw_payload?.events) ? log.raw_payload.events : [log.raw_payload];
           const reports: any[] = [];
           for (const event of events) {
             if (!event) continue;
             const messages = Array.isArray(event?.event_message) ? event.event_message : [];
             for (let i = 0; i < messages.length; i++) {
               const message = messages[i];
               const email = message?.email_info?.to?.[0]?.email_address?.address || '';
               const subject = message?.email_info?.subject || '';
               const eventData = Array.isArray(message?.event_data) ? message.event_data : [];
               
               for (const ed of eventData) {
                 const details = Array.isArray(ed?.details) ? ed.details : [ed];
                 for (const detail of details) {
                   if (detail && (detail.reason || detail.diagnostic_message)) {
                     const isHard = (Array.isArray(event.event_name) && event.event_name[0] === 'hardbounce') || ed.object === 'hardbounce';
                     reports.push(formatBounceRecord({
                       id: `${log.id}_${reports.length}`,
                       email: detail.bounced_recipient || email,
                       bounceType: isHard ? 'hard' : 'soft',
                       reason: `${detail.reason ? `Reason: ${detail.reason}\n` : ''}${detail.diagnostic_message || ''}`,
                       subject,
                       processedAt: detail.time || log.received_at
                     }, `${log.id}_${reports.length}`));
                   }
                 }
               }
             }
           }
           return reports;
        }

        const records = Array.isArray(log.raw_payload?.records)
          ? log.raw_payload.records
          : Array.isArray(log.raw_payload)
          ? log.raw_payload
          : [log.raw_payload];

        return records.map((record: any, index: number) => formatBounceRecord(record, `${log.id}_${index}`));
      }).filter((record: any) => record && record.email);

      const seen = new Set<string>();
      const uniqueReports = bounceReports.filter((record: any) => {
        const key = `${record.email}:${record.bounceType}:${record.processedAt}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }).sort((a: any, b: any) => new Date(b.processedAt).getTime() - new Date(a.processedAt).getTime());

      return reply.send({ success: true, bounces: uniqueReports });
    } catch (err: any) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  fastify.post('/v1/bounce-reports/import', async (request: FastifyRequest<{ Body: any }>, reply: FastifyReply) => {
    try {
      const { records } = (request.body as any) || {};
      if (!Array.isArray(records) || records.length === 0) {
        return reply.status(400).send({ success: false, error: 'records array is required' });
      }

      const normalizedRecords = records
        .map((record: any) => ({
          email: String(record.email || '').toLowerCase().trim(),
          bounceType: record.bounceType === 'soft' ? 'soft' : 'hard',
          reason: record.reason || '',
          category: record.category,
          subject: record.subject || 'Unknown subject',
          processedAt: parseZeptoExportDate(record.processedAt),
          source: 'ZeptoMail export'
        }))
        .filter((record: any) => record.email);

      const { error } = await supabase.from('webhook_logs').insert({
        provider: 'zeptomail_export',
        raw_payload: {
          source: 'zeptomail_export',
          imported_at: new Date().toISOString(),
          records: normalizedRecords
        },
        signature_valid: true,
        processed: true
      });

      if (error) throw error;

      return reply.send({ success: true, imported: normalizedRecords.length });
    } catch (err: any) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: err.message });
    }
  });


  // ==========================
  // DASHBOARD STATS
  // ==========================
  fastify.get('/v1/dashboard/stats', async (_request, reply) => {
    try {
      // Total campaigns sent
      const { count: totalCampaigns } = await supabase.from('campaigns').select('*', { count: 'exact', head: true });
      const { data: recentJobs } = await supabase
        .from('email_jobs')
        .select(`
          id, type, provider, status, created_at, idempotency_key,
          contacts ( primary_email )
        `)
        .order('created_at', { ascending: false })
        .limit(1000);

      let logs = (recentJobs || []).map((j: any) => {
        const extractedEmail = j.contacts?.primary_email || extractEmailFromIdempotencyKey(j.idempotency_key) || 'unknown@recipient.com';
        const formattedTime = new Date(j.created_at).toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });

        return {
          id: j.id,
          createdAt: j.created_at,
          timestamp: formattedTime,
          recipient: extractedEmail,
          type: j.type === 'campaign' ? 'Campaign' : 'Transactional',
          provider: j.provider || 'ZeptoMail (.IN API)',
          status: formatDashboardJobStatus(j.status)
        };
      });

      if (logs.length === 0) {
        const { data: webhookLogs } = await supabase
          .from('webhook_logs')
          .select('id, provider, raw_payload, received_at')
          .order('received_at', { ascending: false })
          .limit(500);

        if (webhookLogs && webhookLogs.length > 0) {
          logs = webhookLogs.flatMap((wl: any) => {
            const records = Array.isArray(wl.raw_payload?.records)
              ? wl.raw_payload.records
              : Array.isArray(wl.raw_payload)
              ? wl.raw_payload
              : [wl.raw_payload];

            return records.map((r: any, idx: number) => ({
              id: `${wl.id}_${idx}`,
              createdAt: r.processed_at || r.processedAt || r.bounced_at || r.bouncedAt || wl.received_at,
              timestamp: new Date(r.processed_at || r.processedAt || r.bounced_at || r.bouncedAt || wl.received_at).toLocaleTimeString(),
              recipient: r.email_address || r.email || r.recipient || 'contact@metabull.com',
              type: 'Transactional',
              provider: 'ZeptoMail (Metabull)',
              status: r.bounce_type || r.bounced_at ? 'Bounced' : 'Delivered'
            }));
          });
        }
      }

      // Fetch aggregate stats
      const { count: totalSent } = await supabase.from('email_jobs').select('*', { count: 'exact', head: true }).in('status', ['sent', 'delivered', 'bounced', 'failed']);
      const { count: totalBounced } = await supabase.from('email_jobs').select('*', { count: 'exact', head: true }).eq('status', 'bounced');
      const { count: totalDelivered } = await supabase.from('email_jobs').select('*', { count: 'exact', head: true }).in('status', ['sent', 'delivered']);
      
      const { count: totalOpened } = await supabase.from('email_events').select('*', { count: 'exact', head: true }).eq('event_type', 'opened');
      const { count: totalClicked } = await supabase.from('email_events').select('*', { count: 'exact', head: true }).eq('event_type', 'clicked');

      const sentCount = totalSent || 0;
      const bounceCount = totalBounced || 0;
      const deliveredCount = totalDelivered || 0;
      const openCount = totalOpened || 0;
      const clickCount = totalClicked || 0;

      const deliveryRate = sentCount > 0 ? ((deliveredCount / sentCount) * 100).toFixed(1) : '0.0';
      const bounceRate = sentCount > 0 ? ((bounceCount / sentCount) * 100).toFixed(1) : '0.0';
      const openRate = deliveredCount > 0 ? ((openCount / deliveredCount) * 100).toFixed(1) : '0.0';
      const clickRate = deliveredCount > 0 ? ((clickCount / deliveredCount) * 100).toFixed(1) : '0.0';

      const metrics = [
        {
          title: 'Total Campaigns',
          value: totalCampaigns || 0,
          subtitle: 'Lifetime blast campaigns',
          status: 'normal'
        },
        {
          title: 'Total Sent',
          value: sentCount,
          subtitle: 'Total processed emails',
          status: 'success'
        },
        {
          title: 'Delivered / Bounce Rate',
          value: `${deliveryRate}% / ${bounceRate}%`,
          subtitle: 'Sender reputation metrics',
          status: 'success',
          progress: parseFloat(deliveryRate)
        },
        {
          title: 'Open & Click Rate',
          value: `${openRate}% / ${clickRate}%`,
          subtitle: 'Engagement across campaigns',
          status: 'normal',
          progress: parseFloat(openRate)
        }
      ];

      let queueJobs: any[] = [];
      try {
        const cActive = await campaignQueue.getJobs(['active']);
        const cWaiting = await campaignQueue.getJobs(['waiting']);
        const cDelayed = await campaignQueue.getJobs(['delayed']);
        const cFailed = await campaignQueue.getFailed(0, 10);
        
        const allQJobs = [...cActive, ...cWaiting, ...cDelayed, ...cFailed];
        
        queueJobs = await Promise.all(allQJobs.map(async j => ({
          id: j.id || `job_${Math.random()}`,
          status: await j.getState(),
          recipient: j.data.recipientEmail || 'unknown@recipient.com',
          templateKey: j.data.templateKey || 'unknown',
          attempts: j.attemptsMade || 0,
          timestamp: new Date(j.timestamp || Date.now()).toLocaleTimeString(),
          error: j.failedReason,
          payload: j.data.variables || {}
        })));
      } catch (e) {
        // Redis offline - return empty queueJobs without failing stats
        queueJobs = [];
      }

      return reply.send({ success: true, metrics, logs, queueJobs });
    } catch (err: any) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // ==========================
  // LOGS BY PROJECT
  // ==========================
  fastify.get('/v1/logs/by-project', async (_request, reply) => {
    try {
      const { data: dbJobs, error } = await supabase
        .from('email_jobs')
        .select(`
          id, type, provider, status, created_at, idempotency_key, attempts,
          campaigns ( product_id, products ( code ) ),
          contacts ( primary_email )
        `)
        .order('created_at', { ascending: false })
        .limit(1000);

      if (error) throw error;

      const grouped: Record<string, any[]> = {
        'GAP_WHATSAPP': [],
        'socialpilot': [],
        'likeitout': []
      };

      (dbJobs || []).forEach((j: any) => {
        let projectCode = 'unknown';
        let extractedEmail = 'unknown@recipient.com';
        
        // Extract email
        if (j.contacts?.primary_email) {
          extractedEmail = j.contacts.primary_email;
        } else {
          extractedEmail = extractEmailFromIdempotencyKey(j.idempotency_key) || extractedEmail;
        }

        // Extract project code
        if (j.campaigns?.products?.code) {
          projectCode = normalizeProjectCode(j.campaigns.products.code);
        } else {
          projectCode = extractProjectFromIdempotencyKey(j.idempotency_key);
        }

        if (projectCode === 'unknown') return; // Skip unknown legacy logs

        if (!grouped[projectCode]) {
          grouped[projectCode] = [];
        }

        grouped[projectCode].push({
          id: j.id,
          timestamp: j.created_at,
          recipient: extractedEmail,
          type: j.type === 'campaign' ? 'Campaign' : 'Transactional',
          provider: j.provider || 'ZeptoMail',
          status: formatDashboardJobStatus(j.status),
          attempts: j.attempts
        });
      });

      return reply.send({ success: true, projects: grouped });
    } catch (err: any) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // ==========================
  // EMAIL DETAILS (ZeptoMail-style Inspector)
  // ==========================
  fastify.get('/v1/emails/:id', async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { id } = request.params;
    try {
      // 1. Fetch job from email_jobs
      const { data: job, error: jobError } = await supabase
        .from('email_jobs')
        .select(`
          id, type, provider, provider_message_id, status, attempts, created_at, idempotency_key,
          campaigns (
            id, name, product_id, template_id,
            products ( code, name ),
            email_templates ( id, key, name, subject, compiled_html )
          ),
          contacts ( id, primary_email, full_name )
        `)
        .eq('id', id)
        .maybeSingle();

      if (jobError) throw jobError;
      const j = job as any;

      // 2. Fetch associated delivery events
      const { data: rawEvents } = await supabase
        .from('email_events')
        .select('*')
        .eq('email_job_id', id)
        .order('occurred_at', { ascending: true });

      const events = (rawEvents || []).map((e: any) => ({
        id: e.id,
        eventType: e.event_type,
        occurredAt: e.occurred_at,
        data: e.event_data || {}
      }));

      // Extract basic fields
      const contactObj = Array.isArray(j?.contacts) ? j.contacts[0] : j?.contacts;
      const campaignObj = Array.isArray(j?.campaigns) ? j.campaigns[0] : j?.campaigns;
      const productObj = Array.isArray(campaignObj?.products) ? campaignObj.products[0] : campaignObj?.products;
      const templateObj = Array.isArray(campaignObj?.email_templates) ? campaignObj.email_templates[0] : campaignObj?.email_templates;

      let recipient = contactObj?.primary_email || extractEmailFromIdempotencyKey(j?.idempotency_key) || 'unknown@recipient.com';
      let recipientName = contactObj?.full_name || recipient.split('@')[0];
      let productCode = productObj?.code || extractProjectFromIdempotencyKey(j?.idempotency_key) || 'getaipilot';
      let productName = productObj?.name || resolveProductDisplayName(productCode);
      let provider = j?.provider || 'ZeptoMail (.IN API)';
      let providerMessageId = j?.provider_message_id || events.find((e: any) => e.data?.messageId)?.data?.messageId || null;
      let status = formatDashboardJobStatus(j?.status || events[events.length - 1]?.eventType || 'Delivered');
      let createdAt = j?.created_at || events[0]?.occurredAt || new Date().toISOString();
      let attempts = j?.attempts || 1;

      // Find saved subject, html, variables from events or campaign
      const eventWithHtml = events.find((e: any) => e.data?.html);
      let subject = eventWithHtml?.data?.subject || campaignObj?.name;
      let html = eventWithHtml?.data?.html || null;
      let variables = eventWithHtml?.data?.variables || {};

      // If no rendered HTML saved in events, reconstruct it dynamically
      if (!html) {
        let templateKey = templateObj?.key;
        if (!templateKey) {
          const lowerKey = String(j?.idempotency_key || '').toLowerCase();
          if (lowerKey.includes('gap_whatsapp_broadcast_success') || (lowerKey.includes('whatsapp') && lowerKey.includes('success'))) {
            templateKey = 'broadcast_success';
          } else if (lowerKey.includes('gap_whatsapp_broadcast_failed') || (lowerKey.includes('whatsapp') && lowerKey.includes('fail'))) {
            templateKey = 'broadcast_failed';
          } else if (lowerKey.includes('broadcast') || lowerKey.includes('post_live') || lowerKey.includes('quickpost') || lowerKey.includes('socialpost')) {
            templateKey = 'broadcast_notification';
          } else if (lowerKey.includes('account_connected') || lowerKey.includes('social_account')) {
            templateKey = 'account_connected';
          } else if (lowerKey.includes('automation') || lowerKey.includes('autodm')) {
            templateKey = 'automation_created';
          } else if (lowerKey.includes('social') && (lowerKey.includes('welcome') || lowerKey.includes('signup'))) {
            templateKey = 'auth_welcome';
          } else if (lowerKey.includes('welcome') || lowerKey.includes('followup') || (subject && subject.toLowerCase().includes('welcome'))) {
            templateKey = 'ai_welcome_followup';
          } else if (lowerKey.includes('confirm') || lowerKey.includes('verify')) {
            templateKey = 'getaipilot_confirm_email_otp';
          } else if (lowerKey.includes('otp') || lowerKey.includes('magic')) {
            templateKey = 'getaipilot_magic_link_otp';
          } else if (lowerKey.includes('whatsapp') || lowerKey.includes('wap')) {
            templateKey = 'gap_whatsapp_welcome';
          } else {
            templateKey = 'ai_welcome_followup';
          }
        }

        const renderRes = await renderTemplate(templateKey, {
          email: recipient,
          full_name: recipientName,
          name: recipientName,
          subject: subject || undefined,
          ...variables
        });
        html = renderRes.html;
        if (!subject) subject = renderRes.subject;
      }

      if (!subject) {
        subject = 'GetAiPilot Notification';
      }

      const senderEmail = process.env.ZEPTOMAIL_FROM_EMAIL || 'support@getaipilot.com';
      const senderName = resolveSenderName(productCode);

      return reply.send({
        success: true,
        email: {
          id: j?.id || id,
          type: j?.type === 'campaign' ? 'Campaign' : 'Transactional',
          status,
          provider,
          providerMessageId,
          idempotencyKey: j?.idempotency_key,
          attempts,
          createdAt,
          recipient,
          recipientName,
          senderName,
          senderEmail,
          subject,
          templateKey: templateObj?.key,
          templateName: templateObj?.name,
          productCode,
          productName,
          html,
          events,
          variables
        }
      });
    } catch (err: any) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

}
