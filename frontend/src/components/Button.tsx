import clsx from 'clsx';
import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    'bg-gradient-to-b from-ember-400 to-ember-500 text-night-950 shadow-lg shadow-ember-500/20 hover:from-ember-300 hover:to-ember-400 hover:-translate-y-0.5 glow-ember',
  secondary:
    'border border-frost-400/20 bg-frost-900/45 text-frost-100 hover:border-frost-400/50 hover:bg-frost-700/45 hover:text-snow hover:-translate-y-0.5',
  ghost: 'text-frost-100/70 hover:bg-frost-400/10 hover:text-snow',
};

export function Button({ variant = 'primary', className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold tracking-[-0.01em] transition-all duration-200 active:translate-y-0 disabled:pointer-events-none disabled:opacity-45',
        VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    />
  );
}
