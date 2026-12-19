import clsx from 'clsx';
import type { StructureId } from '../lib/types';
import { ScenePoster } from './ScenePoster';
import { STRUCTURE_POSTERS } from './sceneAssets';

interface StructureSceneProps {
  structureId: StructureId;
  stage: number;
  locked: boolean;
  className?: string;
  /** Change this to replay the thaw flash after a successful restore. */
  flashKey?: string | number;
}

/** Visual-only cold-to-warm treatment; restoration rules still come from the server. */
export function StructureScene({ structureId, stage, locked, className, flashKey }: StructureSceneProps) {
  const warm = stage >= 2;
  return (
    <div aria-hidden="true" className={clsx('isolate overflow-hidden', className)}>
      <ScenePoster
        src={STRUCTURE_POSTERS[structureId]}
        tone={locked || stage === 0 ? 'locked' : warm ? 'ember' : 'cold'}
        className="absolute inset-0"
      />
      <div
        className={clsx(
          'absolute inset-0 bg-gradient-to-br from-frost-700/45 to-night-950/20 transition-opacity duration-700',
          stage === 0 ? 'opacity-80' : stage === 1 ? 'opacity-25' : 'opacity-0',
        )}
      />
      <div
        className={clsx(
          'absolute inset-0 bg-gradient-to-t from-ember-500/30 via-transparent to-transparent transition-opacity duration-700',
          warm ? 'opacity-100' : stage === 1 ? 'opacity-45' : 'opacity-0',
        )}
      />
      <div
        className={clsx(
          'absolute inset-x-0 bottom-0 h-1 transition-all duration-700',
          warm ? 'bg-ember-400' : stage === 1 ? 'bg-aurora-400' : 'bg-frost-700',
        )}
      />
      {flashKey !== undefined && <div key={flashKey} className="thaw-flash" />}
    </div>
  );
}
