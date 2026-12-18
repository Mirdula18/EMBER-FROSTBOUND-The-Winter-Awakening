import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bike, Dumbbell, Footprints, Mountain, PersonStanding, Sparkles, type LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AmbientVideo } from '../../components/AmbientVideo';
import { Avatar } from '../../components/Avatar';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { IconTile } from '../../components/IconTile';
import { Api } from '../../lib/api';
import { snapshotKey, useGameConfig } from '../../lib/queries';
import type { ActivityType } from '../../lib/types';

const ACTIVITY_ICONS: Record<ActivityType, LucideIcon> = {
  walk: Footprints,
  hike: Mountain,
  run: PersonStanding,
  cycle: Bike,
  strength: Dumbbell,
  yoga: Sparkles,
};

export function SetupPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const config = useGameConfig();
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('guardian-1');
  const [preferred, setPreferred] = useState<ActivityType[]>([]);
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: () => Api.createPlayer({ displayName: name.trim(), avatar, preferredActivities: preferred }),
    onSuccess: (response) => {
      queryClient.setQueryData(snapshotKey, response.snapshot);
      navigate('/app');
    },
    onError: (cause: Error) => setError(cause.message),
  });

  const avatars = config.data?.avatars ?? ['guardian-1', 'guardian-2', 'guardian-3', 'guardian-4'];
  const activities = config.data?.activityTypes ?? [];
  const displayNameValid = /^[A-Za-z0-9 _-]{2,20}$/.test(name.trim());

  function toggle(type: ActivityType) {
    setPreferred((current) =>
      current.includes(type) ? current.filter((item) => item !== type) : [...current, type],
    );
  }

  return (
    <div className="aurora-sky min-h-screen px-5 py-10 sm:py-14">
      <AmbientVideo
        src="/video/snowfall-conifers.mp4"
        poster="/video/snowfall-conifers.webp"
        tone="aurora"
        placement="fixed"
      />
      <div className="relative z-10 mx-auto max-w-2xl space-y-8 rise-in">
        <div className="space-y-4 text-center">
          <div className="flex justify-center">
            <IconTile icon={Sparkles} tone="ember" size="lg" className="glow-ember" />
          </div>
          <div className="space-y-2">
            <Badge tone="ember">Step 1 of 1</Badge>
            <h1 className="page-title mt-3 text-glow">Create your Guardian</h1>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-frost-100/70">
              This is the hero who walks beside the kingdom&apos;s people.
            </p>
          </div>
        </div>

        <Card className="space-y-8">
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <span className="icon-tile h-9 w-9 shrink-0 rounded-xl border-ember-400/25 bg-ember-500/10 text-sm font-semibold text-ember-300">
                1
              </span>
              <div className="space-y-1">
                <label htmlFor="guardian-name" className="section-title block">
                  What should we call you?
                </label>
                <p className="text-sm text-frost-100/60">A name for the journey ahead.</p>
              </div>
            </div>
            <div className="pl-[3.25rem]">
              <input
                id="guardian-name"
                value={name}
                maxLength={20}
                onChange={(event) => setName(event.target.value)}
                className="field py-3.5 text-base"
                placeholder="e.g. Snow Ranger"
                autoFocus
              />
              <p className="mt-2 text-xs leading-relaxed text-frost-100/50">
                2–20 letters, numbers, spaces, hyphens or underscores.
              </p>
            </div>
          </div>

          <div className="soft-divider" />

          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <span className="icon-tile h-9 w-9 shrink-0 rounded-xl border-aurora-400/25 bg-aurora-400/10 text-sm font-semibold text-aurora-300">
                2
              </span>
              <div className="space-y-1">
                <p className="section-title">Choose your look</p>
                <p className="text-sm text-frost-100/60">Pick the Guardian who feels like you.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 pl-[3.25rem]">
              {avatars.map((id) => {
                const selected = avatar === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAvatar(id)}
                    aria-pressed={selected}
                    aria-label={`Choose avatar ${id}`}
                    className={`group rounded-2xl border p-2 transition duration-200 ${
                      selected
                        ? 'border-ember-400/60 bg-ember-500/10 shadow-lg shadow-ember-500/10'
                        : 'border-frost-400/15 bg-night-950/30 hover:-translate-y-0.5 hover:border-frost-400/35 hover:bg-frost-900/30'
                    }`}
                  >
                    <Avatar
                      id={id}
                      className={`h-14 w-14 text-2xl transition duration-200 ${
                        selected ? 'ring-2 ring-ember-400/40' : 'group-hover:ring-1 group-hover:ring-frost-400/20'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="soft-divider" />

          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <span className="icon-tile h-9 w-9 shrink-0 rounded-xl border-frost-400/25 bg-frost-400/10 text-sm font-semibold text-frost-200">
                3
              </span>
              <div className="space-y-1">
                <p className="section-title">
                  What movement do you enjoy?{' '}
                  <span className="font-body text-sm font-normal text-frost-100/50">(optional)</span>
                </p>
                <p className="text-sm text-frost-100/60">Choose any that feel right. You can always mix it up.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5 pl-[3.25rem]">
              {activities.map((activity) => {
                const selected = preferred.includes(activity.id);
                const Icon = ACTIVITY_ICONS[activity.id] ?? Sparkles;
                return (
                  <button
                    key={activity.id}
                    type="button"
                    onClick={() => toggle(activity.id)}
                    aria-pressed={selected}
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium transition duration-200 ${
                      selected
                        ? 'border-aurora-400/45 bg-aurora-400/10 text-aurora-300 shadow-sm shadow-aurora-400/10'
                        : 'border-frost-400/15 bg-night-950/35 text-frost-100/70 hover:border-frost-400/35 hover:bg-frost-900/35 hover:text-snow'
                    }`}
                  >
                    <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
                    {activity.label}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-ember-400/20 bg-ember-500/10 px-4 py-3 text-sm text-ember-300">
              {error}
            </p>
          )}

          <div className="space-y-3 pt-1">
            <Button
              className="w-full py-3.5 text-base"
              disabled={!displayNameValid || mutation.isPending}
              onClick={() => mutation.mutate()}
            >
              {mutation.isPending ? 'Waking the kingdom…' : 'Begin the adventure'}
            </Button>
            {!displayNameValid && name.trim().length > 0 && (
              <p className="text-center text-xs text-frost-100/50">
                Use 2–20 letters, numbers, spaces, hyphens, or underscores to continue.
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}



