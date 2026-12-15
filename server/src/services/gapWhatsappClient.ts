export interface GapWhatsappConnectionConfig {
  apiUrl: string;
  apiKey: string;
  waAccountId?: string | null;
}

export interface GapWhatsappAccount {
  id: string;
  name: string | null;
  display_phone_number: string | null;
  phone_number_id: string | null;
  connection_type: string | null;
  status: string | null;
  send_ready: boolean;
}

export interface GapWhatsappTemplate {
  id: string;
  name: string;
  language: string;
  category: string | null;
  status: string;
  components: any[] | null;
}

export type GapWhatsappMessageStatus =
  | 'sent'
  | 'delivered'
  | 'read'
  | 'queued'
  | 'pending'
  | 'failed';

export interface GapWhatsappSendResult {
  success: boolean;
  status?: GapWhatsappMessageStatus | null;
  messageId?: string | null;
  waMessageId?: string | null;
  conversationId?: string | null;
  waAccountId?: string | null;
  error?: string | null;
}

function normalizeGapStatus(raw: unknown): GapWhatsappMessageStatus | null {
  const value = String(raw || '').trim().toLowerCase();
  if (!value) return null;
  if (['failed', 'error', 'rejected', 'undelivered', 'bounced', 'cancelled', 'canceled'].includes(value)) {
    return 'failed';
  }
  if (['delivered'].includes(value)) return 'delivered';
  if (['read', 'seen'].includes(value)) return 'read';
  if (['sent', 'dispatched'].includes(value)) return 'sent';
  if (['queued', 'accepted', 'scheduled', 'enqueued'].includes(value)) return 'queued';
  if (['pending', 'processing', 'sending'].includes(value)) return 'pending';
  return null;
}

function extractGapError(data: any, res?: any): string | null {
  const metaErr = data?.metadata?.error;
  const metaFirstErr = Array.isArray(data?.metadata?.errors) ? data.metadata.errors[0] : null;
  const err =
    data?.error?.message ||
    data?.error_message ||
    data?.failure_reason ||
    data?.status_reason ||
    data?.reason ||
    (typeof data?.error === 'string' ? data.error : null) ||
    data?.metadata?.last_meta_error ||
    metaErr?.message ||
    data?.metadata?.error_message ||
    data?.metadata?.failure_reason ||
    (typeof metaErr === 'string' ? metaErr : null) ||
    metaFirstErr?.message ||
    metaFirstErr?.title ||
    res?.error?.message ||
    (typeof res?.error === 'string' ? res.error : null) ||
    null;
  return err ? String(err).trim() : null;
}

function parseGapMessagePayload(
  res: any,
  fallbackAccountId?: string | null
): GapWhatsappSendResult {
  const data = res?.data ?? res ?? {};
  const messageId = data?.message_id || data?.id || null;
  const waMessageId = data?.wa_message_id || null;
  const conversationId = data?.conversation_id || null;
  const waAccountId = data?.wa_account_id || fallbackAccountId || null;
  const errMsg = extractGapError(data, res);

  if (res?.success === false || res?.ok === false || data?.success === false) {
    return {
      success: false,
      status: 'failed',
      messageId,
      waMessageId,
      conversationId,
      waAccountId,
      error: errMsg || 'GAP WhatsApp API rejected the message.',
    };
  }

  const parsedStatus = normalizeGapStatus(data?.status || data?.message_status || res?.status);
  if (parsedStatus === 'failed' || errMsg) {
    return {
      success: false,
      status: 'failed',
      messageId,
      waMessageId,
      conversationId,
      waAccountId,
      error: errMsg || 'WhatsApp message failed to send.',
    };
  }

  if (parsedStatus === 'sent' || parsedStatus === 'delivered' || parsedStatus === 'read') {
    return {
      success: true,
      status: parsedStatus,
      messageId,
      waMessageId,
      conversationId,
      waAccountId,
      error: null,
    };
  }

  if (parsedStatus === 'queued' || parsedStatus === 'pending') {
    return {
      success: false,
      status: parsedStatus,
      messageId,
      waMessageId,
      conversationId,
      waAccountId,
      error: null,
    };
  }

  // When no explicit status is returned, only treat as 'sent' if a WhatsApp message ID was issued.
  if (waMessageId) {
    return {
      success: true,
      status: 'sent',
      messageId,
      waMessageId,
      conversationId,
      waAccountId,
      error: null,
    };
  }

  if (messageId) {
    return {
      success: false,
      status: 'queued',
      messageId,
      waMessageId: null,
      conversationId,
      waAccountId,
      error: null,
    };
  }

  return {
    success: false,
    status: 'failed',
    messageId: null,
    waMessageId: null,
    conversationId,
    waAccountId,
    error: 'GAP WhatsApp API did not return a message ID.',
  };
}

const DEFAULT_GAP_WHATSAPP_URL = 'https://whatsapp.getaipilot.in';

export function resolveGapWhatsappConnection(
  override?: Partial<GapWhatsappConnectionConfig> | null
): GapWhatsappConnectionConfig {
  const rawUrl = String(
    override?.apiUrl || process.env.GAP_WHATSAPP_API_URL || DEFAULT_GAP_WHATSAPP_URL
  ).trim();
  const apiUrl = rawUrl.replace(/\/+$/, '');
  const apiKey = String(override?.apiKey || process.env.GAP_WHATSAPP_API_KEY || '').trim();
  const waAccountId =
    String(override?.waAccountId || process.env.GAP_WHATSAPP_ACCOUNT_ID || '').trim() || null;

  return { apiUrl, apiKey, waAccountId };
}

/**
 * Normalize phone numbers to E.164 digits (without '+') suitable for GAP_WHATSAPP.
 * Defaults bare 10-digit Indian mobile numbers to '91' prefix.
 */
export function normalizeWhatsappPhone(raw: string | null | undefined): string | null {
  const digits = String(raw || '').replace(/\D+/g, '');
  if (!digits) return null;
  let normalized = digits;
  if (normalized.length === 10 && /^[6-9]/.test(normalized)) {
    normalized = `91${normalized}`;
  } else if (normalized.length === 11 && normalized.startsWith('0') && /^[6-9]/.test(normalized.slice(1))) {
    normalized = `91${normalized.slice(1)}`;
  }
  if (normalized.length < 8 || normalized.length > 15) return null;
  return normalized;
}

async function gapFetch<T = any>(
  conn: GapWhatsappConnectionConfig,
  path: string,
  init: RequestInit = {}
): Promise<T> {
  if (!conn.apiUrl) {
    throw new Error('GAP WhatsApp API URL is not configured.');
  }
  if (!conn.apiKey) {
    throw new Error('GAP WhatsApp API key is not configured. Set GAP_WHATSAPP_API_KEY or configure it in WhatsApp Settings.');
  }

  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${conn.apiKey}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${conn.apiUrl}/api/v1${path}`, {
    ...init,
    headers,
  });

  const payload: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      payload?.error?.message ||
      payload?.message ||
      payload?.error ||
      `GAP WhatsApp API error (${res.status})`;
    const err: any = new Error(errMsg);
    err.statusCode = res.status;
    err.code = payload?.error?.code;
    throw err;
  }

  return payload as T;
}

export async function testGapWhatsappConnection(
  conn: GapWhatsappConnectionConfig
): Promise<{
  identity: Record<string, any>;
  accounts: GapWhatsappAccount[];
  templates: GapWhatsappTemplate[];
}> {
  const [meRes, accountsRes, templatesRes] = await Promise.all([
    gapFetch<{ data: Record<string, any> }>(conn, '/me'),
    gapFetch<{ data: GapWhatsappAccount[] }>(conn, '/accounts').catch(() => ({ data: [] })),
    gapFetch<{ data: GapWhatsappTemplate[] }>(conn, '/templates?limit=100').catch(() => ({ data: [] })),
  ]);

  return {
    identity: meRes?.data || {},
    accounts: Array.isArray(accountsRes?.data) ? accountsRes.data : [],
    templates: Array.isArray(templatesRes?.data) ? templatesRes.data : [],
  };
}

export async function listGapWhatsappAccounts(
  conn: GapWhatsappConnectionConfig
): Promise<GapWhatsappAccount[]> {
  if (!conn.apiKey) return [];
  const res = await gapFetch<{ data: GapWhatsappAccount[] }>(conn, '/accounts');
  return Array.isArray(res?.data) ? res.data : [];
}

export async function listGapWhatsappTemplates(
  conn: GapWhatsappConnectionConfig
): Promise<GapWhatsappTemplate[]> {
  if (!conn.apiKey) return [];
  const res = await gapFetch<{ data: GapWhatsappTemplate[] }>(conn, '/templates?limit=100');
  return Array.isArray(res?.data) ? res.data : [];
}

export async function sendGapWhatsappTemplateMessage(
  conn: GapWhatsappConnectionConfig,
  input: {
    to: string;
    templateName: string;
    language?: string;
    bodyParameters?: Array<string | number>;
    buttonUrlParams?: Array<{ index: number; text: string }>;
    headerMediaUrl?: string | null;
    headerMediaType?: string | null;
    waAccountId?: string | null;
  }
): Promise<GapWhatsappSendResult> {
  let sentTemplatePayload: any = null;
  try {
    const sanitizedBodyParams = Array.isArray(input.bodyParameters)
      ? input.bodyParameters.map((v) =>
          String(v ?? '')
            .replace(/[\r\n\t]+/g, ' ')
            .replace(/\s{2,}/g, ' ')
            .trim() || '-'
        )
      : [];

    const headerMediaUrl = String(input.headerMediaUrl || '').trim();
    const rawHeaderType = String(input.headerMediaType || '').trim().toLowerCase();
    const headerMediaType =
      rawHeaderType === 'image' || rawHeaderType === 'video' || rawHeaderType === 'document'
        ? rawHeaderType
        : undefined;

    const components: any[] = [];
    if (headerMediaUrl) {
      const mediaType = headerMediaType || 'image';
      components.push({
        type: 'header',
        parameters: [{ type: mediaType, [mediaType]: { link: headerMediaUrl } }],
      });
    }
    if (sanitizedBodyParams.length > 0) {
      components.push({
        type: 'body',
        parameters: sanitizedBodyParams.map((text) => ({ type: 'text', text })),
      });
    }
    if (Array.isArray(input.buttonUrlParams)) {
      for (const btn of input.buttonUrlParams) {
        const txt = String(btn?.text || '').trim();
        if (!txt) continue;
        components.push({
          type: 'button',
          sub_type: 'url',
          index: String(btn.index ?? 0),
          parameters: [{ type: 'text', text: txt }],
        });
      }
    }

    const body: Record<string, any> = {
      to: input.to,
      template: {
        name: input.templateName,
        language: String(input.language || 'en_US').trim() || 'en_US',
        ...(sanitizedBodyParams.length > 0 ? { body_parameters: sanitizedBodyParams } : {}),
        ...(headerMediaUrl
          ? {
              header_media_url: headerMediaUrl,
              ...(headerMediaType ? { header_media_type: headerMediaType } : {}),
            }
          : {}),
        ...(components.length > 0 ? { components } : {}),
      },
    };
    const accountId = input.waAccountId || conn.waAccountId;
    if (accountId) body.wa_account_id = accountId;
    sentTemplatePayload = body.template;

    const res = await gapFetch<{ data: any }>(conn, '/messages/template', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    return parseGapMessagePayload(res, accountId);
  } catch (err: any) {
    console.warn('[GapWhatsappClient] Template send failed:', {
      template: input.templateName,
      language: input.language,
      hasHeaderMediaUrl: Boolean(input.headerMediaUrl),
      headerMediaType: input.headerMediaType,
      bodyParamsCount: input.bodyParameters?.length || 0,
      sentTemplatePayload: JSON.stringify(sentTemplatePayload),
      error: err?.message,
    });
    return {
      success: false,
      status: 'failed',
      error: err?.message || 'Failed to send WhatsApp template message.',
    };
  }
}

export async function sendGapWhatsappTextMessage(
  conn: GapWhatsappConnectionConfig,
  input: {
    to: string;
    text: string;
    contactName?: string | null;
    waAccountId?: string | null;
    metadata?: Record<string, any>;
  }
): Promise<GapWhatsappSendResult> {
  try {
    const body: Record<string, any> = {
      to: input.to,
      type: 'text',
      text: input.text,
      ...(input.contactName ? { contact_name: input.contactName } : {}),
      ...(input.metadata ? { metadata: input.metadata } : {}),
    };
    const accountId = input.waAccountId || conn.waAccountId;
    if (accountId) body.wa_account_id = accountId;

    const res = await gapFetch<{ data: any }>(conn, '/messages', {
      method: 'POST',
      body: JSON.stringify(body),
    });

    return parseGapMessagePayload(res, accountId);
  } catch (err: any) {
    return {
      success: false,
      status: 'failed',
      error: err?.message || 'Failed to send WhatsApp text message.',
    };
  }
}

export async function getGapWhatsappMessageStatus(
  conn: GapWhatsappConnectionConfig,
  messageId: string
): Promise<GapWhatsappSendResult | null> {
  if (!conn.apiKey || !messageId) return null;
  try {
    const res = await gapFetch<{ data: any }>(conn, `/messages/${encodeURIComponent(messageId)}`);
    return parseGapMessagePayload(res, conn.waAccountId);
  } catch {
    return null;
  }
}

export async function uploadGapWhatsappMedia(
  conn: GapWhatsappConnectionConfig,
  input: {
    buffer: Buffer;
    fileName: string;
    mimeType: string;
  }
): Promise<{ mediaUrl: string; mediaType: string; fileName: string }> {
  if (!conn.apiUrl) {
    throw new Error('GAP WhatsApp API URL is not configured.');
  }
  if (!conn.apiKey) {
    throw new Error('GAP WhatsApp API key is not configured.');
  }

  const formData = new FormData();
  const blob = new Blob([new Uint8Array(input.buffer)], {
    type: input.mimeType || 'application/octet-stream',
  });
  formData.append('file', blob, input.fileName || 'upload');

  const res = await fetch(`${conn.apiUrl}/api/v1/media`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${conn.apiKey}`,
    },
    body: formData,
  });

  const payload: any = await res.json().catch(() => ({}));
  if (!res.ok || !payload?.data?.media_url) {
    const errMsg =
      payload?.error?.message ||
      payload?.message ||
      payload?.error ||
      `GAP WhatsApp media upload failed (${res.status})`;
    const err: any = new Error(errMsg);
    err.statusCode = res.status;
    throw err;
  }

  return {
    mediaUrl: String(payload.data.media_url),
    mediaType: String(payload.data.media_type || 'image'),
    fileName: String(payload.data.file_name || input.fileName || 'upload'),
  };
}
