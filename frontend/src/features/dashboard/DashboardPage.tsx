import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Castle,
  Compass,
  Dumbbell,
  Footprints,
  LockKeyhole,
  Medal,
  Mountain,
  Navigation,
  NotebookPen,
  Plus,
  Route,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { IconTile } from '../../components/IconTile';
import { PageHeader } from '../../components/PageHeader';
import { ResourcePill } from '../../components/ResourcePill';
import { ScenePoster } from '../../components/ScenePoster';
import { SectionHeading } from '../../components/SectionHeading';
import { DEFAULT_POSTER, MISSION_POSTERS, STRUCTURE_POSTERS } from '../../components/sceneAssets';
import { XPBar } from '../../components/XPBar';
import { Api } from '../../lib/api';
import { useGameConfig, useSnapshot } from '../../lib/queries';
import type { ActivityType } from '../../lib/types';

const ACTIVITY_ICONS: Record<ActivityType, LucideIcon> = {
  walk: Footprints,
  hike: Mountain,
  run: Activity,
  cycle: Navigation,
  strength: Dumbbell,
  yoga: Sparkles,
};

function Loading() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="h-48 rounded-2xl bg-frost-900/40" />
      <div className="grid gap-4 sm:grid-cols-2"><div className="h-32 rounded-2xl bg-frost-900/40" /><div className="h-32 rounded-2xl bg-frost-900/40" /></div>
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const snapshot = useSnapshot();
  const config = useGameConfig();
  const activities = useQuery({ queryKey: ['activities'], queryFn: () => Api.activities(5) });

  useEffect(() => {
    if (snapshot.error && 'code' in snapshot.error && snapshot.error.code === 'PLAYER_NOT_FOUND') {
      navigate('/setup', { replace: true });
    }
  }, [navigate, snapshot.error]);

  if (snapshot.isPending) return <Loading />;
  if (!snapshot.data) {
    return (
      <Card>
        <h1 className="font-display text-2xl text-snow">The kingdom is waiting</h1>
        <p className="mt-2 text-frost-100/70">We couldn't load your Guardian.</p>
        <Link to="/setup" className="mt-4 inline-block"><Button>Create a Guardian</Button></Link>
      </Card>
    );
  }

  const { profile, inventory, today, structures, missions, achievements, nextGoal, welcomeBack } = snapshot.data;
  const unlocked = achievements.filter((item) => item.unlocked).length;
  const villageLit = structures.some((item) => item.stage > 0);
  const playableMissions = missions.filter(
    (item) => config.data?.missions.find((mission) => mission.id === item.missionId)?.playable,
  );
  const nextMission = playableMissions.find((item) => item.status === 'AVAILABLE')
    ?? playableMissions.find((item) => item.status === 'COMPLETED')
    ?? playableMissions[0];
  const nextMissionConfig = config.data?.missions.find((item) => item.id === nextMission?.missionId);

  return (
    <div className="space-y-6">
      {welcomeBack && (
        <div className="flex items-start gap-3 rounded-2xl border border-aurora-400/25 bg-aurora-400/10 px-5 py-4 rise-in">
          <IconTile icon={Compass} tone="aurora" size="sm" className="mt-0.5 shrink-0" />
          <div>
            <p className="font-display text-lg text-aurora-300">Welcome back, {profile.displayName}!</p>
            <p className="text-sm text-frost-100/75">Nothing decayed while you were away. The story continued right where you left it.</p>
          </div>
        </div>
      )}

      <PageHeader
        eyebrow="Winter Dashboard"
        title={`Hello, ${profile.displayName}`}
        description="Your steps are warming the kingdom."
        className="text-glow"
        actions={
          <Link to="/app/log">
            <Button className="px-6 py-3 text-lg"><Plus size={18} aria-hidden="true" /> Log activity</Button>
          </Link>
        }
      />

      <Card className="relative overflow-hidden border-aurora-400/20 rise-in">
        <ScenePoster
          src={villageLit ? STRUCTURE_POSTERS.cabin : '/video/frostwood-forest.webp'}
          tone={villageLit ? 'ember' : 'cold'}
          className="absolute inset-0"
        />
        <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-aurora-400/10 blur-3xl" />
        <div className="relative grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
          <div className="relative">
            <Avatar id={profile.avatar} className="h-24 w-24 text-5xl shadow-lg shadow-aurora-400/10" />
            <span className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border border-ember-400/40 bg-night-900 text-ember-300 shadow-lg" aria-hidden="true">
              <Medal size={16} strokeWidth={2} />
            </span>
          </div>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="ember" className="text-sm"><Medal size={13} aria-hidden="true" /> Level {profile.level}</Badge>
              <Badge tone="frost" className="text-sm"><Sparkles size={13} aria-hidden="true" /> {profile.totalXP} total XP</Badge>
              <Badge tone="aurora" className="text-sm"><Trophy size={13} aria-hidden="true" /> {unlocked}/{achievements.length} achievements</Badge>
            </div>
            <XPBar value={profile.xpIntoLevel} max={profile.xpForNextLevel} level={profile.level} />
            <div className="panel-plain flex items-start gap-3 px-4 py-3">
              <IconTile icon={Target} tone="ember" size="sm" className="mt-0.5 shrink-0" />
              <div>
                <p className="eyebrow text-ember-400">Your next goal</p>
                <p className="mt-1 font-display text-lg text-snow">{nextGoal}</p>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="rise-in">
          <SectionHeading
            title="Village supplies"
            hint="Today's haul"
          />
          <div className="mt-4 flex flex-wrap gap-2">
            <ResourcePill resource="timber" count={inventory.timber} />
            <ResourcePill resource="crystal" count={inventory.crystal} />
            <ResourcePill resource="warmstone" count={inventory.warmstone} />
            <ResourcePill resource="guildTokens" count={inventory.guildTokens} />
          </div>
          <div className="mt-5 space-y-2">
            <div className="flex justify-between text-xs text-frost-100/65"><span>Today's XP</span><span>{today.activityXP} / {today.activityXPCap}</span></div>
            <XPBar value={today.activityXP} max={today.activityXPCap} level={profile.level} />
            <p className="text-xs text-frost-100/50">{today.activities} of {today.activitiesCap} journal entries today. Logging more still counts — rewards simply pause.</p>
          </div>
        </Card>

        <Card className="rise-in">
          <SectionHeading
            title="Settlement"
            action={
              <Link to="/app/settlement" className="inline-flex items-center gap-1 text-xs text-frost-400 transition hover:text-snow">
                View village <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            }
          />
          <div className="mt-4 space-y-2">
            {structures.map((structure) => (
              <div key={structure.structureId} className="flex items-center justify-between gap-3 rounded-xl bg-night-950/40 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <IconTile
                    icon={structure.locked ? LockKeyhole : Castle}
                    tone={structure.locked ? 'locked' : structure.canAfford ? 'ember' : 'frost'}
                    size="sm"
                    className="shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-display text-sm text-snow">{structure.stageName}</p>
                    <p className="text-xs text-frost-100/50">Stage {structure.stage} of {structure.maxStage}</p>
                  </div>
                </div>
                {structure.locked ? (
                  <Badge tone="locked"><LockKeyhole size={12} aria-hidden="true" /> Locked</Badge>
                ) : structure.canAfford ? (
                  <Badge tone="aurora">Ready to restore</Badge>
                ) : (
                  <Badge tone="frost">Frozen</Badge>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>

      {nextMission && nextMissionConfig && (
        <Card className="relative overflow-hidden flex flex-wrap items-center justify-between gap-5 border-aurora-400/20 rise-in">
          <ScenePoster
            src={MISSION_POSTERS[nextMission.missionId] ?? DEFAULT_POSTER}
            tone={nextMission.status === 'LOCKED' ? 'locked' : 'cold'}
            className="absolute inset-0"
          />
          <div className="relative flex items-start gap-4">
            <IconTile icon={Route} tone="aurora" size="lg" className="hidden shrink-0 sm:inline-flex" />
            <div>
              <p className="eyebrow text-aurora-400">Next adventure</p>
              <p className="mt-1 font-display text-xl text-snow">{nextMissionConfig.title}</p>
              <p className="mt-1 max-w-xl text-sm text-frost-100/70">
                {nextMission.status === 'LOCKED'
                  ? nextMissionConfig.unlock?.label ?? 'Log any activity to thaw the trail.'
                  : (nextMission.clears ?? 0) > 0
                    ? `Cleared ${nextMission.clears}x — best score ${nextMission.bestScore}. The story continues whenever you return.`
                    : nextMissionConfig.pitch}
              </p>
            </div>
          </div>
          {nextMission.status !== 'LOCKED' ? (
            <Link to={`/app/expedition/${nextMission.missionId}`} className="relative z-10">
              <Button className="px-5 py-3">Open adventure <ArrowRight size={16} aria-hidden="true" /></Button>
            </Link>
          ) : (
            <Link to="/app/log" className="relative z-10"><Button variant="secondary" className="px-5 py-3">Log activity</Button></Link>
          )}
        </Card>
      )}

      <Card className="rise-in">
        <SectionHeading
          title="Quick log"
          action={
            <Link to="/app/log" className="inline-flex items-center gap-1 text-xs text-frost-400 transition hover:text-snow">
              Full form <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          }
        />
        <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
          {(Object.keys(ACTIVITY_ICONS) as ActivityType[]).map((type) => {
            const Icon = ACTIVITY_ICONS[type];
            return (
              <Link
                key={type}
                to={`/app/log?type=${type}`}
                className="panel-plain flex flex-col items-center gap-2 px-2 py-4 text-center transition hover:border-ember-400/30 hover:bg-ember-500/5"
              >
                <IconTile icon={Icon} tone="ember" size="sm" />
                <span className="text-xs font-semibold text-frost-100/80 capitalize">{type}</span>
              </Link>
            );
          })}
        </div>
      </Card>

      <Card className="rise-in">
        <SectionHeading title="Recent journal" />
        {activities.isPending && <p className="mt-4 text-sm text-frost-100/50">Reading your journal.</p>}
        {activities.data?.items.length === 0 && (
          <EmptyState
            icon={<NotebookPen size={30} strokeWidth={1.6} aria-hidden="true" />}
            title="No entries yet"
            description="Your first activity opens the Frostwood trail."
            className="py-8"
          />
        )}
        <div className="mt-4 space-y-2">
          {activities.data?.items.map((item) => {
            const Icon = ACTIVITY_ICONS[item.activityType];
            return (
              <div key={item.activityId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-night-950/40 px-4 py-3">
                <div className="flex items-center gap-3">
                  <IconTile icon={Icon} tone="frost" size="sm" className="shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-snow capitalize">{item.activityType} — {item.durationMin} min</p>
                    {item.note && <p className="truncate text-xs text-frost-100/55">“{item.note}”</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {item.capped && <Badge tone="locked">Recorded only</Badge>}
                  <Badge tone="ember"><Sparkles size={12} aria-hidden="true" /> +{item.awardedXP} XP</Badge>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
