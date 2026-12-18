import clsx from 'clsx';
import { Coins, Flame, Gem, Trees } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ResourceId } from '../lib/types';

const RESOURCES: Record<ResourceId, { label: string; icon: LucideIcon }> = {
  timber: { label: 'Timber', icon: Trees },
  crystal: { label: 'Frost Crystal', icon: Gem },
  warmstone: { label: 'Warmstone', icon: Flame },
  guildTokens: { label: 'Guild Tokens', icon: Coins },
};

export interface ResourcePillProps {
  resource: ResourceId;
  count: number;
  delta?: number;
  className?: string;
}

export function ResourcePill({ resource, count, delta, className }: ResourcePillProps) {
  const { label, icon: Icon } = RESOURCES[resource];
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-2 rounded-full border border-frost-400/12 bg-night-950/45 py-1.5 pr-3 pl-1.5 text-xs',
        className,
      )}
      aria-label={`${count} ${label}`}
    >
      <span className="icon-tile h-7 w-7 rounded-full border-aurora-400/20 bg-aurora-400/10 text-aurora-300">
        <Icon size={14} strokeWidth={1.9} aria-hidden="true" />
      </span>
      <span className="text-frost-100/60">{label}</span>
      <strong className="font-display text-sm text-snow">{count}</strong>
      {delta !== undefined && delta !== 0 && (
        <span className={clsx('text-xs font-semibold', delta > 0 ? 'text-pine-600' : 'text-ember-400')}>
          {delta > 0 ? '+' : ''}
          {delta}
        </span>
      )}
    </span>
  );
}
