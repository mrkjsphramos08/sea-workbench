import { CALC_ENGINE_VERSION } from '../models/types';
import type { CalculationResult } from './calculationTypes';

/** Pure, unit-explicit Phase 10.4B kernels; no store writes or experimental predictions. */
export interface ModelValue extends CalculationResult<number | null> {
  reason: string;
  equation: string;
  inputRefs: string[];
  assumptions: string[];
  engineVersion: string;
}
export const unavailable = (unit: string, reason: string, equation = ''): ModelValue => ({
  value: null, unit, reason, equation, inputRefs: [], assumptions: [], engineVersion: CALC_ENGINE_VERSION,
  calculationId: `sea-10.4b:${equation || unit}`, calculationVersion: CALC_ENGINE_VERSION,
  status: 'missing_inputs', provenance: 'unavailable', validationMessages: [reason], reviewStatus: 'general_numerical',
});
export function modelValue(value: number, unit: string, equation: string, nonzeroExpected = false): ModelValue {
  if (!Number.isFinite(value) || (nonzeroExpected && value === 0)) return unavailable(unit, 'Outside supported numerical range', equation);
  return { ...unavailable(unit, '', equation), value, status: 'valid', provenance: 'derived_calculated', validationMessages: [] };
}
export const positive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
export const nonnegative = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
export function asPercentage(fraction: ModelValue, unit: string): ModelValue {
  const percent = fraction.value === null ? unavailable(unit, fraction.reason) : modelValue(fraction.value * 100, unit, `100 × (${fraction.equation})`, fraction.value > 0);
  return { ...percent, inputRefs: fraction.inputRefs, assumptions: fraction.assumptions };
}

export function calculateVolumes(mode: 'prepared' | 'adsorption', volumeMl: number | null, initialMl: number | null, finalBeforeMl: number | null = null, finalSampleMl: number | null = null) {
  const base = positive(volumeMl) ? modelValue(volumeMl, 'mL', 'recorded volume') : unavailable('mL', 'Positive liquid volume required');
  const sampleOk = nonnegative(initialMl);
  const adsorption = mode === 'adsorption' ? base : base.value !== null && sampleOk && initialMl < base.value
    ? modelValue(base.value - initialMl, 'mL', 'Vads = Vprep − initial sample', true)
    : unavailable('mL', sampleOk ? 'Initial sample must leave positive adsorption volume' : 'Initial sampling volume missing');
  const prepared = mode === 'prepared' ? base : base.value !== null && sampleOk
    ? modelValue(base.value + initialMl, 'mL', 'Vprep = Vads + initial sample') : unavailable('mL', 'Initial sampling volume missing');
  const remaining = positive(finalBeforeMl) && nonnegative(finalSampleMl) && finalSampleMl <= finalBeforeMl
    ? modelValue(finalBeforeMl - finalSampleMl, 'mL', 'Vremaining = Vfinal,before − final sample') : unavailable('mL', 'Final volume/sample missing or invalid');
  return { adsorption, prepared, remaining };
}

export function calculateSupportSizing(input: { solveFor: 'surface_loading' | 'support_mass' | 'adsorption_volume'; massG: number | null; betM2G: number | null; adsorptionVolumeMl: number | null; targetM2L: number | null }) {
  const { massG: m, betM2G: a, adsorptionVolumeMl: v, targetM2L: sl, solveFor } = input;
  let mass = nonnegative(m) ? modelValue(m, 'g', 'recorded support mass') : unavailable('g', 'Support mass missing or invalid');
  let volume = positive(v) ? modelValue(v, 'mL', 'recorded adsorption volume') : unavailable('mL', 'Positive adsorption volume required');
  if (solveFor === 'support_mass') mass = positive(a) && positive(v) && nonnegative(sl)
    ? modelValue(sl * (v / 1000) / a, 'g', 'ms = SL Vads / BET', sl > 0) : unavailable('g', 'BET, positive volume and nonnegative target SL required');
  if (solveFor === 'adsorption_volume') volume = positive(a) && positive(m) && positive(sl)
    ? modelValue(m * a / sl * 1000, 'mL', 'Vads = ms BET / SL', true) : unavailable('mL', 'Positive support mass, BET and target SL required');
  const area = mass.value !== null && positive(a) ? modelValue(mass.value * a, 'm²', 'As = ms BET', mass.value > 0) : unavailable('m²', 'Valid support mass and positive BET required');
  const surfaceLoading = area.value !== null && positive(volume.value) ? modelValue(area.value / (volume.value / 1000), 'm²/L', 'SL = As / Vads', area.value > 0) : unavailable('m²/L', 'Area and positive adsorption volume required');
  return { mass, volume, area, surfaceLoading };
}

export function calculatePrecursorRequirement(i: {
  targetConcMgL: number | null; offeredDensityUmolM2: number | null; areaM2: number | null;
  adsorptionVolumeMl: number | null; preparedVolumeMl: number | null;
  metalMolarMass: number | null; precursorMolarMass: number | null; metalAtoms: number | null;
  compositionRoute: 'identity_purity' | 'elemental_assay' | 'unspecified'; fraction: number | null;
  identityConfirmed: boolean; compositionSource: string; form: string; stockConcMgL: number | null;
}) {
  let concentration = nonnegative(i.targetConcMgL) ? modelValue(i.targetConcMgL, 'mg metal/L', 'specified elemental target') : unavailable('mg metal/L', 'Elemental target concentration missing or invalid');
  if (i.offeredDensityUmolM2 !== null) concentration = nonnegative(i.offeredDensityUmolM2) && nonnegative(i.areaM2) && positive(i.metalMolarMass) && positive(i.adsorptionVolumeMl)
    ? modelValue(i.offeredDensityUmolM2 * i.areaM2 * i.metalMolarMass / i.adsorptionVolumeMl, 'mg metal/L', 'C = Γoffered As M / (1000 Vads,L)', i.offeredDensityUmolM2 > 0 && i.areaM2 > 0)
    : unavailable('mg metal/L', 'Nominal density needs area, atomic mass and adsorption volume');
  const preparedMetalMg = concentration.value !== null && positive(i.preparedVolumeMl) ? modelValue(concentration.value * i.preparedVolumeMl / 1000, 'mg', 'mprepare = C Vprep', concentration.value > 0) : unavailable('mg', 'Prepared solution volume required');
  const offeredMetalMg = concentration.value !== null && positive(i.adsorptionVolumeMl) ? modelValue(concentration.value * i.adsorptionVolumeMl / 1000, 'mg', 'moffered = C Vads', concentration.value > 0) : unavailable('mg', 'Adsorption volume required');
  let saltMassG = unavailable('g', 'Select solid precursor and a documented composition basis');
  let stockAliquotMl = unavailable('mL', 'Elemental stock concentration required');
  if (i.form === 'stock_solution') stockAliquotMl = preparedMetalMg.value !== null && positive(i.stockConcMgL) ? modelValue(preparedMetalMg.value / i.stockConcMgL * 1000, 'mL', 'Vstock = Ctarget Vprep / Cstock', preparedMetalMg.value > 0) : unavailable('mL', preparedMetalMg.reason || 'Positive elemental stock concentration required');
  if (i.form === 'solid_salt' && preparedMetalMg.value !== null && positive(i.fraction) && i.fraction <= 1 && i.compositionSource.trim() && i.identityConfirmed) {
    if (i.compositionRoute === 'elemental_assay') saltMassG = modelValue(preparedMetalMg.value / 1000 / i.fraction, 'g', 'msalt = mmetal / elemental assay', preparedMetalMg.value > 0);
    else if (i.compositionRoute === 'identity_purity' && positive(i.metalMolarMass) && positive(i.precursorMolarMass) && positive(i.metalAtoms) && Number.isInteger(i.metalAtoms) && i.metalAtoms * i.metalMolarMass <= i.precursorMolarMass)
      saltMassG = modelValue(preparedMetalMg.value / 1000 / i.metalMolarMass * i.precursorMolarMass / i.metalAtoms / i.fraction, 'g', 'msalt = mmetal Mp / (ν M p)', preparedMetalMg.value > 0);
  }
  if (preparedMetalMg.value === null) { saltMassG = unavailable('g', preparedMetalMg.reason); stockAliquotMl = unavailable('mL', preparedMetalMg.reason); }
  return { concentration, preparedMetalMg, offeredMetalMg, saltMassG, stockAliquotMl };
}

export function calculateFixedBaseStock(baseMl: number | null, target: number | null, stock: number | null, additive: boolean) {
  return additive && positive(baseMl) && nonnegative(target) && positive(stock) && target < stock
    ? modelValue(baseMl * target / (stock - target), 'mL', 'Vstock = Vbase Ctarget / (Cstock − Ctarget)', target > 0)
    : unavailable('mL', 'Fixed-base solve needs additive volumes and stock above target');
}

export function calculateApparentMetalRemoval(i: { initialMgL: number | null; finalMgL: number | null; adsorptionVolumeMl: number | null; eligible: boolean; reason?: string }) {
  if (!i.eligible) return unavailable('mg', i.reason || 'Measurement/balance assumptions unavailable');
  if (!nonnegative(i.initialMgL) || !nonnegative(i.finalMgL) || !positive(i.adsorptionVolumeMl)) return unavailable('mg', 'Nonnegative elemental concentrations and positive adsorption volume required');
  const difference = i.initialMgL - i.finalMgL;
  return modelValue(difference * (i.adsorptionVolumeMl / 1000), 'mg', 'd = (Ci − Cf) Vads', difference !== 0);
}

export function deriveRetainedMetalProperties(apparent: ModelValue, metalMolarMass: number | null, supportMassG: number | null, betM2G: number | null, inferenceReason = '') {
  const inferredMass = apparent.value !== null && apparent.value >= 0 && !inferenceReason ? { ...apparent, assumptions: ['Solution-depletion inferred uptake; not independent solid analysis'] } : unavailable('mg', inferenceReason || apparent.reason || 'Negative apparent removal: retained attribution unavailable');
  const amount = inferredMass.value !== null && positive(metalMolarMass) ? modelValue(inferredMass.value / metalMolarMass * 1000, 'µmol', 'n = 1000 m/M', inferredMass.value > 0) : unavailable('µmol', inferredMass.reason || 'Atomic mass required');
  const density = amount.value !== null && positive(supportMassG) && positive(betM2G) ? modelValue(amount.value / (supportMassG * betM2G), 'µmol/m²', 'Γ = n/(ms BET)', amount.value > 0) : unavailable('µmol/m²', amount.reason || 'Positive support mass and BET required');
  const supportLoading = inferredMass.value !== null && positive(supportMassG) ? modelValue(inferredMass.value / (supportMassG * 1000) * 100, '% metal/support', 'Ps = 100 m/(1000 ms)', inferredMass.value > 0) : unavailable('% metal/support', inferredMass.reason || 'Positive support mass required');
  return { apparent, inferredMass, amount, density, supportLoading };
}

export function calculateComposition(items: { id: string; massMg: number | null; molarMass: number | null; context: string }[], referenceId: string | null, supportMassG: number | null) {
  const reference = items.find(x => x.id === referenceId);
  const idsUnique = new Set(items.map(x => x.id)).size === items.length;
  const complete = idsUnique && items.length > 0 && items.every(x => nonnegative(x.massMg) && x.context === items[0].context);
  const total = complete ? items.reduce((s, x) => s + x.massMg!, 0) : null;
  const denominator = total !== null && positive(supportMassG) ? total + supportMassG * 1000 : null;
  const allAmounts = complete && items.every(x => positive(x.molarMass));
  const sumAmounts = allAmounts ? items.reduce((s, x) => s + x.massMg! / x.molarMass!, 0) : null;
  return items.map(x => {
    const pair = idsUnique && reference && x.context === reference.context && nonnegative(x.massMg) && positive(reference.massMg);
    const massRatio = pair ? modelValue(x.massMg! / reference.massMg!, 'g/g', 'mi/mreference', x.massMg! > 0) : unavailable('g/g', 'Compatible nonzero reference mass required');
    const molarRatio = pair && positive(x.molarMass) && positive(reference.molarMass) ? modelValue((x.massMg! / x.molarMass) / (reference.massMg! / reference.molarMass), 'mol/mol', '(mi/Mi)/(mr/Mr)', x.massMg! > 0) : unavailable('mol/mol', 'Compatible amounts and nonzero reference required');
    const loading = denominator !== null && positive(denominator) && nonnegative(x.massMg) ? modelValue(x.massMg / denominator * 100, 'wt% metal+support', '100 mi/(1000 ms + Σmj)', x.massMg > 0) : unavailable('wt% metal+support', 'All compatible nonnegative component masses and support required');
    const massFraction = positive(total) && nonnegative(x.massMg) ? modelValue(x.massMg / total, 'metal-only g/g', 'mi/Σmj', x.massMg > 0) : unavailable('metal-only g/g', 'Complete positive metal mass sum required');
    const amountFraction = positive(sumAmounts) && nonnegative(x.massMg) && positive(x.molarMass) ? modelValue(x.massMg / x.molarMass / sumAmounts, 'metal-only mol/mol', 'ni/Σnj', x.massMg > 0) : unavailable('metal-only mol/mol', 'Complete positive metal amount sum required');
    return { id: x.id, massRatio, molarRatio, loading, massFraction, amountFraction };
  });
}
