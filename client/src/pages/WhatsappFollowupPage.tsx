import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  Globe,
  History,
  KeyRound,
  LogOut,
  MessageCircle,
  Play,
  Plus,
  RefreshCw,
  Save,
  Send,
  Server,
  Sparkles,
  Trash2,
  Users,
  Search,
  X,
} from 'lucide-react';
import { getApiBase } from '../services/api';
import './followup.css';

type FollowupAudience = 'all' | 'free_or_trial' | 'expired_plan' | 'paid_active';
type WhatsappMessageMode = 'template' | 'text';

interface WhatsappFollowupRule {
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
  textBody: string;
  cooldownDays: number;
}

interface WhatsappFollowupSendLog {
  id: string;
  ruleId: string;
  ruleName: string;
  messageMode: WhatsappMessageMode;
  templateName: string;
  phone: string;
  email: string | null;
  recipientName: string;
  daysInactive: number;
  status: 'sent' | 'delivered' | 'read' | 'queued' | 'pending' | 'failed' | 'skipped';
  messageId?: string | null;
  waMessageId?: string | null;
  error?: string | null;
  sentAt: string;
}

interface RuleSummary {
  ruleId: string;
  matchedCount: number;
  eligibleCount: number;
  alreadySentCount: number;
}

interface GapWhatsappAccount {
  id: string;
  name: string | null;
  display_phone_number: string | null;
  phone_number_id: string | null;
  connection_type: string | null;
  status: string | null;
  send_ready: boolean;
}

interface GapWhatsappTemplate {
  id: string;
  name: string;
  language: string;
  category: string | null;
  status: string;
  components: any[] | null;
}

interface MatchedWhatsappUser {
  id: string;
  phone: string;
  rawPhone: string;
  email: string | null;
  fullName: string;
  subscriptionStatus: string;
  lastActiveAt: string;
  expiresAt: string | null;
  daysInactive: number;
  daysExpired: number | null;
  alreadySentWithinCooldown: boolean;
  lastSentAt: string | null;
}

interface WhatsappFollowupOverviewResponse {
  success: boolean;
  config: {
    autoRunEnabled: boolean;
    dailySendLimitPerRule: number;
    gapApiUrl: string;
    gapApiKeyMasked: string;
    hasApiKey: boolean;
    waAccountId: string | null;
    lastAutoRunAt: string | null;
    updatedAt: string;
    rules: WhatsappFollowupRule[];
    recentLogs: WhatsappFollowupSendLog[];
  };
  stats: {
    totalUsers: number;
    inactive3PlusCount: number;
    expiredCount: number;
    enabledRulesCount: number;
    sentTodayCount: number;
    totalLoggedSends: number;
  };
  summaries: RuleSummary[];
  accounts: GapWhatsappAccount[];
  templates: GapWhatsappTemplate[];
  connectionError: string | null;
}

interface WhatsappFollowupPageProps {
  onNavigate: (path: string) => void;
  onLogout: () => void;
}

const AUDIENCE_LABELS: Record<FollowupAudience, string> = {
  all: 'All Users (Inactivity)',
  free_or_trial: 'Free / Trial Users Only',
  expired_plan: 'Expired Plan (Days Since Expiry)',
  paid_active: 'Paid Active Users',
};

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('adminToken');
  const headers = new Headers(init.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const base = getApiBase();
  const res = await fetch(`${base}${path}`, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    if (res.status === 404 && base.includes('gapmail.getaipilot.in')) {
      throw new Error(
        'Production API (gapmail.getaipilot.in) does not have WhatsApp Follow-up routes deployed yet. Switch API target to Local Server (localhost:5050).'
      );
    }
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

interface ParsedTemplateParts {
  headerText: string | null;
  headerMediaType: string | null;
  bodyText: string;
  footerText: string | null;
  buttons: Array<{ type: string; text: string; url?: string }>;
  placeholderCount: number;
}

function extractMetaTemplateParts(tpl?: GapWhatsappTemplate | null): ParsedTemplateParts {
  const components = Array.isArray(tpl?.components) ? tpl!.components : [];
  let headerText: string | null = null;
  let headerMediaType: string | null = null;
  let bodyText = '';
  let footerText: string | null = null;
  const buttons: Array<{ type: string; text: string; url?: string }> = [];

  for (const c of components) {
    const type = String(c?.type || '').toUpperCase();
    if (type === 'HEADER') {
      const fmt = String(c?.format || 'TEXT').toUpperCase();
      if (fmt === 'TEXT') {
        headerText = String(c?.text || '').trim() || null;
      } else {
        headerMediaType = fmt;
      }
    } else if (type === 'BODY') {
      bodyText = String(c?.text || '');
    } else if (type === 'FOOTER') {
      footerText = String(c?.text || '').trim() || null;
    } else if (type === 'BUTTONS' && Array.isArray(c?.buttons)) {
      for (const b of c.buttons) {
        buttons.push({
          type: String(b?.type || 'QUICK_REPLY').toUpperCase(),
          text: String(b?.text || 'Button'),
          url: b?.url ? String(b.url) : undefined,
        });
      }
    }
  }

  const numericMatches = bodyText.match(/\{\{\d+\}\}/g) || [];
  const maxIdx = numericMatches.reduce((max, m) => Math.max(max, Number(m.replace(/\D+/g, '')) || 0), 0);
  const allMatches = bodyText.match(/\{\{[^}]+\}\}/g) || [];
  const placeholderCount = Math.max(maxIdx, new Set(allMatches).size);

  return { headerText, headerMediaType, bodyText, footerText, buttons, placeholderCount };
}

function renderWhatsappPreviewParts(
  rule: WhatsappFollowupRule,
  templates: GapWhatsappTemplate[]
): {
  headerText: string | null;
  headerMediaType: string | null;
  bodyText: string;
  footerText: string | null;
  buttons: Array<{ type: string; text: string; url?: string }>;
} {
  const sampleVars: Record<string, string> = {
    name: 'Rahul Sharma',
    first_name: 'Rahul',
    recipientName: 'Rahul Sharma',
    days_inactive: String(rule.minInactiveDays || 5),
    days_expired: '3',
    email: 'rahul@example.com',
    phone: '919876543210',
    cta_url: 'https://app.getaipilot.in/dashboard',
    login_url: 'https://app.getaipilot.in/dashboard',
    action_url: 'https://app.getaipilot.in/dashboard',
    dashboard_url: 'https://app.getaipilot.in/dashboard',
    referral_url: 'https://app.getaipilot.in/referral',
  };

  const replaceVars = (str: string) =>
    str.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, k) => sampleVars[k] ?? `{{${k}}}`);

  if (rule.messageMode === 'text') {
    return {
      headerText: null,
      headerMediaType: null,
      bodyText: replaceVars(rule.textBody || ''),
      footerText: null,
      buttons: [],
    };
  }

  const tpl = templates.find((t) => t.name === rule.templateName);
  const parts = extractMetaTemplateParts(tpl);
  let bodyText = parts.bodyText || `Template: ${rule.templateName} (${rule.templateLanguage})`;

  rule.bodyParams.forEach((expr, idx) => {
    const val = replaceVars(expr);
    bodyText = bodyText.replace(new RegExp(`\\{\\{${idx + 1}\\}\\}`, 'g'), val);
  });

  return {
    headerText: parts.headerText ? replaceVars(parts.headerText) : null,
    headerMediaType: parts.headerMediaType,
    bodyText,
    footerText: parts.footerText,
    buttons: parts.buttons,
  };
}

export const WhatsappFollowupPage: React.FC<WhatsappFollowupPageProps> = ({
  onNavigate,
  onLogout,
}) => {
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [runningRuleId, setRunningRuleId] = useState<string | null>(null);
  const [runningAll, setRunningAll] = useState(false);
  const [sendingPhoneKey, setSendingPhoneKey] = useState<string | null>(null);

  const [rules, setRules] = useState<WhatsappFollowupRule[]>([]);
  const [autoRunEnabled, setAutoRunEnabled] = useState(false);
  const [dailySendLimitPerRule, setDailySendLimitPerRule] = useState(50);
  const [lastAutoRunAt, setLastAutoRunAt] = useState<string | null>(null);
  const [recentLogs, setRecentLogs] = useState<WhatsappFollowupSendLog[]>([]);

  // GAP WhatsApp Connection state
  const [showConnectionBox, setShowConnectionBox] = useState(false);
  const [gapApiUrl, setGapApiUrl] = useState('https://whatsapp.getaipilot.in');
  const [gapApiKey, setGapApiKey] = useState('');
  const [hasApiKey, setHasApiKey] = useState(false);
  const [waAccountId, setWaAccountId] = useState<string>('');
  const [accounts, setAccounts] = useState<GapWhatsappAccount[]>([]);
  const [templates, setTemplates] = useState<GapWhatsappTemplate[]>([]);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const [stats, setStats] = useState({
    totalUsers: 0,
    inactive3PlusCount: 0,
    expiredCount: 0,
    enabledRulesCount: 0,
    sentTodayCount: 0,
    totalLoggedSends: 0,
  });
  const [summaries, setSummaries] = useState<RuleSummary[]>([]);
  const [isDirty, setIsDirty] = useState(false);

  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(null);
  const [matchedUsers, setMatchedUsers] = useState<MatchedWhatsappUser[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [inspectorTab, setInspectorTab] = useState<'matches' | 'history'>('matches');

  const [previewRule, setPreviewRule] = useState<WhatsappFollowupRule | null>(null);
  const [previewTemplateObj, setPreviewTemplateObj] = useState<GapWhatsappTemplate | null>(null);
  const [banner, setBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [apiTarget, setApiTarget] = useState<'local' | 'production'>(() => {
    const saved = localStorage.getItem('SUPERMAILBOX_API_TARGET');
    if (saved === 'production') return 'production';
    if (saved === 'local') return 'local';
    return window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
      ? 'local'
      : 'production';
  });

  const switchApiTarget = (next: 'local' | 'production') => {
    localStorage.setItem('SUPERMAILBOX_API_TARGET', next);
    setApiTarget(next);
    window.location.reload();
  };

  const applyOverview = useCallback((data: WhatsappFollowupOverviewResponse, keepSelected = true) => {
    setRules(data.config.rules || []);
    setAutoRunEnabled(Boolean(data.config.autoRunEnabled));
    setDailySendLimitPerRule(data.config.dailySendLimitPerRule || 50);
    setGapApiUrl(data.config.gapApiUrl || 'https://whatsapp.getaipilot.in');
    setGapApiKey(data.config.gapApiKeyMasked || '');
    setHasApiKey(Boolean(data.config.hasApiKey));
    setWaAccountId(data.config.waAccountId || '');
    setLastAutoRunAt(data.config.lastAutoRunAt || null);
    setRecentLogs(data.config.recentLogs || []);
    setStats(data.stats);
    setSummaries(data.summaries || []);
    setAccounts(data.accounts || []);
    setTemplates(data.templates || []);
    setConnectionError(data.connectionError || null);
    setIsDirty(false);
    setSelectedRuleId((prev) => {
      if (keepSelected && prev && data.config.rules.some((r) => r.id === prev)) return prev;
      return null;
    });
  }, []);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<WhatsappFollowupOverviewResponse>('/whatsapp-followup/overview');
      applyOverview(data);
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Failed to load WhatsApp follow-up flows.' });
    } finally {
      setLoading(false);
    }
  }, [applyOverview]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const selectedRule = useMemo(
    () => rules.find((r) => r.id === selectedRuleId) || null,
    [rules, selectedRuleId]
  );

  const loadMatchesForRule = useCallback(async (rule: WhatsappFollowupRule | null) => {
    if (!rule) {
      setMatchedUsers([]);
      return;
    }
    setMatchesLoading(true);
    try {
      const res = await apiRequest<{
        success: boolean;
        matches: MatchedWhatsappUser[];
      }>(`/whatsapp-followup/rules/${encodeURIComponent(rule.id)}/matches`, {
        method: 'POST',
        body: JSON.stringify(rule),
      });
      setMatchedUsers(res.matches || []);
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Failed to load matched WhatsApp users.' });
    } finally {
      setMatchesLoading(false);
    }
  }, []);

  const handleSyncUsers = async () => {
    setSyncing(true);
    setBanner(null);
    try {
      const data = await apiRequest<WhatsappFollowupOverviewResponse>('/whatsapp-followup/sync-users', {
        method: 'POST',
      });
      applyOverview(data);
      if (selectedRule) loadMatchesForRule(selectedRule);
      setBanner({
        kind: 'success',
        text: `Synced ${data.stats.totalUsers} users with valid WhatsApp phone numbers.`,
      });
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Sync failed.' });
    } finally {
      setSyncing(false);
    }
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    setBanner(null);
    try {
      const res = await apiRequest<{
        success: boolean;
        accounts: GapWhatsappAccount[];
        templates: GapWhatsappTemplate[];
      }>('/whatsapp-followup/test-connection', {
        method: 'POST',
        body: JSON.stringify({
          gapApiUrl,
          gapApiKey,
          waAccountId: waAccountId || null,
        }),
      });
      setAccounts(res.accounts || []);
      setTemplates(res.templates || []);
      if (!waAccountId && Array.isArray(res.accounts) && res.accounts.length > 0) {
        const preferred =
          res.accounts.find((a) => a.send_ready && String(a.connection_type || '').toLowerCase().includes('meta')) ||
          res.accounts.find((a) => a.send_ready) ||
          res.accounts[0];
        if (preferred?.id) {
          setWaAccountId(preferred.id);
          setIsDirty(true);
        }
      }
      setConnectionError(null);
      setBanner({
        kind: 'success',
        text: `Connected to GAP WhatsApp! Found ${res.accounts?.length || 0} account(s) and ${res.templates?.length || 0} template(s). Click Save Changes to persist.`,
      });
    } catch (err: any) {
      setConnectionError(err?.message || 'Connection test failed.');
      setBanner({ kind: 'error', text: err?.message || 'GAP WhatsApp connection test failed.' });
    } finally {
      setTestingConn(false);
    }
  };

  const handleSaveRules = async (overrideAutoRun?: boolean) => {
    setSaving(true);
    setBanner(null);
    try {
      const data = await apiRequest<WhatsappFollowupOverviewResponse>('/whatsapp-followup/rules', {
        method: 'PUT',
        body: JSON.stringify({
          autoRunEnabled: overrideAutoRun !== undefined ? overrideAutoRun : autoRunEnabled,
          dailySendLimitPerRule,
          gapApiUrl,
          gapApiKey,
          waAccountId: waAccountId || null,
          rules,
        }),
      });
      applyOverview(data);
      if (selectedRule) {
        const updatedRule = data.config.rules.find((r) => r.id === selectedRule.id) || null;
        loadMatchesForRule(updatedRule);
      }
      setBanner({ kind: 'success', text: 'WhatsApp follow-up rules & connection settings saved.' });
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Failed to save rules.' });
    } finally {
      setSaving(false);
    }
  };

  const handleRunRule = async (rule: WhatsappFollowupRule) => {
    if (isDirty) {
      setBanner({ kind: 'error', text: 'Please click "Save Changes" before running this rule.' });
      return;
    }
    setRunningRuleId(rule.id);
    setBanner(null);
    try {
      const res = await apiRequest<{
        success: boolean;
        attempted: number;
        sentCount: number;
        failedCount: number;
      }>(`/whatsapp-followup/rules/${encodeURIComponent(rule.id)}/run`, {
        method: 'POST',
        body: JSON.stringify({ limit: dailySendLimitPerRule }),
      });
      await loadOverview();
      loadMatchesForRule(rule);
      setBanner({
        kind: res.failedCount > 0 && res.sentCount === 0 ? 'error' : 'success',
        text: `Rule "${rule.name}": ${res.sentCount} WhatsApp message(s) sent, ${res.failedCount} failed.`,
      });
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Failed to run rule.' });
    } finally {
      setRunningRuleId(null);
    }
  };

  const handleRunAllEnabled = async () => {
    if (isDirty) {
      setBanner({ kind: 'error', text: 'Please click "Save Changes" before running all flows.' });
      return;
    }
    setRunningAll(true);
    setBanner(null);
    try {
      const res = await apiRequest<{
        success: boolean;
        executedRules: number;
        totalSent: number;
        totalFailed: number;
      }>('/whatsapp-followup/run-all', {
        method: 'POST',
        body: JSON.stringify({ limitPerRule: dailySendLimitPerRule }),
      });
      await loadOverview();
      if (selectedRule) loadMatchesForRule(selectedRule);
      setBanner({
        kind: 'success',
        text: `Executed ${res.executedRules} active WhatsApp flow(s): ${res.totalSent} sent, ${res.totalFailed} failed.`,
      });
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Failed to run flows.' });
    } finally {
      setRunningAll(false);
    }
  };

  const handleSendOne = async (user: MatchedWhatsappUser) => {
    if (!selectedRule) return;
    setSendingPhoneKey(user.phone);
    setBanner(null);
    try {
      const res = await apiRequest<{
        success: boolean;
        log: WhatsappFollowupSendLog;
      }>('/whatsapp-followup/send-one', {
        method: 'POST',
        body: JSON.stringify({
          ruleId: selectedRule.id,
          phone: user.phone,
          ruleOverride: selectedRule,
        }),
      });
      await loadOverview();
      loadMatchesForRule(selectedRule);
      const isSent = ['sent', 'delivered', 'read'].includes(res.log.status);
      const isPending = res.log.status === 'queued' || res.log.status === 'pending';
      setBanner({
        kind: isSent || isPending ? 'success' : 'error',
        text: isSent
          ? `WhatsApp message ${res.log.status} to +${user.phone} (${user.fullName}).`
          : isPending
            ? `WhatsApp message ${res.log.status} for +${user.phone} (awaiting delivery).`
            : `Failed for +${user.phone}: ${res.log.error || res.log.status}`,
      });
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Failed to send WhatsApp message.' });
    } finally {
      setSendingPhoneKey(null);
    }
  };

  const updateRuleField = <K extends keyof WhatsappFollowupRule>(
    ruleId: string,
    field: K,
    value: WhatsappFollowupRule[K]
  ) => {
    setRules((prev) => prev.map((r) => (r.id === ruleId ? { ...r, [field]: value } : r)));
    setIsDirty(true);
  };

  const handleAddRule = () => {
    const newId = `wa_rule_${Date.now().toString(36)}`;
    const defaultTpl = approvedTemplates[0] || templates[0];
    const defaultParts = defaultTpl ? extractMetaTemplateParts(defaultTpl) : null;
    const defaultVars = ['{{first_name}}', '{{days_inactive}}', '{{cta_url}}'];
    const defaultBodyParams = defaultParts
      ? Array.from({ length: defaultParts.placeholderCount }, (_, idx) => defaultVars[idx] || '{{first_name}}')
      : ['{{first_name}}', '{{days_inactive}}'];
    const newRule: WhatsappFollowupRule = {
      id: newId,
      name: 'New WhatsApp Inactivity Flow',
      description: 'Custom inactivity WhatsApp follow-up rule',
      enabled: true,
      minInactiveDays: 5,
      maxInactiveDays: 10,
      audience: 'all',
      messageMode: approvedTemplates.length > 0 ? 'template' : 'text',
      templateName: defaultTpl?.name || 'getaipilot_inactive_checkin',
      templateLanguage: defaultTpl?.language || 'en_US',
      bodyParams: defaultBodyParams,
      textBody:
        'Hi {{first_name}} 👋 We noticed you have been inactive for {{days_inactive}} days. Jump back into GetAiPilot: {{cta_url}}',
      cooldownDays: 30,
    };
    setRules((prev) => [newRule, ...prev]);
    setSelectedRuleId(newId);
    setIsDirty(true);
    loadMatchesForRule(newRule);
  };

  const handleDeleteRule = (ruleId: string) => {
    setRules((prev) => prev.filter((r) => r.id !== ruleId));
    if (selectedRuleId === ruleId) {
      setSelectedRuleId(null);
      setMatchedUsers([]);
    }
    setIsDirty(true);
  };

  const summaryMap = useMemo(() => {
    const map = new Map<string, RuleSummary>();
    for (const s of summaries) map.set(s.ruleId, s);
    return map;
  }, [summaries]);

  const filteredMatches = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return matchedUsers;
    return matchedUsers.filter(
      (u) =>
        u.phone.includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        u.fullName.toLowerCase().includes(q)
    );
  }, [matchedUsers, userSearch]);

  const approvedTemplates = useMemo(() => {
    const approved = templates.filter((t) => String(t.status || '').toUpperCase() === 'APPROVED');
    return approved.length > 0 ? approved : templates;
  }, [templates]);

  const applyTemplateToRule = (ruleId: string, tpl: GapWhatsappTemplate) => {
    const parts = extractMetaTemplateParts(tpl);
    const defaultVars = ['{{first_name}}', '{{days_inactive}}', '{{cta_url}}'];
    const nextParams = Array.from({ length: parts.placeholderCount }, (_, idx) => defaultVars[idx] || '{{first_name}}');
    setRules((prev) =>
      prev.map((r) =>
        r.id === ruleId
          ? {
              ...r,
              messageMode: 'template',
              templateName: tpl.name,
              templateLanguage: tpl.language || 'en_US',
              bodyParams: nextParams,
            }
          : r
      )
    );
    setIsDirty(true);
  };

  const handleUseTemplatesForAllFlows = () => {
    const fallbackTpl = approvedTemplates[0];
    if (!fallbackTpl) return;
    const defaultVars = ['{{first_name}}', '{{days_inactive}}', '{{cta_url}}'];
    setRules((prev) =>
      prev.map((rule) => {
        const tpl = approvedTemplates.find((t) => t.name === rule.templateName) || fallbackTpl;
        const parts = extractMetaTemplateParts(tpl);
        const nextParams = Array.from(
          { length: parts.placeholderCount },
          (_, idx) => rule.bodyParams[idx] || defaultVars[idx] || '{{first_name}}'
        );
        return {
          ...rule,
          messageMode: 'template',
          templateName: tpl.name,
          templateLanguage: tpl.language || 'en_US',
          bodyParams: nextParams,
        };
      })
    );
    setIsDirty(true);
  };

  return (
    <div className="followup-shell">
      <header className="followup-topbar">
        <div className="followup-brand-group">
          <button
            className="followup-btn-ghost"
            onClick={() => onNavigate('/workspace')}
            title="Switch workspace"
          >
            <ArrowLeft size={16} />
            Workspaces
          </button>
          <div className="followup-brand">
            <div className="followup-wa-dot">
              <MessageCircle size={18} />
            </div>
            <div>
              <strong>WhatsApp Follow-up Automation</strong>
              <span>Send inactivity &amp; win-back WhatsApp messages via GAP WhatsApp</span>
            </div>
          </div>
        </div>

        <div className="followup-top-actions">
          <button
            className={`followup-btn-outline followup-api-pill ${apiTarget === 'local' ? 'is-local' : 'is-prod'}`}
            onClick={() => switchApiTarget(apiTarget === 'local' ? 'production' : 'local')}
            title="Switch between Local Server (localhost:5050) and Production Cloud (gapmail.getaipilot.in)"
          >
            {apiTarget === 'local' ? <Server size={14} /> : <Globe size={14} />}
            <span>{apiTarget === 'local' ? 'API: Local (5050)' : 'API: Production'}</span>
          </button>

          <button
            className={`followup-btn-outline ${!hasApiKey || connectionError ? 'followup-btn-warn' : ''}`}
            onClick={() => setShowConnectionBox((v) => !v)}
            title="Configure GAP WhatsApp API URL, API Key & Account"
          >
            <KeyRound size={15} />
            {hasApiKey && !connectionError ? 'GAP Connected' : 'Connect GAP WhatsApp'}
          </button>

          <button
            className="followup-btn-outline"
            onClick={handleSyncUsers}
            disabled={syncing || loading}
          >
            <RefreshCw size={15} className={syncing ? 'spin' : ''} />
            {syncing ? 'Syncing...' : 'Sync Users'}
          </button>

          <label className="followup-autorun-pill" title="Run enabled WhatsApp flows automatically every 12h">
            <input
              type="checkbox"
              checked={autoRunEnabled}
              onChange={(e) => {
                const nextVal = e.target.checked;
                setAutoRunEnabled(nextVal);
                handleSaveRules(nextVal);
              }}
            />
            <span>Auto-Send Hourly: {autoRunEnabled ? 'ON' : 'OFF'}</span>
          </label>

          <button
            className="followup-btn-primary"
            onClick={handleRunAllEnabled}
            disabled={runningAll || loading || stats.enabledRulesCount === 0}
          >
            <Play size={15} />
            {runningAll ? 'Sending...' : 'Run Enabled Flows'}
          </button>

          <button className="followup-btn-ghost" onClick={onLogout}>
            <LogOut size={15} />
            Log out
          </button>
        </div>
      </header>

      <main className="followup-main">
        {banner && (
          <div className={`followup-banner followup-banner-${banner.kind}`} role="status">
            {banner.kind === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
            <span>{banner.text}</span>
            {banner.kind === 'error' && apiTarget === 'production' && (
              <button
                className="followup-banner-action"
                onClick={() => switchApiTarget('local')}
              >
                Switch to Local Server (5050)
              </button>
            )}
            <button onClick={() => setBanner(null)} aria-label="Dismiss message">
              ×
            </button>
          </div>
        )}

        {(showConnectionBox || !hasApiKey || connectionError) && (
          <section className="wa-connection-panel" aria-label="GAP WhatsApp Connection">
            <div className="wa-connection-head">
              <div>
                <h2>GAP WhatsApp API Connection</h2>
                <p>
                  Log in to GAP WhatsApp with <strong>getaipilott@gmail.com</strong>, create a Public API v1 key, and paste it here. Both templates and outbound messages are scoped strictly to that account&apos;s connected number.
                </p>
              </div>
              {showConnectionBox && hasApiKey && !connectionError && (
                <button className="followup-btn-ghost-sm" onClick={() => setShowConnectionBox(false)}>
                  Hide
                </button>
              )}
            </div>

            {connectionError && (
              <div className="wa-connection-err">
                <AlertCircle size={15} />
                <span>{connectionError}</span>
              </div>
            )}

            <div className="wa-connection-grid">
              <label className="followup-field">
                <span>GAP WhatsApp API URL</span>
                <input
                  type="text"
                  value={gapApiUrl}
                  onChange={(e) => {
                    setGapApiUrl(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="https://whatsapp.getaipilot.in"
                />
              </label>

              <label className="followup-field">
                <span>Public API Key (Bearer)</span>
                <input
                  type="password"
                  value={gapApiKey}
                  onChange={(e) => {
                    setGapApiKey(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="gap_live_..."
                />
              </label>

              <label className="followup-field">
                <span>WhatsApp Account</span>
                <select
                  value={waAccountId}
                  onChange={(e) => {
                    setWaAccountId(e.target.value);
                    setIsDirty(true);
                  }}
                >
                  <option value="">Auto-select default account</option>
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name || acc.display_phone_number || acc.id} ({acc.connection_type || 'wa'} · {acc.status || 'unknown'})
                    </option>
                  ))}
                </select>
              </label>

              <div className="wa-connection-btns">
                <button
                  className="followup-btn-outline"
                  onClick={handleTestConnection}
                  disabled={testingConn}
                >
                  <RefreshCw size={14} className={testingConn ? 'spin' : ''} />
                  {testingConn ? 'Testing...' : 'Test & Load Templates'}
                </button>
                <button
                  className={`followup-btn-primary ${isDirty ? 'is-dirty' : ''}`}
                  onClick={() => handleSaveRules()}
                  disabled={saving}
                >
                  <Save size={14} />
                  {saving ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </div>
          </section>
        )}

        <section className="followup-kpis" aria-label="WhatsApp inactivity metrics">
          <div className="followup-kpi-card">
            <div className="followup-kpi-label"><Users size={15} /> Users with WhatsApp</div>
            <div className="followup-kpi-value">{stats.totalUsers}</div>
            <div className="followup-kpi-sub">Synced CRM leads with valid phone</div>
          </div>
          <div className="followup-kpi-card">
            <div className="followup-kpi-label"><Clock size={15} /> Inactive 3+ Days</div>
            <div className="followup-kpi-value">{stats.inactive3PlusCount}</div>
            <div className="followup-kpi-sub">Eligible for WhatsApp re-engagement</div>
          </div>
          <div className="followup-kpi-card">
            <div className="followup-kpi-label"><AlertCircle size={15} /> Expired Plans</div>
            <div className="followup-kpi-value">{stats.expiredCount}</div>
            <div className="followup-kpi-sub">Targetable with 10% renewal offer</div>
          </div>
          <div className="followup-kpi-card">
            <div className="followup-kpi-label"><MessageCircle size={15} /> Active Flows / Sent</div>
            <div className="followup-kpi-value">
              {stats.enabledRulesCount} <small>flows</small> · {stats.totalLoggedSends} <small>sent</small>
            </div>
            <div className="followup-kpi-sub">
              {lastAutoRunAt
                ? `Last auto-run: ${new Date(lastAutoRunAt).toLocaleString()}`
                : 'Auto-run has not fired yet'}
            </div>
          </div>
        </section>

        {loading ? (
          <div className="followup-loading-card">Loading WhatsApp follow-up flows and synced users...</div>
        ) : (
          <section className="followup-workspace-grid">
            <div className="followup-rules-column">
              <div className="followup-section-head">
                <div>
                  <h2>WhatsApp Inactivity Flows</h2>
                  <p>
                    Configure inactivity day windows and send either approved Meta Templates or custom WhatsApp text messages via GAP WhatsApp.
                  </p>
                </div>
                <div className="followup-section-actions">
                  <label className="followup-limit-box" title="Max WhatsApp messages sent per flow in a single batch run">
                    <span>Batch cap</span>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={dailySendLimitPerRule}
                      onChange={(e) => {
                        setDailySendLimitPerRule(Math.max(1, Number(e.target.value) || 50));
                        setIsDirty(true);
                      }}
                    />
                  </label>
                  {approvedTemplates.length > 0 && rules.some((r) => r.messageMode !== 'template') && (
                    <button
                      className="followup-btn-outline"
                      onClick={handleUseTemplatesForAllFlows}
                      title="Switch all flows to Meta Approved Templates and hide Text Message mode"
                    >
                      <Sparkles size={15} />
                      Use Templates Only
                    </button>
                  )}
                  <button className="followup-btn-outline" onClick={handleAddRule}>
                    <Plus size={15} />
                    Create Flow
                  </button>
                  <button
                    className={`followup-btn-primary ${isDirty ? 'is-dirty' : ''}`}
                    onClick={() => handleSaveRules()}
                    disabled={saving}
                  >
                    <Save size={15} />
                    {saving ? 'Saving...' : isDirty ? 'Save Changes*' : 'Saved'}
                  </button>
                </div>
              </div>

              <div className="followup-rules-list">
                {rules.map((rule) => {
                  const sum = summaryMap.get(rule.id);
                  const isSelected = rule.id === selectedRuleId;
                  return (
                    <article
                      key={rule.id}
                      className={`followup-rule-card ${isSelected ? 'is-selected' : ''} ${
                        !rule.enabled ? 'is-disabled' : ''
                      }`}
                      onClick={(e) => {
                        const tag = (e.target as HTMLElement).tagName;
                        if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'LABEL', 'OPTION'].includes(tag)) return;
                        setSelectedRuleId(rule.id);
                        setInspectorTab('matches');
                        loadMatchesForRule(rule);
                      }}
                    >
                      <div className="followup-rule-top">
                        <label className="followup-rule-toggle">
                          <input
                            type="checkbox"
                            checked={rule.enabled}
                            onChange={(e) => updateRuleField(rule.id, 'enabled', e.target.checked)}
                          />
                          <span>{rule.enabled ? 'Active' : 'Paused'}</span>
                        </label>
                        <input
                          className="followup-rule-name-input"
                          type="text"
                          value={rule.name}
                          onChange={(e) => updateRuleField(rule.id, 'name', e.target.value)}
                          placeholder="Flow name"
                        />
                        <button
                          className="followup-icon-danger"
                          onClick={() => handleDeleteRule(rule.id)}
                          title="Delete flow"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <div className="followup-rule-fields">
                        <label className="followup-field">
                          <span>Target Audience</span>
                          <select
                            value={rule.audience}
                            onChange={(e) =>
                              updateRuleField(rule.id, 'audience', e.target.value as FollowupAudience)
                            }
                          >
                            {Object.entries(AUDIENCE_LABELS).map(([val, label]) => (
                              <option key={val} value={val}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="followup-field">
                          <span>{rule.audience === 'expired_plan' ? 'Expired >= (days)' : 'Inactive >= (days)'}</span>
                          <input
                            type="number"
                            min={0}
                            max={3650}
                            value={rule.minInactiveDays}
                            onChange={(e) =>
                              updateRuleField(
                                rule.id,
                                'minInactiveDays',
                                Math.max(0, Number(e.target.value) || 0)
                              )
                            }
                          />
                        </label>

                        <label className="followup-field">
                          <span>Up To (optional)</span>
                          <input
                            type="number"
                            min={rule.minInactiveDays}
                            max={3650}
                            placeholder="No max"
                            value={rule.maxInactiveDays ?? ''}
                            onChange={(e) =>
                              updateRuleField(
                                rule.id,
                                'maxInactiveDays',
                                e.target.value === ''
                                  ? null
                                  : Math.max(rule.minInactiveDays, Number(e.target.value) || 0)
                              )
                            }
                          />
                        </label>

                        <label className="followup-field">
                          <span>Cooldown (days)</span>
                          <input
                            type="number"
                            min={1}
                            max={365}
                            value={rule.cooldownDays}
                            onChange={(e) =>
                              updateRuleField(
                                rule.id,
                                'cooldownDays',
                                Math.max(1, Number(e.target.value) || 30)
                              )
                            }
                          />
                        </label>
                      </div>

                      <div className="wa-rule-mode-row">
                        <label className="followup-field">
                          <span>Dispatch Mode</span>
                          <select
                            value={rule.messageMode}
                            onChange={(e) =>
                              updateRuleField(rule.id, 'messageMode', e.target.value as WhatsappMessageMode)
                            }
                          >
                            <option value="text">Text Message (QR / 24h Session)</option>
                            <option value="template">Meta Approved Template (Cloud API)</option>
                          </select>
                        </label>

                        {rule.messageMode === 'template' ? (
                          <>
                            <label className="followup-field followup-field-grow">
                              <span>Meta Approved Template ({approvedTemplates.length})</span>
                              {approvedTemplates.length > 0 ? (
                                <select
                                  value={rule.templateName}
                                  onChange={(e) => {
                                    const picked = approvedTemplates.find((t) => t.name === e.target.value);
                                    if (picked) {
                                      applyTemplateToRule(rule.id, picked);
                                    } else {
                                      updateRuleField(rule.id, 'templateName', e.target.value);
                                    }
                                  }}
                                >
                                  {!approvedTemplates.some((t) => t.name === rule.templateName) && (
                                    <option value={rule.templateName}>{rule.templateName} (custom)</option>
                                  )}
                                  {approvedTemplates.map((t) => {
                                    const tParts = extractMetaTemplateParts(t);
                                    return (
                                      <option key={t.id} value={t.name}>
                                        {t.name} ({t.language} · {t.category || 'UTILITY'} · {tParts.placeholderCount} var{tParts.placeholderCount === 1 ? '' : 's'})
                                      </option>
                                    );
                                  })}
                                </select>
                              ) : (
                                <input
                                  type="text"
                                  value={rule.templateName}
                                  onChange={(e) => updateRuleField(rule.id, 'templateName', e.target.value)}
                                  placeholder="Connect GAP WhatsApp to load Meta templates"
                                />
                              )}
                            </label>

                            <label className="followup-field followup-field-lang">
                              <span>Language</span>
                              <input
                                type="text"
                                value={rule.templateLanguage}
                                onChange={(e) => updateRuleField(rule.id, 'templateLanguage', e.target.value)}
                                placeholder="en_US"
                              />
                            </label>
                          </>
                        ) : null}

                        <button
                          className="followup-btn-outline followup-btn-preview"
                          onClick={() => setPreviewRule(rule)}
                          title="Preview WhatsApp message"
                        >
                          <Eye size={15} />
                          Preview
                        </button>
                      </div>

                      {rule.messageMode === 'template' ? (
                        <div className="wa-rule-text-wrap">
                          {(() => {
                            const matchedTpl = approvedTemplates.find((t) => t.name === rule.templateName);
                            const tplParts = matchedTpl ? extractMetaTemplateParts(matchedTpl) : null;
                            const showBodyVars = !tplParts || tplParts.placeholderCount > 0;
                            const hasParamMismatch =
                              Boolean(tplParts) && rule.bodyParams.length !== tplParts!.placeholderCount;
                            const previewParts = matchedTpl
                              ? renderWhatsappPreviewParts(rule, approvedTemplates)
                              : null;

                            return (
                              <>
                                {showBodyVars && (
                                  <label className="followup-field">
                                    <span>
                                      Template Body Variables
                                      {tplParts ? ` (Expected: ${tplParts.placeholderCount} var${tplParts.placeholderCount === 1 ? '' : 's'})` : ''}{' '}
                                      — comma-separated, e.g. <code>{'{{first_name}}, {{days_inactive}}'}</code>
                                    </span>
                                    <input
                                      type="text"
                                      value={rule.bodyParams.join(', ')}
                                      onChange={(e) =>
                                        updateRuleField(
                                          rule.id,
                                          'bodyParams',
                                          e.target.value
                                            .split(',')
                                            .map((s) => s.trim())
                                            .filter(Boolean)
                                        )
                                      }
                                      placeholder="{{first_name}}, {{days_inactive}}"
                                    />
                                  </label>
                                )}
                                {matchedTpl && previewParts && (
                                  <div className="wa-inline-tpl-preview">
                                    <div className="wa-inline-tpl-head">
                                      <div className="wa-inline-tpl-title">
                                        <strong>{matchedTpl.name}</strong>
                                        <span>
                                          {matchedTpl.category || 'UTILITY'} · {matchedTpl.language} ·{' '}
                                          {tplParts?.placeholderCount ?? 0} var
                                          {(tplParts?.placeholderCount ?? 0) === 1 ? '' : 's'}
                                        </span>
                                      </div>
                                      <div className="wa-inline-tpl-badges">
                                        {previewParts.headerMediaType && (
                                          <span className="wa-inline-tpl-warn">
                                            Requires {previewParts.headerMediaType} header
                                          </span>
                                        )}
                                        {hasParamMismatch && (
                                          <span className="wa-inline-tpl-warn">
                                            Needs {tplParts!.placeholderCount} param{tplParts!.placeholderCount === 1 ? '' : 's'} (got {rule.bodyParams.length})
                                          </span>
                                        )}
                                        <span className="wa-inline-tpl-status">{matchedTpl.status}</span>
                                      </div>
                                    </div>
                                    <div className="wa-inline-tpl-bubble">
                                      {previewParts.headerMediaType && (
                                        <span className="wa-inline-tpl-media">[{previewParts.headerMediaType} Header]</span>
                                      )}
                                      {previewParts.headerText && (
                                        <strong className="wa-inline-tpl-header">{previewParts.headerText}</strong>
                                      )}
                                      <p>{previewParts.bodyText}</p>
                                      {previewParts.footerText && <small>{previewParts.footerText}</small>}
                                      {previewParts.buttons.length > 0 && (
                                        <div className="wa-inline-tpl-buttons">
                                          {previewParts.buttons.map((b, idx) => (
                                            <span key={idx} className="wa-inline-tpl-btn-chip">
                                              {b.text}
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      ) : (
                        <div className="wa-rule-text-wrap">
                          <label className="followup-field">
                            <span>
                              WhatsApp Message Text (variables: <code>{'{{first_name}}'}</code>, <code>{'{{days_inactive}}'}</code>, <code>{'{{cta_url}}'}</code>)
                            </span>
                            <textarea
                              rows={2}
                              value={rule.textBody}
                              onChange={(e) => updateRuleField(rule.id, 'textBody', e.target.value)}
                              placeholder="Hi {{first_name}}..."
                            />
                          </label>
                        </div>
                      )}

                      <div className="followup-rule-bottom">
                        <div className="followup-rule-counts">
                          <span className="followup-badge followup-badge-neutral">
                            {sum ? `${sum.matchedCount} matched` : 'Unsaved flow'}
                          </span>
                          {sum && (
                            <span className="followup-badge followup-badge-green">
                              {sum.eligibleCount} ready to send
                            </span>
                          )}
                          {sum && sum.alreadySentCount > 0 && (
                            <span className="followup-badge followup-badge-muted">
                              {sum.alreadySentCount} in cooldown
                            </span>
                          )}
                        </div>

                        <div className="followup-rule-actions">
                          <button
                            className={`followup-btn-ghost-sm ${isSelected ? 'is-selected' : ''}`}
                            onClick={() => {
                              setSelectedRuleId(rule.id);
                              setInspectorTab('matches');
                              loadMatchesForRule(rule);
                            }}
                          >
                            <Users size={14} />
                            {isSelected ? 'Viewing Users' : 'View Users'}
                          </button>
                          <button
                            className="followup-btn-send-sm"
                            onClick={() => handleRunRule(rule)}
                            disabled={runningRuleId === rule.id}
                          >
                            <Send size={14} />
                            {runningRuleId === rule.id ? 'Sending...' : 'Send WhatsApp Now'}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>

            <aside className="followup-inspector-column">
              <div className="followup-inspector-tabs">
                <button
                  className={inspectorTab === 'matches' ? 'active' : ''}
                  onClick={() => setInspectorTab('matches')}
                >
                  <Users size={15} />
                  Users{selectedRule ? ` (${matchedUsers.length})` : ''}
                </button>
                <button
                  className={inspectorTab === 'history' ? 'active' : ''}
                  onClick={() => setInspectorTab('history')}
                >
                  <History size={15} />
                  Logs ({recentLogs.length})
                </button>
              </div>

              {inspectorTab === 'matches' ? (
                <div className="followup-inspector-body">
                  {selectedRule ? (
                    <>
                      <div className="followup-inspector-summary">
                        <strong>{selectedRule.name}</strong>
                        <span>
                          Mode: <code>{selectedRule.messageMode}</code> ·{' '}
                          {selectedRule.audience === 'expired_plan' ? 'Expired ' : 'Inactive '}
                          {selectedRule.minInactiveDays}
                          {selectedRule.maxInactiveDays !== null ? `–${selectedRule.maxInactiveDays}` : '+'} days
                        </span>
                      </div>

                      <div className="followup-search-box">
                        <div className="followup-search-input-wrap">
                          <Search size={15} className="followup-search-icon" />
                          <input
                            type="text"
                            placeholder="Search by name, phone, or email..."
                            value={userSearch}
                            onChange={(e) => setUserSearch(e.target.value)}
                          />
                          {userSearch && (
                            <button
                              type="button"
                              className="followup-search-clear"
                              onClick={() => setUserSearch('')}
                              aria-label="Clear user search"
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>
                        <button
                          className="followup-btn-outline-sm"
                          onClick={() => loadMatchesForRule(selectedRule)}
                          disabled={matchesLoading}
                        >
                          <RefreshCw size={13} className={matchesLoading ? 'spin' : ''} />
                          Refresh
                        </button>
                      </div>

                      <div className="followup-user-list">
                        {matchesLoading ? (
                          <p className="followup-empty">Checking inactive users...</p>
                        ) : filteredMatches.length === 0 ? (
                          <p className="followup-empty">
                            No users with phone numbers match{userSearch ? ` "${userSearch}"` : ' this inactivity window'}.
                          </p>
                        ) : (
                          filteredMatches.map((user) => (
                            <div key={user.phone} className="followup-user-row">
                              <div className="followup-user-info">
                                <strong>{user.fullName}</strong>
                                <span className="followup-user-email">
                                  +{user.phone}{user.email ? ` · ${user.email}` : ''}
                                </span>
                                <div className="followup-user-meta">
                                  <span className="followup-pill-days">{user.daysInactive}d inactive</span>
                                  {user.daysExpired !== null && (
                                    <span className="followup-pill-expired">Expired {user.daysExpired}d</span>
                                  )}
                                  <span className="followup-pill-plan">{user.subscriptionStatus}</span>
                                  {user.alreadySentWithinCooldown && (
                                    <span className="followup-pill-sent">Sent recently</span>
                                  )}
                                </div>
                              </div>
                              <button
                                className="followup-btn-send-xs"
                                onClick={() => handleSendOne(user)}
                                disabled={sendingPhoneKey === user.phone}
                                title={`Send WhatsApp follow-up to +${user.phone}`}
                              >
                                <Send size={13} />
                                {sendingPhoneKey === user.phone ? 'Sending' : 'Send'}
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="followup-empty-select">
                      <div className="followup-empty-icon">
                        <Sparkles size={20} />
                      </div>
                      <strong>Select a WhatsApp Flow</strong>
                      <p>
                        Click any flow on the left (or its <strong>View Users</strong> button) to see matching inactive users and send WhatsApp messages individually.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="followup-inspector-body">
                  <div className="followup-user-list">
                    {recentLogs.length === 0 ? (
                      <p className="followup-empty">No WhatsApp follow-up messages logged yet.</p>
                    ) : (
                      recentLogs.map((log) => (
                        <div key={log.id} className="followup-log-row">
                          <div className="followup-log-top">
                            <strong>+{log.phone} ({log.recipientName})</strong>
                            <span className={`followup-log-status status-${log.status}`}>
                              {log.status}
                            </span>
                          </div>
                          <div className="followup-log-meta">
                            <span>{log.ruleName} · {log.messageMode}</span>
                            <span>
                              {log.daysInactive}d inactive · {new Date(log.sentAt).toLocaleString()}
                            </span>
                          </div>
                          {log.error && <div className="followup-log-error">{log.error}</div>}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </aside>
          </section>
        )}
      </main>

      {(previewRule || previewTemplateObj) && (
        <div
          className="wa-preview-backdrop"
          onClick={() => {
            setPreviewRule(null);
            setPreviewTemplateObj(null);
          }}
        >
          <div className="wa-preview-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="wa-preview-head">
              <div>
                <strong>WhatsApp Message Preview</strong>
                <span>
                  {previewTemplateObj
                    ? `${previewTemplateObj.name} (${previewTemplateObj.language} · ${previewTemplateObj.status})`
                    : previewRule?.name}
                </span>
              </div>
              <button
                onClick={() => {
                  setPreviewRule(null);
                  setPreviewTemplateObj(null);
                }}
                aria-label="Close preview"
              >
                <X size={16} />
              </button>
            </div>
            <div className="wa-preview-canvas">
              {(() => {
                const parts = previewTemplateObj
                  ? renderWhatsappPreviewParts(
                      {
                        id: 'preview',
                        name: previewTemplateObj.name,
                        description: '',
                        enabled: true,
                        minInactiveDays: 5,
                        maxInactiveDays: null,
                        audience: 'all',
                        messageMode: 'template',
                        templateName: previewTemplateObj.name,
                        templateLanguage: previewTemplateObj.language,
                        bodyParams: ['{{first_name}}', '{{days_inactive}}', '{{cta_url}}'],
                        textBody: '',
                        cooldownDays: 30,
                      },
                      templates
                    )
                  : renderWhatsappPreviewParts(previewRule!, templates);

                return (
                  <div className="wa-preview-bubble">
                    {parts.headerMediaType && (
                      <div className="wa-preview-media">[{parts.headerMediaType} HEADER]</div>
                    )}
                    {parts.headerText && (
                      <div className="wa-preview-header-text">{parts.headerText}</div>
                    )}
                    <p>{parts.bodyText}</p>
                    {parts.footerText && (
                      <div className="wa-preview-footer">{parts.footerText}</div>
                    )}
                    {parts.buttons.length > 0 && (
                      <div className="wa-preview-buttons">
                        {parts.buttons.map((b, i) => (
                          <div key={i} className="wa-preview-btn-item">
                            {b.text}
                          </div>
                        ))}
                      </div>
                    )}
                    <span>11:42 AM ✓✓</span>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
