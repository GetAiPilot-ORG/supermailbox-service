import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  Globe,
  History,
  LogOut,
  Mail,
  Play,
  Plus,
  RefreshCw,
  Save,
  Send,
  Server,
  Trash2,
  Users,
  AlertCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { getApiBase } from '../services/api';
import { TemplatePreviewDialog } from '../features/email-templates/components/TemplatePreviewDialog';
import type { EmailTemplate } from '../features/email-templates/types/template.types';
import { TemplateSearchSelect } from './TemplateSearchSelect';
import { FollowupNumericInput } from '../components/FollowupNumericInput';
import { FollowupSelect } from '../components/FollowupSelect';
import './followup.css';

type FollowupAudience = 'all' | 'free_or_trial' | 'expired_plan' | 'paid_active';

interface FollowupRule {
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

interface FollowupSendLog {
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

interface RuleSummary {
  ruleId: string;
  matchedCount: number;
  eligibleCount: number;
  alreadySentCount: number;
}

interface SelectableTemplate {
  id: string;
  key: string;
  name: string;
  category: string;
  status: string;
  subject: string;
  preheader: string;
  compiledHtml: string;
  mjmlContent: string;
}

interface MatchedUser {
  id: string;
  email: string;
  fullName: string;
  subscriptionStatus: string;
  lastActiveAt: string;
  expiresAt: string | null;
  daysInactive: number;
  daysExpired: number | null;
  alreadySentWithinCooldown: boolean;
  lastSentAt: string | null;
}

interface FollowupOverviewResponse {
  success: boolean;
  config: {
    autoRunEnabled: boolean;
    dailySendLimitPerRule: number;
    lastAutoRunAt: string | null;
    updatedAt: string;
    rules: FollowupRule[];
    recentLogs: FollowupSendLog[];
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
  templates: SelectableTemplate[];
}

interface FollowupAutomationPageProps {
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
        'Production API (gapmail.getaipilot.in) does not have Follow-up Automation routes deployed yet. Switch API target to Local Server (localhost:5050).'
      );
    }
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const FollowupAutomationPage: React.FC<FollowupAutomationPageProps> = ({
  onNavigate,
  onLogout,
}) => {
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [runningRuleId, setRunningRuleId] = useState<string | null>(null);
  const [runningAll, setRunningAll] = useState(false);
  const [sendingEmailKey, setSendingEmailKey] = useState<string | null>(null);

  const [rules, setRules] = useState<FollowupRule[]>([]);
  const [autoRunEnabled, setAutoRunEnabled] = useState(false);
  const [dailySendLimitPerRule, setDailySendLimitPerRule] = useState(50);
  const [lastAutoRunAt, setLastAutoRunAt] = useState<string | null>(null);
  const [recentLogs, setRecentLogs] = useState<FollowupSendLog[]>([]);
  const [stats, setStats] = useState({
    totalUsers: 0,
    inactive3PlusCount: 0,
    expiredCount: 0,
    enabledRulesCount: 0,
    sentTodayCount: 0,
    totalLoggedSends: 0,
  });
  const [summaries, setSummaries] = useState<RuleSummary[]>([]);
  const [templates, setTemplates] = useState<SelectableTemplate[]>([]);
  const [isDirty, setIsDirty] = useState(false);

  const [selectedRuleId, setSelectedRuleId] = useState<string | null>(null);
  const [matchedUsers, setMatchedUsers] = useState<MatchedUser[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [inspectorTab, setInspectorTab] = useState<'matches' | 'history'>('matches');

  const [previewTemplate, setPreviewTemplate] = useState<EmailTemplate | null>(null);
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

  const applyOverview = useCallback((data: FollowupOverviewResponse, keepSelected = true) => {
    setRules(data.config.rules || []);
    setAutoRunEnabled(Boolean(data.config.autoRunEnabled));
    setDailySendLimitPerRule(data.config.dailySendLimitPerRule || 50);
    setLastAutoRunAt(data.config.lastAutoRunAt || null);
    setRecentLogs(data.config.recentLogs || []);
    setStats(data.stats);
    setSummaries(data.summaries || []);
    setTemplates(data.templates || []);
    setIsDirty(false);
    setSelectedRuleId((prev) => {
      if (keepSelected && prev && data.config.rules.some((r) => r.id === prev)) return prev;
      return data.config.rules[0]?.id || null;
    });
  }, []);

  const loadOverview = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await apiRequest<FollowupOverviewResponse>('/followup/overview');
      applyOverview(data);
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Failed to load follow-up flows.' });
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

  const loadMatchesForRule = useCallback(async (rule: FollowupRule | null) => {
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
        matches: MatchedUser[];
      }>(`/followup/rules/${encodeURIComponent(rule.id)}/matches`, {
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
      setBanner({ kind: 'error', text: err?.message || 'Failed to load matched users.' });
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
      const data = await apiRequest<FollowupOverviewResponse>('/followup/sync-users', {
        method: 'POST',
        body: '{}',
      });
      applyOverview(data);
      if (selectedRule) {
        await loadMatchesForRule(selectedRule);
      }
      setBanner({
        kind: 'success',
        text: `Synced ${data.stats.totalUsers} GetAiPilot users from database.`,
      });
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Sync failed.' });
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveRules = async (nextAutoRun?: boolean) => {
    setSaving(true);
    setBanner(null);
    try {
      const effectiveAutoRun = nextAutoRun !== undefined ? nextAutoRun : autoRunEnabled;
      const data = await apiRequest<FollowupOverviewResponse>('/followup/rules', {
        method: 'PUT',
        body: JSON.stringify({
          autoRunEnabled: effectiveAutoRun,
          dailySendLimitPerRule,
          rules,
        }),
      });
      applyOverview(data);
      if (selectedRule) {
        await loadMatchesForRule(selectedRule);
      }
      setBanner({ kind: 'success', text: 'Follow-up flows & schedule saved.' });
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Could not save follow-up flows.' });
    } finally {
      setSaving(false);
    }
  };

  const updateRuleField = <K extends keyof FollowupRule>(
    ruleId: string,
    field: K,
    value: FollowupRule[K]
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
    const newId = `rule_${Date.now().toString(36)}`;
    const defaultTpl =
      templates.find((t) => t.key === 'getaipilot_inactive_user_features')?.key ||
      templates[0]?.key ||
      'getaipilot_business_followup';
    const created: FollowupRule = {
      id: newId,
      name: 'New Follow-up Flow',
      description: 'Send when a user reaches the selected inactive day window.',
      enabled: true,
      minInactiveDays: 5,
      maxInactiveDays: null,
      audience: 'all',
      templateKey: defaultTpl,
      cooldownDays: 30,
    };
    setRules((prev) => [...prev, created]);
    setIsDirty(true);
  };

  const handleDeleteRule = (ruleId: string) => {
    setRules((prev) => prev.filter((r) => r.id !== ruleId));
    setIsDirty(true);
    if (selectedRuleId === ruleId) {
      const remaining = rules.filter((r) => r.id !== ruleId);
      setSelectedRuleId(remaining[0]?.id || null);
    }
  };

  const persistIfDirty = async () => {
    if (!isDirty) return;
    await apiRequest<FollowupOverviewResponse>('/followup/rules', {
      method: 'PUT',
      body: JSON.stringify({
        autoRunEnabled,
        dailySendLimitPerRule,
        rules,
      }),
    });
    setIsDirty(false);
  };

  const handleRunRule = async (rule: FollowupRule) => {
    setBanner(null);
    setRunningRuleId(rule.id);
    try {
      await persistIfDirty();
      const dry = await apiRequest<{
        eligibleTotal: number;
        wouldSendCount: number;
      }>(`/followup/rules/${encodeURIComponent(rule.id)}/run`, {
        method: 'POST',
        body: JSON.stringify({ dryRun: true, limit: dailySendLimitPerRule }),
      });

      if (dry.wouldSendCount === 0) {
        setBanner({
          kind: 'error',
          text: `No new eligible users to email for "${rule.name}" right now (all matched users are within cooldown or count is 0).`,
        });
        return;
      }

      const confirmed = window.confirm(
        `Send "${rule.name}" (${rule.templateKey}) to ${dry.wouldSendCount} eligible inactive user(s)?\n\n(${dry.eligibleTotal} eligible total, batch limit ${dailySendLimitPerRule})`
      );
      if (!confirmed) return;

      setSendingStatus({
        label: `Sending "${rule.name}" (${dry.wouldSendCount} email${dry.wouldSendCount === 1 ? '' : 's'})...`,
        estimatedSec: Math.max(2, Math.round(dry.wouldSendCount * 0.5)),
        startedAt: Date.now(),
      });
      const res = await apiRequest<{
        sentCount: number;
        failedCount: number;
        suppressedCount: number;
      }>(`/followup/rules/${encodeURIComponent(rule.id)}/run`, {
        method: 'POST',
        body: JSON.stringify({ dryRun: false, limit: dailySendLimitPerRule }),
      });

      await loadOverview(true);
      await loadMatchesForRule(rule);
      setBanner({
        kind: 'success',
        text: `Flow "${rule.name}" finished: ${res.sentCount} sent, ${res.failedCount} failed, ${res.suppressedCount} suppressed.`,
      });
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Failed to send follow-up flow.' });
    } finally {
      setSendingStatus(null);
      setRunningRuleId(null);
    }
  };

  const handleRunAllEnabled = async () => {
    setBanner(null);
    setRunningAll(true);
    try {
      await persistIfDirty();
      const dry = await apiRequest<{
        executedRules: number;
        results: Array<{ wouldSendCount?: number }>;
      }>('/followup/run-all', {
        method: 'POST',
        body: JSON.stringify({ dryRun: true, limitPerRule: dailySendLimitPerRule }),
      });

      const totalWouldSend = (dry.results || []).reduce(
        (sum, r) => sum + (r.wouldSendCount || 0),
        0
      );

      if (totalWouldSend === 0) {
        setBanner({
          kind: 'error',
          text: 'All active flows currently have 0 new eligible users outside cooldown.',
        });
        return;
      }

      const confirmed = window.confirm(
        `Run ${dry.executedRules} active follow-up flow(s) and send ${totalWouldSend} email(s) right now?`
      );
      if (!confirmed) return;

      setSendingStatus({
        label: `Running ${dry.executedRules} active email flow${dry.executedRules === 1 ? '' : 's'}...`,
        estimatedSec: Math.max(3, Math.round(totalWouldSend * 0.5)),
        startedAt: Date.now(),
      });
      const res = await apiRequest<{
        executedRules: number;
        totalSent: number;
        totalFailed: number;
      }>('/followup/run-all', {
        method: 'POST',
        body: JSON.stringify({ dryRun: false, limitPerRule: dailySendLimitPerRule }),
      });

      await loadOverview(true);
      if (selectedRule) await loadMatchesForRule(selectedRule);
      setBanner({
        kind: 'success',
        text: `Ran ${res.executedRules} flows: ${res.totalSent} emails sent, ${res.totalFailed} failed.`,
      });
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Run all failed.' });
    } finally {
      setSendingStatus(null);
      setRunningAll(false);
    }
  };

  const handleSendOne = async (user: MatchedUser) => {
    if (!selectedRule) return;
    setSendingEmailKey(user.email);
    setBanner(null);
    setSendingStatus({
      label: `Sending email to ${user.email}...`,
      estimatedSec: 2,
      startedAt: Date.now(),
    });
    try {
      await persistIfDirty();
      const res = await apiRequest<{
        log: FollowupSendLog;
      }>('/followup/send-one', {
        method: 'POST',
        body: JSON.stringify({
          ruleId: selectedRule.id,
          templateKey: selectedRule.templateKey,
          email: user.email,
        }),
      });

      await loadOverview(true);
      await loadMatchesForRule(selectedRule);
      if (res.log.status === 'sent') {
        setBanner({
          kind: 'success',
          text: `Sent "${selectedRule.templateKey}" to ${user.email}.`,
        });
      } else {
        setBanner({
          kind: 'error',
          text: `Send to ${user.email} returned ${res.log.status}: ${res.log.error || 'unknown error'}`,
        });
      }
    } catch (err: any) {
      setBanner({ kind: 'error', text: err?.message || 'Failed to send email.' });
    } finally {
      setSendingStatus(null);
      setSendingEmailKey(null);
    }
  };

  const openTemplatePreview = (templateKey: string) => {
    const found = templates.find((t) => t.key === templateKey);
    if (!found) return;
    const mapped: EmailTemplate = {
      id: found.id,
      key: found.key,
      name: found.name,
      category: found.category as any,
      industry: 'General',
      status: (found.status as any) || 'published',
      visibility: 'shared',
      editorType: 'grapesjs-mjml',
      subject: found.subject,
      preheader: found.preheader,
      mjmlContent: found.mjmlContent,
      compiledHtml: found.compiledHtml,
      versionNumber: 1,
      isSystemTemplate: false,
      isArchived: false,
      updatedAt: new Date().toISOString(),
    };
    setPreviewTemplate(mapped);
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
      (u) => u.email.toLowerCase().includes(q) || u.fullName.toLowerCase().includes(q)
    );
  }, [matchedUsers, userSearch]);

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
              <img src="/logo.jpg" alt="" />
              <div>
                <strong>Follow-up Automation</strong>
              </div>
            </div>
          </div>

          <div className="wa-topbar-kpis" aria-label="Inactivity metrics">
            <div className="wa-topbar-kpi" title="Active CRM lead & user directory">
              <Users size={14} />
              <strong>{stats.totalUsers}</strong>
              <span>Synced Users</span>
            </div>
            <div className="wa-topbar-kpi" title="Eligible for re-engagement drips">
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
              <Mail size={14} />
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
              className="followup-btn-outline"
              onClick={handleSyncUsers}
              disabled={syncing || loading}
            >
              <RefreshCw size={15} className={syncing ? 'spin' : ''} />
              {syncing ? 'Syncing...' : 'Sync Users'}
            </button>
          </div>

          <div className="followup-top-actions">
            <label className="followup-autorun-pill" title="Checks every hour and sends eligible follow-ups automatically">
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
              {runningAll ? 'Sending Flows...' : 'Run Enabled Flows'}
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

        {loading ? (
          <section className="followup-workspace-grid" aria-busy="true" aria-label="Loading email follow-up workspace">
            <div className="followup-rules-column">
              <div className="followup-section-head">
                <div className="wa-loading-pill">
                  <RefreshCw size={14} className="spin" />
                  <span>Loading email flows &amp; synced users...</span>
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
                  <h2>Inactivity Follow-up Flows</h2>
                </div>
                <div className="followup-section-actions">
                  <label className="followup-limit-box" title="Max emails sent per flow in a single batch run">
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
                  const tplObj = templates.find((t) => t.key === rule.templateKey);
                  return (
                    <article
                      key={rule.id}
                      className={`followup-rule-card ${isSelected ? 'is-selected' : ''} ${
                        !rule.enabled ? 'is-disabled' : ''
                      }`}
                      onClick={(e) => {
                        const tag = (e.target as HTMLElement).tagName;
                        if (['INPUT', 'SELECT', 'BUTTON', 'LABEL', 'OPTION'].includes(tag)) return;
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

                      <div className="followup-rule-template-row">
                        <div className="followup-field followup-field-grow">
                          <span>Email Template to Send</span>
                          <TemplateSearchSelect
                            templates={templates}
                            value={rule.templateKey}
                            onChange={(nextKey) => updateRuleField(rule.id, 'templateKey', nextKey)}
                          />
                        </div>
                        <button
                          className="followup-btn-outline followup-btn-preview"
                          onClick={() => openTemplatePreview(rule.templateKey)}
                          disabled={!tplObj}
                          title="Preview email template"
                        >
                          <Eye size={15} />
                          Preview
                        </button>
                      </div>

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
                            {runningRuleId === rule.id ? 'Sending...' : 'Send Emails Now'}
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
                  Matched Users{selectedRule ? ` (${userSearch.trim() ? `${filteredMatches.length}/${matchedUsers.length}` : matchedUsers.length})` : ''}
                </button>
                <button
                  className={inspectorTab === 'history' ? 'active' : ''}
                  onClick={() => setInspectorTab('history')}
                >
                  <History size={15} />
                  Send Logs ({recentLogs.length})
                </button>
              </div>

              {inspectorTab === 'matches' ? (
                <div className="followup-inspector-body">
                  {selectedRule ? (
                    <>
                      <div className="followup-inspector-summary">
                        <strong>{selectedRule.name}</strong>
                        <span>
                          Template: <code>{selectedRule.templateKey}</code> ·{' '}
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
                            placeholder="Search matched users by name or email..."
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
                            No users currently match{userSearch ? ` "${userSearch}"` : ' this inactivity day window'}.
                          </p>
                        ) : (
                          filteredMatches.map((user) => (
                            <div key={user.email} className="followup-user-row">
                              <div className="followup-user-info">
                                <strong>{user.fullName}</strong>
                                <span className="followup-user-email">{user.email}</span>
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
                                disabled={sendingEmailKey === user.email}
                                title={`Send ${selectedRule.templateKey} now`}
                              >
                                <Send size={13} />
                                {sendingEmailKey === user.email ? 'Sending' : 'Send'}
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
                      <strong>Select a Follow-up Flow</strong>
                      <p>
                        Click any follow-up flow on the left (or its <strong>View Users</strong> button) to see matching inactive users and send emails individually.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="followup-inspector-body">
                  <div className="followup-user-list">
                    {recentLogs.length === 0 ? (
                      <p className="followup-empty">No automated follow-up emails logged yet.</p>
                    ) : (
                      recentLogs.map((log) => (
                        <div key={log.id} className="followup-log-row">
                          <div className="followup-log-top">
                            <strong>{log.email}</strong>
                            <span className={`followup-log-status status-${log.status}`}>
                              {log.status}
                            </span>
                          </div>
                          <div className="followup-log-meta">
                            <span>{log.ruleName}</span>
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

      <TemplatePreviewDialog
        template={previewTemplate}
        onClose={() => setPreviewTemplate(null)}
      />
    </div>
  );
};
