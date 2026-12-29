'use client';

import { Button as BaseButton } from '@base-ui/react/button';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-1 font-semibold transition-colors duration-120 ease-out data-disabled:cursor-default data-disabled:opacity-40',
  {
    variants: {
      variant: {
        primary: 'bg-ink text-panel',
        soft: 'bg-page text-ink not-data-disabled:hover:bg-line',
      },
      size: {
        sm: 'h-9 rounded-button px-3 text-13',
        md: 'h-11 min-w-11 rounded-md px-2.5 text-14',
        lg: 'h-11 rounded-md px-4 text-16',
      },
    },
    defaultVariants: { variant: 'soft', size: 'md' },
  },
);

export type ButtonProps = Omit<BaseButton.Props, 'className'> &
  VariantProps<typeof buttonVariants> & { className?: string };

export function Button({ variant, size, className, ...props }: ButtonProps) {
  return (
    <BaseButton
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
