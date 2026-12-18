import { Link } from 'react-router-dom';
import { Compass, Footprints, Shield, Sparkles } from 'lucide-react';
import { AmbientVideo } from '../../components/AmbientVideo';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { IconTile } from '../../components/IconTile';

const FEATURES = [
  {
    icon: Footprints,
    tone: 'aurora' as const,
    title: 'Movement has meaning',
    description: 'Every activity you log becomes warmth, light, and progress for the kingdom.',
  },
  {
    icon: Compass,
    tone: 'ember' as const,
    title: 'Play is connected',
    description: 'Missions and daily choices feed the same world, resources, and story.',
  },
  {
    icon: Shield,
    tone: 'frost' as const,
    title: 'Breaks are safe',
    description: 'Nothing decays while you are away. The winter world waits, gently.',
  },
];

export function LandingPage() {
  return (
    <div className="aurora-sky min-h-screen overflow-hidden">
      <AmbientVideo
        src="/video/snowfall-conifers.mp4"
        poster="/video/snowfall-conifers.webp"
        tone="cold"
        placement="fixed"
      />
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-center px-6 py-16 sm:px-10 lg:py-20">
        <div className="grid items-end gap-12 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          <div className="rise-in space-y-7">
            <div className="inline-flex items-center gap-3">
              <span className="chip border-aurora-400/20 bg-aurora-400/10 text-aurora-300">
                <Sparkles size={14} strokeWidth={1.8} aria-hidden="true" />
                AWS Winter Hacks 2026
              </span>
            </div>

            <div className="space-y-4">
              <p className="eyebrow">A winter adventure, moved by you</p>
              <h1 className="font-display text-6xl leading-[0.88] font-semibold tracking-[-0.02em] text-snow uppercase sm:text-7xl lg:text-[5.5rem]">
                Ember:
                <span className="mt-3 block text-ember-400 text-glow">Frostbound</span>
              </h1>
              <p className="max-w-xl font-display text-3xl leading-tight font-medium text-frost-100/85 italic sm:text-4xl">
                The Winter Awakening
              </p>
            </div>

            <p className="max-w-xl text-base leading-relaxed text-frost-100/70 sm:text-lg">
              Move in the real world and watch a frozen kingdom answer back. Small actions gather
              into warmth, story, and a place worth returning to.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link to="/auth" className="inline-flex">
                <Button className="px-7 py-3.5 text-base">
                  Begin your adventure
                  <Compass size={18} strokeWidth={1.8} aria-hidden="true" />
                </Button>
              </Link>
              <p className="text-sm text-frost-100/55">A gentle journey. No pressure, no streaks.</p>
            </div>
          </div>

          <div className="rise-in lg:justify-self-end">
            <Card className="relative max-w-md overflow-hidden glow-aurora">
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-aurora-400/10 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-8 left-6 h-28 w-28 rounded-full bg-ember-500/10 blur-3xl" />
              <div className="space-y-5">
                <Badge tone="aurora">The world awaits</Badge>
                <p className="font-display text-2xl leading-snug text-snow">
                  A quiet kingdom, held in frost.
                </p>
                <p className="text-sm leading-relaxed text-frost-100/70">
                  Your movement brings the thaw. Each walk, stretch, or ride becomes a small act of
                  care that helps the people of Frostbound find their way home.
                </p>
                <div className="soft-divider" />
                <div className="flex items-center gap-3 text-sm text-frost-100/70">
                  <IconTile icon={Sparkles} tone="ember" size="sm" />
                  <span>Built for calm progress and cozy return visits.</span>
                </div>
              </div>
            </Card>
          </div>
        </div>

        <div className="mt-14 grid gap-4 md:grid-cols-3">
          {FEATURES.map((feature) => (
            <Card key={feature.title} className="h-full rise-in">
              <div className="space-y-4">
                <IconTile icon={feature.icon} tone={feature.tone} />
                <div className="space-y-2">
                  <h2 className="font-display text-xl font-semibold text-snow">{feature.title}</h2>
                  <p className="text-sm leading-relaxed text-frost-100/70">{feature.description}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <p className="mt-10 text-center text-xs leading-relaxed text-frost-100/45">
          Activity is self-reported. This is a game, not a fitness or medical tool.
        </p>
      </div>
    </div>
  );
}

