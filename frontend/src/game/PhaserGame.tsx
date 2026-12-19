import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { EventBus } from './EventBus';
import { makeGameConfig } from './config';
import type { RunStats } from './types';

export function PhaserGame({
  runId,
  level,
  onFinished,
}: {
  runId: string;
  level: string;
  onFinished: (stats: RunStats) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const onFinishedRef = useRef(onFinished);

  useEffect(() => {
    onFinishedRef.current = onFinished;
  }, [onFinished]);

  useEffect(() => {
    if (!host.current) return undefined;

    const handler = (stats: RunStats) => onFinishedRef.current(stats);
    EventBus.on('run-finished', handler);
    const game = new Phaser.Game(makeGameConfig(host.current));
    game.registry.set('runId', runId);
    game.registry.set('level', level);
    if (import.meta.env.DEV) {
      // DECISION: expose the live game only in dev so the trail can be QA'd without a full playthrough.
      (window as unknown as { __emberGame?: Phaser.Game }).__emberGame = game;
    }

    return () => {
      EventBus.off('run-finished', handler);
      if (import.meta.env.DEV) delete (window as unknown as { __emberGame?: Phaser.Game }).__emberGame;
      game.destroy(true);
    };
  }, [runId, level]);

  const labels: Record<string, string> = {
    'rescue-trail-v1': 'Frozen North Rescue Trail game',
    'sleigh-rush-v1': 'Sleigh Rush game',
    'workshop-siege-v1': 'Workshop Under Siege game',
    'lost-dispatch-v1': 'The Lost Dispatch game',
    'gift-frenzy-v1': 'Gift Factory Frenzy game',
  };
  return (
    <div
      ref={host}
      className="relative mx-auto aspect-video w-full max-w-[960px] overflow-hidden rounded-2xl bg-night-950 shadow-2xl shadow-night-950/60 ring-1 ring-frost-400/20"
      aria-label={labels[level] ?? 'Ember Frostbound mini game'}
    />
  );
}
