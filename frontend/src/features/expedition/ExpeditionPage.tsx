import { useMutation } from '@tanstack/react-query';
import {
  ArrowLeft,
  Castle,
  Clock3,
  Flame,
  Compass,
  Flag,
  Footprints,
  Gem,
  LockKeyhole,
  MountainSnow,
  Package,
  Puzzle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AmbientVideo } from '../../components/AmbientVideo';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { IconTile } from '../../components/IconTile';
import { PageHeader } from '../../components/PageHeader';
import { SectionHeading } from '../../components/SectionHeading';
import { Api } from '../../lib/api';
import { apiErrorMessage } from '../../lib/errors';
import { useGameConfig, useSnapshot } from '../../lib/queries';
import type { MissionId } from '../../lib/types';

type BriefItem = { icon: LucideIcon; title: string; description: string };

const RESCUE_BRIEF: BriefItem[] = [
  { icon: ShieldCheck, title: 'Rescue a friend', description: 'Reach the summit and meet the Snowfox.' },
  { icon: Gem, title: 'Collect along the way', description: 'Crystals and supplies become real rewards.' },
  { icon: Footprints, title: 'Take your time', description: 'Falls return you to the last flag. Nothing is lost.' },
];

const SLEIGH_BRIEF: BriefItem[] = [
  { icon: Flag, title: 'Ride the ridge', description: 'The sleigh runs itself — jump the drifts and carry the delivery home.' },
  { icon: Gem, title: 'Collect along the way', description: 'Crystals and crates become real rewards.' },
  { icon: Footprints, title: 'Take your time', description: 'Falls return you to the last flag. Nothing is lost.' },
];

const WORKSHOP_BRIEF: BriefItem[] = [
  { icon: Castle, title: 'Hold the workshop', description: 'Place snow sentries in three lanes and stop the rogue toys before they reach the door.' },
  { icon: Flag, title: 'Clear the waves', description: 'Each wave you survive becomes progress. The door has five hits of cushion.' },
  { icon: Footprints, title: 'Take your time', description: 'No lives to lose. If the door falls, you can try a new defence.' },
];

const DISPATCH_BRIEF: BriefItem[] = [
  { icon: Puzzle, title: 'Read the signal', description: 'Watch the runes light up, then repeat the pattern to recover the dispatch.' },
  { icon: Gem, title: 'Five messages', description: 'Every correct reply restores more of the frozen signal.' },
  { icon: Footprints, title: 'Take your time', description: 'Static never punishes you for long. You can replay the signal and try again.' },
];

const GIFT_BRIEF: BriefItem[] = [
  { icon: Package, title: 'Sort the gifts', description: 'Drag each falling gift into the sleigh bin that matches its colour.' },
  { icon: Flag, title: 'Fill the sleigh', description: 'Twelve sorted gifts load the festival sleigh. Five misses and it leaves early.' },
  { icon: Footprints, title: 'Take your time', description: 'A missed gift is just a retry, never a lost item or a lost reward.' },
];

const BRIEFS: Record<string, BriefItem[]> = {
  'rescue-trail': RESCUE_BRIEF,
  'sleigh-rush': SLEIGH_BRIEF,
  'workshop-siege': WORKSHOP_BRIEF,
  'lost-dispatch': DISPATCH_BRIEF,
  'gift-frenzy': GIFT_BRIEF,
};

type AmbientTone = 'cold' | 'aurora' | 'ember' | 'storm';
const AMBIENT: Record<string, { src: string; poster: string; tone: AmbientTone }> = {
  'rescue-trail': { src: '/video/frostwood-forest.mp4', poster: '/video/frostwood-forest.webp', tone: 'aurora' },
  'sleigh-rush': { src: '/video/blizzard-ridge.mp4', poster: '/video/blizzard-ridge.webp', tone: 'storm' },
  'workshop-siege': { src: '/video/winter-cabin.mp4', poster: '/video/winter-cabin.webp', tone: 'ember' },
  'lost-dispatch': { src: '/video/snowfall-conifers.mp4', poster: '/video/snowfall-conifers.webp', tone: 'cold' },
  'gift-frenzy': { src: '/video/winter-cabin.mp4', poster: '/video/winter-cabin.webp', tone: 'ember' },
};

export function ExpeditionPage() {
  const { missionId = '' } = useParams<{ missionId: string }>();
  const navigate = useNavigate();
  const config = useGameConfig();
  const snapshot = useSnapshot();

  const mission = config.data?.missions.find((item) => item.id === missionId);
  const brief = BRIEFS[missionId] ?? RESCUE_BRIEF;
  const ambient = AMBIENT[missionId] ?? AMBIENT['rescue-trail']!;
  const missionState = snapshot.data?.missions.find((item) => item.missionId === missionId);
  const region = config.data?.regions.find((item) => item.id === mission?.region);
  const regionState = snapshot.data?.regions.find((item) => item.regionId === mission?.region);

  const start = useMutation({
    mutationFn: (id: MissionId) => Api.startRun(id),
    onSuccess: (response) => navigate(`/app/play/${missionId}`, { state: response }),
  });

  if (!mission) {
    return (
      <Card className="mx-auto max-w-xl">
        <EmptyState
          icon={<Compass size={36} strokeWidth={1.6} />}
          title="Adventure not found"
          description="This trail isn't on the map. Head back to the game hub to choose another."
          action={
            <Link to="/app/hub">
              <Button variant="secondary">
                <ArrowLeft size={16} aria-hidden="true" />
                Back to game hub
              </Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const locked = !mission.playable || missionState?.status === 'LOCKED' || regionState?.status === 'LOCKED';
  const completed = (missionState?.clears ?? 0) > 0;
  const ready = !locked && (missionState?.status === 'AVAILABLE' || completed);

  return (
    <div className="space-y-6">
      <Link
        to="/app/hub"
        className="inline-flex items-center gap-2 text-sm text-frost-400 transition hover:text-snow"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Game hub
      </Link>

      <Card className="relative min-h-[26rem] overflow-hidden rise-in">
        <AmbientVideo src={ambient.src} poster={ambient.poster} tone={ambient.tone} />
        <div className="relative z-10">
          <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-ember-500/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-aurora-400/10 blur-3xl" />
          <PageHeader
            eyebrow="Expedition brief"
            title={mission.title}
            description={`${mission.genre} · Recommended level ${mission.recommendedLevel} · ${region?.name ?? mission.region}`}
            actions={
              <>
                {completed ? (
                  <Badge tone="aurora">
                    <Flag size={12} aria-hidden="true" />
                    Cleared {missionState?.clears}
                  </Badge>
                ) : null}
                {!completed && ready ? (
                  <Badge tone="ember">
                    <Sparkles size={12} aria-hidden="true" />
                    Ready to explore
                  </Badge>
                ) : null}
                {locked ? (
                  <Badge tone="locked">
                    <LockKeyhole size={12} aria-hidden="true" />
                    Not available
                  </Badge>
                ) : null}
              </>
            }
          />
          <p className="relative mt-6 max-w-2xl text-[15px] text-frost-100/75">{mission.pitch}</p>

          <div className="soft-divider relative my-6" />

          <SectionHeading title="What awaits" hint="A gentle trail, paced by you." />
          <div className="relative mt-4 grid gap-3 sm:grid-cols-3">
            {brief.map(({ icon: Icon, title, description }) => (
              <div key={title} className="panel-plain flex gap-3 p-4">
                <IconTile icon={Icon} tone="ember" size="sm" className="shrink-0" />
                <div>
                  <p className="font-display text-sm font-semibold text-snow">{title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-frost-100/60">{description}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="relative mt-6 flex flex-wrap items-center gap-3">
            {ready && (
              <Button
                className="px-6 py-3 text-base"
                disabled={start.isPending}
                onClick={() => start.mutate(mission.id as MissionId)}
              >
                <MountainSnow size={18} aria-hidden="true" />
                {start.isPending ? 'Preparing trail…' : completed ? 'Play again' : 'Start expedition'}
              </Button>
            )}
            {locked && (
              <p className="panel-plain inline-flex items-center gap-2 px-4 py-3 text-sm text-ember-300">
                <LockKeyhole size={15} className="shrink-0" aria-hidden="true" />
                {missionState?.status === 'LOCKED' || regionState?.status === 'LOCKED'
                  ? regionState?.lockedReason ?? 'Log any activity to open this trail.'
                  : 'This adventure is coming soon. No play button yet.'}
              </p>
            )}
            {!ready && !locked && (
              <p className="inline-flex items-center gap-2 text-sm text-frost-100/60">
                <Clock3 size={15} aria-hidden="true" />
                Preparing this trail…
              </p>
            )}
            {start.isError && <p className="text-sm text-ember-400">{apiErrorMessage(start.error)}</p>}
          </div>
        </div>
      </Card>

      {missionState && missionState.clears > 0 && (
        <Card className="rise-in">
          <SectionHeading title="Your trail record" hint="Every return adds to the story." />
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge tone="frost">
              <Flame size={12} aria-hidden="true" />
              Best score {missionState.bestScore}
            </Badge>
            <Badge tone="aurora">
              <Sparkles size={12} aria-hidden="true" />
              {missionState.rewardedRepeatsLeftToday} rewarded replays left today
            </Badge>
          </div>
        </Card>
      )}
    </div>
  );
}
