import type { SurveyMeasurement } from '../models/types';
/** Runtime-only figure/statistical selection, never accepted from serialized input. */
export const selectedDensities = new WeakMap<SurveyMeasurement, number | null>();
export function surveyUptakeValue(row: SurveyMeasurement): number | null {
  return selectedDensities.has(row) ? selectedDensities.get(row)! : row.recordedUptakeUmolM2;
}
export function hasDerivedSurveySelection(row: SurveyMeasurement) { return selectedDensities.has(row); }
export function surveyUptakeUnit(row: SurveyMeasurement): string {
  return hasDerivedSurveySelection(row) ? 'µmol/m²' : row.uptakeUnit || 'µmol/m²';
}

