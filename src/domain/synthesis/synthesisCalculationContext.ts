import type { Experiment } from '../models/types';
import { CALC_ENGINE_VERSION } from '../models/types';

// Runtime-only context: never serialized into a workspace or accepted from an import.
// Only a resolved frozen snapshot may request the reviewed pre-hotfix projection.
const frozenEngineVersions = new WeakMap<Experiment, string>();

export function withFrozenSynthesisContext(experiment: Experiment, engineVersion: string): Experiment {
  frozenEngineVersions.set(experiment, engineVersion);
  return experiment;
}

export function usesLegacySynthesisProjection(experiment: Experiment): boolean {
  const version = frozenEngineVersions.get(experiment);
  return Boolean(version && /^1\.0\.0-rc\.[1-4](?:-release-candidate)?$/.test(version));
}

export function synthesisCalculationVersion(experiment: Experiment): string {
  return frozenEngineVersions.get(experiment) ?? CALC_ENGINE_VERSION;
}

export function supportsScientificModels(experiment: Experiment): boolean {
  const captured = frozenEngineVersions.get(experiment);
  return !captured || captured === '1.0.0-rc.4-phase10.4b' || captured === CALC_ENGINE_VERSION;
}
