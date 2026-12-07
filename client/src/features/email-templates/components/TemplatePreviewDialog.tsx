import React, { useState, useEffect, useRef } from 'react';
import { Monitor, Smartphone, X, Check } from 'lucide-react';
import type { EmailTemplate, GalleryTemplate } from '../types/template.types';
import { getTemplateThumbnailHtml } from '../services/templateThumbnail.service';
import { attachOtpClickToCopy } from '../utils/otpPreviewCopy';

type Props = {
  template: EmailTemplate | GalleryTemplate | null;
  onClose: () => void;
  onUse?: () => void;
};

export const TemplatePreviewDialog: React.FC<Props> = ({ template, onClose, onUse }) => {
  const [copiedOtp, setCopiedOtp] = useState<string | null>(null);
  const desktopFrameRef = useRef<HTMLIFrameElement>(null);
  const mobileFrameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!copiedOtp) return;
    const timer = window.setTimeout(() => setCopiedOtp(null), 2200);
    return () => window.clearTimeout(timer);
  }, [copiedOtp]);

  const html = template && 'compiledHtml' in template ? template.compiledHtml : undefined;
  const fallbackMjml = template && 'mjmlContent' in template ? template.mjmlContent : '';
  const srcDoc = template ? getTemplateThumbnailHtml(html || fallbackMjml) : '';

  const bindFrame = (iframe: HTMLIFrameElement | null): boolean => {
    if (!iframe) return false;
    try {
      const doc = iframe.contentWindow?.document;
      if (doc && doc.body) {
        attachOtpClickToCopy(doc, (otp) => setCopiedOtp(otp));
        return doc.documentElement?.dataset.otpDelegated === '1';
      }
    } catch {
      // Ignore cross-origin frame access errors
    }
    return false;
  };

  useEffect(() => {
    if (!template) return;
    let attempts = 0;
    const runBind = () => {
      attempts += 1;
      const d = bindFrame(desktopFrameRef.current);
      const m = bindFrame(mobileFrameRef.current);
      return d && m;
    };

    runBind();
    const interval = window.setInterval(() => {
      const bothBound = runBind();
      if (bothBound && attempts >= 15) {
        window.clearInterval(interval);
      } else if (attempts >= 40) {
        window.clearInterval(interval);
      }
    }, 80);

    return () => window.clearInterval(interval);
  }, [template, srcDoc]);

  if (!template) return null;

  const handleIframeLoad = (event: React.SyntheticEvent<HTMLIFrameElement>) => {
    bindFrame(event.currentTarget);
  };

  return (
    <div className="template-dialog-backdrop" role="presentation" onClick={onClose}>
      <section className="template-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="template-preview-title" onClick={(event) => event.stopPropagation()}>
        <header>
          <div>
            <h2 id="template-preview-title">{template.name}</h2>
            <p>{template.description || template.subject || 'Email template preview'}</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            {copiedOtp && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#ECFDF5', color: '#065F46', border: '1px solid #A7F3D0', borderRadius: '999px', padding: '4px 10px', fontSize: '12px', fontWeight: 600, whiteSpace: 'nowrap' }}>
                <Check size={13} /> Copied: {copiedOtp}
              </span>
            )}
            <button className="icon-btn" type="button" onClick={onClose} aria-label="Close preview"><X size={18} /></button>
          </div>
        </header>
        <div className="template-preview-grid">
          <div>
            <span className="template-device-label"><Monitor size={15} /> Desktop</span>
            <iframe ref={desktopFrameRef} title={`${template.name} desktop preview`} srcDoc={srcDoc} onLoad={handleIframeLoad} />
          </div>
          <div>
            <span className="template-device-label"><Smartphone size={15} /> Mobile</span>
            <iframe ref={mobileFrameRef} title={`${template.name} mobile preview`} srcDoc={srcDoc} className="mobile" onLoad={handleIframeLoad} />
          </div>
        </div>
        <footer>
          <div className="email-template-meta-row">
            <span>{template.category}</span>
            <span>{template.industry}</span>
          </div>
          {onUse && <button type="button" className="btn-primary" onClick={onUse}>Use Template</button>}
        </footer>
      </section>
    </div>
  );
};
