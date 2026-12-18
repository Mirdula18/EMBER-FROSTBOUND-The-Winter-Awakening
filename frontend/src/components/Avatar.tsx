import clsx from 'clsx';
import { Compass, Flame, Mountain, Snowflake } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const AVATARS: Record<string, { icon: LucideIcon; label: string }> = {
  'guardian-1': { icon: Snowflake, label: 'Snow Guardian' },
  'guardian-2': { icon: Compass, label: 'Fox Guardian' },
  'guardian-3': { icon: Flame, label: 'Hearth Guardian' },
  'guardian-4': { icon: Mountain, label: 'Mountain Guardian' },
};

export function Avatar({ id, className }: { id: string; className?: string }) {
  const avatar = AVATARS[id] ?? AVATARS['guardian-1'];
  const Icon = avatar.icon;
  return (
    <span
      className={clsx(
        'inline-flex items-center justify-center rounded-2xl border border-frost-400/20 bg-gradient-to-br from-frost-700/70 to-night-900 text-aurora-300 ring-1 ring-inset ring-white/5',
        className,
      )}
      role="img"
      aria-label={avatar.label}
    >
      <Icon size={28} strokeWidth={1.7} aria-hidden="true" />
    </span>
  );
}

export function avatarLabel(id: string): string {
  return (AVATARS[id] ?? AVATARS['guardian-1']).label;
}
