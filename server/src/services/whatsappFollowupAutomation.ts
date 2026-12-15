import { supabase } from '../supabase.js';
import { syncGetAiPilotLeads } from '../modules/crm/service.js';
import {
  getGapWhatsappMessageStatus,
  listGapWhatsappAccounts,
  listGapWhatsappTemplates,
  normalizeWhatsappPhone,
  resolveGapWhatsappConnection,
  sendGapWhatsappTemplateMessage,
  sendGapWhatsappTextMessage,
  testGapWhatsappConnection,
  type GapWhatsappAccount,
  type GapWhatsappConnectionConfig,
  type GapWhatsappSendResult,
  type GapWhatsappTemplate,
} from './gapWhatsappClient.js';

export const WHATSAPP_FOLLOWUP_CONFIG_RECORD_KEY = '__system_whatsapp_followup_automation__';

const DEFAULT_WORKSPACE_ID = '11111111-1111-1111-1111-111111111111';
const DAY_MS = 86_400_000;
const AUTO_RUN_INTERVAL_MS = 60 * 60 * 1000; // Hourly check when scheduler is enabled

export type FollowupAudience = 'all' | 'free_or_trial' | 'expired_plan' | 'paid_active';
export type WhatsappMessageMode = 'template' | 'text';

export interface WhatsappFollowupRule {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  minInactiveDays: number;
  maxInactiveDays: number | null;
  audience: FollowupAudience;
  messageMode: WhatsappMessageMode;
  templateName: string;
  templateLanguage: string;
  bodyParams: string[];
  buttonUrlParam?: string | null;
  headerMediaUrl?: string | null;
  headerMediaType?: string | null;
  textBody: string;
  cooldownDays: number;
}

export type WhatsappFollowupLogStatus =
  | 'sent'
  | 'delivered'
  | 'read'
  | 'queued'
  | 'pending'
  | 'failed'
  | 'skipped';

export interface WhatsappFollowupSendLog {
  id: string;
  ruleId: string;
  ruleName: string;
  messageMode: WhatsappMessageMode;
  templateName: string;
  phone: string;
  email: string | null;
  recipientName: string;
  daysInactive: number;
  status: WhatsappFollowupLogStatus;
  messageId?: string | null;
  waMessageId?: string | null;
  error?: string | null;
  sentAt: string;
}

function isActuallySentStatus(status: WhatsappFollowupLogStatus | string | null | undefined): boolean {
  return status === 'sent' || status === 'delivered' || status === 'read';
}

function resolveLogStatus(result: GapWhatsappSendResult): WhatsappFollowupLogStatus {
  if (result.status) return result.status;
  return result.success ? 'sent' : 'failed';
}

export interface WhatsappFollowupAutomationConfig {
  autoRunEnabled: boolean;
  dailySendLimitPerRule: number;
  gapApiUrl: string;
  gapApiKey: string;
  waAccountId: string | null;
  lastAutoRunAt: string | null;
  updatedAt: string;
  rules: WhatsappFollowupRule[];
  lastSentByRulePhone: Record<string, string>;
  recentLogs: WhatsappFollowupSendLog[];
}

export interface InactiveWhatsappLeadRow {
  id: string;
  phone: string;
  rawPhone: string;
  email: string | null;
  fullName: string;
  subscriptionStatus: string;
  subStatusDetail: string | null;
  lastActiveAt: string;
  registeredAt: string | null;
  expiresAt: string | null;
  daysInactive: number;
  daysExpired: number | null;
}

export interface MatchedWhatsappRuleUser extends InactiveWhatsappLeadRow {
  alreadySentWithinCooldown: boolean;
  lastSentAt: string | null;
}

export interface WhatsappRuleEvaluationSummary {
  ruleId: string;
  matchedCount: number;
  eligibleCount: number;
  alreadySentCount: number;
}

export const DEFAULT_WHATSAPP_FOLLOWUP_RULES: WhatsappFollowupRule[] = [
  {
    id: 'wa_rule_3d_inactive_checkin',
    name: '3+ Days Inactive — Feature Check-In',
    description: 'Re-engage users on WhatsApp who stopped logging in recently and highlight new GetAiPilot automation features.',
    enabled: true,
    minInactiveDays: 3,
    maxInactiveDays: null,
    audience: 'all',
    messageMode: 'text',
    templateName: 'getaipilot_inactive_checkin',
    templateLanguage: 'en_US',
    bodyParams: ['{{first_name}}', '{{days_inactive}}'],
    textBody:
      'Hi {{first_name}} 👋 We noticed it has been {{days_inactive}} days since your last login on GetAiPilot. Your AI workflows are ready whenever you are — jump back in here: {{cta_url}}',
    cooldownDays: 30,
  },
  {
    id: 'wa_rule_7d_business_overview',
    name: '7+ Days Inactive — Run Your Business on Autopilot',
    description: 'Remind users how GetAiPilot automates workflows across WhatsApp, Voice, and Social.',
    enabled: true,
    minInactiveDays: 7,
    maxInactiveDays: null,
    audience: 'all',
    messageMode: 'text',
    templateName: 'getaipilot_business_followup',
    templateLanguage: 'en_US',
    bodyParams: ['{{first_name}}'],
    textBody:
      'Hey {{first_name}}, automate your leads, WhatsApp follow-ups, and AI voice calls in one place with GetAiPilot. Log in to activate your autopilot flows: {{cta_url}}',
    cooldownDays: 30,
  },
  {
    id: 'wa_rule_11d_whatsapp_automation',
    name: '11+ Days Inactive — GAP WhatsApp Automation',
    description: 'Attract users back with WhatsApp Business API broadcasts, chatbot flows, and CRM auto-sync.',
    enabled: true,
    minInactiveDays: 11,
    maxInactiveDays: null,
    audience: 'all',
    messageMode: 'text',
    templateName: 'gap_whatsapp_automation_login',
    templateLanguage: 'en_US',
    bodyParams: ['{{first_name}}'],
    textBody:
      'Hi {{first_name}}! Ready to scale customer replies on WhatsApp? Launch broadcasts & AI chatbot flows in minutes on GAP WhatsApp: https://wb.getaipilot.in/login',
    cooldownDays: 30,
  },
  {
    id: 'wa_rule_15d_voicepilot',
    name: '15+ Days Inactive — VoicePilot AI Calling',
    description: 'Showcase 24/7 AI voice agents for automated outbound qualification and booking.',
    enabled: true,
    minInactiveDays: 15,
    maxInactiveDays: null,
    audience: 'all',
    messageMode: 'text',
    templateName: 'voicepilot_automation_login',
    templateLanguage: 'en_US',
    bodyParams: ['{{first_name}}'],
    textBody:
      'Hi {{first_name}}, let VoicePilot AI agents handle outbound qualification & appointment booking 24/7. Try a test call today: https://voice.getaipilot.in/login',
    cooldownDays: 30,
  },
  {
    id: 'wa_rule_20d_socialpilot',
    name: '20+ Days Inactive — SocialPilot Growth & AutoDM',
    description: 'Invite inactive accounts back to schedule content and turn comments into leads automatically.',
    enabled: true,
    minInactiveDays: 20,
    maxInactiveDays: null,
    audience: 'all',
    messageMode: 'text',
    templateName: 'socialpilot_growth_login',
    templateLanguage: 'en_US',
    bodyParams: ['{{first_name}}'],
    textBody:
      'Hey {{first_name}}, turn Instagram & Facebook comments into leads automatically with SocialPilot AutoDM. Pick up where you left off: https://social.getaipilot.in/login',
    cooldownDays: 30,
  },
  {
    id: 'wa_rule_25d_refer_earn',
    name: '25+ Days Inactive — Refer & Earn Rewards',
    description: 'Encourage long-inactive users to share GetAiPilot with friends and earn referral coins & cash credits.',
    enabled: true,
    minInactiveDays: 25,
    maxInactiveDays: null,
    audience: 'all',
    messageMode: 'text',
    templateName: 'getaipilot_refer_and_earn',
    templateLanguage: 'en_US',
    bodyParams: ['{{first_name}}'],
    textBody:
      'Hi {{first_name}} 🎁 Share GetAiPilot with your network and earn referral coins & cash rewards on every signup! Grab your link here: {{referral_url}}',
    cooldownDays: 45,
  },
  {
    id: 'wa_rule_expired_plan_10off',
    name: 'Plan Expired (1+ Days) — 10% Renewal Discount',
    description: 'Win back expired subscribers on WhatsApp with an instant 10% renewal offer to reactivate their AI agents.',
    enabled: true,
    minInactiveDays: 1,
    maxInactiveDays: null,
    audience: 'expired_plan',
    messageMode: 'text',
    templateName: 'getaipilot_subscription_expired_renewal',
    templateLanguage: 'en_US',
    bodyParams: ['{{first_name}}', 'RENEW10'],
    textBody:
      'Hi {{first_name}}, your GetAiPilot plan expired recently. Reactivate today with code RENEW10 for 10% OFF and keep your AI agents running: https://app.getaipilot.in/billing?promo=RENEW10',
    cooldownDays: 14,
  },
];

function nowIso(): string {
  return new Date().toISOString();
}

function dedupKey(ruleId: string, phone: string): string {
  return `${ruleId}::${phone.trim()}`;
}

function maskApiKey(key: string): string {
  if (!key) return '';
  if (key.length <= 10) return '••••••••';
  return `${key.slice(0, 6)}••••${key.slice(-4)}`;
}

function isMaskedApiKey(value: string): boolean {
  return value.includes('••••');
}

function defaultConfig(): WhatsappFollowupAutomationConfig {
  const envConn = resolveGapWhatsappConnection();
  return {
    autoRunEnabled: false,
    dailySendLimitPerRule: 50,
    gapApiUrl: envConn.apiUrl,
    gapApiKey: envConn.apiKey,
    waAccountId: envConn.waAccountId || null,
    lastAutoRunAt: null,
    updatedAt: nowIso(),
    rules: DEFAULT_WHATSAPP_FOLLOWUP_RULES.map((rule) => ({ ...rule, bodyParams: [...rule.bodyParams] })),
    lastSentByRulePhone: {},
    recentLogs: [],
  };
}

function sanitizeRule(input: any, index: number): WhatsappFollowupRule {
  const minDays = Math.max(0, Math.floor(Number(input?.minInactiveDays ?? 3) || 0));
  const rawMax = input?.maxInactiveDays;
  const parsedMax =
    rawMax === null || rawMax === undefined || rawMax === ''
      ? null
      : Math.max(minDays, Math.floor(Number(rawMax)));

  const allowedAudiences: FollowupAudience[] = ['all', 'free_or_trial', 'expired_plan', 'paid_active'];
  const audience: FollowupAudience = allowedAudiences.includes(input?.audience) ? input.audience : 'all';
  const messageMode: WhatsappMessageMode = input?.messageMode === 'template' ? 'template' : 'text';
  const bodyParams = Array.isArray(input?.bodyParams)
    ? input.bodyParams.map((p: any) => String(p ?? '').trim()).filter((p: string) => p.length > 0)
    : [];

  return {
    id: String(input?.id || `wa_rule_${Date.now().toString(36)}_${index}`).trim(),
    name: String(input?.name || `WhatsApp Rule (${minDays}+ days)`).trim(),
    description: String(input?.description || '').trim(),
    enabled: input?.enabled !== false,
    minInactiveDays: minDays,
    maxInactiveDays: parsedMax,
    audience,
    messageMode,
    templateName: String(input?.templateName || 'getaipilot_inactive_checkin').trim(),
    templateLanguage: String(input?.templateLanguage || 'en_US').trim() || 'en_US',
    bodyParams,
    buttonUrlParam: input?.buttonUrlParam ? String(input.buttonUrlParam).trim() : null,
    headerMediaUrl: input?.headerMediaUrl ? String(input.headerMediaUrl).trim() : null,
    headerMediaType: input?.headerMediaType ? String(input.headerMediaType).trim().toUpperCase() : null,
    textBody: String(
      input?.textBody ||
        'Hi {{first_name}}, we noticed you have been inactive for {{days_inactive}} days. Jump back in: {{cta_url}}'
    ).trim(),
    cooldownDays: Math.max(1, Math.min(365, Math.floor(Number(input?.cooldownDays ?? 30) || 30))),
  };
}

async function ensureProductId(): Promise<string | null> {
  const { data } = await supabase.from('products').select('id').eq('code', 'getaipilot').maybeSingle();
  if (data?.id) return data.id;
  const { data: fallback } = await supabase.from('products').select('id').limit(1).maybeSingle();
  return fallback?.id || null;
}

export async function restoreDefaultWhatsappFollowupRules() {
  return saveWhatsappFollowupConfig({
    rules: DEFAULT_WHATSAPP_FOLLOWUP_RULES.map((r) => ({ ...r, bodyParams: [...r.bodyParams] })),
  });
}

export async function getWhatsappFollowupConfig(): Promise<WhatsappFollowupAutomationConfig> {
  const { data, error } = await supabase
    .from('email_templates')
    .select('id, project_json, updated_at')
    .eq('key', WHATSAPP_FOLLOWUP_CONFIG_RECORD_KEY)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) {
    console.warn('[WhatsappFollowup] Failed to load config record:', error.message);
    return defaultConfig();
  }

  if (!data?.id) {
    const initial = defaultConfig();
    await saveWhatsappFollowupConfig(initial);
    return initial;
  }

  const stored = data.project_json as Partial<WhatsappFollowupAutomationConfig> | null;
  if (!stored || !Array.isArray(stored.rules)) {
    const initial = defaultConfig();
    await saveWhatsappFollowupConfig(initial);
    return initial;
  }

  const envConn = resolveGapWhatsappConnection();
  const rawGapUrl = String(stored.gapApiUrl || envConn.apiUrl).trim();
  const normalizedGapUrl =
    rawGapUrl === 'https://wb-api.getaipilot.in' ? 'https://whatsapp.getaipilot.in' : rawGapUrl;
  const legacyMaxById: Record<string, number> = {
    wa_rule_3d_inactive_checkin: 6,
    wa_rule_7d_business_overview: 10,
    wa_rule_11d_whatsapp_automation: 14,
    wa_rule_15d_voicepilot: 19,
    wa_rule_20d_socialpilot: 24,
  };
  let migrated = normalizedGapUrl !== rawGapUrl;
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
    void saveWhatsappFollowupConfig({ gapApiUrl: normalizedGapUrl, rules }).catch(() => undefined);
  }

  return {
    autoRunEnabled: Boolean(stored.autoRunEnabled),
    dailySendLimitPerRule: Math.max(1, Math.min(500, Number(stored.dailySendLimitPerRule || 50))),
    gapApiUrl: normalizedGapUrl,
    gapApiKey: String(stored.gapApiKey || envConn.apiKey).trim(),
    waAccountId: stored.waAccountId || envConn.waAccountId || null,
    lastAutoRunAt: stored.lastAutoRunAt || null,
    updatedAt: stored.updatedAt || data.updated_at || nowIso(),
    rules,
    lastSentByRulePhone:
      stored.lastSentByRulePhone && typeof stored.lastSentByRulePhone === 'object'
        ? stored.lastSentByRulePhone
        : {},
    recentLogs: Array.isArray(stored.recentLogs) ? stored.recentLogs.slice(0, 1000) : [],
  };
}

export function toPublicWhatsappConfig(cfg: WhatsappFollowupAutomationConfig) {
  return {
    autoRunEnabled: cfg.autoRunEnabled,
    dailySendLimitPerRule: cfg.dailySendLimitPerRule,
    gapApiUrl: cfg.gapApiUrl,
    gapApiKeyMasked: maskApiKey(cfg.gapApiKey),
    hasApiKey: Boolean(cfg.gapApiKey),
    waAccountId: cfg.waAccountId,
    lastAutoRunAt: cfg.lastAutoRunAt,
    updatedAt: cfg.updatedAt,
    rules: cfg.rules,
    recentLogs: cfg.recentLogs,
  };
}

export async function saveWhatsappFollowupConfig(
  patch: Partial<WhatsappFollowupAutomationConfig>
): Promise<WhatsappFollowupAutomationConfig> {
  const { data: existingTemplate } = await supabase
    .from('email_templates')
    .select('id, project_json')
    .eq('key', WHATSAPP_FOLLOWUP_CONFIG_RECORD_KEY)
    .maybeSingle();

  const raw = (existingTemplate?.project_json || {}) as Partial<WhatsappFollowupAutomationConfig>;
  const envConn = resolveGapWhatsappConnection();
  const current: WhatsappFollowupAutomationConfig = existingTemplate?.id
    ? {
        autoRunEnabled: Boolean(raw.autoRunEnabled),
        dailySendLimitPerRule: Math.max(1, Math.min(500, Number(raw.dailySendLimitPerRule || 50))),
        gapApiUrl: String(raw.gapApiUrl || envConn.apiUrl).trim(),
        gapApiKey: String(raw.gapApiKey || envConn.apiKey).trim(),
        waAccountId: raw.waAccountId || envConn.waAccountId || null,
        lastAutoRunAt: raw.lastAutoRunAt || null,
        updatedAt: raw.updatedAt || nowIso(),
        rules: Array.isArray(raw.rules)
          ? raw.rules.map((r, i) => sanitizeRule(r, i))
          : DEFAULT_WHATSAPP_FOLLOWUP_RULES.map((r) => ({ ...r, bodyParams: [...r.bodyParams] })),
        lastSentByRulePhone:
          raw.lastSentByRulePhone && typeof raw.lastSentByRulePhone === 'object' ? raw.lastSentByRulePhone : {},
        recentLogs: Array.isArray(raw.recentLogs) ? raw.recentLogs.slice(0, 1000) : [],
      }
    : defaultConfig();

  let nextApiKey = current.gapApiKey;
  if (patch.gapApiKey !== undefined) {
    const trimmed = String(patch.gapApiKey || '').trim();
    if (!trimmed) {
      nextApiKey = '';
    } else if (!isMaskedApiKey(trimmed)) {
      nextApiKey = trimmed;
    }
  }

  const next: WhatsappFollowupAutomationConfig = {
    autoRunEnabled: patch.autoRunEnabled !== undefined ? Boolean(patch.autoRunEnabled) : current.autoRunEnabled,
    dailySendLimitPerRule:
      patch.dailySendLimitPerRule !== undefined
        ? Math.max(1, Math.min(500, Math.floor(Number(patch.dailySendLimitPerRule) || 50)))
        : current.dailySendLimitPerRule,
    gapApiUrl:
      patch.gapApiUrl !== undefined
        ? String(patch.gapApiUrl || envConn.apiUrl).trim().replace(/\/+$/, '')
        : current.gapApiUrl,
    gapApiKey: nextApiKey,
    waAccountId:
      patch.waAccountId !== undefined
        ? String(patch.waAccountId || '').trim() || null
        : current.waAccountId,
    lastAutoRunAt: patch.lastAutoRunAt !== undefined ? patch.lastAutoRunAt : current.lastAutoRunAt,
    updatedAt: nowIso(),
    rules: Array.isArray(patch.rules) ? patch.rules.map((r, i) => sanitizeRule(r, i)) : current.rules,
    lastSentByRulePhone:
      patch.lastSentByRulePhone !== undefined ? patch.lastSentByRulePhone : current.lastSentByRulePhone,
    recentLogs: patch.recentLogs !== undefined ? patch.recentLogs.slice(0, 1000) : current.recentLogs,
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
        key: WHATSAPP_FOLLOWUP_CONFIG_RECORD_KEY,
        name: 'System WhatsApp Followup Automation Config',
        category: 'transactional',
        industry: 'System',
        subject: 'WhatsApp Follow-up Automation Configuration',
        preheader: 'System configuration record',
        status: 'published',
        visibility: 'shared',
        editor_type: 'grapesjs-mjml',
        project_json: next,
        mjml_content: '<mjml><mj-body></mj-body></mjml>',
        compiled_html: '<!-- system-whatsapp-followup-config -->',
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

export async function fetchAllSyncedWhatsappLeads(): Promise<InactiveWhatsappLeadRow[]> {
  const rows: any[] = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('crm_leads')
      .select('id, email, phone, full_name, subscription_status, last_product_activity_at, registered_at, created_at, source_snapshot')
      .order('last_product_activity_at', { ascending: true, nullsFirst: true })
      .range(from, from + pageSize - 1);

    if (error) throw error;
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }

  const now = Date.now();
  const seenPhones = new Set<string>();
  const normalized: InactiveWhatsappLeadRow[] = [];

  for (const row of rows) {
    const snap = (row.source_snapshot || {}) as Record<string, any>;
    const rawPhone = String(
      row.phone || snap.phone || snap.mobile_number || snap.whatsapp || ''
    ).trim();
    const phone = normalizeWhatsappPhone(rawPhone);
    if (!phone || seenPhones.has(phone)) continue;
    seenPhones.add(phone);

    const email = row.email ? String(row.email).trim().toLowerCase() : null;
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
      phone,
      rawPhone: rawPhone || `+${phone}`,
      email,
      fullName: String(row.full_name || '').trim() || (email ? email.split('@')[0] : `+${phone}`),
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

export function doesWhatsappLeadMatchRule(lead: InactiveWhatsappLeadRow, rule: WhatsappFollowupRule): boolean {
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

export function matchWhatsappRuleLeads(
  leads: InactiveWhatsappLeadRow[],
  rule: WhatsappFollowupRule,
  lastSentByRulePhone: Record<string, string>
): MatchedWhatsappRuleUser[] {
  return leads
    .filter((lead) => doesWhatsappLeadMatchRule(lead, rule))
    .map((lead) => {
      const lastSentAt = lastSentByRulePhone[dedupKey(rule.id, lead.phone)] || null;
      return {
        ...lead,
        lastSentAt,
        alreadySentWithinCooldown: isWithinCooldown(lastSentAt, rule.cooldownDays),
      };
    })
    .sort((a, b) => b.daysInactive - a.daysInactive);
}

function resolveFollowupCtaUrl(rule: WhatsappFollowupRule): string {
  const ref = `${rule.id} ${rule.templateName}`.toLowerCase();
  if (ref.includes('annual')) return 'https://app.getaipilot.in/billing?plan=annual';
  if (ref.includes('payment_failed') || ref.includes('trial')) return 'https://app.getaipilot.in/billing';
  if (ref.includes('expired') || ref.includes('renewal')) return 'https://app.getaipilot.in/billing?promo=RENEW10';
  if (ref.includes('refer')) return 'https://app.getaipilot.in/referral';
  if (ref.includes('whatsapp')) return 'https://wb.getaipilot.in/login';
  if (ref.includes('voicepilot')) return 'https://voice.getaipilot.in/login';
  if (ref.includes('socialpilot')) return 'https://social.getaipilot.in/login';
  return 'https://app.getaipilot.in/dashboard';
}

function interpolateWhatsappExpression(
  expr: string,
  lead: InactiveWhatsappLeadRow,
  rule: WhatsappFollowupRule
): string {
  const firstName = lead.fullName.split(/\s+/)[0] || lead.fullName || 'there';
  const ctaUrl = resolveFollowupCtaUrl(rule);
  const vars: Record<string, string> = {
    name: lead.fullName || firstName,
    first_name: firstName,
    recipientName: lead.fullName || firstName,
    days_inactive: String(lead.daysInactive),
    days_expired: lead.daysExpired !== null ? String(lead.daysExpired) : '0',
    email: lead.email || '',
    phone: lead.phone,
    cta_url: ctaUrl,
    login_url: ctaUrl,
    action_url: ctaUrl,
    dashboard_url: 'https://app.getaipilot.in/dashboard',
    referral_url: 'https://app.getaipilot.in/referral',
  };

  return String(expr || '').replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, key) => {
    return vars[key] !== undefined ? vars[key] : '';
  });
}

function getConnectionFromConfig(cfg: WhatsappFollowupAutomationConfig): GapWhatsappConnectionConfig {
  return resolveGapWhatsappConnection({
    apiUrl: cfg.gapApiUrl,
    apiKey: cfg.gapApiKey,
    waAccountId: cfg.waAccountId,
  });
}

export async function getWhatsappFollowupOverview(syncFirst = false) {
  if (syncFirst) {
    await syncGetAiPilotLeads(true);
  }

  const [config, leads] = await Promise.all([
    getWhatsappFollowupConfig(),
    fetchAllSyncedWhatsappLeads(),
  ]);

  const conn = getConnectionFromConfig(config);
  let accounts: GapWhatsappAccount[] = [];
  let templates: GapWhatsappTemplate[] = [];
  let connectionError: string | null = null;

  if (conn.apiKey) {
    try {
      const [acctList, tplList] = await Promise.all([
        listGapWhatsappAccounts(conn),
        listGapWhatsappTemplates(conn),
      ]);
      accounts = acctList;
      templates = tplList;
    } catch (err: any) {
      connectionError = err?.message || 'Failed to reach GAP WhatsApp API.';
    }
  }

  const syncedConfig = conn.apiKey && !connectionError
    ? await syncRecentWhatsappLogStatuses(config, conn)
    : config;

  const summaries: WhatsappRuleEvaluationSummary[] = syncedConfig.rules.map((rule) => {
    const matches = matchWhatsappRuleLeads(leads, rule, syncedConfig.lastSentByRulePhone);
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
  const sentTodayCount = syncedConfig.recentLogs.filter((log) => {
    if (!isActuallySentStatus(log.status)) return false;
    return Date.now() - new Date(log.sentAt).getTime() < DAY_MS;
  }).length;

  return {
    config: toPublicWhatsappConfig(syncedConfig),
    stats: {
      totalUsers: leads.length,
      inactive3PlusCount,
      expiredCount,
      enabledRulesCount: syncedConfig.rules.filter((r) => r.enabled).length,
      sentTodayCount,
      totalLoggedSends: syncedConfig.recentLogs.filter((l) => isActuallySentStatus(l.status)).length,
    },
    summaries,
    accounts,
    templates,
    connectionError,
  };
}

export async function testWhatsappConnectionWithOverrides(override?: {
  gapApiUrl?: string;
  gapApiKey?: string;
  waAccountId?: string | null;
}) {
  const current = await getWhatsappFollowupConfig();
  const rawKey = String(override?.gapApiKey ?? '').trim();
  const effectiveKey = rawKey && !isMaskedApiKey(rawKey) ? rawKey : current.gapApiKey;
  const conn = resolveGapWhatsappConnection({
    apiUrl: override?.gapApiUrl || current.gapApiUrl,
    apiKey: effectiveKey,
    waAccountId: override?.waAccountId !== undefined ? override.waAccountId : current.waAccountId,
  });

  return testGapWhatsappConnection(conn);
}

export async function getWhatsappRuleMatches(ruleId: string, overrideRule?: Partial<WhatsappFollowupRule>) {
  const [config, leads] = await Promise.all([getWhatsappFollowupConfig(), fetchAllSyncedWhatsappLeads()]);
  const storedRule = config.rules.find((r) => r.id === ruleId);
  if (!storedRule && !overrideRule) {
    throw new Error(`WhatsApp follow-up rule "${ruleId}" not found.`);
  }
  const effectiveRule = sanitizeRule({ ...(storedRule || {}), ...(overrideRule || {}), id: ruleId }, 0);
  const matches = matchWhatsappRuleLeads(leads, effectiveRule, config.lastSentByRulePhone);
  return {
    rule: effectiveRule,
    totalMatched: matches.length,
    eligibleCount: matches.filter((m) => !m.alreadySentWithinCooldown).length,
    matches,
  };
}

async function syncRecentWhatsappLogStatuses(
  config: WhatsappFollowupAutomationConfig,
  conn: GapWhatsappConnectionConfig
): Promise<WhatsappFollowupAutomationConfig> {
  const sevenDaysAgo = Date.now() - 7 * DAY_MS;
  const targets = config.recentLogs
    .map((log, index) => ({ log, index }))
    .filter(({ log }) => {
      if (!log.messageId) return false;
      if (log.status === 'failed' || log.status === 'delivered' || log.status === 'read' || log.status === 'skipped') {
        return false;
      }
      const sentMs = new Date(log.sentAt).getTime();
      return !Number.isFinite(sentMs) || sentMs >= sevenDaysAgo;
    })
    .slice(0, 20);

  if (targets.length === 0) return config;

  const updates = await Promise.all(
    targets.map(async ({ log, index }) => {
      const latest = await getGapWhatsappMessageStatus(conn, log.messageId!);
      return { index, log, latest };
    })
  );

  let changed = false;
  const nextLogs = [...config.recentLogs];
  const nextDedup = { ...config.lastSentByRulePhone };

  for (const { index, log, latest } of updates) {
    if (!latest) continue;
    const nextStatus = resolveLogStatus(latest);
    const nextWaId = latest.waMessageId ?? log.waMessageId ?? null;
    const nextError = latest.error ?? (nextStatus === 'failed' ? log.error || 'WhatsApp message failed to deliver.' : null);

    if (nextStatus !== log.status || nextWaId !== (log.waMessageId ?? null) || nextError !== (log.error ?? null)) {
      changed = true;
      nextLogs[index] = {
        ...log,
        status: nextStatus,
        waMessageId: nextWaId,
        error: nextError,
      };

      const key = dedupKey(log.ruleId, log.phone);
      if (!isActuallySentStatus(nextStatus) && nextDedup[key] === log.sentAt) {
        const latestSentForPair = nextLogs.find(
          (l) => l.ruleId === log.ruleId && l.phone === log.phone && isActuallySentStatus(l.status)
        );
        if (latestSentForPair) {
          nextDedup[key] = latestSentForPair.sentAt;
        } else {
          delete nextDedup[key];
        }
      }
    }
  }

  if (!changed) return config;

  return saveWhatsappFollowupConfig({
    recentLogs: nextLogs,
    lastSentByRulePhone: nextDedup,
  });
}

async function dispatchWhatsappFollowupToLead(
  lead: InactiveWhatsappLeadRow,
  rule: WhatsappFollowupRule,
  conn: GapWhatsappConnectionConfig
): Promise<WhatsappFollowupSendLog> {
  const sentAt = nowIso();
  const baseLog = {
    id: `walog_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    ruleId: rule.id,
    ruleName: rule.name,
    messageMode: rule.messageMode,
    templateName: rule.messageMode === 'template' ? rule.templateName : 'custom_text',
    phone: lead.phone,
    email: lead.email,
    recipientName: lead.fullName,
    daysInactive: lead.daysInactive,
    sentAt,
  };

  if (rule.messageMode === 'template') {
    const bodyParameters = rule.bodyParams.map((expr) => interpolateWhatsappExpression(expr, lead, rule));
    const buttonParam = rule.buttonUrlParam
      ? interpolateWhatsappExpression(rule.buttonUrlParam, lead, rule).trim()
      : '';
    const result = await sendGapWhatsappTemplateMessage(conn, {
      to: lead.phone,
      templateName: rule.templateName,
      language: rule.templateLanguage || 'en_US',
      bodyParameters,
      ...(buttonParam ? { buttonUrlParams: [{ index: 0, text: buttonParam }] } : {}),
      headerMediaUrl: rule.headerMediaUrl || null,
      headerMediaType: rule.headerMediaType || null,
    });
    return {
      ...baseLog,
      status: resolveLogStatus(result),
      messageId: result.messageId || null,
      waMessageId: result.waMessageId || null,
      error: result.error || null,
    };
  }

  const text = interpolateWhatsappExpression(rule.textBody, lead, rule).trim();
  if (!text) {
    return {
      ...baseLog,
      status: 'failed',
      error: 'Message text body is empty.',
    };
  }

  const result = await sendGapWhatsappTextMessage(conn, {
    to: lead.phone,
    text,
    contactName: lead.fullName,
    metadata: {
      source: 'supermailbox_whatsapp_followup',
      ruleId: rule.id,
      daysInactive: lead.daysInactive,
    },
  });

  return {
    ...baseLog,
    status: resolveLogStatus(result),
    messageId: result.messageId || null,
    waMessageId: result.waMessageId || null,
    error: result.error || null,
  };
}

export async function executeWhatsappFollowupRule(
  ruleId: string,
  options: {
    phones?: string[];
    limit?: number;
    dryRun?: boolean;
    force?: boolean;
  } = {}
) {
  const [config, leads] = await Promise.all([getWhatsappFollowupConfig(), fetchAllSyncedWhatsappLeads()]);
  const rule = config.rules.find((r) => r.id === ruleId);
  if (!rule) {
    throw new Error(`WhatsApp follow-up rule "${ruleId}" not found.`);
  }

  const phoneFilter = options.phones?.length
    ? new Set(options.phones.map((p) => normalizeWhatsappPhone(p) || p.trim()).filter(Boolean))
    : null;

  const matched = matchWhatsappRuleLeads(leads, rule, config.lastSentByRulePhone);
  const candidates = matched.filter((m) => {
    if (phoneFilter && !phoneFilter.has(m.phone)) return false;
    if (!options.force && m.alreadySentWithinCooldown) return false;
    return true;
  });

  const cap = Math.max(1, Math.min(500, options.limit || config.dailySendLimitPerRule || 50));
  const batch = candidates.slice(0, cap);

  if (options.dryRun) {
    return {
      ruleId: rule.id,
      ruleName: rule.name,
      messageMode: rule.messageMode,
      templateName: rule.templateName,
      dryRun: true,
      matchedTotal: matched.length,
      eligibleTotal: candidates.length,
      wouldSendCount: batch.length,
      sampleRecipients: batch.slice(0, 25).map((u) => ({
        phone: u.phone,
        email: u.email,
        fullName: u.fullName,
        daysInactive: u.daysInactive,
        subscriptionStatus: u.subscriptionStatus,
      })),
    };
  }

  const conn = getConnectionFromConfig(config);
  if (!conn.apiKey) {
    throw new Error('GAP WhatsApp API key is not configured. Open GAP WhatsApp Settings to connect your API key.');
  }

  const nextDedup = { ...config.lastSentByRulePhone };
  const logs: WhatsappFollowupSendLog[] = [];
  let sentCount = 0;
  let failedCount = 0;

  for (const lead of batch) {
    const log = await dispatchWhatsappFollowupToLead(lead, rule, conn);
    logs.push(log);
    if (isActuallySentStatus(log.status)) {
      sentCount += 1;
      nextDedup[dedupKey(rule.id, lead.phone)] = log.sentAt;
    } else if (log.status === 'failed') {
      failedCount += 1;
    }
  }

  if (logs.length > 0) {
    await saveWhatsappFollowupConfig({
      lastSentByRulePhone: nextDedup,
      recentLogs: [...logs, ...config.recentLogs].slice(0, 1000),
    });
  }

  return {
    ruleId: rule.id,
    ruleName: rule.name,
    messageMode: rule.messageMode,
    templateName: rule.templateName,
    dryRun: false,
    attempted: batch.length,
    sentCount,
    failedCount,
    logs,
  };
}

export async function runAllEnabledWhatsappFollowupRules(options: { limitPerRule?: number; dryRun?: boolean } = {}) {
  const config = await getWhatsappFollowupConfig();
  const enabledRules = config.rules.filter((r) => r.enabled);
  const results = [];

  for (const rule of enabledRules) {
    const res = await executeWhatsappFollowupRule(rule.id, {
      limit: options.limitPerRule || config.dailySendLimitPerRule,
      dryRun: Boolean(options.dryRun),
    });
    results.push(res);
  }

  if (!options.dryRun) {
    await saveWhatsappFollowupConfig({ lastAutoRunAt: nowIso() });
  }

  return {
    executedRules: results.length,
    totalSent: results.reduce((sum, r: any) => sum + (r.sentCount || 0), 0),
    totalFailed: results.reduce((sum, r: any) => sum + (r.failedCount || 0), 0),
    results,
  };
}

export async function sendSingleWhatsappFollowup(input: {
  ruleId?: string;
  phone: string;
  ruleOverride?: Partial<WhatsappFollowupRule>;
}) {
  const normalizedPhone = normalizeWhatsappPhone(input.phone);
  if (!normalizedPhone) {
    throw new Error('A valid recipient WhatsApp phone number (8-15 digits) is required.');
  }

  const [config, leads] = await Promise.all([getWhatsappFollowupConfig(), fetchAllSyncedWhatsappLeads()]);
  const conn = getConnectionFromConfig(config);
  if (!conn.apiKey) {
    throw new Error('GAP WhatsApp API key is not configured. Open GAP WhatsApp Settings to connect your API key.');
  }

  const existingRule = input.ruleId ? config.rules.find((r) => r.id === input.ruleId) : undefined;
  const effectiveRule = sanitizeRule(
    {
      ...(existingRule || DEFAULT_WHATSAPP_FOLLOWUP_RULES[0]),
      ...(input.ruleOverride || {}),
      id: existingRule?.id || input.ruleId || 'manual_single',
    },
    0
  );

  const leadFromCrm = leads.find((l) => l.phone === normalizedPhone);
  const lead: InactiveWhatsappLeadRow = leadFromCrm || {
    id: 'manual',
    phone: normalizedPhone,
    rawPhone: input.phone,
    email: null,
    fullName: `+${normalizedPhone}`,
    subscriptionStatus: 'free',
    subStatusDetail: null,
    lastActiveAt: nowIso(),
    registeredAt: null,
    expiresAt: null,
    daysInactive: 0,
    daysExpired: null,
  };

  const log = await dispatchWhatsappFollowupToLead(lead, effectiveRule, conn);
  const nextDedup = { ...config.lastSentByRulePhone };
  if (isActuallySentStatus(log.status) && existingRule) {
    nextDedup[dedupKey(existingRule.id, lead.phone)] = log.sentAt;
  }

  await saveWhatsappFollowupConfig({
    lastSentByRulePhone: nextDedup,
    recentLogs: [log, ...config.recentLogs].slice(0, 1000),
  });

  return log;
}

let waSchedulerTimer: NodeJS.Timeout | null = null;
let waSchedulerRunning = false;

export function initWhatsappFollowupScheduler() {
  if (waSchedulerTimer) return;

  waSchedulerTimer = setInterval(async () => {
    if (waSchedulerRunning) return;
    waSchedulerRunning = true;
    try {
      const config = await getWhatsappFollowupConfig();
      if (!config.autoRunEnabled) return;
      if (!config.gapApiKey) return;
      const lastRunMs = config.lastAutoRunAt ? new Date(config.lastAutoRunAt).getTime() : 0;
      if (lastRunMs && Date.now() - lastRunMs < 12 * 60 * 60 * 1000) return;

      const summary = await runAllEnabledWhatsappFollowupRules({
        limitPerRule: config.dailySendLimitPerRule,
      });
      console.log(
        `[WhatsappFollowupScheduler] Auto-run finished: ${summary.executedRules} rules checked, ${summary.totalSent} WhatsApp messages sent.`
      );
    } catch (err: any) {
      console.warn('[WhatsappFollowupScheduler] Auto-run failed:', err?.message || err);
    } finally {
      waSchedulerRunning = false;
    }
  }, AUTO_RUN_INTERVAL_MS);

  console.log('⏱️  WhatsApp Follow-up Automation scheduler initialized (checks hourly when enabled).');
}
