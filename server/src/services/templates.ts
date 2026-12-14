import { supabase } from '../supabase.js';
import { addResponsiveEmailFixes } from './responsiveEmail.js';

const TEMPLATE_KEY_ALIASES: Record<string, string> = {
  quickpost_welcome: 'auth_welcome',
  quickpost_auth: 'auth_welcome',
  quickpost_publish: 'broadcast_notification',
  quickpost_broadcast: 'broadcast_notification',
  socialpilot_broadcast: 'broadcast_notification',
  quickpost_account: 'account_connected',
  quickpost_autodm: 'automation_created',
  autodm: 'automation_created',
  wap_welcome: 'gap_whatsapp_welcome',
  wap_onboard: 'gap_whatsapp_welcome',
  wap_otp: 'gap_whatsapp_otp',
  wap_verify: 'gap_whatsapp_otp',
  wap_broadcast: 'broadcast_success',
  socialpilot_whatsapp: 'broadcast_success',
  gap_whatsapp_broadcast: 'broadcast_success',
};

function resolveCanonicalKeys(templateKey: string): string[] {
  const raw = String(templateKey || '').trim();
  const lower = raw.toLowerCase();
  const candidates = new Set<string>();
  if (raw) candidates.add(raw);
  if (lower) candidates.add(lower);
  if (TEMPLATE_KEY_ALIASES[lower]) {
    candidates.add(TEMPLATE_KEY_ALIASES[lower]);
  }
  for (const [alias, canonical] of Object.entries(TEMPLATE_KEY_ALIASES)) {
    if (lower.includes(alias)) candidates.add(canonical);
  }
  return Array.from(candidates);
}

export async function renderTemplate(
  templateKey: string,
  variables: Record<string, any>
): Promise<{ subject: string; html: string }> {
  const normalizedVariables = withDefaultTemplateVariables(variables);

  try {
    // Attempt to lookup template by ID or key/alias from database
    let dbRow: any = null;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(templateKey || '').trim());

    if (isUuid) {
      const { data: byId } = await supabase
        .from('email_templates')
        .select('id, key, name, subject, compiled_html, mjml_content, current_version_id')
        .eq('id', templateKey.trim())
        .is('deleted_at', null)
        .maybeSingle();
      if (byId) dbRow = byId;
    }

    if (!dbRow) {
      for (const candidateKey of resolveCanonicalKeys(templateKey)) {
        const { data: byKeyRows } = await supabase
          .from('email_templates')
          .select('id, key, name, subject, compiled_html, mjml_content, current_version_id, updated_at')
          .eq('key', candidateKey)
          .is('deleted_at', null)
          .order('updated_at', { ascending: false })
          .limit(1);
        if (byKeyRows && byKeyRows.length > 0) {
          dbRow = byKeyRows[0];
          break;
        }
      }
    }

    if (dbRow) {
      let html = dbRow.compiled_html || '';
      let subject = dbRow.subject || dbRow.name || '';

      // Prefer latest version only when compiled_html is missing
      if (!html) {
        const { data: latestVer } = await supabase
          .from('template_versions')
          .select('subject, html_source')
          .eq('template_id', dbRow.id)
          .order('version_number', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (latestVer) {
          if (latestVer.html_source) html = latestVer.html_source;
          if (latestVer.subject) subject = latestVer.subject;
        }
      }

      if (!html && dbRow.current_version_id) {
        const { data: ver } = await supabase
          .from('template_versions')
          .select('subject, html_source')
          .eq('id', dbRow.current_version_id)
          .maybeSingle();
        if (ver) {
          if (ver.html_source) html = ver.html_source;
          if (ver.subject) subject = ver.subject;
        }
      }

      if (html) {
        return {
          subject: interpolateVariables(subject, normalizedVariables),
          html: addResponsiveEmailFixes(interpolateVariables(html, normalizedVariables)),
        };
      }
    }
  } catch (err) {
    console.warn('[renderTemplate] Database lookup exception:', err);
  }

  // Fallback Templates if not found in DB
  let finalSubject = '';
  let finalHtml = '';

  const campaignName = normalizedVariables.campaign_name || normalizedVariables.campaignName || 'Announcement Blast';
  const name = normalizedVariables.full_name || normalizedVariables.name || normalizedVariables.email?.split('@')[0] || 'Member';

  const k = (templateKey || '').toLowerCase();

  if (k === 'auth_welcome' || k.includes('quickpost_welcome') || k.includes('quickpost_auth')) {
    finalSubject = 'Welcome to SocialPilot';
    finalHtml = `
      <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; width: 100%; margin: 0; background: #ffffff; padding: 0;">
        <div style="background: #ffffff; overflow: hidden;">
          <div style="background: linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%); padding: 32px 24px; text-align: left; color: #ffffff;">
            <h1 style="font-size: 24px; font-weight: 800; margin: 0 0 8px 0; color: #ffffff;">Welcome Aboard, ${name}!</h1>
            <p style="font-size: 14px; color: #c7d2fe; margin: 0; max-width: 520px;">Your social broadcasting superpower is ready. Start publishing, scheduling, and automating post campaigns in seconds.</p>
          </div>
          <div style="padding: 28px 24px;">
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 20px; margin-bottom: 24px;">
              <h3 style="font-size: 15px; font-weight: 700; color: #1e293b; margin: 0 0 16px 0;">What you can do right now:</h3>
              <div style="display: flex; gap: 12px; margin-bottom: 14px;">
                <div style="background: #e0e7ff; color: #4338ca; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px; flex-shrink: 0; line-height: 28px; text-align: center;">1</div>
                <div>
                  <strong style="font-size: 14px; color: #1e293b;">Connect Social Accounts</strong>
                  <p style="font-size: 13px; color: #64748b; margin: 2px 0 0 0;">Link Instagram, LinkedIn, X (Twitter), and Facebook in one click.</p>
                </div>
              </div>
              <div style="display: flex; gap: 12px; margin-bottom: 14px;">
                <div style="background: #e0e7ff; color: #4338ca; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px; flex-shrink: 0; line-height: 28px; text-align: center;">2</div>
                <div>
                  <strong style="font-size: 14px; color: #1e293b;">Create & Schedule Campaigns</strong>
                  <p style="font-size: 13px; color: #64748b; margin: 2px 0 0 0;">Draft posts with AI assistance and schedule multi-channel blasts.</p>
                </div>
              </div>
              <div style="display: flex; gap: 12px;">
                <div style="background: #e0e7ff; color: #4338ca; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px; flex-shrink: 0; line-height: 28px; text-align: center;">3</div>
                <div>
                  <strong style="font-size: 14px; color: #1e293b;">Enable AutoDM Automations</strong>
                  <p style="font-size: 13px; color: #64748b; margin: 2px 0 0 0;">Automatically send DMs to users who comment on your posts.</p>
                </div>
              </div>
            </div>
            <div style="text-align: center; margin: 24px 0 12px 0;">
              <a href="https://social.getaipilot.in/dashboard" style="display: inline-block; background: linear-gradient(135deg, #4f46e5 0%, #6366f1 100%); color: #ffffff; font-size: 15px; font-weight: 700; text-decoration: none; padding: 13px 32px; border-radius: 8px; box-shadow: 0 4px 14px rgba(79, 70, 229, 0.35);">
                Launch SocialPilot Dashboard &rarr;
              </a>
            </div>
          </div>
          <div style="background: #fafafa; border-top: 1px solid #e2e8f0; padding: 20px; text-align: center;">
            <p style="font-size: 12px; color: #64748b; margin: 0;">Account Status: <strong style="color: #10b981;">Active</strong> &bull; SuperMailBox Infrastructure</p>
          </div>
        </div>
      </div>
    `;
  } else if (k === 'broadcast_notification' || k.includes('quickpost_publish') || k.includes('quickpost_broadcast') || k.includes('socialpilot_broadcast')) {
    finalSubject = 'Post Published Notice';
    finalHtml = `
      <div style="margin:0;padding:0;background-color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0;background-color:#ffffff;">
          <tr>
            <td style="background-color:#111827;padding:24px 20px;">
              <p style="margin:0 0 6px 0;font-size:11px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:#9ca3af;">Social Broadcast</p>
              <h1 style="margin:0 0 6px 0;font-size:20px;font-weight:600;line-height:1.3;color:#ffffff;letter-spacing:-0.02em;">Post Successfully Published</h1>
              <p style="margin:0;font-size:14px;line-height:1.55;color:#d1d5db;">Hi ${name}, your social broadcast campaign <strong style="color:#ffffff;font-weight:600;">{{campaign_name}}</strong> has been published across your connected channels.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:24px;">
                <tr>
                  <td style="padding:10px 0;font-size:13px;color:#6b7280;border-bottom:1px solid #f1f5f9;">Campaign</td>
                  <td align="right" style="padding:10px 0;font-size:13px;color:#111827;font-weight:500;border-bottom:1px solid #f1f5f9;text-align:right;">{{campaign_name}}</td>
                </tr>
                <tr>
                  <td style="padding:10px 0;font-size:13px;color:#6b7280;border-bottom:1px solid #f1f5f9;">Published by</td>
                  <td align="right" style="padding:10px 0;font-size:13px;color:#111827;font-weight:500;border-bottom:1px solid #f1f5f9;text-align:right;">${name}</td>
                </tr>
                <tr>
                  <td style="padding:10px 0;font-size:13px;color:#6b7280;border-bottom:1px solid #f1f5f9;">Channels</td>
                  <td align="right" style="padding:10px 0;font-size:13px;color:#111827;font-weight:500;border-bottom:1px solid #f1f5f9;text-align:right;">Connected Social Accounts</td>
                </tr>
                <tr>
                  <td style="padding:10px 0;font-size:13px;color:#6b7280;border-bottom:1px solid #f1f5f9;">Status</td>
                  <td align="right" style="padding:10px 0;font-size:13px;color:#16a34a;font-weight:500;border-bottom:1px solid #f1f5f9;text-align:right;">Live</td>
                </tr>
              </table>
              <div style="text-align:center;">
                <a href="https://social.getaipilot.in/broadcasts" style="display:inline-block;background-color:#111827;color:#ffffff;font-size:13.5px;font-weight:500;text-decoration:none;padding:10px 18px;border-radius:6px;">View Analytics</a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 20px;border-top:1px solid #f1f5f9;font-size:12px;color:#9ca3af;">
              GetAiPilot &middot; SocialPilot
            </td>
          </tr>
        </table>
      </div>
    `;
  } else if (k === 'account_connected' || k.includes('quickpost_account')) {
    finalSubject = 'Social Account Connected';
    finalHtml = `
      <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; width: 100%; margin: 0; background: #ffffff; padding: 0;">
        <div style="background: #ffffff; overflow: hidden;">
          <div style="background: linear-gradient(135deg, #1e1b4b 0%, #312e81 100%); padding: 32px 24px; color: #ffffff;">
            <h1 style="font-size: 22px; font-weight: 800; margin: 0 0 6px 0; color: #ffffff;">New Channel Connected!</h1>
            <p style="font-size: 14px; color: #c7d2fe; margin: 0;">Hey ${name}, your <strong>{{platform}}</strong> account is ready to publish.</p>
          </div>
          <div style="padding: 28px 24px;">
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 24px;">
              <p style="font-size: 15px; color: #1e293b; margin: 0 0 12px 0;">You can now schedule posts, auto-publish campaigns, and track analytics for <strong>{{platform}}</strong>.</p>
              <span style="display: inline-block; background: #e0e7ff; color: #3730a3; font-size: 13px; font-weight: 700; padding: 6px 16px; border-radius: 20px;">Channel Status: Active</span>
            </div>
            <div style="text-align: center;">
              <a href="https://social.getaipilot.in/accounts" style="display: inline-block; background: #4f46e5; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; padding: 12px 28px; border-radius: 8px;">View All Connected Accounts &rarr;</a>
            </div>
          </div>
          <div style="background: #fafafa; border-top: 1px solid #e2e8f0; padding: 16px; text-align: center;">
            <p style="font-size: 12px; color: #94a3b8; margin: 0;">SocialPilot Engine &bull; SuperMailBox CPaaS</p>
          </div>
        </div>
      </div>
    `;
  } else if (k === 'automation_created' || k.includes('quickpost_autodm') || k.includes('autodm')) {
    finalSubject = 'AutoDM Automation Active';
    finalHtml = `
      <div style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; width: 100%; margin: 0; background: #ffffff; padding: 0;">
        <div style="background: #ffffff; overflow: hidden;">
          <div style="background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%); padding: 32px 24px; color: #ffffff;">
            <h1 style="font-size: 22px; font-weight: 800; margin: 0 0 6px 0; color: #ffffff;">New AutoDM Engine Configured!</h1>
            <p style="font-size: 14px; color: #cbd5e1; margin: 0;">Your automation rule <strong>{{automation_name}}</strong> is now active and responding to triggers.</p>
          </div>
          <div style="padding: 28px 24px;">
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
              <div style="display: flex; justify-content: space-between; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0; margin-bottom: 12px;">
                <span style="font-size: 13px; color: #64748b;">Automation Rule:</span>
                <strong style="font-size: 14px; color: #1e293b;">{{automation_name}}</strong>
              </div>
              <div style="display: flex; justify-content: space-between;">
                <span style="font-size: 13px; color: #64748b;">Trigger Condition:</span>
                <strong style="font-size: 14px; color: #4f46e5;">{{trigger_type}}</strong>
              </div>
            </div>
            <div style="text-align: center; margin-top: 28px;">
              <a href="https://social.getaipilot.in/autodm" style="display: inline-block; background: #4f46e5; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; padding: 12px 28px; border-radius: 8px;">Manage AutoDM Automations &rarr;</a>
            </div>
          </div>
          <div style="background: #fafafa; border-top: 1px solid #e2e8f0; padding: 16px; text-align: center;">
            <p style="font-size: 12px; color: #94a3b8; margin: 0;">SocialPilot AutoDM Engine &bull; SuperMailBox CPaaS</p>
          </div>
        </div>
      </div>
    `;
  } else if (k.includes('wap_welcome') || k.includes('gap_whatsapp_welcome') || k.includes('wap_onboard')) {
    finalSubject = 'WhatsApp Automation Welcome';
    finalHtml = `
      <div style="font-family: Inter, sans-serif; width: 100%; margin: 0; background: #ffffff; padding: 0;">
        <div style="background: linear-gradient(135deg, #064e3b 0%, #0d9488 50%, #10b981 100%); color: #ffffff; padding: 28px 24px;">
          <h3 style="margin: 0 0 8px 0; font-size: 22px; color: #ffffff;">Automate WhatsApp at Scale!</h3>
          <p style="margin: 0; font-size: 14px; color: #ccfbf1;">Hi <strong>${name}</strong>, your WhatsApp Automation engine is configured.</p>
        </div>
        <div style="padding: 24px;">
          <p style="background: #f0fdf4; border: 1px solid #bbf7d0; color: #166534; padding: 14px; border-radius: 8px; margin: 0 0 16px 0; font-size: 13.5px;">Your account setup is complete. Connect your WhatsApp Cloud API number and start receiving real-time autonomous updates.</p>
          <p style="font-size: 12px; color: #64748b; margin: 0;">WhatsApp Automation &bull; SuperMailBox CPaaS</p>
        </div>
      </div>
    `;
  } else if (k.includes('wap_otp') || k.includes('gap_whatsapp_otp') || k.includes('wap_verify')) {
    finalSubject = 'WhatsApp Security Code';
    finalHtml = `
      <div style="font-family: Inter, sans-serif; max-width: 500px; margin: 0 auto; background: #128c7e; color: #ffffff; padding: 24px; border-radius: 16px; text-align: center;">
        <h3 style="margin-top: 0; color: #25d366;">🔒 WhatsApp Authentication Code</h3>
        <p>Hello ${name}, your security code for GetAiPilot WhatsApp login is:</p>
        <div data-otp-copy="true" title="Click to copy OTP" style="background: #075e54; padding: 16px; border-radius: 12px; font-size: 32px; font-weight: bold; letter-spacing: 6px; margin: 16px 0; color: #25d366; cursor: pointer; user-select: all; -webkit-user-select: all; -moz-user-select: all;">
          {{otp_code}}
        </div>
        <p style="font-size: 13px; opacity: 0.9;">Code valid for 10 minutes. Do not share this code.</p>
      </div>
    `;
  } else if (k.includes('wap_broadcast') || k.includes('socialpilot_whatsapp') || k.includes('gap_whatsapp_broadcast')) {
    finalSubject = 'Social Broadcast Published';
    finalHtml = `
      <div style="font-family: Inter, sans-serif; max-width: 500px; margin: 0 auto; background: #0f2027; color: #ffffff; padding: 24px; border-radius: 16px; border: 1px solid #25d366;">
        <h3 style="margin-top: 0; color: #25d366;">📢 SocialPilot WhatsApp Notification</h3>
        <p>Hey ${name}, your social broadcast campaign <strong>{{campaign_name}}</strong> is now published across channels!</p>
        <div style="background: rgba(37, 211, 102, 0.1); border-left: 4px solid #25d366; padding: 12px; margin: 16px 0;">
          <p style="margin: 0; font-size: 14px;">Total WhatsApp Audience Reached: <strong>{{audience_count}}</strong></p>
        </div>
      </div>
    `;
  } else {
    // Default fallback
    finalSubject = `${campaignName}`;
    finalHtml = `
      <div style="font-family: Inter, -apple-system, sans-serif; max-width: 600px; margin: 0 auto; background: #0A0A0C; color: #E5E1E4; padding: 40px; border-radius: 16px; border: 1px solid #2A2A2C;">
        <div style="margin-bottom: 24px;">
          <span style="background: #0052FF; color: white; padding: 8px 18px; border-radius: 999px; font-weight: 700; font-size: 14px;">SupermailBox CPaaS</span>
        </div>
        <h1 style="color: #FFFFFF; font-size: 24px; margin-bottom: 16px;">${campaignName}</h1>
        <p style="color: #C7C4D7; font-size: 16px; line-height: 1.6;">Hi <strong style="color: #FFFFFF;">${name}</strong>,</p>
        <p style="color: #C7C4D7; font-size: 16px; line-height: 1.6;">
          You have a new notification or update.
        </p>
        <p style="color: #8E8D9E; font-size: 13px; border-top: 1px solid #2A2A2C; padding-top: 20px; margin-top: 36px;">
          Sent to ${normalizedVariables.email || 'you'} via SupermailBox Dedicated Messaging Infrastructure
        </p>
      </div>
    `;
  }

  return {
    subject: interpolateVariables(finalSubject, normalizedVariables),
    html: addResponsiveEmailFixes(interpolateVariables(finalHtml, normalizedVariables))
  };
}

function interpolateVariables(source: string, variables: Record<string, any>): string {
  return source.replace(/\{\{\s*\.?\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
    return variables[key] !== undefined ? String(variables[key]) : match;
  });
}

function nonEmptyStr(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return undefined;
  return trimmed;
}

function extractNameFromEmbeddedContent(variables: Record<string, any>): string | undefined {
  const subject = nonEmptyStr(variables.subject);
  if (subject) {
    const subjMatch = subject.match(/^(?:welcome(?:\s+to\s+[^,]+)?|hi|hello|hey),\s*([^!?\r\n🚀]+?)(?:[!?\s🚀]*)$/i);
    if (subjMatch?.[1]) {
      const candidate = subjMatch[1].trim();
      if (candidate.length >= 2 && candidate.length <= 60 && !candidate.includes('{{')) {
        return candidate;
      }
    }
  }

  const rawHtml = nonEmptyStr(variables.html);
  if (rawHtml) {
    const htmlMatch = rawHtml.match(/<p[^>]*>\s*(?:Hey|Hi|Hello)\s+([^<,\r\n]{2,60}?),/i);
    if (htmlMatch?.[1]) {
      const candidate = htmlMatch[1].trim();
      if (!candidate.includes('{{')) return candidate;
    }
  }

  return undefined;
}

export function resolvePreferredRecipientName(
  variables: Record<string, any> = {},
  fallbackEmail?: string
): string | undefined {
  const email =
    nonEmptyStr(variables.email) ||
    nonEmptyStr(variables.Email) ||
    nonEmptyStr(fallbackEmail);
  const emailLocal = email && email.includes('@') ? email.split('@')[0] : undefined;

  const explicit =
    nonEmptyStr(variables.name) ||
    nonEmptyStr(variables.full_name) ||
    nonEmptyStr(variables.fullName) ||
    nonEmptyStr(variables.Name) ||
    nonEmptyStr(variables.userName) ||
    nonEmptyStr(variables.username) ||
    nonEmptyStr(variables.customer_name) ||
    nonEmptyStr(variables.customerName) ||
    nonEmptyStr(variables.first_name) ||
    nonEmptyStr(variables.firstName) ||
    nonEmptyStr(variables.FirstName);

  const embedded = extractNameFromEmbeddedContent(variables);
  const recipientName = nonEmptyStr(variables.recipientName);

  // If caller only passed raw email local-part as recipientName, prefer a richer embedded name (e.g. from subject/html)
  if (explicit) return explicit;
  if (embedded) return embedded;
  if (recipientName) return recipientName;
  return emailLocal;
}

export function withDefaultTemplateVariables(variables: Record<string, any> = {}): Record<string, any> {
  const confirmationUrl =
    variables.ConfirmationURL ||
    variables.confirmation_url ||
    variables.confirmationUrl ||
    variables.verify_url ||
    variables.verifyUrl;

  const email =
    nonEmptyStr(variables.email) ||
    nonEmptyStr(variables.Email);

  const resolvedName = resolvePreferredRecipientName(variables, email);
  const resolvedFirstName =
    nonEmptyStr(variables.first_name) ||
    nonEmptyStr(variables.firstName) ||
    (resolvedName ? resolvedName.split(/\s+/)[0] : undefined);

  return {
    ...variables,
    ...(email ? { email: nonEmptyStr(variables.email) || email, Email: nonEmptyStr(variables.Email) || email } : {}),
    ...(resolvedName
      ? {
          name: nonEmptyStr(variables.name) || resolvedName,
          Name: nonEmptyStr(variables.Name) || resolvedName,
          full_name: nonEmptyStr(variables.full_name) || nonEmptyStr(variables.fullName) || resolvedName,
          fullName: nonEmptyStr(variables.fullName) || nonEmptyStr(variables.full_name) || resolvedName,
          userName: nonEmptyStr(variables.userName) || resolvedName,
          customer_name: nonEmptyStr(variables.customer_name) || resolvedName,
        }
      : {}),
    ...(resolvedFirstName
      ? {
          first_name: nonEmptyStr(variables.first_name) || resolvedFirstName,
          firstName: nonEmptyStr(variables.firstName) || resolvedFirstName,
        }
      : {}),
    current_year: nonEmptyStr(variables.current_year) || String(new Date().getFullYear()),
    unsubscribe_url: nonEmptyStr(variables.unsubscribe_url) || 'https://getaipilot.in',
    ConfirmationURL: confirmationUrl,
    confirmation_url: confirmationUrl,
    confirmationUrl: confirmationUrl,
    verify_url: confirmationUrl,
    verifyUrl: confirmationUrl
  };
}
