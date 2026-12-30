'use client';

import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import type { ReactNode } from 'react';

// One of a few, always one picked
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  className = 'seg',
}: {
  label: string;
  value: T | null;
  options: readonly (readonly [T, ReactNode])[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      className={className}
      value={value === null ? [] : [value]}
      onValueChange={([picked]) => {
        if (picked) onChange(picked as T);
      }}
    >
      {options.map(([key, text]) => (
        <Toggle key={key} value={key}>
          {text}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}

// Any number of them
export function Chips<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T[];
  options: readonly (readonly [T, ReactNode])[];
  onChange: (value: T[]) => void;
}) {
  return (
    <ToggleGroup
      multiple
      aria-label={label}
      className="chips"
      value={value}
      onValueChange={(picked) => onChange(picked as T[])}
    >
      {options.map(([key, text]) => (
        <Toggle key={key} value={key} className="chip">
          {text}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}
