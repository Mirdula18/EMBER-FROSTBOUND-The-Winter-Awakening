import { useQuery } from '@tanstack/react-query';
import { Bird, Heart, LockKeyhole, Search, Snowflake, Sparkles, Unlock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { IconTile } from '../../components/IconTile';
import { PageHeader } from '../../components/PageHeader';
import { SectionHeading } from '../../components/SectionHeading';
import { Api } from '../../lib/api';
import { apiErrorMessage } from '../../lib/errors';
import { useGameConfig, useGameMutation, useSnapshot } from '../../lib/queries';
import type { CreatureId, SnapshotResponse } from '../../lib/types';

const GLYPHS: Record<CreatureId, string> = { snowfox: '🦊', 'frost-owl': '🦉' };
const ART_ICONS: Record<CreatureId, typeof Snowflake> = { snowfox: Snowflake, 'frost-owl': Bird };

export function CreaturesPage() {
  const config = useGameConfig();
  const snapshot = useSnapshot();
  const creatures = useQuery({ queryKey: ['creatures'], queryFn: Api.creatures });
  const equip = useGameMutation<CreatureId, SnapshotResponse>((id) => Api.equip(id));

  const owned = snapshot.data?.creatures ?? [];
  const equipped = snapshot.data?.profile.equippedCreature ?? null;
  const discovered = new Set(owned.map((item) => item.creatureId));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Companions"
        title="Creatures"
        description="Friends are found on expeditions. Their bond grows when you move."
      />

      <SectionHeading
        title="Your companions"
        hint="Discovery and bonds are kept safely. Companions are never lost."
        action={
          <Badge tone="frost">
            <Heart size={12} aria-hidden="true" />
            {owned.length} discovered
          </Badge>
        }
      />

      <div className="grid gap-5 sm:grid-cols-2">
        {(creatures.data?.catalog ?? config.data?.creatures.map((item) => ({ ...item, discovered: false })) ?? []).map(
          (entry) => {
            const found = discovered.has(entry.id);
            const record = owned.find((item) => item.creatureId === entry.id);
            const configEntry = config.data?.creatures.find((item) => item.id === entry.id);
            const isEquipped = equipped === entry.id;
            const ArtIcon = ART_ICONS[entry.id];
            return (
              <Card
                key={entry.id}
                className={`relative overflow-hidden space-y-4 rise-in ${
                  found ? 'border-aurora-400/25' : 'border-frost-400/10'
                }`}
              >
                <div
                  className={`pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full blur-3xl ${
                    found ? 'bg-aurora-400/10' : 'bg-night-950/60'
                  }`}
                />
                <div className="relative flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-gradient-to-br from-frost-700/60 to-night-900 ${
                        found ? 'border-aurora-400/30 glow-aurora' : 'border-frost-400/10'
                      }`}
                    >
                      <ArtIcon
                        size={30}
                        strokeWidth={1.4}
                        className={`absolute inset-0 m-auto ${found ? 'text-aurora-300/35' : 'text-locked/20'}`}
                        aria-hidden="true"
                      />
                      <span className={`relative text-4xl ${found ? '' : 'opacity-25 grayscale'}`} role="img">
                        {found ? GLYPHS[entry.id] : '❔'}
                      </span>
                    </div>
                    <div>
                      <h2 className={`font-display text-xl font-semibold ${found ? 'text-snow' : 'text-frost-100/60'}`}>
                        {found ? entry.name : '???'}
                      </h2>
                      <p className="mt-0.5 text-[11px] tracking-[0.12em] text-frost-400 uppercase">
                        {entry.rarity} · {entry.habitat.replaceAll('-', ' ')}
                      </p>
                    </div>
                  </div>
                  {isEquipped ? (
                    <Badge tone="aurora">
                      <Sparkles size={12} aria-hidden="true" />
                      By your side
                    </Badge>
                  ) : found ? (
                    <Badge tone="frost">
                      <Heart size={12} aria-hidden="true" />
                      {record?.bondTier ?? 'Wary'}
                    </Badge>
                  ) : (
                    <Badge tone="locked">
                      <LockKeyhole size={12} aria-hidden="true" />
                      Undiscovered
                    </Badge>
                  )}
                </div>

                <p className={`relative text-sm italic ${found ? 'text-frost-100/70' : 'text-frost-100/45'}`}>
                  “{found ? configEntry?.lore ?? entry.hint : entry.hint}”
                </p>

                {record && (
                  <div className="relative space-y-2">
                    <div className="flex justify-between text-xs text-frost-100/60">
                      <span className="inline-flex items-center gap-1.5">
                        <Heart size={13} aria-hidden="true" />
                        Bond
                      </span>
                      <span>{record.bondPoints} / 100</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-night-950">
                      <div
                        className="h-full rounded-full bg-aurora-400 transition-all"
                        style={{ width: `${record.bondPoints}%` }}
                      />
                    </div>
                  </div>
                )}

                {found && !isEquipped && (
                  <Button
                    variant="secondary"
                    className="relative w-full"
                    disabled={equip.isPending}
                    onClick={() => equip.mutate(entry.id)}
                  >
                    <Heart size={15} aria-hidden="true" />
                    Equip companion
                  </Button>
                )}
                {equip.isError && found && <p className="text-xs text-ember-400">{apiErrorMessage(equip.error)}</p>}
              </Card>
            );
          },
        )}
      </div>

      {owned.length === 0 && (
        <Card className="border-dashed">
          <IconTile icon={Search} tone="frost" size="md" className="mx-auto" />
          <p className="mt-4 text-center text-sm text-frost-100/70">
            Your first companion is waiting at the end of the Rescue Trail.
          </p>
          <div className="mt-4 flex justify-center">
            <Link to="/app/hub">
              <Button variant="secondary">
                <Unlock size={15} aria-hidden="true" />
                Open game hub
              </Button>
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
