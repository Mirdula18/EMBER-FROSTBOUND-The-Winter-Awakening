import { useNavigate } from 'react-router-dom';
import { ArrowRight, Flame, Gem, LockKeyhole, MountainSnow, Sparkles, TreePine } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { IconTile } from '../../components/IconTile';
import { PageHeader } from '../../components/PageHeader';
import { useGameConfig, useSnapshot } from '../../lib/queries';
import type { RegionId } from '../../lib/types';

const REGION_ICONS: Record<RegionId, LucideIcon> = {
  emberforge: Flame,
  frostwood: TreePine,
  'blizzard-peaks': MountainSnow,
  'crystal-lake': Gem,
  'aurora-sanctuary': Sparkles,
};

const REGION_TONES: Record<RegionId, 'ember' | 'frost' | 'aurora'> = {
  emberforge: 'ember',
  frostwood: 'frost',
  'blizzard-peaks': 'frost',
  'crystal-lake': 'aurora',
  'aurora-sanctuary': 'aurora',
};

const BORDER_TONES: Record<'ember' | 'frost' | 'aurora', string> = {
  ember: 'border-ember-400/20',
  frost: 'border-frost-400/20',
  aurora: 'border-aurora-400/20',
};

const GLOW_TONES: Record<'ember' | 'frost' | 'aurora', string> = {
  ember: 'from-ember-500/10',
  frost: 'from-frost-400/10',
  aurora: 'from-aurora-400/10',
};

const REGION_POSTERS: Record<RegionId, string> = {
  emberforge: '/video/winter-cabin.webp',
  frostwood: '/video/frostwood-forest.webp',
  'blizzard-peaks': '/video/blizzard-ridge.webp',
  'crystal-lake': '/video/snowfall-conifers.webp',
  'aurora-sanctuary': '/video/snowfall-conifers.webp',
};

export function MapPage() {
  const navigate = useNavigate();
  const config = useGameConfig();
  const snapshot = useSnapshot();
  const states = snapshot.data?.regions ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="The kingdom"
        title="Winter map"
        description="Each region wakes when you take a step in your own world."
        className="text-glow"
      />

      <div className="grid gap-5 md:grid-cols-2">
        {config.data?.regions.map((region) => {
          const state = states.find((item) => item.regionId === region.id);
          const status = state?.status ?? 'COMING_SOON';
          const Icon = REGION_ICONS[region.id];
          const locked = status === 'LOCKED';
          const comingSoon = status === 'COMING_SOON';
          const closed = locked || comingSoon;
          const tone = REGION_TONES[region.id];
          const regionMission = config.data?.missions.find(
            (item) => item.region === region.id && item.playable,
          );

          return (
            <Card key={region.id} className={`relative overflow-hidden rise-in ${closed ? 'border-frost-400/10' : BORDER_TONES[tone]}`}>
              <div className="relative -mx-6 -mt-6 mb-5 h-24 overflow-hidden rounded-t-[1.5rem]">
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 bg-cover bg-center ${closed ? 'opacity-25 grayscale' : 'opacity-60'}`}
                  style={{ backgroundImage: `url(${REGION_POSTERS[region.id]})` }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-night-950/95 via-night-950/20 to-transparent" />
              </div>
              <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${closed ? 'from-frost-400/5' : GLOW_TONES[tone]} to-transparent`} />
              <div className="relative flex h-full flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="relative">
                    <IconTile
                      icon={Icon}
                      tone={closed ? 'locked' : tone}
                      size="lg"
                      className={closed ? 'opacity-80' : 'glow-aurora'}
                    />
                    {locked && (
                      <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-frost-400/20 bg-night-950 text-locked" aria-hidden="true">
                        <LockKeyhole size={13} strokeWidth={2} />
                      </span>
                    )}
                  </div>
                  {status === 'AVAILABLE' && <Badge tone="aurora">Available</Badge>}
                  {locked && <Badge tone="locked"><LockKeyhole size={12} aria-hidden="true" /> Locked</Badge>}
                  {comingSoon && <Badge tone="locked">Coming soon</Badge>}
                </div>
                <h2 className={`mt-4 font-display text-2xl ${closed ? 'text-frost-100/75' : 'text-snow'}`}>{region.name}</h2>
                <p className="mt-1 text-xs font-semibold tracking-[0.08em] text-frost-400 uppercase">{region.theme}</p>
                <p className={`mt-3 flex-1 text-sm italic ${closed ? 'text-frost-100/65' : 'text-frost-100/80'}`}>“{region.lore}”</p>
                {locked && state?.lockedReason && (
                  <p className="mt-3 rounded-xl border border-ember-400/15 bg-night-950/55 px-3 py-2 text-xs text-ember-300">
                    {state.lockedReason}
                  </p>
                )}
                {regionMission && status !== 'LOCKED' && status !== 'COMING_SOON' && (
                  <Button variant="secondary" className="mt-4 self-start" onClick={() => navigate(`/app/expedition/${regionMission.id}`)}>
                    Open {regionMission.title} <ArrowRight size={16} aria-hidden="true" />
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
