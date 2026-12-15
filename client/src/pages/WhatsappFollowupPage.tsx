import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  Globe,
  History,
  Image as ImageIcon,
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
  Upload,
  Users,
  Search,
  X,
} from 'lucide-react';
import { getApiBase } from '../services/api';
import { FollowupNumericInput } from '../components/FollowupNumericInput';
import { FollowupSelect } from '../components/FollowupSelect';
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
  buttonUrlParam?: string | null;
  headerMediaUrl?: string | null;
  headerMediaType?: string | null;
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
    if (res.status === 404 && base.includes('gapmail.getaipilot.in') && path.startsWith('/whatsapp-followup')) {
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
  hasDynamicButtonUrl: boolean;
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
  const hasDynamicButtonUrl = buttons.some(
    (b) => b.type === 'URL' && Boolean(b.url && /\{\{[^}]+\}\}/.test(b.url))
  );

  return { headerText, headerMediaType, bodyText, footerText, buttons, placeholderCount, hasDynamicButtonUrl };
}

interface WhatsappTemplateSelectProps {
  value: string;
  templates: GapWhatsappTemplate[];
  onSelect: (tpl: GapWhatsappTemplate) => void;
}

const WhatsappTemplateSelect: React.FC<WhatsappTemplateSelectProps> = ({
  value,
  templates,
  onSelect,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    const t = window.setTimeout(() => searchRef.current?.focus(), 20);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.clearTimeout(t);
    };
  }, [open]);

  const selectedTpl = useMemo(
    () => templates.find((t) => t.name === value) || null,
    [templates, value]
  );
  const selectedParts = useMemo(
    () => (selectedTpl ? extractMetaTemplateParts(selectedTpl) : null),
    [selectedTpl]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter((t) => {
      const parts = extractMetaTemplateParts(t);
      return (
        t.name.toLowerCase().includes(q) ||
        String(t.category || '').toLowerCase().includes(q) ||
        t.language.toLowerCase().includes(q) ||
        parts.bodyText.toLowerCase().includes(q)
      );
    });
  }, [templates, query]);

  return (
    <div ref={rootRef} className={`tpl-select ${open ? 'is-open' : ''}`}>
      <button
        type="button"
        className="tpl-select-trigger wa-tpl-select-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span className="tpl-select-value">
          <span className="tpl-select-name">{selectedTpl ? selectedTpl.name : value || 'Select template'}</span>
          <span className="tpl-select-key">
            {selectedTpl
              ? `${selectedTpl.category || 'UTILITY'} · ${selectedParts?.placeholderCount ?? 0} var${
                  (selectedParts?.placeholderCount ?? 0) === 1 ? '' : 's'
                }`
              : 'custom'}
          </span>
        </span>
        <ChevronDown size={15} className="tpl-select-chevron" />
      </button>

      {open && (
        <div className="tpl-select-popover" role="listbox">
          <div className="tpl-select-search-wrap">
            <Search size={14} className="tpl-select-search-icon" />
            <input
              ref={searchRef}
              type="text"
              className="tpl-select-search-input"
              placeholder="Search Meta templates..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="tpl-select-search-clear"
                onClick={() => setQuery('')}
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="tpl-select-list">
            {filtered.length === 0 ? (
              <div className="tpl-select-empty">No templates match &ldquo;{query}&rdquo;</div>
            ) : (
              filtered.map((t) => {
                const parts = extractMetaTemplateParts(t);
                const isActive = t.name === value;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    className={`tpl-select-option ${isActive ? 'is-active' : ''}`}
                    onClick={() => {
                      onSelect(t);
                      setOpen(false);
                      setQuery('');
                    }}
                  >
                    <span className="tpl-select-option-main">
                      <span className="tpl-select-option-title">
                        <strong>{t.name}</strong>
                        <span className="tpl-select-cat">{t.category || 'UTILITY'}</span>
                        {parts.headerMediaType && (
                          <span className="tpl-select-cat">{parts.headerMediaType}</span>
                        )}
                      </span>
                      <span className="tpl-select-option-sub">
                        {t.language} · {parts.placeholderCount} var{parts.placeholderCount === 1 ? '' : 's'}
                        {parts.bodyText ? ` · ${parts.bodyText.replace(/\s+/g, ' ').slice(0, 70)}` : ''}
                      </span>
                    </span>
                    {isActive && <Check size={15} className="tpl-select-check" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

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
  const [uploadingMediaRuleId, setUploadingMediaRuleId] = useState<string | null>(null);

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
  const [sendingStatus, setSendingStatus] = useState<{
    label: string;
    estimatedSec: number;
    startedAt: number;
  } | null>(null);
  const [sendingElapsedSec, setSendingElapsedSec] = useState(0);

  useEffect(() => {
    if (!sendingStatus) {
      setSendingElapsedSec(0);
      return;
    }
    setSendingElapsedSec(0);
    const id = window.setInterval(() => {
      setSendingElapsedSec(Math.max(1, Math.round((Date.now() - sendingStatus.startedAt) / 1000)));
    }, 500);
    return () => window.clearInterval(id);
  }, [sendingStatus]);

  useEffect(() => {
    if (!banner) return;
    const timeoutMs = banner.kind === 'error' ? 7000 : 4500;
    const timer = window.setTimeout(() => setBanner(null), timeoutMs);
    return () => window.clearTimeout(timer);
  }, [banner]);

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
      return data.config.rules[0]?.id || null;
    });
  }, []);

  const loadOverview = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await apiRequest<WhatsappFollowupOverviewResponse>('/whatsapp-followup/overview');
      applyOverview(data);
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Failed to load WhatsApp follow-up flows.' });
    } finally {
      if (!silent) setLoading(false);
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
        totalMatched?: number;
        eligibleCount?: number;
        matches: MatchedWhatsappUser[];
      }>(`/whatsapp-followup/rules/${encodeURIComponent(rule.id)}/matches`, {
        method: 'POST',
        body: JSON.stringify(rule),
      });
      const list = res.matches || [];
      setMatchedUsers(list);
      const matchedCount = Number(res.totalMatched ?? list.length);
      const eligibleCount = Number(
        res.eligibleCount ?? list.filter((m) => !m.alreadySentWithinCooldown).length
      );
      const alreadySentCount = Math.max(0, matchedCount - eligibleCount);
      setSummaries((prev) => {
        const nextItem: RuleSummary = {
          ruleId: rule.id,
          matchedCount,
          eligibleCount,
          alreadySentCount,
        };
        return prev.some((s) => s.ruleId === rule.id)
          ? prev.map((s) => (s.ruleId === rule.id ? nextItem : s))
          : [...prev, nextItem];
      });
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Failed to load matched WhatsApp users.' });
    } finally {
      setMatchesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedRule) return;
    const timer = window.setTimeout(() => {
      loadMatchesForRule(selectedRule);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [
    selectedRule?.id,
    selectedRule?.audience,
    selectedRule?.minInactiveDays,
    selectedRule?.maxInactiveDays,
    selectedRule?.cooldownDays,
    loadMatchesForRule,
  ]);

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
    const sum = summaryMap.get(rule.id);
    const estCount = Math.min(dailySendLimitPerRule, sum?.eligibleCount ?? dailySendLimitPerRule);
    setSendingStatus({
      label: `Sending "${rule.name}" (${estCount} user${estCount === 1 ? '' : 's'})...`,
      estimatedSec: Math.max(2, Math.round(estCount * 0.7)),
      startedAt: Date.now(),
    });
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
      await loadOverview(true);
      loadMatchesForRule(rule);
      setBanner({
        kind: res.failedCount > 0 && res.sentCount === 0 ? 'error' : 'success',
        text: `Rule "${rule.name}": ${res.sentCount} WhatsApp message(s) sent, ${res.failedCount} failed.`,
      });
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Failed to run rule.' });
    } finally {
      setSendingStatus(null);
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
    const activeCount = rules.filter((r) => r.enabled).length;
    setSendingStatus({
      label: `Running ${activeCount} active WhatsApp flow${activeCount === 1 ? '' : 's'}...`,
      estimatedSec: Math.max(4, activeCount * 8),
      startedAt: Date.now(),
    });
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
      await loadOverview(true);
      if (selectedRule) loadMatchesForRule(selectedRule);
      setBanner({
        kind: 'success',
        text: `Executed ${res.executedRules} active WhatsApp flow(s): ${res.totalSent} sent, ${res.totalFailed} failed.`,
      });
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Failed to run flows.' });
    } finally {
      setSendingStatus(null);
      setRunningAll(false);
    }
  };

  const handleSendOne = async (user: MatchedWhatsappUser) => {
    if (!selectedRule) return;
    setSendingPhoneKey(user.phone);
    setBanner(null);
    setSendingStatus({
      label: `Sending WhatsApp to +${user.phone}...`,
      estimatedSec: 2,
      startedAt: Date.now(),
    });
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
      await loadOverview(true);
      loadMatchesForRule(selectedRule);
      window.setTimeout(() => {
        loadOverview(true);
      }, 4000);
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
      setSendingStatus(null);
      setSendingPhoneKey(null);
    }
  };

  const updateRuleField = <K extends keyof WhatsappFollowupRule>(
    ruleId: string,
    field: K,
    value: WhatsappFollowupRule[K]
  ) => {
    setRules((prev) => prev.map((r) => (r.id === ruleId ? { ...r, [field]: value } : r)));
    if (
      field === 'audience' ||
      field === 'minInactiveDays' ||
      field === 'maxInactiveDays' ||
      field === 'cooldownDays'
    ) {
      setSelectedRuleId(ruleId);
    }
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
      minInactiveDays: 3,
      maxInactiveDays: null,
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
              headerMediaType: parts.headerMediaType || null,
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
          headerMediaType: parts.headerMediaType || null,
        };
      })
    );
    setIsDirty(true);
  };

  const handleUploadHeaderMedia = async (ruleId: string, file: File, mediaType: string) => {
    setUploadingMediaRuleId(ruleId);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(file);
      });

      const uploaded = await apiRequest<{
        success: boolean;
        mediaUrl: string;
        mediaType: string;
      }>('/whatsapp-followup/upload-media', {
        method: 'POST',
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type || 'image/jpeg',
          base64,
        }),
      });

      setRules((prev) =>
        prev.map((r) =>
          r.id === ruleId
            ? {
                ...r,
                headerMediaUrl: uploaded.mediaUrl,
                headerMediaType: mediaType.toUpperCase(),
              }
            : r
        )
      );
      setIsDirty(true);
      setBanner({ kind: 'success', text: 'Header media uploaded to GAP WhatsApp. Click Save Changes to persist.' });
    } catch (err: any) {
      setBanner({
        kind: 'error',
        text: err?.message || 'Upload failed — please paste a public https:// URL.',
      });
    } finally {
      setUploadingMediaRuleId(null);
    }
  };

  const handleRestoreDefaults = async () => {
    setSaving(true);
    setBanner(null);
    try {
      const data = await apiRequest<WhatsappFollowupOverviewResponse>('/whatsapp-followup/restore-defaults', {
        method: 'POST',
        body: '{}',
      });
      applyOverview(data, false);
      setBanner({ kind: 'success', text: 'Restored default WhatsApp follow-up flows.' });
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Failed to restore default flows.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="followup-shell">
      <header className="followup-topbar wa-topbar">
        <div className="wa-topbar-head">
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
              </div>
            </div>
          </div>

          <div className="wa-topbar-kpis" aria-label="WhatsApp inactivity metrics">
            <div className="wa-topbar-kpi" title="Synced CRM leads with valid phone">
              <Users size={14} />
              <strong>{stats.totalUsers}</strong>
              <span>WhatsApp Users</span>
            </div>
            <div className="wa-topbar-kpi" title="Eligible for WhatsApp re-engagement">
              <Clock size={14} />
              <strong>{stats.inactive3PlusCount}</strong>
              <span>Inactive 3+d</span>
            </div>
            <div className="wa-topbar-kpi" title="Targetable with 10% renewal offer">
              <AlertCircle size={14} />
              <strong>{stats.expiredCount}</strong>
              <span>Expired</span>
            </div>
            <div
              className="wa-topbar-kpi"
              title={
                lastAutoRunAt
                  ? `Last auto-run: ${new Date(lastAutoRunAt).toLocaleString()}`
                  : 'Auto-run has not fired yet'
              }
            >
              <MessageCircle size={14} />
              <strong>{stats.enabledRulesCount}</strong>
              <span>Flows</span>
              <span className="wa-topbar-kpi-sep">·</span>
              <strong>{stats.totalLoggedSends}</strong>
              <span>Sent</span>
            </div>
          </div>
        </div>

        <div className="wa-topbar-actions-bar">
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
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2.05 22l4.98-1.362A9.953 9.953 0 0 0 12 22c5.523 0 10-4.477 10-10S17.523 2 12 2Z"
                  fill="#25D366"
                />
                <path
                  d="M16.95 14.37c-.26-.13-1.54-.76-1.78-.85-.24-.09-.41-.13-.59.13-.17.26-.68.85-.83 1.02-.15.17-.31.2-.57.07-.26-.13-1.1-.41-2.1-1.3-.78-.7-1.3-1.56-1.45-1.82-.15-.26-.02-.4.11-.53.12-.12.26-.31.39-.46.13-.15.17-.26.26-.44.09-.17.04-.33-.02-.46-.07-.13-.59-1.42-.81-1.94-.21-.51-.43-.44-.59-.45h-.5c-.17 0-.46.07-.7.33-.24.26-.92.9-.92 2.19s.94 2.54 1.07 2.71c.13.17 1.85 2.83 4.49 3.97.63.27 1.12.43 1.5.55.63.2 1.2.17 1.65.1.5-.07 1.54-.63 1.76-1.24.22-.61.22-1.13.15-1.24-.06-.11-.24-.17-.5-.3Z"
                  fill="#FFFFFF"
                />
              </svg>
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
          </div>

          <div className="followup-top-actions">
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
        </div>
      </header>

      <main className="followup-main">
        {(sendingStatus || banner) && (
          <div className="wa-toast-container" role="status" aria-live="polite">
            {sendingStatus && (
              <div className="wa-toast-sending">
                <div className="wa-toast-sending-top">
                  <div className="wa-toast-sending-left">
                    <RefreshCw size={15} className="spin" />
                    <span>{sendingStatus.label}</span>
                  </div>
                </div>
                <div className="wa-toast-progress">
                  <div className="wa-toast-progress-bar wa-toast-progress-indeterminate" />
                </div>
              </div>
            )}
            {banner && (
              <div className={`wa-toast wa-toast-${banner.kind}`}>
                {banner.kind === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                <span className="wa-toast-text">{banner.text}</span>
                {banner.kind === 'error' && apiTarget === 'production' && (
                  <button
                    className="wa-toast-action"
                    onClick={() => switchApiTarget('local')}
                  >
                    Use Local (5050)
                  </button>
                )}
                <button
                  className="wa-toast-close"
                  onClick={() => setBanner(null)}
                  aria-label="Dismiss notification"
                >
                  <X size={14} />
                </button>
              </div>
            )}
          </div>
        )}

        {showConnectionBox && (
          <div
            className="wa-preview-backdrop"
            role="presentation"
            onClick={() => setShowConnectionBox(false)}
          >
            <section
              className="wa-connection-panel wa-connection-modal"
              aria-label="GAP WhatsApp Connection"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="wa-connection-head">
                <div>
                  <h2>GAP WhatsApp API Connection</h2>
                  <p>
                    Log in to GAP WhatsApp with <strong>getaipilott@gmail.com</strong>, create a Public API v1 key, and paste it here. Both templates and outbound messages are scoped strictly to that account&apos;s connected number.
                  </p>
                </div>
                <button
                  type="button"
                  className="followup-btn-ghost-sm"
                  onClick={() => setShowConnectionBox(false)}
                  aria-label="Close connection settings"
                >
                  <X size={16} />
                </button>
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

                <div className="followup-field">
                  <span>WhatsApp Account</span>
                  <FollowupSelect
                    value={waAccountId}
                    options={[
                      { value: '', label: 'Auto-select default account' },
                      ...accounts.map((acc) => ({
                        value: acc.id,
                        label: acc.name || acc.display_phone_number || acc.id,
                        description: `${acc.connection_type || 'wa'} · ${acc.status || 'unknown'}`,
                      })),
                    ]}
                    onChange={(val) => {
                      setWaAccountId(val);
                      setIsDirty(true);
                    }}
                  />
                </div>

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
          </div>
        )}

        {loading ? (
          <section className="followup-workspace-grid" aria-busy="true" aria-label="Loading WhatsApp follow-up workspace">
            <div className="followup-rules-column">
              <div className="followup-section-head">
                <div className="wa-loading-pill">
                  <RefreshCw size={14} className="spin" />
                  <span>Loading WhatsApp flows &amp; synced users...</span>
                </div>
                <div className="followup-section-actions">
                  <span className="wa-skeleton wa-skeleton-btn" />
                  <span className="wa-skeleton wa-skeleton-btn" />
                  <span className="wa-skeleton wa-skeleton-btn" />
                </div>
              </div>
              <div className="followup-rules-list">
                {[0, 1].map((idx) => (
                  <div key={idx} className="wa-skeleton-card">
                    <div className="wa-skeleton-card-top">
                      <span className="wa-skeleton wa-skeleton-badge" />
                      <span className="wa-skeleton wa-skeleton-title" />
                    </div>
                    <div className="wa-skeleton-grid">
                      <span className="wa-skeleton wa-skeleton-input" />
                      <span className="wa-skeleton wa-skeleton-input" />
                      <span className="wa-skeleton wa-skeleton-input" />
                      <span className="wa-skeleton wa-skeleton-input" />
                    </div>
                    <span className="wa-skeleton wa-skeleton-block" />
                  </div>
                ))}
              </div>
            </div>

            <aside className="followup-inspector-column">
              <div className="followup-inspector-tabs">
                <span className="wa-skeleton-tab"><span className="wa-skeleton wa-skeleton-tab-text" /></span>
                <span className="wa-skeleton-tab"><span className="wa-skeleton wa-skeleton-tab-text" /></span>
              </div>
              <div className="followup-inspector-body">
                <div className="followup-user-list">
                  {[0, 1, 2, 3].map((idx) => (
                    <div key={idx} className="wa-skeleton-user">
                      <div className="wa-skeleton-user-lines">
                        <span className="wa-skeleton wa-skeleton-line-lg" />
                        <span className="wa-skeleton wa-skeleton-line-sm" />
                      </div>
                      <span className="wa-skeleton wa-skeleton-pill" />
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </section>
        ) : (
          <section className="followup-workspace-grid">
            <div className="followup-rules-column">
              <div className="followup-section-head">
                <div>
                  <h2>WhatsApp Inactivity Flows</h2>
                </div>
                <div className="followup-section-actions">
                  <label className="followup-limit-box" title="Max WhatsApp messages sent per flow in a single batch run">
                    <span>Batch cap</span>
                    <FollowupNumericInput
                      min={1}
                      max={500}
                      fallback={50}
                      value={dailySendLimitPerRule}
                      onChange={(next) => {
                        setDailySendLimitPerRule(next ?? 50);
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
                  {rules.length < 3 && (
                    <button
                      className="followup-btn-outline"
                      onClick={handleRestoreDefaults}
                      disabled={saving}
                      title="Restore the 7 default WhatsApp inactivity flows"
                    >
                      <RefreshCw size={14} className={saving ? 'spin' : ''} />
                      Restore Default Flows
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
                        <div className="followup-field">
                          <span>Target Audience</span>
                          <FollowupSelect
                            value={rule.audience}
                            options={Object.entries(AUDIENCE_LABELS).map(([val, label]) => ({
                              value: val,
                              label,
                            }))}
                            onChange={(val) =>
                              updateRuleField(rule.id, 'audience', val as FollowupAudience)
                            }
                          />
                        </div>

                        <label className="followup-field">
                          <span>{rule.audience === 'expired_plan' ? 'Expired >= (days)' : 'Inactive >= (days)'}</span>
                          <FollowupNumericInput
                            min={0}
                            max={3650}
                            fallback={0}
                            value={rule.minInactiveDays}
                            onChange={(next) =>
                              updateRuleField(rule.id, 'minInactiveDays', next ?? 0)
                            }
                          />
                        </label>

                        <label className="followup-field">
                          <span>Up To (optional)</span>
                          <FollowupNumericInput
                            min={rule.minInactiveDays}
                            max={3650}
                            nullable
                            placeholder="No max"
                            value={rule.maxInactiveDays}
                            onChange={(next) =>
                              updateRuleField(rule.id, 'maxInactiveDays', next)
                            }
                          />
                        </label>

                        <label className="followup-field">
                          <span>Cooldown (days)</span>
                          <FollowupNumericInput
                            min={1}
                            max={365}
                            fallback={30}
                            value={rule.cooldownDays}
                            onChange={(next) =>
                              updateRuleField(rule.id, 'cooldownDays', next ?? 30)
                            }
                          />
                        </label>
                      </div>

                      <div className="wa-rule-mode-row">
                        <div className="followup-field">
                          <span>Dispatch Mode</span>
                          <FollowupSelect
                            value={rule.messageMode}
                            options={[
                              { value: 'text', label: 'Text Message (QR / 24h Session)' },
                              { value: 'template', label: 'Meta Approved Template (Cloud API)' },
                            ]}
                            onChange={(val) =>
                              updateRuleField(rule.id, 'messageMode', val as WhatsappMessageMode)
                            }
                          />
                        </div>

                        {rule.messageMode === 'template' ? (
                          <>
                            <div className="followup-field followup-field-grow">
                              <span>Meta Approved Template ({approvedTemplates.length})</span>
                              {approvedTemplates.length > 0 ? (
                                <WhatsappTemplateSelect
                                  value={rule.templateName}
                                  templates={approvedTemplates}
                                  onSelect={(picked) => applyTemplateToRule(rule.id, picked)}
                                />
                              ) : (
                                <input
                                  type="text"
                                  value={rule.templateName}
                                  onChange={(e) => updateRuleField(rule.id, 'templateName', e.target.value)}
                                  placeholder="Connect GAP WhatsApp to load Meta templates"
                                />
                              )}
                            </div>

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
                                {tplParts?.headerMediaType && (
                                  <div className="wa-header-media-box">
                                    <label className="followup-field followup-field-grow">
                                      <span>
                                        <ImageIcon size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                                        {tplParts.headerMediaType} Header URL (public https:// link required by Meta)
                                      </span>
                                      <input
                                        type="url"
                                        value={rule.headerMediaUrl || ''}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setRules((prev) =>
                                            prev.map((r) =>
                                              r.id === rule.id
                                                ? {
                                                    ...r,
                                                    headerMediaUrl: val,
                                                    headerMediaType: tplParts.headerMediaType,
                                                  }
                                                : r
                                            )
                                          );
                                          setIsDirty(true);
                                        }}
                                        placeholder={`https://example.com/${tplParts.headerMediaType.toLowerCase()}.${tplParts.headerMediaType === 'IMAGE' ? 'jpg' : tplParts.headerMediaType === 'VIDEO' ? 'mp4' : 'pdf'}`}
                                      />
                                    </label>
                                    <label className="followup-btn-outline wa-upload-btn">
                                      <Upload size={14} />
                                      {uploadingMediaRuleId === rule.id
                                        ? 'Uploading...'
                                        : `Upload ${tplParts.headerMediaType === 'IMAGE' ? 'Image' : tplParts.headerMediaType === 'VIDEO' ? 'Video' : 'File'}`}
                                      <input
                                        type="file"
                                        accept={
                                          tplParts.headerMediaType === 'IMAGE'
                                            ? 'image/jpeg,image/png,image/webp'
                                            : tplParts.headerMediaType === 'VIDEO'
                                              ? 'video/mp4,video/3gpp'
                                              : 'application/pdf,.doc,.docx'
                                        }
                                        hidden
                                        disabled={uploadingMediaRuleId === rule.id}
                                        onChange={(e) => {
                                          const f = e.target.files?.[0];
                                          if (f) handleUploadHeaderMedia(rule.id, f, tplParts.headerMediaType!);
                                          e.target.value = '';
                                        }}
                                      />
                                    </label>
                                  </div>
                                )}
                                {tplParts?.hasDynamicButtonUrl && (
                                  <label className="followup-field">
                                    <span>Button URL Parameter (for dynamic link <code>{'{{1}}'}</code>)</span>
                                    <input
                                      type="text"
                                      value={rule.buttonUrlParam || ''}
                                      onChange={(e) =>
                                        updateRuleField(rule.id, 'buttonUrlParam', e.target.value)
                                      }
                                      placeholder="e.g. promo-code or {{cta_url}}"
                                    />
                                  </label>
                                )}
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
                                          rule.headerMediaUrl?.trim() ? (
                                            <span className="wa-inline-tpl-status">
                                              {previewParts.headerMediaType} attached
                                            </span>
                                          ) : (
                                            <span className="wa-inline-tpl-warn">
                                              Requires {previewParts.headerMediaType} header
                                            </span>
                                          )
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
                                        previewParts.headerMediaType === 'IMAGE' && rule.headerMediaUrl?.trim() ? (
                                          <div className="wa-inline-tpl-img-wrap">
                                            <img
                                              src={rule.headerMediaUrl.trim()}
                                              alt="Template header"
                                              className="wa-inline-tpl-img"
                                            />
                                          </div>
                                        ) : (
                                          <span className="wa-inline-tpl-media">[{previewParts.headerMediaType} Header]</span>
                                        )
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
                  Users{selectedRule ? ` (${userSearch.trim() ? `${filteredMatches.length}/${matchedUsers.length}` : matchedUsers.length})` : ''}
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
