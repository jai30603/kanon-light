import React from 'react';
import { VERDICT_MAP } from '../data/mockData';

const ICONS = {
  goated: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" />
    </svg>
  ),
  master: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3l8 6-8 12L4 9z" />
    </svg>
  ),
  solid: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12l5 5 9-10" />
    </svg>
  ),
  once: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
  notme: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12h8" />
    </svg>
  ),
  skip: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  ),
};

export function VerdictTierIcon({ tierKey }) {
  return ICONS[tierKey] || null;
}

export default function VerdictPicker({ value, onChange }) {
  const keys = ['goated', 'master', 'solid', 'once', 'notme', 'skip'];
  const current = value ? VERDICT_MAP[value] : null;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <div className="pk-group" role="group" aria-label="Choose your verdict">
        {keys.map((k) => {
          const t = VERDICT_MAP[k];
          const isOn = value === k;
          return (
            <button
              key={k}
              type="button"
              className={`pk ${t.cls} ${isOn ? 'on' : ''}`}
              title={t.name}
              aria-label={t.name}
              aria-pressed={isOn}
              onClick={() => onChange(k)}
            >
              {ICONS[k]}
            </button>
          );
        })}
      </div>
      <span
        className={`chip ${current ? current.cls : 't-none'}`}
        aria-live="polite"
      >
        {current && <i />}
        {current ? current.name : 'Pick one'}
      </span>
    </div>
  );
}
