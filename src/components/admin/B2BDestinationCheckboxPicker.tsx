'use client';

import React from 'react';
import { Check } from 'lucide-react';
import {
  EDUEXPRESS_ALL_B2B_DESTINATIONS,
  EDUEXPRESS_B2B_LAUNCH_DESTINATIONS,
  formatDestinationsList,
  parseDestinationsList,
} from '@/lib/b2b-portal/commercial-schedule';

interface B2BDestinationCheckboxPickerProps {
  label: string;
  value: string;
  onChange: (nextCsv: string) => void;
  helperText?: string;
}

export function B2BDestinationCheckboxPicker({
  label,
  value,
  onChange,
  helperText,
}: B2BDestinationCheckboxPickerProps) {
  const selectedList = parseDestinationsList(value);
  const selectedSet = new Set(selectedList.map((c) => c.toLowerCase()));
  const launchSet = new Set(EDUEXPRESS_B2B_LAUNCH_DESTINATIONS.map((c) => c.toLowerCase()));
  const launch5Selected =
    selectedList.length === EDUEXPRESS_B2B_LAUNCH_DESTINATIONS.length &&
    EDUEXPRESS_B2B_LAUNCH_DESTINATIONS.every((c) => selectedSet.has(c.toLowerCase()));
  const all13Selected = EDUEXPRESS_ALL_B2B_DESTINATIONS.every((c) =>
    selectedSet.has(c.toLowerCase()),
  );

  const toggleCountry = (country: string) => {
    const low = country.toLowerCase();
    const exists = selectedList.some((c) => c.toLowerCase() === low);
    const next = exists
      ? selectedList.filter((c) => c.toLowerCase() !== low)
      : [...selectedList, country];
    onChange(formatDestinationsList(next));
  };

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-slate-700">{label}</span>
          <span className="rounded-full bg-[#0f3a5c]/10 px-2 py-0.5 text-[10px] font-bold text-[#0f3a5c]">
            {selectedList.length} selected
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChange(formatDestinationsList([...EDUEXPRESS_B2B_LAUNCH_DESTINATIONS]))}
            className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold transition ${
              launch5Selected
                ? 'bg-[#0f3a5c] text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            Launch 5 (Active B2B)
          </button>
          <button
            type="button"
            onClick={() => onChange(formatDestinationsList([...EDUEXPRESS_ALL_B2B_DESTINATIONS]))}
            className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold transition ${
              all13Selected
                ? 'bg-[#0b7a53] text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            All 13 Countries
          </button>
          <button
            type="button"
            onClick={() => onChange('China')}
            className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-slate-600 hover:bg-slate-100"
          >
            China Only
          </button>
          {selectedList.length > 0 && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold text-rose-600 hover:bg-rose-50"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {EDUEXPRESS_ALL_B2B_DESTINATIONS.map((country) => {
          const checked = selectedSet.has(country.toLowerCase());
          const isLaunch = launchSet.has(country.toLowerCase());
          return (
            <button
              key={country}
              type="button"
              onClick={() => toggleCountry(country)}
              aria-pressed={checked}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                checked
                  ? 'border-[#0f3a5c] bg-[#0f3a5c] text-white shadow-2xs'
                  : isLaunch
                    ? 'border-[#0f3a5c]/30 bg-white text-slate-800 hover:border-[#0f3a5c]/60'
                    : 'border-dashed border-slate-300 bg-white/70 text-slate-500 hover:border-slate-400 hover:text-slate-800'
              }`}
            >
              <span
                className={`flex h-3.5 w-3.5 items-center justify-center rounded border ${
                  checked ? 'border-white/40 bg-white/20 text-white' : 'border-slate-300 bg-slate-50'
                }`}
              >
                {checked && <Check className="h-2.5 w-2.5" />}
              </span>
              <span>{country}</span>
            </button>
          );
        })}
      </div>

      <input
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Select checkboxes above or type custom destination list…"
        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-800"
      />
      {helperText && <p className="text-[10.5px] text-slate-500">{helperText}</p>}
    </div>
  );
}
