import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface SearchableTemplateOption {
  id: string;
  key: string;
  name: string;
  category: string;
  subject: string;
}

interface TemplateSearchSelectProps {
  templates: SearchableTemplateOption[];
  value: string;
  onChange: (templateKey: string) => void;
}

export const TemplateSearchSelect: React.FC<TemplateSearchSelectProps> = ({
  templates,
  value,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => templates.find((t) => t.key === value) || null,
    [templates, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.key.toLowerCase().includes(q) ||
        (t.subject || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q)
    );
  }, [templates, query]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div
      className={`tpl-select ${open ? 'is-open' : ''}`}
      ref={rootRef}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="tpl-select-trigger"
        onClick={() => {
          setQuery('');
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <div className="tpl-select-value">
          <strong className="tpl-select-name">
            {selected ? selected.name : value || 'Choose an email template...'}
          </strong>
          {selected && <span className="tpl-select-key">{selected.key}</span>}
        </div>
        <ChevronDown size={16} className="tpl-select-chevron" />
      </button>

      {open && (
        <div className="tpl-select-popover" role="listbox">
          <div className="tpl-select-search-wrap">
            <Search size={14} className="tpl-select-search-icon" />
            <input
              ref={inputRef}
              type="text"
              className="tpl-select-search-input"
              placeholder={`Search ${templates.length} templates by name, subject, or key...`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="tpl-select-search-clear"
                onClick={() => setQuery('')}
                aria-label="Clear template search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="tpl-select-list">
            {filtered.length === 0 ? (
              <div className="tpl-select-empty">No templates match &ldquo;{query}&rdquo;</div>
            ) : (
              filtered.map((tpl) => {
                const isActive = tpl.key === value;
                return (
                  <button
                    key={tpl.key}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    className={`tpl-select-option ${isActive ? 'is-active' : ''}`}
                    onClick={() => {
                      onChange(tpl.key);
                      setOpen(false);
                    }}
                  >
                    <div className="tpl-select-option-main">
                      <div className="tpl-select-option-title">
                        <strong>{tpl.name}</strong>
                        <span className="tpl-select-cat">{tpl.category}</span>
                      </div>
                      <span className="tpl-select-option-sub">
                        {tpl.subject ? `${tpl.subject} · ` : ''}
                        <code>{tpl.key}</code>
                      </span>
                    </div>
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
