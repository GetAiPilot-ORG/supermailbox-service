import { supabase } from '../supabase.js';
import { sendEmail } from '../providers/mailer.js';
import { checkSuppression } from './suppression.js';
import { renderTemplate, withDefaultTemplateVariables, resolvePreferredRecipientName } from './templates.js';
import { resolveProductFromTemplate, resolveSenderName } from './productBranding.js';
import { syncGetAiPilotLeads } from '../modules/crm/service.js';

export const FOLLOWUP_CONFIG_RECORD_KEY = '__system_followup_automation__';

const DEFAULT_WORKSPACE_ID = '11111111-1111-1111-1111-111111111111';
const DAY_MS = 86_400_000;
const AUTO_RUN_INTERVAL_MS = 60 * 60 * 1000; // Hourly check when scheduler is enabled

export type FollowupAudience = 'all' | 'free_or_trial' | 'expired_plan' | 'paid_active';

export interface FollowupRule {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  minInactiveDays: number;
  maxInactiveDays: number | null;
  audience: FollowupAudience;
  templateKey: string;
  cooldownDays: number;
}

export interface FollowupSendLog {
  id: string;
  ruleId: string;
  ruleName: string;
  templateKey: string;
  email: string;
  recipientName: string;
  daysInactive: number;
  status: 'sent' | 'failed' | 'suppressed' | 'skipped';
  messageId?: string | null;
  error?: string | null;
  sentAt: string;
}

export interface FollowupAutomationConfig {
  autoRunEnabled: boolean;
  dailySendLimitPerRule: number;
  lastAutoRunAt: string | null;
  updatedAt: string;
  rules: FollowupRule[];
  lastSentByRuleEmail: Record<string, string>;
  recentLogs: FollowupSendLog[];
}

export interface InactiveLeadRow {
  id: string;
  email: string;
  fullName: string;
  subscriptionStatus: string;
  subStatusDetail: string | null;
  lastActiveAt: string;
  registeredAt: string | null;
  expiresAt: string | null;
  daysInactive: number;
  daysExpired: number | null;
}

export interface MatchedRuleUser extends InactiveLeadRow {
  alreadySentWithinCooldown: boolean;
  lastSentAt: string | null;
}

export interface RuleEvaluationSummary {
  ruleId: string;
  matchedCount: number;
  eligibleCount: number;
  alreadySentCount: number;
}

export const DEFAULT_FOLLOWUP_RULES: FollowupRule[] = [
  {
    id: 'rule_3d_inactive_checkin',
    name: '3+ Days Inactive — Feature Check-In',
    description: 'Re-engage users who stopped logging in recently and highlight new GetAiPilot automation features.',
    enabled: true,
    minInactiveDays: 3,
    maxInactiveDays: null,
    audience: 'all',
    templateKey: 'getaipilot_inactive_user_features',
    cooldownDays: 30,
  },
  {
    id: 'rule_7d_business_overview',
    name: '7+ Days Inactive — Run Your Business on Autopilot',
    description: 'Remind users how GetAiPilot automates workflows across WhatsApp, Voice, and Social.',
    enabled: true,
    minInactiveDays: 7,
    maxInactiveDays: null,
    audience: 'all',
    templateKey: 'getaipilot_business_followup',
    cooldownDays: 30,
  },
  {
    id: 'rule_11d_whatsapp_automation',
    name: '11+ Days Inactive — GAP WhatsApp Automation',
    description: 'Attract users back with WhatsApp Business API broadcasts, chatbot flows, and CRM auto-sync.',
    enabled: true,
    minInactiveDays: 11,
    maxInactiveDays: null,
    audience: 'all',
    templateKey: 'gap_whatsapp_automation_login',
    cooldownDays: 30,
  },
  {
    id: 'rule_15d_voicepilot',
    name: '15+ Days Inactive — VoicePilot AI Calling',
    description: 'Showcase 24/7 AI voice agents for automated outbound qualification and booking.',
    enabled: true,
    minInactiveDays: 15,
    maxInactiveDays: null,
    audience: 'all',
    templateKey: 'voicepilot_automation_login',
    cooldownDays: 30,
  },
  {
    id: 'rule_20d_socialpilot',
    name: '20+ Days Inactive — SocialPilot Growth & AutoDM',
    description: 'Invite inactive accounts back to schedule content and turn comments into leads automatically.',
    enabled: true,
    minInactiveDays: 20,
    maxInactiveDays: null,
    audience: 'all',
    templateKey: 'socialpilot_growth_login',
    cooldownDays: 30,
  },
  {
    id: 'rule_25d_refer_earn',
    name: '25+ Days Inactive — Refer & Earn Rewards',
    description: 'Encourage long-inactive users to share GetAiPilot with friends and earn referral coins & cash credits.',
    enabled: true,
    minInactiveDays: 25,
    maxInactiveDays: null,
    audience: 'all',
    templateKey: 'getaipilot_refer_and_earn',
    cooldownDays: 45,
  },
  {
    id: 'rule_expired_plan_10off',
    name: 'Plan Expired (1+ Days) — 10% Renewal Discount',
    description: 'Win back expired subscribers with an instant 10% renewal offer to reactivate their AI agents.',
    enabled: true,
    minInactiveDays: 1,
    maxInactiveDays: null,
    audience: 'expired_plan',
    templateKey: 'getaipilot_subscription_expired_renewal',
    cooldownDays: 14,
  },
];

function nowIso(): string {
  return new Date().toISOString();
}

function dedupKey(ruleId: string, email: string): string {
  return `${ruleId}::${email.trim().toLowerCase()}`;
}

function defaultConfig(): FollowupAutomationConfig {
  return {
    autoRunEnabled: false,
    dailySendLimitPerRule: 50,
    lastAutoRunAt: null,
    updatedAt: nowIso(),
    rules: DEFAULT_FOLLOWUP_RULES.map((rule) => ({ ...rule })),
    lastSentByRuleEmail: {},
    recentLogs: [],
  };
}

function sanitizeRule(input: any, index: number): FollowupRule {
  const minDays = Math.max(0, Math.floor(Number(input?.minInactiveDays ?? 3) || 0));
  const rawMax = input?.maxInactiveDays;
  const parsedMax =
    rawMax === null || rawMax === undefined || rawMax === ''
      ? null
      : Math.max(minDays, Math.floor(Number(rawMax)));

  const allowedAudiences: FollowupAudience[] = ['all', 'free_or_trial', 'expired_plan', 'paid_active'];
  const audience: FollowupAudience = allowedAudiences.includes(input?.audience) ? input.audience : 'all';

  return {
    id: String(input?.id || `rule_${Date.now().toString(36)}_${index}`).trim(),
    name: String(input?.name || `Inactivity Rule (${minDays}+ days)`).trim(),
    description: String(input?.description || '').trim(),
    enabled: input?.enabled !== false,
    minInactiveDays: minDays,
    maxInactiveDays: parsedMax,
    audience,
    templateKey: String(input?.templateKey || 'getaipilot_inactive_user_features').trim(),
    cooldownDays: Math.max(1, Math.min(365, Math.floor(Number(input?.cooldownDays ?? 30) || 30))),
  };
}

async function ensureProductId(): Promise<string | null> {
  const { data } = await supabase.from('products').select('id').eq('code', 'getaipilot').maybeSingle();
  if (data?.id) return data.id;
  const { data: fallback } = await supabase.from('products').select('id').limit(1).maybeSingle();
  return fallback?.id || null;
}

export async function getFollowupConfig(): Promise<FollowupAutomationConfig> {
  const { data, error } = await supabase
    .from('email_templates')
    .select('id, project_json, updated_at')
    .eq('key', FOLLOWUP_CONFIG_RECORD_KEY)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) {
    console.warn('[FollowupAutomation] Failed to load config record:', error.message);
    return defaultConfig();
  }

  if (!data?.id) {
    const initial = defaultConfig();
    await saveFollowupConfig(initial);
    return initial;
  }

  const stored = data.project_json as Partial<FollowupAutomationConfig> | null;
  if (!stored || !Array.isArray(stored.rules)) {
    const initial = defaultConfig();
    await saveFollowupConfig(initial);
    return initial;
  }

  const legacyMaxById: Record<string, number> = {
    rule_3d_inactive_checkin: 6,
    rule_7d_business_overview: 10,
    rule_11d_whatsapp_automation: 14,
    rule_15d_voicepilot: 19,
    rule_20d_socialpilot: 24,
  };
  let migrated = false;
  const rules = stored.rules.map((r, i) => {
    const clean = sanitizeRule(r, i);
    if (legacyMaxById[clean.id] !== undefined && clean.maxInactiveDays === legacyMaxById[clean.id]) {
      migrated = true;
      return {
        ...clean,
        maxInactiveDays: null,
        name: clean.name.replace(/^(\d+)-\d+\s+Days/, '$1+ Days'),
      };
    }
    return clean;
  });

  if (migrated) {
    void saveFollowupConfig({ rules }).catch(() => undefined);
  }

  return {
    autoRunEnabled: Boolean(stored.autoRunEnabled),
    dailySendLimitPerRule: Math.max(1, Math.min(500, Number(stored.dailySendLimitPerRule || 50))),
    lastAutoRunAt: stored.lastAutoRunAt || null,
    updatedAt: stored.updatedAt || data.updated_at || nowIso(),
    rules,
    lastSentByRuleEmail: stored.lastSentByRuleEmail && typeof stored.lastSentByRuleEmail === 'object' ? stored.lastSentByRuleEmail : {},
    recentLogs: Array.isArray(stored.recentLogs) ? stored.recentLogs.slice(0, 150) : [],
  };
}

export async function saveFollowupConfig(
  patch: Partial<FollowupAutomationConfig>
): Promise<FollowupAutomationConfig> {
  const { data: existingTemplate } = await supabase
    .from('email_templates')
    .select('id, project_json')
    .eq('key', FOLLOWUP_CONFIG_RECORD_KEY)
    .maybeSingle();

  const raw = (existingTemplate?.project_json || {}) as Partial<FollowupAutomationConfig>;
  const current: FollowupAutomationConfig = existingTemplate?.id
    ? {
      autoRunEnabled: Boolean(raw.autoRunEnabled),
      dailySendLimitPerRule: Math.max(1, Math.min(500, Number(raw.dailySendLimitPerRule || 50))),
      lastAutoRunAt: raw.lastAutoRunAt || null,
      updatedAt: raw.updatedAt || nowIso(),
      rules: Array.isArray(raw.rules)
        ? raw.rules.map((r, i) => sanitizeRule(r, i))
        : DEFAULT_FOLLOWUP_RULES.map((r) => ({ ...r })),
      lastSentByRuleEmail:
        raw.lastSentByRuleEmail && typeof raw.lastSentByRuleEmail === 'object' ? raw.lastSentByRuleEmail : {},
      recentLogs: Array.isArray(raw.recentLogs) ? raw.recentLogs.slice(0, 150) : [],
    }
    : defaultConfig();

  const next: FollowupAutomationConfig = {
    autoRunEnabled: patch.autoRunEnabled !== undefined ? Boolean(patch.autoRunEnabled) : current.autoRunEnabled,
    dailySendLimitPerRule:
      patch.dailySendLimitPerRule !== undefined
        ? Math.max(1, Math.min(500, Math.floor(Number(patch.dailySendLimitPerRule) || 50)))
        : current.dailySendLimitPerRule,
    lastAutoRunAt: patch.lastAutoRunAt !== undefined ? patch.lastAutoRunAt : current.lastAutoRunAt,
    updatedAt: nowIso(),
    rules: Array.isArray(patch.rules) ? patch.rules.map((r, i) => sanitizeRule(r, i)) : current.rules,
    lastSentByRuleEmail: patch.lastSentByRuleEmail !== undefined ? patch.lastSentByRuleEmail : current.lastSentByRuleEmail,
    recentLogs: patch.recentLogs !== undefined ? patch.recentLogs.slice(0, 150) : current.recentLogs,
  };

  if (existingTemplate?.id) {
    const { error: updateErr } = await supabase
      .from('email_templates')
      .update({
        project_json: next,
        is_system_template: true,
        updated_at: next.updatedAt,
      })
      .eq('id', existingTemplate.id);
    if (updateErr) throw updateErr;
  } else {
    const productId = await ensureProductId();
    const { error: createErr } = await supabase
      .from('email_templates')
      .insert({
        product_id: productId,
        workspace_id: DEFAULT_WORKSPACE_ID,
        key: FOLLOWUP_CONFIG_RECORD_KEY,
        name: 'System Followup Automation Config',
        category: 'transactional',
        industry: 'System',
        subject: 'Follow-up Automation Configuration',
        preheader: 'System configuration record',
        status: 'published',
        visibility: 'shared',
        editor_type: 'grapesjs-mjml',
        project_json: next,
        mjml_content: '<mjml><mj-body></mj-body></mjml>',
        compiled_html: '<!-- system-followup-config -->',
        plain_text: 'System configuration record',
        version_number: 1,
        is_system_template: true,
        is_archived: false,
        deleted_at: null,
        updated_at: next.updatedAt,
      });
    if (createErr) throw createErr;
  }

  return next;
}

export async function fetchAllSyncedLeads(): Promise<InactiveLeadRow[]> {
  const rows: any[] = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('crm_leads')
      .select('id, email, full_name, subscription_status, last_product_activity_at, registered_at, created_at, source_snapshot')
      .not('email', 'is', null)
      .order('last_product_activity_at', { ascending: true, nullsFirst: true })
      .range(from, from + pageSize - 1);

    if (error) throw error;
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }

  const now = Date.now();
  const seenEmails = new Set<string>();
  const normalized: InactiveLeadRow[] = [];

  for (const row of rows) {
    const email = String(row.email || '').trim().toLowerCase();
    if (!email || !email.includes('@') || seenEmails.has(email)) continue;
    seenEmails.add(email);

    const snap = (row.source_snapshot || {}) as Record<string, any>;
    const lastActiveIso = row.last_product_activity_at || row.registered_at || row.created_at || nowIso();
    const lastActiveMs = new Date(lastActiveIso).getTime();
    const daysInactive = Number.isFinite(lastActiveMs)
      ? Math.max(0, Math.floor((now - lastActiveMs) / DAY_MS))
      : 0;

    const expiresAt = typeof snap.expiresAt === 'string' && snap.expiresAt ? snap.expiresAt : null;
    let daysExpired: number | null = null;
    if (expiresAt) {
      const expMs = new Date(expiresAt).getTime();
      if (Number.isFinite(expMs) && expMs < now) {
        daysExpired = Math.max(0, Math.floor((now - expMs) / DAY_MS));
      }
    }

    const rawSubStatus = String(
      snap.subscriptionStatus || (row.subscription_status === 'active' ? 'active' : row.subscription_status || 'free')
    ).toLowerCase();
    const resolvedSubStatus = daysExpired !== null && daysExpired >= 0 ? 'expired' : rawSubStatus;

    normalized.push({
      id: row.id,
      email,
      fullName: String(row.full_name || '').trim() || email.split('@')[0],
      subscriptionStatus: resolvedSubStatus,
      subStatusDetail: typeof snap.subStatusDetail === 'string' ? snap.subStatusDetail : null,
      lastActiveAt: lastActiveIso,
      registeredAt: row.registered_at || null,
      expiresAt,
      daysInactive,
      daysExpired,
    });
  }

  return normalized;
}

export function doesLeadMatchRule(lead: InactiveLeadRow, rule: FollowupRule): boolean {
  const isExpired =
    lead.subscriptionStatus === 'expired' ||
    (lead.daysExpired !== null && lead.daysExpired >= 0) ||
    Boolean(lead.subStatusDetail && lead.subStatusDetail.includes('expired'));

  if (rule.audience === 'expired_plan') {
    if (!isExpired) return false;
    const expiryAgeDays = lead.daysExpired !== null ? lead.daysExpired : lead.daysInactive;
    if (expiryAgeDays < rule.minInactiveDays) return false;
    if (rule.maxInactiveDays !== null && expiryAgeDays > rule.maxInactiveDays) return false;
    return true;
  }

  if (rule.audience === 'free_or_trial') {
    if (lead.subscriptionStatus !== 'free' && lead.subscriptionStatus !== 'trial') return false;
  } else if (rule.audience === 'paid_active') {
    if (lead.subscriptionStatus !== 'active') return false;
  }

  if (lead.daysInactive < rule.minInactiveDays) return false;
  if (rule.maxInactiveDays !== null && lead.daysInactive > rule.maxInactiveDays) return false;
  return true;
}

function isWithinCooldown(lastSentIso: string | null, cooldownDays: number): boolean {
  if (!lastSentIso) return false;
  const sentMs = new Date(lastSentIso).getTime();
  if (!Number.isFinite(sentMs)) return false;
  return Date.now() - sentMs < cooldownDays * DAY_MS;
}

export function matchRuleLeads(
  leads: InactiveLeadRow[],
  rule: FollowupRule,
  lastSentByRuleEmail: Record<string, string>
): MatchedRuleUser[] {
  return leads
    .filter((lead) => doesLeadMatchRule(lead, rule))
    .map((lead) => {
      const lastSentAt = lastSentByRuleEmail[dedupKey(rule.id, lead.email)] || null;
      return {
        ...lead,
        lastSentAt,
        alreadySentWithinCooldown: isWithinCooldown(lastSentAt, rule.cooldownDays),
      };
    })
    .sort((a, b) => b.daysInactive - a.daysInactive);
}

export async function listSelectableFollowupTemplates() {
  const { data: rows, error } = await supabase
    .from('email_templates')
    .select('id, key, name, category, status, subject, preheader, compiled_html, mjml_content, current_version_id')
    .neq('key', '__system_category_defaults__')
    .neq('key', FOLLOWUP_CONFIG_RECORD_KEY)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false, nullsFirst: false });

  if (error) throw error;
  const visible = (rows || []).filter((r: any) => !String(r.key || '').startsWith('__system_'));
  const versionIds = visible.map((r: any) => r.current_version_id).filter(Boolean);

  const versionMap = new Map<string, any>();
  if (versionIds.length > 0) {
    const { data: versions } = await supabase
      .from('template_versions')
      .select('id, template_id, subject, html_source, mjml_source')
      .in('id', versionIds);
    for (const v of versions || []) {
      versionMap.set(v.id, v);
    }
  }

  return visible.map((r: any) => {
    const v = versionMap.get(r.current_version_id);
    return {
      id: r.id,
      key: r.key,
      name: r.name || r.key,
      category: r.category || 'marketing',
      status: r.status || 'published',
      subject: r.subject || v?.subject || r.name || r.key,
      preheader: r.preheader || '',
      compiledHtml: r.compiled_html || v?.html_source || '',
      mjmlContent: r.mjml_content || v?.mjml_source || '',
    };
  });
}

export async function getFollowupOverview(syncFirst = false) {
  if (syncFirst) {
    await syncGetAiPilotLeads(true);
  }

  const [config, leads, templates] = await Promise.all([
    getFollowupConfig(),
    fetchAllSyncedLeads(),
    listSelectableFollowupTemplates(),
  ]);

  const summaries: RuleEvaluationSummary[] = config.rules.map((rule) => {
    const matches = matchRuleLeads(leads, rule, config.lastSentByRuleEmail);
    const eligibleCount = matches.filter((m) => !m.alreadySentWithinCooldown).length;
    return {
      ruleId: rule.id,
      matchedCount: matches.length,
      eligibleCount,
      alreadySentCount: matches.length - eligibleCount,
    };
  });

  const inactive3PlusCount = leads.filter((l) => l.daysInactive >= 3).length;
  const expiredCount = leads.filter(
    (l) => l.subscriptionStatus === 'expired' || (l.daysExpired !== null && l.daysExpired >= 0)
  ).length;
  const sentTodayCount = config.recentLogs.filter((log) => {
    if (log.status !== 'sent') return false;
    return Date.now() - new Date(log.sentAt).getTime() < DAY_MS;
  }).length;

  return {
    config,
    stats: {
      totalUsers: leads.length,
      inactive3PlusCount,
      expiredCount,
      enabledRulesCount: config.rules.filter((r) => r.enabled).length,
      sentTodayCount,
      totalLoggedSends: config.recentLogs.filter((l) => l.status === 'sent').length,
    },
    summaries,
    templates,
  };
}

export async function getRuleMatches(ruleId: string, overrideRule?: Partial<FollowupRule>) {
  const [config, leads] = await Promise.all([getFollowupConfig(), fetchAllSyncedLeads()]);
  const storedRule = config.rules.find((r) => r.id === ruleId);
  if (!storedRule && !overrideRule) {
    throw new Error(`Follow-up rule "${ruleId}" not found.`);
  }
  const effectiveRule = sanitizeRule({ ...(storedRule || {}), ...(overrideRule || {}), id: ruleId }, 0);
  const matches = matchRuleLeads(leads, effectiveRule, config.lastSentByRuleEmail);
  return {
    rule: effectiveRule,
    totalMatched: matches.length,
    eligibleCount: matches.filter((m) => !m.alreadySentWithinCooldown).length,
    matches: matches.slice(0, 200),
  };
}

function resolveFollowupCtaUrl(templateKey: string): string {
  const tk = templateKey.toLowerCase();
  if (tk.includes('annual')) return 'https://app.getaipilot.in/billing?plan=annual';
  if (tk.includes('payment_failed') || tk.includes('trial')) return 'https://app.getaipilot.in/billing';
  if (tk.includes('expired') || tk.includes('renewal')) return 'https://app.getaipilot.in/billing?promo=RENEW10';
  if (tk.includes('refer')) return 'https://app.getaipilot.in/referral';
  if (tk.includes('whatsapp')) return 'https://wb.getaipilot.in/login';
  if (tk.includes('voicepilot')) return 'https://voice.getaipilot.in/login';
  if (tk.includes('socialpilot')) return 'https://social.getaipilot.in/login';
  if (tk.includes('telegram')) return 'https://app.getaipilot.in/telegram';
  if (tk.includes('landing')) return 'https://app.getaipilot.in/landing';
  return 'https://app.getaipilot.in/dashboard';
}

async function recordFollowupJobEvent(
  lead: InactiveLeadRow,
  rule: FollowupRule,
  status: 'sent' | 'failed' | 'suppressed',
  details: { messageId?: string | null; provider?: string | null; error?: string | null }
) {
  try {
    const productCode = resolveProductFromTemplate(rule.templateKey);
    const { data: productRow } = await supabase
      .from('products')
      .select('id')
      .eq('code', productCode)
      .maybeSingle();

    const { data: existingContact } = await supabase
      .from('contacts')
      .select('id')
      .eq('email', lead.email)
      .limit(1)
      .maybeSingle();

    let contactId = existingContact?.id || null;
    if (!contactId) {
      const { data: insertedContact } = await supabase
        .from('contacts')
        .insert({
          email: lead.email,
          first_name: lead.fullName.split(/\s+/)[0] || lead.fullName,
          full_name: lead.fullName,
        })
        .select('id')
        .maybeSingle();
      contactId = insertedContact?.id || null;
    }

    const idempotencyKey = `followup_${rule.id}_${lead.email}_${Date.now()}`;
    const { data: jobRow } = await supabase
      .from('email_jobs')
      .insert({
        type: 'transactional',
        campaign_id: null,
        contact_id: contactId,
        idempotency_key: idempotencyKey,
        status,
        provider: details.provider || 'zeptomail',
        provider_message_id: details.messageId || null,
        attempts: 1,
      })
      .select('id')
      .maybeSingle();

    if (jobRow?.id && productRow?.id !== undefined) {
      await supabase.from('email_events').insert({
        email_job_id: jobRow.id,
        event_type: status === 'sent' ? 'sent' : 'failed',
        event_data: {
          followupRuleId: rule.id,
          followupRuleName: rule.name,
          templateKey: rule.templateKey,
          daysInactive: lead.daysInactive,
          provider: details.provider || 'zeptomail',
          messageId: details.messageId || null,
          error: details.error || null,
        },
      });
    }
  } catch (err: any) {
    console.warn('[FollowupAutomation] Non-fatal job/event logging error:', err?.message || err);
  }
}

async function dispatchFollowupEmailToLead(
  lead: InactiveLeadRow,
  rule: FollowupRule
): Promise<FollowupSendLog> {
  const sentAt = nowIso();
  const suppression = await checkSuppression(lead.email);
  if (suppression.suppressed) {
    await recordFollowupJobEvent(lead, rule, 'suppressed', { error: suppression.reason });
    return {
      id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      ruleId: rule.id,
      ruleName: rule.name,
      templateKey: rule.templateKey,
      email: lead.email,
      recipientName: lead.fullName,
      daysInactive: lead.daysInactive,
      status: 'suppressed',
      error: `Suppressed (${suppression.reason || 'blocked'})`,
      sentAt,
    };
  }

  const ctaUrl = resolveFollowupCtaUrl(rule.templateKey);
  const variables = withDefaultTemplateVariables({
    email: lead.email,
    name: lead.fullName,
    first_name: lead.fullName.split(/\s+/)[0] || lead.fullName,
    recipientName: lead.fullName,
    days_inactive: String(lead.daysInactive),
    dashboard_url: 'https://app.getaipilot.in/dashboard',
    login_url: ctaUrl,
    cta_url: ctaUrl,
    action_url: ctaUrl,
    referral_url: 'https://app.getaipilot.in/referral',
  });
  const recipientName = resolvePreferredRecipientName(variables, lead.email) || lead.fullName;

  const { subject, html } = await renderTemplate(rule.templateKey, variables);
  const fromName = resolveSenderName(resolveProductFromTemplate(rule.templateKey));
  const sendResult = await sendEmail({
    to: lead.email,
    subject,
    html,
    fromName,
  });

  await recordFollowupJobEvent(lead, rule, sendResult.success ? 'sent' : 'failed', {
    messageId: sendResult.messageId || null,
    provider: sendResult.provider,
    error: sendResult.error || null,
  });

  return {
    id: `log_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    ruleId: rule.id,
    ruleName: rule.name,
    templateKey: rule.templateKey,
    email: lead.email,
    recipientName,
    daysInactive: lead.daysInactive,
    status: sendResult.success ? 'sent' : 'failed',
    messageId: sendResult.messageId || null,
    error: sendResult.error || null,
    sentAt,
  };
}

export async function executeFollowupRule(
  ruleId: string,
  options: {
    emails?: string[];
    limit?: number;
    dryRun?: boolean;
    force?: boolean;
  } = {}
) {
  const [config, leads] = await Promise.all([getFollowupConfig(), fetchAllSyncedLeads()]);
  const rule = config.rules.find((r) => r.id === ruleId);
  if (!rule) {
    throw new Error(`Follow-up rule "${ruleId}" not found.`);
  }

  const emailFilter = options.emails?.length
    ? new Set(options.emails.map((e) => e.trim().toLowerCase()))
    : null;

  const matched = matchRuleLeads(leads, rule, config.lastSentByRuleEmail);
  const candidates = matched.filter((m) => {
    if (emailFilter && !emailFilter.has(m.email)) return false;
    if (!options.force && m.alreadySentWithinCooldown) return false;
    return true;
  });

  const cap = Math.max(1, Math.min(500, options.limit || config.dailySendLimitPerRule || 50));
  const batch = candidates.slice(0, cap);

  if (options.dryRun) {
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      templateKey: rule.templateKey,
      dryRun: true,
      matchedTotal: matched.length,
      eligibleTotal: candidates.length,
      wouldSendCount: batch.length,
      sampleRecipients: batch.slice(0, 25).map((u) => ({
        email: u.email,
        fullName: u.fullName,
        daysInactive: u.daysInactive,
        subscriptionStatus: u.subscriptionStatus,
      })),
    };
  }

  const nextDedup = { ...config.lastSentByRuleEmail };
  const logs: FollowupSendLog[] = [];
  let sentCount = 0;
  let failedCount = 0;
  let suppressedCount = 0;

  for (const lead of batch) {
    const log = await dispatchFollowupEmailToLead(lead, rule);
    logs.push(log);
    if (log.status === 'sent') {
      sentCount += 1;
      nextDedup[dedupKey(rule.id, lead.email)] = log.sentAt;
    } else if (log.status === 'suppressed') {
      suppressedCount += 1;
    } else if (log.status === 'failed') {
      failedCount += 1;
    }
  }

  if (logs.length > 0) {
    await saveFollowupConfig({
      lastSentByRuleEmail: nextDedup,
      recentLogs: [...logs, ...config.recentLogs].slice(0, 150),
    });
  }

  return {
    ruleId: rule.id,
    ruleName: rule.name,
    templateKey: rule.templateKey,
    dryRun: false,
    attempted: batch.length,
    sentCount,
    failedCount,
    suppressedCount,
    logs,
  };
}

export async function runAllEnabledFollowupRules(options: { limitPerRule?: number; dryRun?: boolean } = {}) {
  const config = await getFollowupConfig();
  const enabledRules = config.rules.filter((r) => r.enabled);
  const results = [];

  for (const rule of enabledRules) {
    const res = await executeFollowupRule(rule.id, {
      limit: options.limitPerRule || config.dailySendLimitPerRule,
      dryRun: Boolean(options.dryRun),
    });
    results.push(res);
  }

  if (!options.dryRun) {
    await saveFollowupConfig({ lastAutoRunAt: nowIso() });
  }

  return {
    executedRules: results.length,
    totalSent: results.reduce((sum, r: any) => sum + (r.sentCount || 0), 0),
    totalFailed: results.reduce((sum, r: any) => sum + (r.failedCount || 0), 0),
    results,
  };
}

export async function sendSingleFollowupEmail(input: {
  ruleId?: string;
  templateKey?: string;
  email: string;
}) {
  const cleanEmail = String(input.email || '').trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('A valid recipient email address is required.');
  }

  const [config, leads] = await Promise.all([getFollowupConfig(), fetchAllSyncedLeads()]);
  const existingRule = input.ruleId ? config.rules.find((r) => r.id === input.ruleId) : undefined;
  const templateKey = String(input.templateKey || existingRule?.templateKey || '').trim();
  if (!templateKey) {
    throw new Error('templateKey or valid ruleId is required.');
  }

  const leadFromCrm = leads.find((l) => l.email === cleanEmail);
  const lead: InactiveLeadRow = leadFromCrm || {
    id: 'manual',
    email: cleanEmail,
    fullName: cleanEmail.split('@')[0],
    subscriptionStatus: 'free',
    subStatusDetail: null,
    lastActiveAt: nowIso(),
    registeredAt: null,
    expiresAt: null,
    daysInactive: 0,
    daysExpired: null,
  };

  const adHocRule: FollowupRule = existingRule
    ? { ...existingRule, templateKey }
    : {
      id: 'manual_single',
      name: 'Manual Follow-up Dispatch',
      description: 'Manual follow-up send',
      enabled: true,
      minInactiveDays: 0,
      maxInactiveDays: null,
      audience: 'all',
      templateKey,
      cooldownDays: 1,
    };

  const log = await dispatchFollowupEmailToLead(lead, adHocRule);
  const nextDedup = { ...config.lastSentByRuleEmail };
  if (log.status === 'sent' && existingRule) {
    nextDedup[dedupKey(existingRule.id, lead.email)] = log.sentAt;
  }

  await saveFollowupConfig({
    lastSentByRuleEmail: nextDedup,
    recentLogs: [log, ...config.recentLogs].slice(0, 150),
  });

  return log;
}

let schedulerTimer: NodeJS.Timeout | null = null;
let schedulerRunning = false;

export function initFollowupScheduler() {
  if (schedulerTimer) return;

  schedulerTimer = setInterval(async () => {
    if (schedulerRunning) return;
    schedulerRunning = true;
    try {
      const config = await getFollowupConfig();
      if (!config.autoRunEnabled) return;
      const lastRunMs = config.lastAutoRunAt ? new Date(config.lastAutoRunAt).getTime() : 0;
      // Avoid running more often than once every 12 hours automatically
      if (lastRunMs && Date.now() - lastRunMs < 12 * 60 * 60 * 1000) return;

      const summary = await runAllEnabledFollowupRules({ limitPerRule: config.dailySendLimitPerRule });
      console.log(
        `[FollowupScheduler] Auto-run finished: ${summary.executedRules} rules checked, ${summary.totalSent} emails sent.`
      );
    } catch (err: any) {
      console.warn('[FollowupScheduler] Auto-run failed:', err?.message || err);
    } finally {
      schedulerRunning = false;
    }
  }, AUTO_RUN_INTERVAL_MS);

  console.log('⏱️  Follow-up Automation scheduler initialized (checks hourly when enabled).');
}
