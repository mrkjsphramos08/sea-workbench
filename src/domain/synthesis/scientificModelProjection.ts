import type { BatchConfiguration, Experiment, MetalBalanceBasis, ScientificPlanningBasis, SynthesisMetalComponentRecord } from '../models/types';
import type { IntegratedTrialMeasurementRow, TrialComponentResultMatrixRow } from './synthesisWorksheetEngine';
import { convertUnit } from '../calculations/units';
import { calculateApparentMetalRemoval, calculateComposition, calculateFixedBaseStock, calculatePrecursorRequirement, calculateSupportSizing, calculateVolumes, deriveRetainedMetalProperties, modelValue, nonnegative, positive, unavailable } from '../calculations/synthesisModels';
import { supportsScientificModels, synthesisCalculationVersion } from './synthesisCalculationContext';

export function defaultPlanningBasis(batch: BatchConfiguration): ScientificPlanningBasis {
  return { revision: '10.4b', solveFor: 'surface_loading', volumeMode: 'prepared', preparedVolumeMl: batch.plannedSolutionVolumeMl,
    initialSampleMl: null, targetMode: 'elemental_concentration', combinedDensityUmolM2: null,
    referenceComponentId: batch.metalComponents?.[0]?.id ?? null, synthesisMode: 'simultaneous', concentrationConvention: 'dilute_aqueous_ppm',
    additiveVolumes: false, planBetM2G: effectiveBet(batch), planBetSource: batch.supportBatchInstance?.measuredBetSurfaceAreaM2G != null ? 'measured lot' : 'supplier snapshot', targetSource: '', bulkPreparationPh: null };
}
export function defaultBalanceBasis(): MetalBalanceBasis {
  return { volumeMode: 'prepared', preparedVolumeMl: null, initialSampleMl: null, finalBeforeSampleMl: null, finalSampleMl: null,
    equalVolumeNoTransfers: false, representativeDissolvedSample: false, negligibleCompetingSinks: false,
    concentrationConvention: 'unspecified', filterSequenceUm: null, deviation: '', specimenState: 'adsorption before final sampling' };
}
export function effectiveBet(batch: BatchConfiguration) {
  return batch.supportBatchInstance?.measuredBetSurfaceAreaM2G ?? batch.supportSnapshot?.supportData?.betSurfaceArea.value ?? null;
}
export function buildScientificPlan(batch: BatchConfiguration) {
  const p = batch.scientificPlanningBasis;
  const basis = p ?? defaultPlanningBasis(batch);
  const bet = basis.planBetM2G;
  const components = batch.metalComponents ?? [];
  const singleStock = components.length === 1 && basis.targetMode === 'elemental_concentration' && components[0].precursorForm === 'stock_solution' ? components[0] : null;
  const stockSourceKnown = singleStock?.precursorQuantityBasis?.identityConfirmed === true && singleStock.precursorSnapshot?.precursorData?.metalIdentity === singleStock.elementSymbol && Boolean(singleStock.precursorQuantityBasis.compositionSource.trim());
  const baseAliquot = singleStock && stockSourceKnown ? calculateFixedBaseStock(basis.preparedVolumeMl, singleStock.plannedInitialConcPpm, singleStock.stockSolutionConcPpm, basis.additiveVolumes) : unavailable('mL', 'Fixed-base solve needs one source-documented elemental stock');
  const rawVolume = basis.volumeMode === 'adsorption' ? batch.plannedSolutionVolumeMl : basis.volumeMode === 'pre_stock'
    ? positive(basis.preparedVolumeMl) && baseAliquot.value !== null ? basis.preparedVolumeMl + baseAliquot.value : null : basis.preparedVolumeMl;
  const volumes = calculateVolumes(basis.volumeMode === 'adsorption' ? 'adsorption' : 'prepared', rawVolume, basis.initialSampleMl);
  const sizing = calculateSupportSizing({ solveFor: basis.solveFor, massG: batch.plannedSupportMassG, betM2G: bet,
    adsorptionVolumeMl: volumes.adsorption.value, targetM2L: batch.plannedSurfaceLoadingM2L });
  if (basis.volumeMode === 'pre_stock' && basis.solveFor === 'adsorption_volume') {
    sizing.volume = unavailable('mL', 'Fixed-base volume and inverse volume are alternative inputs; choose a final prepared basis for inverse sizing');
    sizing.surfaceLoading = unavailable('m²/L', sizing.volume.reason);
  }
  const ads = sizing.volume.value;
  const prep = basis.solveFor === 'adsorption_volume' ? positive(ads) && nonnegative(basis.initialSampleMl) ? ads + basis.initialSampleMl : null : volumes.prepared.value;
  const ratios = components.map(c => c.id === basis.referenceComponentId ? 1 : c.targetRatioWrtM1);
  const ratioTotal = components.some(c => c.id === basis.referenceComponentId) && ratios.every(nonnegative) ? ratios.reduce<number>((s, n) => s + n!, 0) : null;
  let rows = components.map((c, index) => {
    const q = c.precursorQuantityBasis;
    const nominal = basis.targetMode === 'individual_density' ? c.plannedSurfaceDensityUmolM2
      : basis.targetMode === 'combined_density' && positive(ratioTotal) && nonnegative(basis.combinedDensityUmolM2) ? basis.combinedDensityUmolM2 * ratios[index]! / ratioTotal : null;
    const result = calculatePrecursorRequirement({ targetConcMgL: basis.targetMode === 'elemental_concentration' ? c.plannedInitialConcPpm : null,
      offeredDensityUmolM2: nominal, areaM2: sizing.area.value, adsorptionVolumeMl: ads, preparedVolumeMl: prep,
      metalMolarMass: c.atomicWeightGPerMol, precursorMolarMass: c.precursorSnapshot?.precursorData?.molarMass.value ?? null,
      metalAtoms: q?.metalAtomsPerFormulaUnit ?? null, compositionRoute: q?.compositionRoute ?? 'unspecified', fraction: q?.compositionFraction ?? null,
      identityConfirmed: Boolean(q?.identityConfirmed === true && c.precursorSnapshot?.precursorData?.metalIdentity === c.elementSymbol), compositionSource: typeof q?.compositionSource === 'string' ? q.compositionSource : '',
      form: c.precursorForm, stockConcMgL: c.stockSolutionConcPpm });
    if (basis.volumeMode === 'pre_stock') {
      const stock = calculateFixedBaseStock(basis.preparedVolumeMl, c.plannedInitialConcPpm, c.stockSolutionConcPpm, basis.additiveVolumes);
      if (components.length === 1 && basis.targetMode === 'elemental_concentration' && c.precursorForm === 'stock_solution') {
        result.stockAliquotMl = stock;
        const final = stock.value !== null && positive(basis.preparedVolumeMl) ? stock.value + basis.preparedVolumeMl : null;
        const v = calculateVolumes('prepared', final, basis.initialSampleMl);
        result.preparedMetalMg = positive(final) && nonnegative(c.plannedInitialConcPpm) ? modelValue(final * c.plannedInitialConcPpm / 1000, 'mg', 'C Vprep') : unavailable('mg', stock.reason);
        result.offeredMetalMg = positive(v.adsorption.value) && nonnegative(c.plannedInitialConcPpm) ? modelValue(v.adsorption.value * c.plannedInitialConcPpm / 1000, 'mg', 'C Vads') : unavailable('mg', v.adsorption.reason);
      } else result.stockAliquotMl = unavailable('mL', 'Fixed-base solve supports one elemental stock only');
    }
    if (c.precursorForm === 'stock_solution' && !(q?.identityConfirmed === true && c.precursorSnapshot?.precursorData?.metalIdentity === c.elementSymbol && typeof q.compositionSource === 'string' && q.compositionSource.trim())) result.stockAliquotMl = unavailable('mL', 'Matching elemental stock identity/source required');
    if (basis.volumeMode === 'pre_stock' && basis.solveFor === 'adsorption_volume') for (const k of Object.keys(result) as (keyof typeof result)[]) result[k] = unavailable(result[k].unit, sizing.volume.reason);
    if (!p || !['mg_metal_L', 'dilute_aqueous_ppm'].includes(basis.concentrationConvention) || basis.synthesisMode === 'sequential') {
      const reason = !p ? 'Enter preparation basis' : basis.synthesisMode === 'sequential' ? 'Sequential step calculations need separate step evidence' : 'Elemental concentration convention required';
      for (const k of Object.keys(result) as (keyof typeof result)[]) result[k] = unavailable(result[k].unit, reason);
    }
    for (const value of Object.values(result)) value.inputRefs = ['batch.scientificPlanningBasis', 'batch.plannedSupportMassG', 'batch.plannedSolutionVolumeMl', 'batch.plannedSurfaceLoadingM2L', `${c.id}.atomicWeightGPerMol`, `${c.id}.precursorQuantityBasis`, `${c.id}.stockSolutionConcPpm`, c.precursorSnapshot?.snapshotId ?? 'precursor-unavailable'];
    return { component: c, ...result };
  });
  const stockRows = rows.filter(r => r.component.precursorForm === 'stock_solution');
  const stockSum = stockRows.every(r => r.stockAliquotMl.value !== null) ? stockRows.reduce((s, r) => s + r.stockAliquotMl.value!, 0) : null;
  if (positive(prep) && stockSum !== null && stockSum > prep) rows = rows.map(r => r.component.precursorForm === 'stock_solution' ? { ...r, stockAliquotMl: unavailable('mL', 'Combined stock aliquots exceed final prepared volume') } : r);
  const feedComposition = calculateComposition(rows.map(r => ({ id: r.component.id, massMg: r.offeredMetalMg.value, molarMass: r.component.atomicWeightGPerMol, context: 'offered' })), basis.referenceComponentId, sizing.mass.value);
  for (const item of feedComposition) for (const value of [item.loading,item.massRatio,item.molarRatio,item.massFraction,item.amountFraction]) value.inputRefs = rows.flatMap(r => r.offeredMetalMg.inputRefs);
  for (const value of [...Object.values(sizing), ...Object.values(volumes)]) value.inputRefs = ['batch.scientificPlanningBasis', 'batch.plannedSupportMassG', 'batch.plannedSolutionVolumeMl', 'batch.plannedSurfaceLoadingM2L', batch.supportSnapshot?.snapshotId ?? 'support-unavailable'];
  return { basis, volumes, sizing, preparedVolumeMl: prep, rows, stockSumMl: stockSum, feedComposition };
}

function nativeReason(batch: BatchConfiguration, comp: SynthesisMetalComponentRecord, basis: MetalBalanceBasis) {
  const support = batch.supportSnapshot?.supportData;
  const symbols = batch.supportBatchInstance?.nativeElementSymbols ?? [];
  const formulaElements: string[] = support?.composition.match(/[A-Z][a-z]?/g) ?? [];
  const assessment = basis.nativeMetalAssessment?.[comp.elementSymbol];
  const atRisk = assessment?.conclusion === 'known_risk' || support?.materialFamily === 'Battery-Derived' || symbols.includes(comp.elementSymbol) || formulaElements.includes(comp.elementSymbol);
  return atRisk && !(assessment && ['absent', 'negligible_supported'].includes(assessment.conclusion) && typeof assessment.source === 'string' && assessment.source.trim())
    ? 'Native support metal unresolved: removal cannot be attributed to newly retained metal' : '';
}

export function buildScientificTrialResults(experiment: Experiment, matrix: TrialComponentResultMatrixRow[], measurements: IntegratedTrialMeasurementRow[]) {
  if (!supportsScientificModels(experiment)) return [];
  const batch = experiment.batch;
  const rows = matrix.map(row => {
    const trial = batch.trials?.find(t => t.id === row.trialId);
    const comp = batch.metalComponents?.find(c => c.id === row.componentId);
    const basis = trial?.metalBalanceBasis;
    const volumes = calculateVolumes(basis?.volumeMode ?? 'prepared', basis?.volumeMode === 'adsorption' ? trial?.solutionVolumeMl ?? null : basis?.preparedVolumeMl ?? null,
      basis?.initialSampleMl ?? null, basis?.finalBeforeSampleMl ?? null, basis?.finalSampleMl ?? null);
    const sources = measurements.filter(m => m.trialId === row.trialId && m.componentId === row.componentId);
    const included = sources.filter(m => m.qualityStatus !== 'excluded_by_user' && m.qualifier !== 'excluded_by_user');
    // The statistical projection normalizes finite edited readings to numeric qualifiers.
    // Whole-inventory inference also checks original source metadata for unresolved censoring.
    const unresolvedSourceQualifier = included.some(m => {
      if (m.sourceKind !== 'analytical_session') return false;
      const raw = experiment.analyticalSessions.find(s => s.id === m.sourceSessionOrDatasetId)?.sampleMeasurements.find(x => x.id === m.sourceMeasurementId);
      return raw?.valueQualifier !== undefined && !['valid_numeric', 'valid_zero'].includes(raw.valueQualifier);
    });
    const filterInvalid = basis?.filterSequenceUm != null && (!Array.isArray(basis.filterSequenceUm) || basis.filterSequenceUm.some(v => !positive(v)));
    const sourceProblem = filterInvalid || unresolvedSourceQualifier || included.some(m => !['valid_numeric', 'valid_zero'].includes(m.qualifier) || m.qualityStatus !== 'valid');
    let reason = !basis ? 'Actual preparation/sampling basis missing' : row.verifiedDeltaConcStatus !== 'ready' ? row.verifiedDeltaConcReason || 'Measurement pairing blocked'
      : sourceProblem ? 'Included qualified/flagged measurements cannot establish an inventory point estimate'
      : basis.equalVolumeNoTransfers !== true || (typeof basis.deviation === 'string' && basis.deviation.trim()) ? 'Equal-volume boundary not established or intervening change recorded'
      : basis.representativeDissolvedSample !== true ? 'Representative dissolved sampling not established'
      : !['mg_metal_L', 'dilute_aqueous_ppm'].includes(basis.concentrationConvention) ? 'Elemental concentration/density convention required' : '';
    if (basis?.finalBeforeSampleMl != null && volumes.adsorption.value !== null && basis.finalBeforeSampleMl !== volumes.adsorption.value) reason = 'Final pre-sample volume differs: equal-volume model unavailable';
    if (new Set(batch.metalComponents?.map(c => c.elementSymbol)).size !== batch.metalComponents?.length) reason = 'Duplicate elemental components would count one inventory twice';
    const ci = convertUnit(row.initialSummary.mean, row.initialSummary.unit ?? '', 'mg/L');
    const cf = convertUnit(row.finalSummary.mean, row.finalSummary.unit ?? '', 'mg/L');
    if (!ci.ok || !cf.ok) reason ||= 'Compatible mass/volume concentration units required';
    const apparent = calculateApparentMetalRemoval({ initialMgL: ci.value, finalMgL: cf.value, adsorptionVolumeMl: volumes.adsorption.value, eligible: !reason, reason });
    const inferenceReason = basis?.negligibleCompetingSinks !== true ? 'Competing sinks not established negligible' : comp && basis ? nativeReason(batch, comp, basis) : 'Component identity missing';
    const actualSizing = calculateSupportSizing({ solveFor: 'surface_loading', massG: trial?.supportMassG ?? null, betM2G: effectiveBet(batch), adsorptionVolumeMl: volumes.adsorption.value, targetM2L: null });
    const props = deriveRetainedMetalProperties(apparent, comp?.atomicWeightGPerMol ?? null, trial?.supportMassG ?? null, effectiveBet(batch), inferenceReason);
    const refs = [experiment.uuid, row.trialId, row.componentId, batch.supportSnapshot?.snapshotId ?? 'support-unavailable', comp?.precursorSnapshot?.snapshotId ?? 'precursor-unavailable', `${row.trialId}.metalBalanceBasis`, `${row.trialId}.supportMassG`, `${row.componentId}.atomicWeightGPerMol`, batch.supportBatchInstance?.measuredBetSurfaceAreaM2G != null ? 'supportBatchInstance.measuredBetSurfaceAreaM2G' : 'supportSnapshot.betSurfaceArea', ...sources.map(s => s.sourceMeasurementId)];
    Object.values(props).forEach(v => { v.inputRefs = refs; v.assumptions = [...v.assumptions, 'After initial / before final analytical sampling; equal bulk liquid volume', basis?.concentrationConvention ?? 'unknown basis']; });
    actualSizing.surfaceLoading.inputRefs = [...refs, 'batch.supportBatchInstance.measuredBetSurfaceAreaM2G'];
    const initialConcentration = !sourceProblem && row.verifiedDeltaConcStatus === 'ready' && ['mg_metal_L','dilute_aqueous_ppm'].includes(basis?.concentrationConvention ?? '') ? ci.value : null;
    return { row, comp, basis, volumes, initialConcentration, actualSurfaceLoading: actualSizing.surfaceLoading, ...props };
  });
  return rows.map(r => {
    const trialRows = rows.filter(x => x.row.trialId === r.row.trialId);
    const context = `${experiment.uuid}:${r.row.trialId}:${r.row.initialSummary.sampleContextId ?? ''}:${r.basis?.specimenState ?? ''}`;
    const composition = calculateComposition(trialRows.map(x => ({ id: x.row.componentId, massMg: x.inferredMass.value, molarMass: x.comp?.atomicWeightGPerMol ?? null,
      context: `${experiment.uuid}:${x.row.trialId}:${x.row.initialSummary.sampleContextId ?? ''}:${x.basis?.specimenState ?? ''}` })), batch.scientificPlanningBasis?.referenceComponentId ?? null, r.row.trialSupportMassG);
    const initialComposition = calculateComposition(trialRows.map(x => ({ id: x.row.componentId,
      massMg: x.initialConcentration,
      molarMass: x.comp?.atomicWeightGPerMol ?? null,
      context: `${experiment.uuid}:${x.row.trialId}:${x.row.initialSummary.sampleContextId ?? ''}` })), batch.scientificPlanningBasis?.referenceComponentId ?? null, null);
    for (const item of [...composition, ...initialComposition]) {
      if (batch.scientificPlanningBasis?.synthesisMode === 'sequential') for (const key of ['loading','massRatio','molarRatio','massFraction','amountFraction'] as const) item[key] = unavailable(item[key].unit, 'Sequential composition requires compatible step-specific inventory evidence');
      for (const value of [item.loading,item.massRatio,item.molarRatio,item.massFraction,item.amountFraction]) value.inputRefs = trialRows.flatMap(x => x.apparent.inputRefs);
    }
    for (const value of [...Object.values(r.volumes), r.actualSurfaceLoading, r.apparent, r.inferredMass, r.amount, r.density, r.supportLoading,
      ...composition.flatMap(x => [x.loading,x.massRatio,x.molarRatio,x.massFraction,x.amountFraction]),
      ...initialComposition.flatMap(x => [x.loading,x.massRatio,x.molarRatio,x.massFraction,x.amountFraction])]) {
      value.engineVersion = synthesisCalculationVersion(experiment);
      value.calculationVersion = synthesisCalculationVersion(experiment);
    }
    return { ...r, context, initialComposition: initialComposition.find(x => x.id === r.row.componentId)!, composition: composition.find(x => x.id === r.row.componentId)! };
  });
}
