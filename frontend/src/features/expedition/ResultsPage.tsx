import {
  Award,
  Coins,
  Compass,
  Flame,
  Gem,
  Medal,
  Snowflake,
  Sparkles,
  Star,
  Timer,
  Trees,
  Trophy,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { IconTile } from '../../components/IconTile';
import { ResourcePill } from '../../components/ResourcePill';
import { ScenePoster } from '../../components/ScenePoster';
import { SectionHeading } from '../../components/SectionHeading';
import type { CompleteRunResponse, ResourceId } from '../../lib/types';

const RESOURCE_LABELS: Record<ResourceId, string> = {
  timber: 'Timber',
  crystal: 'Frost Crystal',
  warmstone: 'Warmstone',
  guildTokens: 'Guild Tokens',
};
const RESOURCE_ICONS: Record<ResourceId, LucideIcon> = {
  timber: Trees,
  crystal: Gem,
  warmstone: Flame,
  guildTokens: Coins,
};

export function ResultsPage() {
  const response = useLocation().state as CompleteRunResponse | null;

  if (!response) {
    return (
      <Card className="mx-auto max-w-xl">
        <EmptyState
          icon={<Compass size={36} strokeWidth={1.6} />}
          title="No run to show yet"
          description="Start an expedition and your results will appear here."
          action={
            <Link to="/app/hub">
              <Button>Go to game hub</Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const { result, reward, discoveredCreature, levelUp, snapshot } = response;
  const rewards = Object.entries(reward.resources) as [ResourceId, number][];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Card className="relative overflow-hidden border-aurora-400/25 text-center rise-in">
        <ScenePoster
          src="/video/frostwood-forest.webp"
          tone={result.completed ? 'ember' : 'cold'}
          className="absolute inset-0"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-aurora-400/15 to-transparent" />
        <div className="pointer-events-none absolute -bottom-20 left-1/2 h-52 w-52 -translate-x-1/2 rounded-full bg-ember-500/10 blur-3xl" />
        <div className="relative space-y-4">
          <div className="flex justify-center">
            <IconTile
              icon={discoveredCreature ? Snowflake : Trophy}
              tone={discoveredCreature ? 'aurora' : 'ember'}
              size="lg"
              className="pop-in"
            />
          </div>
          <p className="eyebrow text-aurora-400">Expedition complete</p>
          <h1 className="page-title text-glow">
            {result.completed ? 'The trail is clear' : 'You left the trail'}
          </h1>
          <p className="mx-auto max-w-lg text-sm text-frost-100/75">
            {result.completed
              ? 'Your run is recorded. Everything below comes from the kingdom itself.'
              : 'Nothing was lost. The trail will be here whenever you return.'}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Badge tone="ember" className="px-3 py-1.5 text-xs">
              <Trophy size={13} aria-hidden="true" />
              Score {result.score}
            </Badge>
            <Badge tone="frost" className="px-3 py-1.5 text-xs">
              <Timer size={13} aria-hidden="true" />
              {result.seconds}s
            </Badge>
            {result.firstClear && (
              <Badge tone="aurora" className="px-3 py-1.5 text-xs">
                <Star size={13} aria-hidden="true" />
                First clear
              </Badge>
            )}
            {result.newBest && (
              <Badge tone="aurora" className="px-3 py-1.5 text-xs">
                <Medal size={13} aria-hidden="true" />
                New best score
              </Badge>
            )}
          </div>
        </div>
      </Card>

      {result.completed && (
        <Card className="rise-in">
          <SectionHeading title="Rewards" hint="Added to your guardian record." />
          <div className="mt-4 flex flex-wrap gap-2">
            <div className="pop-in">
              <Badge tone="ember" className="px-3 py-1.5 text-xs">
                <Sparkles size={14} aria-hidden="true" />
                +{reward.xp} XP
              </Badge>
            </div>
            {rewards.map(([name, amount], index) => {
              const Icon = RESOURCE_ICONS[name];
              return (
                <div key={name} className="pop-in" style={{ animationDelay: `${120 + index * 80}ms` }}>
                  <Badge tone="aurora" className="px-3 py-1.5 text-xs">
                    <Icon size={14} aria-hidden="true" />
                    +{amount} {RESOURCE_LABELS[name]}
                  </Badge>
                </div>
              );
            })}
            {rewards.length === 0 && reward.xp === 0 && (
              <p className="text-sm text-frost-100/60">
                Today's rewarded repeater runs are used — this clear still counts.
              </p>
            )}
          </div>
          {levelUp && (
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-ember-500/10 px-4 py-3 font-display text-ember-300">
              <Award size={18} aria-hidden="true" />
              Level {levelUp.from} → {levelUp.to}! Your story grows warmer.
            </p>
          )}
          <div className="soft-divider my-5" />
          <p className="mb-3 text-xs font-semibold tracking-[0.18em] text-frost-400 uppercase">
            Current supplies
          </p>
          <div className="flex flex-wrap gap-2">
            <ResourcePill resource="timber" count={snapshot.inventory.timber} />
            <ResourcePill resource="crystal" count={snapshot.inventory.crystal} />
            <ResourcePill resource="warmstone" count={snapshot.inventory.warmstone} />
            <ResourcePill resource="guildTokens" count={snapshot.inventory.guildTokens} />
          </div>
        </Card>
      )}

      {discoveredCreature && (
        <Card className="border-aurora-400/30 bg-aurora-400/10 text-center rise-in">
          <div className="flex justify-center">
            <IconTile icon={Snowflake} tone="aurora" size="lg" className="pop-in" />
          </div>
          <p className="eyebrow mt-4 text-aurora-400">New companion</p>
          <h2 className="mt-2 font-display text-2xl font-semibold text-snow">
            {discoveredCreature.name} discovered!
          </h2>
          <p className="mt-1 text-sm text-frost-100/75">A curious friend has joined your journey.</p>
        </Card>
      )}

      <div className="flex flex-wrap justify-center gap-3 pt-1">
        <Link to="/app/creatures">
          <Button variant="secondary">
            <Snowflake size={16} aria-hidden="true" />
            Meet your creatures
          </Button>
        </Link>
        <Link to="/app/settlement">
          <Button variant="secondary">
            <Trees size={16} aria-hidden="true" />
            Visit the village
          </Button>
        </Link>
        <Link to="/app/hub">
          <Button>
            <Compass size={16} aria-hidden="true" />
            Back to adventures
          </Button>
        </Link>
      </div>
    </div>
  );
}
