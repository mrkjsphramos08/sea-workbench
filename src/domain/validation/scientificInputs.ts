/** Structural validation of optional additive 6.x scientific input extensions.
 * Missing scientific data remains null/unavailable; imports cannot assert validity flags.
 */
export function scientificInputErrors(experiment: unknown): string[] {
  const errors: string[] = [];
  const object = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
  if (!object(experiment)) return errors;
  const check = (value: unknown, path: string, enums: Record<string, string[]>, numbers: string[], bools: string[], strings: string[]) => {
    if (value === undefined) return;
    if (!object(value)) { errors.push(`${path}: expected scientific input object`); return; }
    for (const [key, allowed] of Object.entries(enums)) if (typeof value[key] !== 'string' || !allowed.includes(value[key] as string)) errors.push(`${path}.${key}: unsupported value`);
    for (const key of numbers) if (value[key] !== null && !(typeof value[key] === 'number' && Number.isFinite(value[key]))) errors.push(`${path}.${key}: finite number or null required`);
    for (const key of bools) if (typeof value[key] !== 'boolean') errors.push(`${path}.${key}: boolean required`);
    for (const key of strings) if (typeof value[key] !== 'string') errors.push(`${path}.${key}: source text required`);
  };
  const balance = (value: unknown, path: string) => {
    check(value, path, { volumeMode: ['prepared','adsorption'], concentrationConvention: ['mg_metal_L','dilute_aqueous_ppm','unspecified'] },
      ['preparedVolumeMl','initialSampleMl','finalBeforeSampleMl','finalSampleMl'], ['equalVolumeNoTransfers','representativeDissolvedSample','negligibleCompetingSinks'], ['deviation','specimenState']);
    if (!object(value)) return;
    if (value.filterSequenceUm !== null && (!Array.isArray(value.filterSequenceUm) || value.filterSequenceUm.some(x => typeof x !== 'number' || !Number.isFinite(x) || x <= 0))) errors.push(`${path}.filterSequenceUm: null or positive pore sizes required`);
    if (value.nativeMetalAssessment !== undefined) {
      if (!object(value.nativeMetalAssessment)) errors.push(`${path}: invalid native-metal assessments`);
      else for (const [element, assessment] of Object.entries(value.nativeMetalAssessment)) check(assessment, `${path}.native.${element}`, { conclusion: ['absent','negligible_supported','unresolved','known_risk'] }, [], [], ['source']);
    }
  };
  const batch = experiment.batch;
  if (object(batch)) {
    check(batch.scientificPlanningBasis, 'planningBasis', { revision: ['10.4b'], solveFor: ['surface_loading','support_mass','adsorption_volume'], volumeMode: ['prepared','adsorption','pre_stock'], targetMode: ['elemental_concentration','individual_density','combined_density'], synthesisMode: ['simultaneous','sequential'], concentrationConvention: ['mg_metal_L','dilute_aqueous_ppm','unspecified'] }, ['preparedVolumeMl','initialSampleMl','combinedDensityUmolM2','planBetM2G','bulkPreparationPh'], ['additiveVolumes'], ['planBetSource','targetSource']);
    if (object(batch.scientificPlanningBasis) && batch.scientificPlanningBasis.referenceComponentId !== null && typeof batch.scientificPlanningBasis.referenceComponentId !== 'string') errors.push('planningBasis.referenceComponentId: string or null required');
    if (Array.isArray(batch.metalComponents)) for (const c of batch.metalComponents) if (object(c)) check(c.precursorQuantityBasis, 'precursorQuantityBasis', { compositionRoute: ['identity_purity','elemental_assay','unspecified'] }, ['metalAtomsPerFormulaUnit','compositionFraction'], ['identityConfirmed'], ['compositionSource']);
    if (Array.isArray(batch.trials)) for (const t of batch.trials) if (object(t)) balance(t.metalBalanceBasis, `trial ${String(t.id)}`);
  }
  if (Array.isArray(experiment.surveyDatasets)) for (const d of experiment.surveyDatasets) if (object(d)) {
    if (object(d.config) && d.config.uptakeResultSource !== undefined && !['recorded','inferred'].includes(d.config.uptakeResultSource as string)) errors.push('Unsupported survey uptake source');
    if (d.supportAreaBasis !== undefined) check(d.supportAreaBasis, 'survey area', {}, ['measuredBetM2G'], ['experimentLot'], ['lotIdentity']);
    if (Array.isArray(d.measurements)) for (const row of d.measurements) if (object(row)) balance(row.metalBalanceBasis, `survey ${String(row.id)}`);
  }
  return errors;
}
