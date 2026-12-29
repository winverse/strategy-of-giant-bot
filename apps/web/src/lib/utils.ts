import { type ClassValue, clsx } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// The theme's own scale names (src/app/globals.css). Without them
// tailwind-merge takes text-13 for a colour and drops the real one.
const twMerge = extendTailwindMerge({
  // A text size here sets no line height, so it must not drop a leading-*
  override: { conflictingClassGroups: { 'font-size': [] } },
  extend: {
    theme: {
      text: [(value: string) => /^\d+$/.test(value)],
      tracking: ['snug', 'tight', 'tighter'],
      leading: ['number', 'tight', 'snug', 'relaxed'],
      radius: ['bar', 'cell', 'thumb', 'button', 'tab', 'row', 'panel'],
      shadow: ['thumb', 'tip', 'sheet'],
    },
  },
});

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
