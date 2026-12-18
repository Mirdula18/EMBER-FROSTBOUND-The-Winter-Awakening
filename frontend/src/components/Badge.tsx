import clsx from 'clsx';
import type { ReactNode } from 'react';

type Tone = 'frost' | 'ember' | 'locked' | 'aurora';

const TONE_CLASSES: Record<Tone, string> = {
  frost: 'border-frost-400/20 bg-frost-400/10 text-frost-200',
  ember: 'border-ember-400/25 bg-ember-500/10 text-ember-300',
  locked: 'border-frost-400/10 bg-night-950/45 text-frost-100/55',
  aurora: 'border-aurora-400/25 bg-aurora-400/10 text-aurora-300',
};

export interface BadgeProps {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}

export function Badge({ children, tone = 'frost', className }: BadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-[0.03em] whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
