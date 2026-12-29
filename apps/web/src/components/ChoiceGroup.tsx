'use client';

import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const groupVariants = cva('min-w-0', {
  variants: {
    variant: {
      // A segmented switch (일·주·월, 1년·3년·5년)
      segment:
        'grid w-full auto-cols-fr grid-flow-col gap-1 rounded-md bg-page p-1 md:w-60',
      // Filter chips
      chip: 'flex gap-1.5',
      // Underlined tabs
      tab: 'flex gap-6 border-b border-line',
    },
  },
});

const itemVariants = cva(
  'h-9 font-semibold text-sub transition-colors duration-120 ease-out not-data-disabled:hover:text-ink data-disabled:cursor-not-allowed data-disabled:text-axis',
  {
    variants: {
      variant: {
        segment:
          'rounded-thumb text-15 data-pressed:bg-panel data-pressed:font-bold data-pressed:text-ink data-pressed:shadow-thumb',
        chip: 'rounded-full bg-page px-3.5 text-14 whitespace-nowrap data-pressed:bg-ink data-pressed:text-panel data-pressed:hover:text-panel',
        tab: '-mb-px h-11 min-w-11 border-b-3 border-transparent text-16 font-normal data-pressed:border-ink data-pressed:font-bold data-pressed:text-ink',
      },
    },
  },
);

export type Choice<Value extends string> = {
  value: Value;
  label: ReactNode;
  // Read instead of the label when the label alone is too short
  name?: string;
  disabled?: boolean;
};

// Exactly one of a few choices. One Tab stop; the arrow keys move inside it.
export function ChoiceGroup<Value extends string>({
  label,
  choices,
  value,
  onChange,
  variant,
  className,
  itemClassName,
}: {
  label: string;
  choices: readonly Choice<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  className?: string;
  itemClassName?: string;
} & Required<VariantProps<typeof groupVariants>>) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      // Pressing the current choice would clear it: keep it instead
      onValueChange={([next]) => next && onChange(next as Value)}
      className={cn(groupVariants({ variant }), className)}
    >
      {choices.map((choice) => (
        <Toggle
          key={choice.value}
          value={choice.value}
          aria-label={choice.name}
          disabled={choice.disabled}
          className={cn(itemVariants({ variant }), itemClassName)}
        >
          {choice.label}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}
