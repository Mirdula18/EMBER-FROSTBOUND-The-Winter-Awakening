import { signOut } from 'aws-amplify/auth';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  BookOpen,
  Clock3,
  Compass,
  Footprints,
  Hammer,
  Heart,
  LockKeyhole,
  LogOut,
  MountainSnow,
  Sparkles,
  Unlock,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Avatar, avatarLabel } from '../../components/Avatar';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { PageHeader } from '../../components/PageHeader';
import { SectionHeading } from '../../components/SectionHeading';
import { Api, isMockMode } from '../../lib/api';
import { useSnapshot } from '../../lib/queries';
import type { AttributeId } from '../../lib/types';

const ATTRIBUTE_LABELS: Record<AttributeId, string> = {
  exploration: 'Exploration',
  agility: 'Agility',
  traversal: 'Traversal',
  construction: 'Construction',
  bonding: 'Bonding',
};

const ATTRIBUTE_ICONS: Record<AttributeId, LucideIcon> = {
  exploration: Compass,
  agility: Sparkles,
  traversal: Footprints,
  construction: Hammer,
  bonding: Heart,
};

export function ProfilePage() {
  const snapshot = useSnapshot();
  const activities = useQuery({ queryKey: ['activities'], queryFn: () => Api.activities(20) });
  const profile = snapshot.data?.profile;

  async function leave() {
    if (isMockMode) {
      localStorage.removeItem('ember-frostbound-mock-v1');
      window.location.assign('/');
      return;
    }
    await signOut();
    window.location.assign('/');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Guardian record"
        title="Profile"
        description="A quiet record of every step you take."
        actions={
          <Button variant="ghost" onClick={leave} className="border border-frost-400/20">
            <LogOut size={16} aria-hidden="true" />
            Sign out
          </Button>
        }
      />

      {profile && (
        <Card className="relative flex flex-wrap items-center gap-5 overflow-hidden border-aurora-400/20 rise-in">
          <div className="pointer-events-none absolute -left-12 -top-20 h-52 w-52 rounded-full bg-aurora-400/10 blur-3xl" />
          <div className="relative">
            <Avatar id={profile.avatar} className="h-20 w-20 text-4xl" />
          </div>
          <div className="relative min-w-0 flex-1">
            <p className="eyebrow">Winter guardian</p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-snow">{profile.displayName}</h2>
            <p className="mt-1 text-sm text-frost-100/60">
              {avatarLabel(profile.avatar)} · Level {profile.level}
            </p>
          </div>
          <div className="relative flex flex-wrap gap-2">
            <Badge tone="ember">
              <Sparkles size={12} aria-hidden="true" />
              {profile.totalXP} XP
            </Badge>
            <Badge tone="frost">
              <Footprints size={12} aria-hidden="true" />
              {profile.activityCount} activities
            </Badge>
          </div>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="rise-in">
          <SectionHeading title="Attributes" hint="Built from logged movement and adventures." />
          <div className="mt-5 space-y-4">
            {(Object.keys(ATTRIBUTE_LABELS) as AttributeId[]).map((key) => {
              const minutes = profile?.attributes[key] ?? 0;
              const percent = Math.min(100, Math.round((minutes / 300) * 100));
              const Icon = ATTRIBUTE_ICONS[key];
              return (
                <div key={key}>
                  <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                    <span className="inline-flex items-center gap-2 text-frost-100/80">
                      <Icon size={15} className="text-aurora-300" aria-hidden="true" />
                      {ATTRIBUTE_LABELS[key]}
                    </span>
                    <span className="text-xs text-frost-100/50">{minutes} min logged</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-night-950">
                    <div
                      className="h-full rounded-full bg-frost-400 transition-all"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="rise-in">
          <SectionHeading title="Achievements" hint="Kept safe, earned at your pace." />
          <div className="mt-4 space-y-2">
            {snapshot.data?.achievements.map((achievement) => (
              <div
                key={achievement.id}
                className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                  achievement.unlocked
                    ? 'border-aurora-400/20 bg-aurora-400/10'
                    : 'border-frost-400/10 bg-night-950/40 opacity-60'
                }`}
              >
                <span
                  className={`inline-flex items-center gap-2 text-sm ${
                    achievement.unlocked ? 'text-snow' : 'text-frost-100/60'
                  }`}
                >
                  {achievement.unlocked ? (
                    <Unlock size={15} className="shrink-0 text-aurora-300" aria-hidden="true" />
                  ) : (
                    <LockKeyhole size={15} className="shrink-0 text-locked" aria-hidden="true" />
                  )}
                  {achievement.name}
                </span>
                {achievement.unlocked && (
                  <Badge tone="aurora">
                    <Award size={12} aria-hidden="true" />
                    Unlocked
                  </Badge>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="rise-in">
        <SectionHeading
          title="Activity history"
          hint="Your journal of small, steady steps."
          action={
            <Badge tone="frost">
              <BookOpen size={12} aria-hidden="true" />
              Last {activities.data?.items.slice(0, 10).length ?? 0} entries
            </Badge>
          }
        />
        {activities.data?.items.length === 0 && (
          <EmptyState
            icon={<BookOpen size={30} strokeWidth={1.6} />}
            title="Your journal is empty"
            description="Every entry starts a thaw."
            className="py-8"
          />
        )}
        <div className="mt-4 space-y-2">
          {activities.data?.items.slice(0, 10).map((item) => (
            <div
              key={item.activityId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-frost-400/10 bg-night-950/40 px-4 py-3 text-sm"
            >
              <span className="inline-flex items-center gap-2 capitalize text-frost-100/85">
                <MountainSnow size={15} className="shrink-0 text-frost-400" aria-hidden="true" />
                {item.activityType} · {item.durationMin} min
              </span>
              <span className="inline-flex items-center gap-2 text-xs text-frost-100/50">
                <Clock3 size={13} aria-hidden="true" />
                {new Date(item.createdAt).toLocaleString()} · +{item.awardedXP} XP
              </span>
            </div>
          ))}
        </div>
      </Card>

      <div className="flex justify-center pb-2">
        <Button variant="ghost" onClick={leave} className="border border-frost-400/20">
          <LogOut size={16} aria-hidden="true" />
          Sign out
        </Button>
      </div>
    </div>
  );
}
