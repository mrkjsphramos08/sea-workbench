import { createInitialDemoWorkspace } from '../data/demo/demoWorkspace';
import { defaultPlanningBasis, defaultBalanceBasis } from '../domain/synthesis/scientificModelProjection';
export function scientificFixture() {
  const workspace = createInitialDemoWorkspace();
  const exp = structuredClone(workspace.experiments[0]);
  exp.isDemonstration = true; exp.batch.dataProvenance = 'synthetic_demo';
  exp.batch.metalComponents = exp.batch.metalComponents!.slice(0,1);
  exp.batch.trials = exp.batch.trials!.slice(0,1);
  const c = exp.batch.metalComponents[0]; const t = exp.batch.trials[0];
  c.elementSymbol = 'Pt'; c.atomicWeightGPerMol = 50; // Deliberately synthetic, not a physical Pt reference value.
  c.plannedInitialConcPpm = 100; c.plannedSurfaceDensityUmolM2 = 1;
  c.precursorSnapshot!.precursorData!.metalIdentity = 'Pt'; c.precursorSnapshot!.precursorData!.molarMass.value = 200;
  c.precursorQuantityBasis = { metalAtomsPerFormulaUnit: 1, compositionRoute: 'identity_purity', compositionFraction: 1, identityConfirmed: true, compositionSource: 'Synthetic fixture' };
  exp.batch.plannedSupportMassG = 6; exp.batch.plannedSolutionVolumeMl = 900;
  exp.batch.supportSnapshot!.supportData!.betSurfaceArea.value = 300;
  exp.batch.supportBatchInstance!.measuredBetSurfaceAreaM2G = null; exp.batch.supportBatchInstance!.batchNo = 'LOT-SYN';
  exp.batch.scientificPlanningBasis = { ...defaultPlanningBasis(exp.batch), preparedVolumeMl: 910, initialSampleMl: 10 };
  t.supportMassG = 6; t.solutionVolumeMl = 900; t.associatedSampleIds = ['PARENT']; t.componentRecords = t.componentRecords.slice(0,1);
  t.metalBalanceBasis = { ...defaultBalanceBasis(), preparedVolumeMl: 910, initialSampleMl: 10, finalBeforeSampleMl: 900, finalSampleMl: 10,
    equalVolumeNoTransfers: true, representativeDissolvedSample: true, negligibleCompetingSinks: true, concentrationConvention: 'mg_metal_L' };
  const cr = t.componentRecords[0]; cr.initialMeasurementIds = ['I']; cr.finalMeasurementIds = ['F']; cr.linkedSurveyMeasurementId = null;
  const session = exp.analyticalSessions[0]; session.experimentUuid = exp.uuid; session.technique = 'ICP-OES';
  const template = session.sampleMeasurements[0];
  session.sampleMeasurements = [100,40].map((v,i) => ({ ...structuredClone(template), id: i ? 'F' : 'I', sessionId: session.id, analyteId: null, analyte: 'Pt', stage: i ? 'Final' as const : 'Initial' as const,
    sampleId: i ? 'FINAL-ALIQUOT' : 'INITIAL-ALIQUOT', linkedSurveySampleId: 'PARENT', linkedSurveyDatasetId: null, linkedSurveyMeasurementId: null,
    reportedConc: v, concUnit: 'mg/L', dilutionFactor: 1, reportedValueBasis: 'already_dilution_corrected' as const, valueQualifier: 'valid_numeric' as const, qualityStatus: 'valid' as const }));
  exp.analyticalSessions = [session];
  return { workspace, exp, c, t, cr, session };
}
