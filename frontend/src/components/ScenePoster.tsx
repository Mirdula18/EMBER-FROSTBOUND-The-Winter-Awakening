import clsx from 'clsx';

type SceneTone = 'cold' | 'ember' | 'locked';

const TONE_CLASSES: Record<SceneTone, string> = {
  cold: 'opacity-60',
  ember: 'opacity-65 sepia-[0.12]',
  locked: 'opacity-25 grayscale',
};

interface ScenePosterProps {
  src: string;
  tone?: SceneTone;
  className?: string;
}

/** Decorative still imagery used as a faded scene layer behind content.
 * DECISION: callers own positioning/size so this layer can fill a card or sit in a header strip.
 */

export function ScenePoster({ src, tone = 'cold', className }: ScenePosterProps) {
  return (
    <div aria-hidden="true" className={clsx('isolate overflow-hidden', className)}>
      <div
        className={clsx(
          'absolute inset-0 bg-cover bg-center transition-all duration-700',
          TONE_CLASSES[tone],
        )}
        style={{ backgroundImage: `url(${src})` }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-night-950/95 via-night-950/20 to-transparent" />
    </div>
  );
}
