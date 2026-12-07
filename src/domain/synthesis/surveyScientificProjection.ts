import type { Experiment, SurveyDataset, SurveyMeasurement, SynthesisMetalComponentRecord } from '../models/types';
import { buildIntegratedTrialMeasurementRows, buildTrialComponentResultMatrix, lookupElementReference } from './synthesisWorksheetEngine';
import { buildScientificTrialResults } from './scientificModelProjection';
import { supportsScientificModels, synthesisCalculationVersion, withFrozenSynthesisContext } from './synthesisCalculationContext';
import { unavailable } from '../calculations/synthesisModels';

import { selectedDensities } from './surveyResultContext';

export function buildSurveyScientificResults(experiment: Experiment, dataset: SurveyDataset) {
  if (!supportsScientificModels(experiment)) return [];
  return dataset.measurements.map(row => {
    const symbol = dataset.precursorSnapshot?.precursorData?.metalIdentity ?? '';
    const element = lookupElementReference(symbol);
    const capturedComponent = experiment.batch.metalComponents?.find(c => c.elementSymbol === symbol && c.precursorSnapshot?.snapshotId === dataset.precursorSnapshot?.snapshotId);
    const component: SynthesisMetalComponentRecord = {
      id: `survey-component:${row.id}`, componentOrder: 1, role: 'primary', elementSymbol: symbol, elementName: element?.name ?? symbol,
      atomicWeightGPerMol: capturedComponent ? capturedComponent.atomicWeightGPerMol : element?.iupacAtomicWeightGPerMol ?? null, precursorId: dataset.precursorSnapshot?.sourceMaterialId ?? null,
      precursorSnapshot: dataset.precursorSnapshot ?? null, precursorForm: 'unspecified', stockSolutionConcPpm: null, targetRatioWrtM1: null,
      plannedSurfaceDensityUmolM2: null, recordedSurfaceDensityUmolM2: null, plannedMetalLoadingWtPct: null, recordedMetalLoadingWtPct: null,
      plannedPrecursorMassG: null, recordedPrecursorMassG: null, plannedInitialConcPpm: null, recordedInitialConcPpm: null,
      provenance: row.provenance, verificationStatus: 'unverified', notes: '',
    };
    const area = dataset.supportAreaBasis;
    const sameLot = area?.experimentLot === true && Boolean(area.lotIdentity) && area.lotIdentity === experiment.batch.supportBatchInstance?.batchNo
      && dataset.supportSnapshot?.sourceMaterialId === experiment.batch.supportSnapshot?.sourceMaterialId;
    // A transient input adapter reuses every authoritative association guard. Nothing is written to trials/store.
    const context: Experiment = { ...experiment, batch: { ...experiment.batch,
      supportSnapshot: dataset.supportSnapshot,
      supportBatchInstance: { ...(experiment.batch.supportBatchInstance!), measuredBetSurfaceAreaM2G: area?.experimentLot ? sameLot ? experiment.batch.supportBatchInstance?.measuredBetSurfaceAreaM2G ?? null : 0 : area?.measuredBetM2G ?? null },
      metalComponents: [component],
      trials: [{ id: `survey:${row.id}`, trialNumber: 1, trialLabel: row.sampleId, status: 'Active', executedAt: row.measurementDate,
        supportMassG: row.supportMassMg === null ? null : row.supportMassMg / 1000, solutionVolumeMl: row.solutionVolumeMl,
        initialPh: row.measuredInitialPh, finalPh: row.measuredFinalPh, associatedSampleIds: [row.sampleId], metalBalanceBasis: row.metalBalanceBasis,
        componentRecords: [{ componentId: component.id, elementSymbol: symbol, initialMeasurementIds: row.linkedInitialMeasurementId ? [row.linkedInitialMeasurementId] : ['unresolved-survey-initial'],
          finalMeasurementIds: row.linkedFinalMeasurementId ? [row.linkedFinalMeasurementId] : ['unresolved-survey-final'], linkedSurveyMeasurementId: null,
          recordedDepositionMg: null, recordedSurfaceDensityUmolM2: row.recordedUptakeUmolM2, recordedWeightLoadingWtPct: null,
          recordedCompositionRatio: null, recordedRatioBasisLabel: '', provenance: row.provenance, notes: row.notes }],
        postSynthesisTimestamp: '', observations: '', deviationNotes: '' }],
    } };
    withFrozenSynthesisContext(context, synthesisCalculationVersion(experiment));
    const result = buildScientificTrialResults(context, buildTrialComponentResultMatrix(context), buildIntegratedTrialMeasurementRows(context))[0];
    for (const value of [result.apparent,result.inferredMass,result.amount,result.density,result.supportLoading,result.actualSurfaceLoading]) value.inputRefs = [experiment.uuid,dataset.id,row.id,row.linkedInitialMeasurementId ?? 'missing initial',row.linkedFinalMeasurementId ?? 'missing final',capturedComponent ? `${capturedComponent.id}.atomicWeightGPerMol` : `element-reference:${symbol}`,sameLot ? 'experiment.supportBatchInstance.measuredBetSurfaceAreaM2G' : 'survey.supportSnapshot.betSurfaceArea'];
    if (row.qualityStatus !== 'valid') {
      result.apparent = unavailable('mg', 'Survey observation is flagged, pending or excluded');
      result.inferredMass = unavailable('mg', result.apparent.reason);
      result.density = unavailable('µmol/m²', result.apparent.reason);
    }
    return { source: row, ...result };
  });
}

export function projectSurveyDataset(experiment: Experiment, dataset: SurveyDataset): SurveyDataset {
  if (dataset.config.uptakeResultSource !== 'inferred' || !supportsScientificModels(experiment)) return dataset;
  const results = buildSurveyScientificResults(experiment, dataset);
  return { ...dataset, measurements: dataset.measurements.map(row => {
    const copy = { ...row };
    selectedDensities.set(copy, results.find(r => r.source.id === row.id)?.density.value ?? null);
    return copy;
  }) };
}
