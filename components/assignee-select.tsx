'use client';

import { useState } from 'react';

import {
  findMatchingAssigneeValue,
  type AssigneeOption,
} from '@/lib/assignees';
import { cn } from '@/lib/utils';

const CUSTOM_OPTION_VALUE = '__CUSTOM_ASSIGNEE__';

export function AssigneeSelect({
  id,
  value,
  onChange,
  options,
  disabled = false,
  placeholder = 'Sorumlu kişi seçin…',
  customPlaceholder = 'Kişi veya ekip adı yazın…',
  ariaLabel,
  className,
}: {
  id?: string;
  value: string;
  onChange: (nextValue: string) => void;
  options: readonly AssigneeOption[];
  disabled?: boolean;
  placeholder?: string;
  customPlaceholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  const [manualMode, setManualMode] = useState(false);

  const teamOptions = options.filter((opt) => opt.group === 'team');
  const subOptions = options.filter((opt) => opt.group === 'subcontractor');
  const trimmedValue = value.trim();
  const matchedOptionValue = findMatchingAssigneeValue(trimmedValue, options);
  const hasLegacyValue = Boolean(trimmedValue && !matchedOptionValue);
  const selectValue = matchedOptionValue ?? (hasLegacyValue ? trimmedValue : '');

  if (manualMode) {
    return (
      <div className="mt-1 space-y-1.5">
        <div className="flex items-center gap-1.5">
          <input
            id={id}
            type="text"
            disabled={disabled}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={customPlaceholder}
            aria-label={ariaLabel}
            className={cn(
              'h-9 min-w-0 flex-1 rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs text-[#263d38] outline-none focus:border-[#4b8571]',
              className,
            )}
          />
          {options.length > 0 ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => setManualMode(false)}
              className="h-9 shrink-0 rounded-lg border border-[#d6e1dc] bg-[#f6f9f7] px-2 text-[10px] font-bold text-[#355249] transition hover:bg-[#e8f2ed]"
            >
              Liste
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <select
      id={id}
      disabled={disabled}
      value={selectValue}
      aria-label={ariaLabel}
      onChange={(event) => {
        const next = event.target.value;
        if (next === CUSTOM_OPTION_VALUE) {
          setManualMode(true);
          return;
        }
        onChange(next);
      }}
      className={cn(
        'mt-1 h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-2 text-xs text-[#263d38] outline-none focus:border-[#4b8571]',
        className,
      )}
    >
      <option value="">{placeholder}</option>
      {hasLegacyValue ? (
        <option value={trimmedValue}>{trimmedValue} (mevcut kayıt)</option>
      ) : null}
      {teamOptions.length > 0 ? (
        <optgroup label="Proje Ekibi (Yetkili Kişiler)">
          {teamOptions.map((opt) => (
            <option key={`team-${opt.value}`} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </optgroup>
      ) : null}
      {subOptions.length > 0 ? (
        <optgroup label="Alt Yükleniciler">
          {subOptions.map((opt) => (
            <option key={`sub-${opt.value}`} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </optgroup>
      ) : null}
      <option value={CUSTOM_OPTION_VALUE}>✎ Diğer (elle yaz)…</option>
    </select>
  );
}
