import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Coins,
  Dumbbell,
  Flame,
  Footprints,
  Gem,
  Mountain,
  Navigation,
  ScrollText,
  Sparkles,
  Trees,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { IconTile } from '../../components/IconTile';
import { PageHeader } from '../../components/PageHeader';
import { RewardCelebration } from '../../components/RewardCelebration';
import { SectionHeading } from '../../components/SectionHeading';
import { Api } from '../../lib/api';
import { snapshotKey, useGameConfig, useSnapshot } from '../../lib/queries';
import type { ActivityType, LogActivityResponse, PartialResources, ResourceId } from '../../lib/types';
import { newUlid } from '../../lib/ulid';

const ACTIVITY_ICONS: Record<ActivityType, LucideIcon> = {
  walk: Footprints,
  hike: Mountain,
  run: Activity,
  cycle: Navigation,
  strength: Dumbbell,
  yoga: Sparkles,
};

const RESOURCE_ICONS: Record<ResourceId, LucideIcon> = {
  timber: Trees,
  crystal: Gem,
  warmstone: Flame,
  guildTokens: Coins,
};

const RESOURCE_NAMES: Record<ResourceId, string> = {
  timber: 'Timber', crystal: 'Frost Crystal', warmstone: 'Warmstone', guildTokens: 'Guild Tokens',
};

export function LogActivityPage() {
  const queryClient = useQueryClient();
  const config = useGameConfig();
  const snapshot = useSnapshot();
  const [searchParams] = useSearchParams();
  const [type, setType] = useState<ActivityType>(() => {
    const requested = searchParams.get('type');
    return requested && requested in ACTIVITY_ICONS ? (requested as ActivityType) : 'walk';
  });
  const [duration, setDuration] = useState(20);
  const [distance, setDistance] = useState('');
  const [note, setNote] = useState('');
  const [celebration, setCelebration] = useState<LogActivityResponse | null>(null);
  const [error, setError] = useState('');

  const rules = config.data?.rewardRules;
  const activityConfig = config.data?.activityTypes.find((item) => item.id === type);
  const today = snapshot.data?.today;

  const preview = useMemo(() => {
    if (!rules || !activityConfig) return null;
    const minutes = Math.min(duration, rules.maxRewardMinutes);
    const units = Math.max(1, Math.floor(minutes / rules.minutesPerUnit));
    const rawXP = rules.baseXP + rules.xpPerMinute * minutes;
    const xp = Math.min(rawXP, Math.max(0, rules.dailyXPCap - (today?.activityXP ?? 0)));
    const ratio = rawXP > 0 ? xp / rawXP : 0;
    const resources: PartialResources = {};
    for (const rule of activityConfig.resourceRules) {
      const amount = Math.max(rule.min, Math.floor((units * rule.multiplier) / rule.divisor));
      const scaled = Math.floor(amount * ratio);
      if (scaled > 0) resources[rule.resource] = scaled;
    }
    return { xp, resources, capped: xp < rawXP, units };
  }, [rules, activityConfig, duration, today?.activityXP]);

  const mutation = useMutation({
    mutationFn: () =>
      Api.logActivity({
        clientActivityId: newUlid(),
        type,
        durationMin: duration,
        ...(distance ? { distanceKm: Number(distance) } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      }),
    onSuccess: (response) => {
      queryClient.setQueryData(snapshotKey, response.snapshot);
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      setCelebration(response);
      setNote('');
      setError('');
    },
    onError: (cause: Error) => setError(cause.message),
  });

  const capped = Boolean(today && today.activities >= today.activitiesCap);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Journal"
        title="Log an activity"
        description="Move in your world. The kingdom responds."
        className="text-glow"
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <Card className="space-y-6 rise-in">
          <div className="space-y-3">
            <SectionHeading title="What did you do?" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {(config.data?.activityTypes ?? []).map((activity) => {
                const Icon = ACTIVITY_ICONS[activity.id];
                const selected = type === activity.id;
                return (
                  <button
                    key={activity.id}
                    type="button"
                    onClick={() => setType(activity.id)}
                    aria-pressed={selected}
                    className={`panel-plain flex flex-col items-start gap-3 px-4 py-4 text-left transition ${
                      selected
                        ? 'border-ember-400/45 bg-ember-500/10 ring-1 ring-ember-400/25'
                        : 'hover:border-frost-400/30 hover:bg-frost-400/5'
                    }`}
                  >
                    <IconTile icon={Icon} tone={selected ? 'ember' : 'frost'} size="sm" />
                    <span className={`text-sm font-semibold ${selected ? 'text-ember-300' : 'text-snow'}`}>{activity.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="soft-divider" />

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="section-title">How long?</p>
              <Badge tone="ember">{duration} min</Badge>
            </div>
            <input
              id="duration"
              type="range"
              min={activityConfig?.minDuration ?? 5}
              max={activityConfig?.maxDuration ?? 180}
              step={5}
              value={duration}
              onChange={(event) => setDuration(Number(event.target.value))}
              className="w-full accent-ember-400"
            />
            <div className="flex flex-wrap gap-2">
              {[10, 20, 30, 45, 60].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setDuration(value)}
                  className={`chip transition ${
                    duration === value
                      ? 'border-ember-400/45 bg-ember-500/15 text-ember-300'
                      : 'hover:border-frost-400/35 hover:text-snow'
                  }`}
                >
                  {value} min
                </button>
              ))}
            </div>
          </div>

          <div className="soft-divider" />

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm font-semibold text-frost-100/80">Distance <span className="text-frost-100/40">(optional)</span></span>
              <span className="relative block">
                <input
                  type="number"
                  min={0}
                  max={rules?.maxDistanceKm ?? 200}
                  step={0.1}
                  value={distance}
                  onChange={(event) => setDistance(event.target.value)}
                  placeholder="0.0"
                  className="field pr-12"
                />
                <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-frost-100/50">km</span>
              </span>
            </label>
            <label className="space-y-2">
              <span className="text-sm font-semibold text-frost-100/80">Note <span className="text-frost-100/40">(optional)</span></span>
              <input
                value={note}
                maxLength={rules?.maxNoteLength ?? 140}
                onChange={(event) => setNote(event.target.value)}
                placeholder="A quiet lap by the lake"
                className="field"
              />
            </label>
          </div>

          {error && <p className="text-sm text-ember-400" role="alert">{error}</p>}

          <Button
            className="w-full py-3 text-lg"
            disabled={mutation.isPending || capped}
            onClick={() => mutation.mutate()}
          >
            {capped
              ? "Today's journal is full — rest well"
              : mutation.isPending
                ? 'Recording…'
                : 'Record activity'}
            {!capped && !mutation.isPending && <ArrowRight size={18} aria-hidden="true" />}
          </Button>
          <p className="text-center text-xs text-frost-100/45">
            Repeats are always recorded. Daily reward caps protect the rhythm — nothing is ever lost.
          </p>
        </Card>

        <div className="space-y-5">
          <Card className="border-aurora-400/25 rise-in">
            <div className="flex items-start gap-3">
              <IconTile icon={Sparkles} tone="aurora" size="sm" className="shrink-0" />
              <div>
                <p className="eyebrow text-aurora-400">Reward preview</p>
                <p className="mt-3 font-display text-5xl font-bold text-snow">+{preview?.xp ?? 0}<span className="ml-2 text-xl text-frost-100/60">XP</span></p>
                <p className="mt-1 text-xs text-frost-100/55">Estimated from the rules the server will apply.</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {preview && Object.entries(preview.resources).length > 0 ? (
                Object.entries(preview.resources).map(([name, amount]) => {
                  const resource = name as ResourceId;
                  const Icon = RESOURCE_ICONS[resource];
                  return (
                    <Badge key={name} tone="aurora" className="text-sm">
                      <Icon size={13} aria-hidden="true" /> +{amount} {RESOURCE_NAMES[resource]}
                    </Badge>
                  );
                })
              ) : (
                <Badge tone="locked">No resources at this duration</Badge>
              )}
            </div>
            {preview?.capped && (
              <p className="mt-4 text-xs text-ember-400">Daily XP cap reached — the activity still counts in your journal.</p>
            )}
            <div className="soft-divider mt-5 pt-4 text-xs text-frost-100/60">
              <p>Today: {today?.activityXP ?? 0} / {today?.activityXPCap ?? 300} XP</p>
              <p className="mt-1">{today?.activities ?? 0} / {today?.activitiesCap ?? 10} entries</p>
            </div>
          </Card>

          <Card className="rise-in">
            <div className="flex items-start gap-3">
              <IconTile icon={ScrollText} tone="frost" size="sm" className="shrink-0" />
              <div>
                <p className="section-title">Where it leads</p>
                <p className="mt-2 text-sm text-frost-100/70">
                  {activityConfig?.attribute && <>Grows your <strong className="text-aurora-400 capitalize">{activityConfig.attribute}</strong> attribute. </>}
                  Affinity: <span className="capitalize">{activityConfig?.affinityRegion?.replaceAll('-', ' ')}</span>.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {celebration && <RewardCelebration response={celebration} onClose={() => setCelebration(null)} />}
    </div>
  );
}
