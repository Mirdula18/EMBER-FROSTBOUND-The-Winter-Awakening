import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Hammer,
  Home,
  LockKeyhole,
  MountainSnow,
  RefreshCw,
  Snowflake,
  Sparkles,
  Tent,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AmbientVideo } from '../../components/AmbientVideo';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { IconTile } from '../../components/IconTile';
import { PageHeader } from '../../components/PageHeader';
import { ResourcePill } from '../../components/ResourcePill';
import { SectionHeading } from '../../components/SectionHeading';
import { StructureScene } from '../../components/StructureScene';
import { Api, ApiRequestError } from '../../lib/api';
import { apiErrorMessage } from '../../lib/errors';
import { snapshotKey, useGameConfig, useSnapshot } from '../../lib/queries';
import type { PartialResources, ResourceId, RestoreResponse, StructureId } from '../../lib/types';

const STRUCTURE_ICONS: Record<StructureId, LucideIcon> = {
  cabin: Home,
  workshop: Hammer,
  sanctuary: Snowflake,
};
const RESOURCE_LABELS: Record<ResourceId, string> = {
  timber: 'Timber',
  crystal: 'Frost Crystal',
  warmstone: 'Warmstone',
  guildTokens: 'Guild Tokens',
};

interface RestoreArgs { structureId: StructureId; expectedStage: number }
interface Notice { text: string; tone: 'ok' | 'error' }

function missingText(error: unknown): string | null {
  if (!(error instanceof ApiRequestError)) return null;
  const details = error.details as { missing?: PartialResources } | undefined;
  if (!details?.missing) return null;
  return Object.entries(details.missing)
    .map(([name, amount]) => `${amount} ${RESOURCE_LABELS[name as ResourceId]}`)
    .join(', ');
}

export function SettlementPage() {
  const config = useGameConfig();
  const snapshot = useSnapshot();
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [restoreFlash, setRestoreFlash] = useState<{ structureId: StructureId; id: number } | null>(null);
  const flashId = useRef(0);
  const inventory = snapshot.data?.inventory;
  const villageLit = (snapshot.data?.structures ?? []).some((item) => item.stage > 0);

  const restore = useMutation({
    mutationFn: ({ structureId, expectedStage }: RestoreArgs) => Api.restore(structureId, expectedStage),
    onSuccess: (response: RestoreResponse) => {
      queryClient.setQueryData(snapshotKey, response.snapshot);
      const friend = response.discoveredCreature ? ` ${response.discoveredCreature.name} has joined you!` : '';
      setNotice({ text: `${response.message}${friend}`, tone: 'ok' });
      flashId.current += 1;
      setRestoreFlash({ structureId: response.structure.structureId, id: flashId.current });
    },
    onError: (cause: unknown) => {
      if (cause instanceof ApiRequestError && cause.code === 'STAGE_CONFLICT') {
        void queryClient.invalidateQueries({ queryKey: snapshotKey });
        setNotice({ text: 'The village changed in another tab — refreshed. Try the new stage.', tone: 'error' });
        return;
      }
      const missing = missingText(cause);
      setNotice({
        text: missing
          ? `You need ${missing} more before this restoration can begin.`
          : apiErrorMessage(cause),
        tone: 'error',
      });
    },
  });

  return (
    <div className="space-y-6">
      <Card className="relative min-h-[15rem] overflow-hidden rise-in">
        <AmbientVideo
          src="/video/winter-cabin.mp4"
          poster="/video/winter-cabin.webp"
          tone={villageLit ? 'ember' : 'cold'}
        />
        {restoreFlash && (
          <div className="absolute inset-0 isolate">
            <div key={restoreFlash.id} className="thaw-flash" />
          </div>
        )}
        <div className="relative z-10">
          <PageHeader
            eyebrow="Emberforge Village"
            title="Settlement"
            description="Gathered supplies become light and shelter."
            actions={
              <Badge tone={villageLit ? 'ember' : 'frost'}>
                {villageLit ? 'The hearth is waking' : 'The frost still holds'}
              </Badge>
            }
          />
          <p className="mt-5 max-w-2xl font-display text-xl leading-snug text-frost-100/85 italic">
            Every restored hearth turns the long winter toward ember.
          </p>
        </div>
      </Card>

      {inventory && (
        <Card className="flex flex-wrap items-center gap-3 rise-in">
          <IconTile icon={MountainSnow} tone="frost" size="sm" className="shrink-0" />
          <div>
            <p className="eyebrow">Your supplies</p>
            <p className="mt-1 text-xs text-frost-100/50">Ready for the next restoration.</p>
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <ResourcePill resource="timber" count={inventory.timber} />
            <ResourcePill resource="crystal" count={inventory.crystal} />
            <ResourcePill resource="warmstone" count={inventory.warmstone} />
            <ResourcePill resource="guildTokens" count={inventory.guildTokens} />
          </div>
        </Card>
      )}

      {notice && (
        <div
          className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm rise-in ${
            notice.tone === 'ok'
              ? 'border-aurora-400/30 bg-aurora-400/10 text-aurora-300'
              : 'border-ember-400/30 bg-ember-500/10 text-ember-300'
          }`}
          role="status"
        >
          {notice.tone === 'ok' ? (
            <CheckCircle2 size={17} className="shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle size={17} className="shrink-0" aria-hidden="true" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      <SectionHeading title="Village structures" hint="Restore each place at your own pace." />

      <div className="grid gap-5 md:grid-cols-3">
        {config.data?.structures.map((structure) => {
          const state = snapshot.data?.structures.find((item) => item.structureId === structure.id);
          const stage = state?.stage ?? 0;
          const maxed = stage >= 2;
          const lit = stage > 0;
          const Icon = STRUCTURE_ICONS[structure.id] ?? Tent;
          return (
            <Card key={structure.id} className="relative overflow-hidden space-y-4 rise-in">
              <StructureScene
                structureId={structure.id}
                stage={stage}
                locked={state?.locked ?? false}
                flashKey={restoreFlash?.structureId === structure.id ? restoreFlash.id : undefined}
                className="absolute inset-0"
              />
              <div
                className={`pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full blur-3xl ${
                  lit ? 'bg-ember-500/10' : 'bg-night-950/50'
                }`}
              />
              <div className="relative flex items-start justify-between gap-3">
                <IconTile icon={Icon} tone={state?.locked ? 'locked' : lit ? 'ember' : 'frost'} size="md" />
                {state?.locked ? (
                  <Badge tone="locked">
                    <LockKeyhole size={12} aria-hidden="true" />
                    Locked
                  </Badge>
                ) : (
                  <Badge tone={lit ? 'aurora' : 'frost'}>
                    <Sparkles size={12} aria-hidden="true" />
                    Stage {stage}/2
                  </Badge>
                )}
              </div>
              <div className="relative">
                <h2 className="font-display text-xl font-semibold text-snow">{structure.name}</h2>
                <p className="mt-0.5 text-sm text-frost-100/65">{state?.stageName ?? structure.stages[stage]}</p>
              </div>
              <div className="relative flex gap-2" aria-label={`Stage ${stage} of 2`}>
                {structure.stages.map((name, index) => (
                  <div
                    key={name}
                    className={`h-1.5 flex-1 rounded-full ${index <= stage ? 'bg-ember-400' : 'bg-night-950'}`}
                  />
                ))}
              </div>
              {state?.nextCost && (
                <div className="relative flex flex-wrap gap-1.5">
                  {Object.entries(state.nextCost).map(([name, amount]) => (
                    <Badge key={name} tone={state.canAfford ? 'aurora' : 'locked'} className="px-3 py-1.5 text-xs">
                      {RESOURCE_LABELS[name as ResourceId]} · {amount}
                    </Badge>
                  ))}
                </div>
              )}
              {state?.locked && state.lockedReason && (
                <p className="relative flex items-start gap-2 text-xs text-ember-300">
                  <LockKeyhole size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                  {state.lockedReason}
                </p>
              )}
              <div
                className={`relative rounded-xl px-3 py-2 text-xs ${
                  lit ? 'bg-ember-500/10 text-ember-300' : 'bg-night-950/50 text-frost-100/55'
                }`}
              >
                {maxed
                  ? 'This place is warm and lively again.'
                  : lit
                    ? 'The cold is retreating. More light is within reach.'
                    : 'Restoration begins with a single repair.'}
              </div>
              {state && !maxed && (
                <Button
                  variant={state.canAfford ? 'primary' : 'secondary'}
                  className="relative w-full"
                  disabled={state.locked || restore.isPending}
                  onClick={() => restore.mutate({ structureId: structure.id, expectedStage: stage })}
                >
                  {restore.isPending ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" aria-hidden="true" />
                      Restoring…
                    </>
                  ) : (
                    <>
                      <Hammer size={15} aria-hidden="true" />
                      {stage === 0 ? 'Restore' : 'Restore again'}
                    </>
                  )}
                </Button>
              )}
              {maxed && (
                <p className="relative flex items-center gap-2 text-xs text-aurora-300">
                  <Clock3 size={13} aria-hidden="true" />
                  Fully restored
                </p>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
