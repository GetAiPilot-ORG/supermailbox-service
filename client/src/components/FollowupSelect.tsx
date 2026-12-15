import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface FollowupSelectOption {
  value: string;
  label: string;
  description?: string;
}

interface FollowupSelectProps {
  value: string;
  options: FollowupSelectOption[];
  placeholder?: string;
  onChange: (value: string) => void;
}

/**
 * Custom styled dropdown replacing native <select> elements in follow-up pages.
 */
export const FollowupSelect: React.FC<FollowupSelectProps> = ({
  value,
  options,
  placeholder = 'Select...',
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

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
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const selected = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value]
  );

  return (
    <div ref={rootRef} className={`tpl-select wa-select ${open ? 'is-open' : ''}`}>
      <button
        type="button"
        className="tpl-select-trigger wa-select-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span className="wa-select-value">{selected ? selected.label : placeholder}</span>
        <ChevronDown size={14} className="tpl-select-chevron" />
      </button>

      {open && (
        <div className="tpl-select-popover wa-select-popover" role="listbox">
          <div className="wa-select-list">
            {options.map((opt) => {
              const isActive = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  className={`wa-select-option ${isActive ? 'is-active' : ''}`}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                >
                  <span className="wa-select-option-text">
                    <span className="wa-select-option-label">{opt.label}</span>
                    {opt.description && (
                      <span className="wa-select-option-desc">{opt.description}</span>
                    )}
                  </span>
                  {isActive && <Check size={14} className="tpl-select-check" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
