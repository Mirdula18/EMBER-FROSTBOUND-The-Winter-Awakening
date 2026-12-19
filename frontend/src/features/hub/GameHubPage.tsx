import { useNavigate } from 'react-router-dom';
import { Castle, Clock, Gamepad2, LockKeyhole, Play, Puzzle, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { IconTile } from '../../components/IconTile';
import { PageHeader } from '../../components/PageHeader';
import { ScenePoster } from '../../components/ScenePoster';
import { DEFAULT_POSTER, MISSION_POSTERS } from '../../components/sceneAssets';
import { useGameConfig, useSnapshot } from '../../lib/queries';

const GENRE_ICONS: Record<string, LucideIcon> = {
  'Platformer / adventure': Gamepad2,
  'Arcade runner': Zap,
  'Frost trail sprint': Zap,
  'Tower defense': Castle,
  'Puzzle / escape room': Puzzle,
  'Time management': Clock,
};

const TAGLINES: Record<string, string> = {
  'rescue-trail': 'Forgiving platformer · no lives to lose',
  'sleigh-rush': 'Forgiving ridge sprint · no lives to lose',
  'workshop-siege': 'Forgiving tower defence · no lives to lose',
  'lost-dispatch': 'Forgiving signal puzzle · no lives to lose',
  'gift-frenzy': 'Forgiving sorting sprint · no lives to lose',
};

export function GameHubPage() {
  const navigate = useNavigate();
  const config = useGameConfig();
  const snapshot = useSnapshot();
  const missionStates = snapshot.data?.missions ?? [];
  const readyCount = missionStates.length
    ? missionStates.filter((item) => item.status === 'AVAILABLE' || item.status === 'COMPLETED').length
    : config.data?.missions.filter((item) => item.playable).length ?? 0;
  const lockedCount = missionStates.filter((item) => item.status === 'LOCKED').length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Adventures"
        title="Winter game hub"
        description="Five stories are written. Each adventure opens the next, at your own pace."
        className="text-glow"
        actions={<Badge tone="ember" className="rise-in"><Sparkles size={13} aria-hidden="true" /> {readyCount} ready · {lockedCount} to unlock</Badge>}
      />

      <div className="grid gap-5 md:grid-cols-2">
        {config.data?.missions.map((mission) => {
          const state = snapshot.data?.missions.find((item) => item.missionId === mission.id);
          const status = state?.status ?? 'COMING_SOON';
          const locked = status === 'LOCKED';
          const comingSoon = status === 'COMING_SOON';
          const closed = locked || comingSoon;
          const playable = mission.playable && !locked && !comingSoon;
          const cleared = (state?.clears ?? 0) > 0;
          const Icon = GENRE_ICONS[mission.genre] ?? ShieldCheck;

          return (
            <Card key={mission.id} className={`rise-in ${closed ? 'border-frost-400/10' : 'border-ember-400/25'}`}>
              <ScenePoster
                src={MISSION_POSTERS[mission.id] ?? DEFAULT_POSTER}
                tone={closed ? 'locked' : 'cold'}
                className="relative -mx-6 -mt-6 mb-5 h-24 rounded-t-[1.5rem]"
              />
              <div className="flex items-start justify-between gap-3">
                <div className="relative">
                  <IconTile icon={Icon} tone={closed ? 'locked' : 'ember'} size="lg" className={closed ? 'opacity-80' : 'glow-ember'} />
                  {locked && (
                    <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-frost-400/20 bg-night-950 text-locked" aria-hidden="true">
                      <LockKeyhole size={13} strokeWidth={2} />
                    </span>
                  )}
                </div>
                {playable ? (
                  <Badge tone="aurora"><Sparkles size={12} aria-hidden="true" /> {cleared ? 'Cleared' : 'Ready'}</Badge>
                ) : locked ? (
                  <Badge tone="locked"><LockKeyhole size={12} aria-hidden="true" /> Locked</Badge>
                ) : (
                  <Badge tone="locked">Coming soon</Badge>
                )}
              </div>
              <h2 className={`mt-4 font-display text-xl ${closed ? 'text-frost-100/75' : 'text-snow'}`}>
                {mission.title}
              </h2>
              <p className="mt-1 text-xs text-frost-400">
                {mission.genre} · Level {mission.recommendedLevel} · {mission.region.replaceAll('-', ' ')}
              </p>
              <p className={`mt-3 text-sm ${closed ? 'text-frost-100/70' : 'text-frost-100/75'}`}>{mission.pitch}</p>
              {state && state.clears > 0 && (
                <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-aurora-400">
                  <Sparkles size={12} aria-hidden="true" />
                  Cleared {state.clears} · Best score {state.bestScore} · {state.rewardedRepeatsLeftToday} rewarded replays left
                </p>
              )}
              {locked && (
                <p className="mt-3 flex items-start gap-2 rounded-xl border border-ember-400/15 bg-night-950/55 px-3 py-2 text-xs text-ember-300">
                  <LockKeyhole size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                  {mission.unlock?.label ?? 'This adventure is not open yet.'}
                </p>
              )}
              {playable && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Button onClick={() => navigate(`/app/expedition/${mission.id}`)}>
                    <Play size={16} aria-hidden="true" />
                    {cleared ? 'Play again' : 'Open trail'}
                  </Button>
                  <span className="text-xs text-frost-100/55">
                    {TAGLINES[mission.id] ?? 'Forgiving adventure · no lives to lose'}
                  </span>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
