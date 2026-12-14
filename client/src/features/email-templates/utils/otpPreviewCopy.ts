function execCommandCopyInDoc(value: string, targetDoc: Document | null | undefined): boolean {
  if (!targetDoc?.body) return false;
  const textarea = targetDoc.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.cssText =
    'position:fixed;top:0;left:0;width:2em;height:2em;padding:0;border:none;outline:none;box-shadow:none;background:transparent;opacity:0.001;font-size:16px;z-index:2147483647;';
  const prevFocus = targetDoc.activeElement as HTMLElement | null;
  targetDoc.body.appendChild(textarea);

  textarea.focus({ preventScroll: true });
  textarea.select();
  textarea.setSelectionRange(0, value.length);

  let ok = false;
  try {
    ok = targetDoc.execCommand('copy');
  } catch {
    ok = false;
  }

  targetDoc.body.removeChild(textarea);
  if (prevFocus && typeof prevFocus.focus === 'function') {
    try {
      prevFocus.focus({ preventScroll: true });
    } catch {
      // Ignore focus restoration errors
    }
  }
  return ok;
}

function copyToClipboard(value: string, fallbackDoc: Document): void {
  const copiedInFrame = execCommandCopyInDoc(value, fallbackDoc);
  if (!copiedInFrame && window.document && window.document !== fallbackDoc) {
    execCommandCopyInDoc(value, window.document);
  }
  const clip = fallbackDoc.defaultView?.navigator?.clipboard || window.navigator?.clipboard;
  if (window.isSecureContext && clip?.writeText) {
    clip.writeText(value).catch(() => {});
  }
}

function selectOtpElementText(el: HTMLElement, doc: Document): void {
  const selection = doc.defaultView?.getSelection();
  if (!selection) return;
  try {
    const range = doc.createRange();
    range.selectNodeContents(el);
    selection.removeAllRanges();
    selection.addRange(range);
  } catch {
    // Ignore selection errors
  }
}

function showInlineCopiedBadge(el: HTMLElement, doc: Document): void {
  const next = el.nextElementSibling as HTMLElement | null;
  let badge: HTMLElement;
  if (next && next.dataset.otpFeedback === '1') {
    badge = next;
  } else {
    badge = doc.createElement('span');
    badge.dataset.otpFeedback = '1';
    const isBlock =
      doc.defaultView?.getComputedStyle(el).display === 'block' ||
      el.tagName === 'DIV';
    badge.style.cssText = isBlock
      ? 'display:inline-block;margin:6px auto 0 auto;padding:3px 10px;border-radius:999px;background:#065F46;color:#FFFFFF;font-size:11px;font-weight:700;letter-spacing:0.03em;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;'
      : 'display:inline-block;margin-left:8px;padding:2px 9px;border-radius:999px;background:#065F46;color:#FFFFFF;font-size:11px;font-weight:700;letter-spacing:0.03em;vertical-align:middle;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;';
    el.insertAdjacentElement('afterend', badge);
  }

  badge.textContent = 'Copied!';
  badge.style.display = 'inline-block';

  const prevTimer = Number(el.dataset.otpTimer || '0');
  if (prevTimer) window.clearTimeout(prevTimer);

  const timerId = window.setTimeout(() => {
    badge.style.display = 'none';
  }, 2000);
  el.dataset.otpTimer = String(timerId);
}

function extractOtpValue(el: HTMLElement): string {
  const raw = (el.textContent || '').replace(/\s+/g, ' ').trim();
  return /^\d+(?:\s+\d+)+$/.test(raw) ? raw.replace(/\s+/g, '') : raw;
}

/**
 * Attaches click-to-select and copy behavior to OTP elements inside preview iframes.
 */
export function attachOtpClickToCopy(
  doc: Document | null | undefined,
  onCopied: (otp: string) => void
): void {
  if (!doc || !doc.body) return;

  const otpSelector = '[data-otp-copy="true"], .otp-display, .otp-code, .otp-token, .otp-text';

  doc.querySelectorAll<HTMLElement>(otpSelector).forEach((el) => {
    if (el.dataset.otpStyled === '1') return;
    el.dataset.otpStyled = '1';
    el.style.cursor = 'pointer';
    el.style.userSelect = 'all';
    (el.style as unknown as Record<string, string>).webkitUserSelect = 'all';
    (el.style as unknown as Record<string, string>).mozUserSelect = 'all';
    (el.style as unknown as Record<string, string>).webkitTapHighlightColor = 'transparent';
    el.setAttribute('title', 'Click to select & copy OTP');
  });

  if (doc.documentElement?.dataset.otpDelegated === '1') return;
  if (doc.documentElement) {
    doc.documentElement.dataset.otpDelegated = '1';
  }

  doc.addEventListener('click', (event) => {
    const rawTarget = event.target;
    const target = rawTarget instanceof doc.defaultView!.Element
      ? rawTarget
      : (rawTarget as Node | null)?.parentElement;
    if (!target) return;

    const otpEl = target.closest<HTMLElement>(otpSelector);
    if (otpEl) {
      const value = extractOtpValue(otpEl);
      if (!value) return;
      copyToClipboard(value, doc);
      selectOtpElementText(otpEl, doc);
      showInlineCopiedBadge(otpEl, doc);
      onCopied(value);
    }
  });
}
