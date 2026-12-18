import { useEffect } from 'react';
import { ArrowRight, Check, Coins, Flame, Gem, Sparkles, Trees, TrendingUp } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { LogActivityResponse, ResourceId } from '../lib/types';
import { Badge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';

const RESOURCES: Record<ResourceId, { label: string; icon: LucideIcon }> = {
  timber: { label: 'Timber', icon: Trees },
  crystal: { label: 'Frost Crystal', icon: Gem },
  warmstone: { label: 'Warmstone', icon: Flame },
  guildTokens: { label: 'Guild Tokens', icon: Coins },
};

export function RewardCelebration({
  response,
  onClose,
}: {
  response: LogActivityResponse;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-night-950/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Activity reward"
      onClick={onClose}
    >
      <div className="w-full max-w-md pop-in" onClick={(event) => event.stopPropagation()}>
        <Card className="overflow-hidden border-aurora-400/25 text-center glow-aurora">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-aurora-400/15 blur-3xl" />
          <div className="relative space-y-5">
            <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-aurora-400/30 bg-aurora-400/10 text-aurora-300 glow-aurora ember-pulse">
              <Sparkles size={28} strokeWidth={1.7} aria-hidden="true" />
            </div>
            <div>
              <p className="eyebrow text-aurora-300">
                {response.duplicate ? 'Already recorded' : 'Activity complete'}
              </p>
              <h2 className="mt-2 font-display text-4xl font-semibold text-snow">
                {response.duplicate ? 'No extra reward today' : `+${response.reward.xp} XP`}
              </h2>
            </div>

            {!response.duplicate && (
              <div className="flex flex-wrap justify-center gap-2">
                {Object.entries(response.reward.resources).map(([name, amount]) => {
                  const resource = RESOURCES[name as ResourceId];
                  const Icon = resource?.icon ?? Check;
                  return (
                    <Badge key={name} tone="aurora" className="px-3 py-1.5 text-xs">
                      <Icon size={13} aria-hidden="true" />+{amount} {resource?.label ?? name}
                    </Badge>
                  );
                })}
              </div>
            )}

            <p className="mx-auto max-w-sm text-sm text-frost-100/70">{response.reward.message}</p>

            {response.levelUp && (
              <div className="panel-plain flex items-center justify-center gap-2 border-ember-400/20 bg-ember-500/10 px-4 py-3 text-ember-300">
                <TrendingUp size={16} aria-hidden="true" />
                <span className="font-display text-base">
                  Level {response.levelUp.from} → {response.levelUp.to}
                </span>
              </div>
            )}

            {response.unlocks.length > 0 && (
              <div className="space-y-2">
                {response.unlocks.map((unlock) => (
                  <p key={unlock.id} className="flex items-center justify-center gap-2 text-sm text-aurora-300">
                    <Check size={14} aria-hidden="true" />
                    {unlock.message}
                  </p>
                ))}
              </div>
            )}

            <Button className="w-full py-3" onClick={onClose}>
              Continue the adventure <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
