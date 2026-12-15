import React, { useEffect, useState } from 'react';

interface FollowupNumericInputProps {
  value: number | null;
  min?: number;
  max?: number;
  fallback?: number;
  nullable?: boolean;
  placeholder?: string;
  onChange: (nextValue: number | null) => void;
}

/**
 * Numeric input without browser spin buttons that allows clearing "0" while typing
 * and normalizes/clamps the value on blur.
 */
export const FollowupNumericInput: React.FC<FollowupNumericInputProps> = ({
  value,
  min = 0,
  max = 3650,
  fallback = min,
  nullable = false,
  placeholder,
  onChange,
}) => {
  const [draft, setDraft] = useState<string>(value === null || value === undefined ? '' : String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(value === null || value === undefined ? '' : String(value));
    }
  }, [value, focused]);

  const clamp = (num: number) => Math.max(min, Math.min(max, num));

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      placeholder={placeholder}
      value={draft}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        const cleaned = e.target.value.replace(/\D+/g, '');
        setDraft(cleaned);
        if (cleaned === '') {
          if (nullable) onChange(null);
          return;
        }
        onChange(clamp(Number(cleaned)));
      }}
      onBlur={() => {
        setFocused(false);
        if (draft === '') {
          if (nullable) {
            onChange(null);
            setDraft('');
          } else {
            const safe = clamp(fallback);
            onChange(safe);
            setDraft(String(safe));
          }
          return;
        }
        const safe = clamp(Number(draft));
        onChange(safe);
        setDraft(String(safe));
      }}
    />
  );
};
