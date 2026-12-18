import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';

type Tone = 'aurora' | 'ember' | 'frost' | 'locked';

const TONES: Record<Tone, string> = {
  aurora: 'border-aurora-400/25 bg-aurora-400/10 text-aurora-300',
  ember: 'border-ember-400/25 bg-ember-500/10 text-ember-300',
  frost: 'border-frost-400/25 bg-frost-400/10 text-frost-200',
  locked: 'border-frost-400/10 bg-night-950/50 text-locked',
};

export function IconTile({
  icon: Icon,
  tone = 'aurora',
  size = 'md',
  className,
}: {
  icon: LucideIcon;
  tone?: Tone;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizes = {
    sm: 'h-9 w-9 rounded-xl',
    md: 'h-12 w-12 rounded-2xl',
    lg: 'h-16 w-16 rounded-[1.25rem]',
  };

  return (
    <span className={clsx('icon-tile', sizes[size], TONES[tone], className)}>
      <Icon size={size === 'lg' ? 28 : size === 'md' ? 21 : 17} strokeWidth={1.8} aria-hidden="true" />
    </span>
  );
}
