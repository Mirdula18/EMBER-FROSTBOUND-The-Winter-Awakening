import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Compass,
  Crown,
  LogOut,
  MountainSnow,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { IconTile } from '../../components/IconTile';
import { PageHeader } from '../../components/PageHeader';
import { isGameMuted } from '../../game/audio';
import { EventBus } from '../../game/EventBus';
import type { RunStats } from '../../game/types';
import { Api } from '../../lib/api';
import { apiErrorMessage } from '../../lib/errors';
import { snapshotKey, useGameConfig, useSnapshot } from '../../lib/queries';
import type { MissionId, StartRunResponse } from '../../lib/types';

const PhaserGame = lazy(() =>
  import('../../game/PhaserGame').then((module) => ({ default: module.PhaserGame })),
);

export function PlayPage() {
  const { missionId = '' } = useParams<{ missionId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const config = useGameConfig();
  const snapshot = useSnapshot();
  const [activeRun, setActiveRun] = useState<StartRunResponse | null>(
    () => (location.state as StartRunResponse | null) ?? null,
  );
  const [error, setError] = useState<string | null>(null);
  const [lastStats, setLastStats] = useState<RunStats | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(isGameMuted);
  const claimedRef = useRef(false);
  const mission = config.data?.missions.find((item) => item.id === missionId);
  const missionState = snapshot.data?.missions.find((item) => item.missionId === missionId);
  const regionState = snapshot.data?.regions.find((item) => item.regionId === mission?.region);
  const eyebrow = mission?.region === 'blizzard-peaks' ? 'Blizzard Peaks' : mission?.region === 'emberforge' ? 'Emberforge Village' : 'Frozen North';
  const sceneCopy: Record<string, { waitingTitle: string; waitingDesc: string; start: string; objective: string }> = {
    'rescue-trail': {
      waitingTitle: 'A friend is waiting at the summit',
      waitingDesc: 'Move with Left/Right or A/D, jump with Space, and collect what you find. Falling simply brings you back to the last flag.',
      start: 'Start trail',
      objective: 'Collect 12 crystals and 3 supplies. The Snowfox is at the end.',
    },
    'sleigh-rush': {
      waitingTitle: 'The supply pass is waiting',
      waitingDesc: 'The sleigh runs on its own. Jump with Space, brake with Left, burst with Right, and carry every supply crate to the finish.',
      start: 'Start sprint',
      objective: 'Collect crystals and 3 supply crates. The waiting sleigh marks the finish.',
    },
    'workshop-siege': {
      waitingTitle: 'The workshop needs defending',
      waitingDesc: 'Click a lane to place a snow sentry (up to 5). Sentries throw snowballs automatically. Keep the workshop door safe for 3 waves.',
      start: 'Defend workshop',
      objective: 'Place sentries, stop the toy rush, and protect the workshop door.',
    },
    'lost-dispatch': {
      waitingTitle: 'A frozen signal is flickering',
      waitingDesc: 'Watch the rune sequence, then repeat it. Three mistakes end the attempt, but you can always try again.',
      start: 'Decode signal',
      objective: 'Match 5 rune signals to restore the lost dispatch.',
    },
    'gift-frenzy': {
      waitingTitle: 'The gift line is backing up',
      waitingDesc: 'Drag each gift to the matching bin before it falls. Miss 5 gifts and the sleigh leaves, but you can retry.',
      start: 'Start sorting',
      objective: 'Deliver 12 gifts to the matching bins before 5 misses.',
    },
  };
  const copy = sceneCopy[missionId] ?? sceneCopy['rescue-trail'];
  const locked = Boolean(
    mission && (!mission.playable
      || missionState?.status === 'LOCKED'
      || regionState?.status === 'LOCKED'),
  );
  const lockedReason = missionState?.status === 'LOCKED'
    ? regionState?.lockedReason ?? mission?.unlock?.label ?? 'This trail is not open yet.'
    : mission?.unlock?.label ?? 'This trail is not open yet.';

  useEffect(() => {
    claimedRef.current = false;
    setPaused(false);
    setLastStats(null);
    setError(null);
  }, [activeRun?.runId]);

  const start = useMutation({
    mutationFn: (id: MissionId) => Api.startRun(id),
    onSuccess: (response) => setActiveRun(response),
  });

  const complete = useMutation({
    mutationFn: (stats: RunStats) =>
      Api.completeRun(missionId as MissionId, { runId: activeRun?.runId ?? '', ...stats }),
    onSuccess: (response) => {
      queryClient.setQueryData(snapshotKey, response.snapshot);
      navigate('/app/results', { state: response, replace: true });
    },
    onError: (cause) => setError(apiErrorMessage(cause)),
  });

  function handleFinished(stats: RunStats): void {
    if (claimedRef.current || !activeRun) return;
    claimedRef.current = true;
    setLastStats(stats);
    complete.mutate(stats);
  }

  function togglePause(): void {
    setPaused((value) => {
      EventBus.emit(value ? 'resume-request' : 'pause-request');
      return !value;
    });
  }

  function toggleMute(): void {
    setMuted((value) => {
      EventBus.emit('sfx-muted', !value);
      return !value;
    });
  }

  if (mission && locked) {
    return (
      <Card className="mx-auto max-w-xl">
        <EmptyState
          icon={<Compass size={36} strokeWidth={1.6} />}
          title={mission.playable ? 'This trail is still locked' : 'This trail is coming soon'}
          description={mission.playable ? lockedReason : 'This adventure is not playable in this demo.'}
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

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={eyebrow}
        title={mission?.title ?? 'Expedition'}
        actions={
          activeRun ? (
            <Badge tone="aurora">
              <Play size={12} aria-hidden="true" />
              Run started
            </Badge>
          ) : (
            <Badge tone="locked">Waiting</Badge>
          )
        }
      />

      {!activeRun ? (
        <Card className="relative mx-auto max-w-xl overflow-hidden text-center rise-in">
          <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-aurora-400/10 blur-3xl" />
          <div className="relative">
            <EmptyState
              icon={<MountainSnow size={40} strokeWidth={1.5} />}
              title={copy.waitingTitle}
              description={copy.waitingDesc}
              action={
                <Button
                  className="px-6 py-3 text-base"
                  disabled={start.isPending}
                  onClick={() => start.mutate(missionId as MissionId)}
                >
                  <Play size={18} aria-hidden="true" />
                  {start.isPending ? 'Preparing trail…' : copy.start}
                </Button>
              }
            />
            {start.isError && <p className="mt-2 text-sm text-ember-400">{apiErrorMessage(start.error)}</p>}
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden !p-3 rise-in">
          <Suspense fallback={<div className="aspect-video w-full animate-pulse rounded-xl bg-night-950" />}>
            <PhaserGame runId={activeRun.runId} level={activeRun.level} onFinished={handleFinished} />
          </Suspense>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1">
            <p className="flex items-center gap-2 text-xs text-frost-100/55">
              <Crown size={14} className="shrink-0 text-ember-300" aria-hidden="true" />
              {copy.objective}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={togglePause} aria-label={paused ? 'Resume trail' : 'Pause trail'}>
                {paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
                {paused ? 'Resume' : 'Pause'}
              </Button>
              <Button variant="ghost" onClick={toggleMute} aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}>
                {muted ? <Volume2 size={15} aria-hidden="true" /> : <VolumeX size={15} aria-hidden="true" />}
                {muted ? 'Unmute' : 'Mute'}
              </Button>
              <Button variant="ghost" onClick={() => EventBus.emit('quit-request')}>
                <LogOut size={15} aria-hidden="true" />
                Leave trail
              </Button>
            </div>
          </div>
        </Card>
      )}

      {(error || complete.isError) && (
        <Card className="border-ember-400/30 bg-ember-500/10">
          <div className="flex items-start gap-3">
            <IconTile icon={RotateCcw} tone="ember" size="sm" className="shrink-0" />
            <div className="flex-1">
              <p className="font-display text-lg font-semibold text-snow">The trail needs another try</p>
              <p className="mt-1 text-sm text-frost-100/75">{error ?? apiErrorMessage(complete.error)}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {lastStats && (
                  <Button disabled={complete.isPending} onClick={() => complete.mutate(lastStats)}>
                    <RotateCcw size={15} aria-hidden="true" />
                    Claim this run again
                  </Button>
                )}
                <Button
                  variant="secondary"
                  onClick={() => {
                    claimedRef.current = false;
                    setActiveRun(null);
                  }}
                >
                  Start a new attempt
                </Button>
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
