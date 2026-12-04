import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialDemoWorkspace } from '../data/demo/demoWorkspace';
import {
  buildIntegratedTrialMeasurementRows, buildTrialComponentResultMatrix, buildConsolidatedResearchResults,
  buildConsolidatedResultComparisonData, buildConsolidatedSynthesisSummaryMatrix, exportConsolidatedResearchResultsCsv,
} from '../domain/synthesis/synthesisWorksheetEngine';
import { createExperimentSnapshotRecord, resolveFinalizedReportContext } from '../domain/calculations/workflowEngine';
import { formatScientificNumber } from '../domain/calculations/numericValidation';
import { serializeWorkspaceBackup, parseWorkspaceBackup } from '../services/import-export/backup';
import { buildResearchExportPackage } from '../services/import-export/researchPackage';
import { CALC_ENGINE_VERSION } from '../domain/models/types';
import { useWorkbenchStore } from '../store/useWorkbenchStore';

function fixture() {
  const workspace = createInitialDemoWorkspace();
  const exp = structuredClone(workspace.experiments[0]);
  exp.isDemonstration = false;
  exp.batch.trials = exp.batch.trials!.slice(0, 1);
  exp.batch.metalComponents = exp.batch.metalComponents!.slice(0, 1);
  const trial = exp.batch.trials[0];
  trial.associatedSampleIds = [];
  trial.componentRecords = trial.componentRecords.slice(0, 1);
  const component = exp.batch.metalComponents[0];
  const record = trial.componentRecords[0];
  record.initialMeasurementIds = ['integrity-i'];
  record.finalMeasurementIds = ['integrity-f'];
  record.linkedSurveyMeasurementId = null;
  const session = exp.analyticalSessions[0];
  const source = session.sampleMeasurements[0];
  const measurement = (id: string, stage: 'Initial' | 'Final', value: number) => ({
    ...structuredClone(source), id, sessionId: session.id, analyteId: null,
    linkedSurveyDatasetId: null, linkedSurveyMeasurementId: null,
    sampleId: 'PARENT-A', linkedSurveySampleId: 'PARENT-A', analyte: component.elementSymbol,
    stage, replicateId: 'R1', dilutionFactor: 1,
    reportedValueBasis: 'already_dilution_corrected' as const, reportedConc: value,
    concUnit: 'ppm', valueQualifier: 'valid_numeric' as const, qualityStatus: 'valid' as const,
  });
  session.sampleMeasurements = [measurement('integrity-i', 'Initial', 100), measurement('integrity-f', 'Final', 40)];
  exp.analyticalSessions = [session];
  exp.activeAnalyticalSessionId = session.id;
  return { workspace, exp, trial, component, record, session, measurement };
}
const result = (exp: ReturnType<typeof fixture>['exp']) => buildTrialComponentResultMatrix(exp)[0];
const near = (actual: number | null, expected: number, relative = 1e-14) => {
  assert.notEqual(actual, null);
  assert.ok(Math.abs(actual! - expected) <= Math.max(Number.MIN_VALUE, Math.abs(expected) * relative));
};

test('Integrity D01: current analyte metadata blocks a persisted component association and restoring it restores validity', () => {
  const { exp, session, record } = fixture();
  assert.equal(result(exp).verifiedDeltaConc, 60);
  session.sampleMeasurements[1].analyte = 'Cu';
  const row = result(exp);
  assert.equal(row.finalSummary.status, 'invalid_association');
  assert.equal(row.verifiedDeltaConc, null);
  const source = buildIntegratedTrialMeasurementRows(exp).find(r => r.sourceMeasurementId === 'integrity-f')!;
  assert.equal(source.sourceAnalyte, 'Cu');
  assert.match(source.associationIssue!, /analyte/i);
  assert.deepEqual(record.finalMeasurementIds, ['integrity-f']);
  session.sampleMeasurements[1].analyte = 'Pt';
  assert.equal(result(exp).verifiedDeltaConc, 60);
});

test('Integrity D02: changed source stage cannot be relabeled by the old link', () => {
  const { exp, session } = fixture();
  session.sampleMeasurements[1].stage = 'Initial';
  assert.equal(result(exp).verifiedDeltaConc, null);
  assert.equal(result(exp).finalSummary.status, 'invalid_association');
  assert.equal(buildIntegratedTrialMeasurementRows(exp).find(r => r.sourceMeasurementId === 'integrity-f')!.sourceStage, 'Initial');
  session.sampleMeasurements[1].stage = 'Final';
  assert.equal(result(exp).verifiedDeltaConc, 60);
});

test('Integrity D03: distinct parent samples block only the cross-stage derivation', () => {
  const { exp, session } = fixture();
  session.sampleMeasurements[1].sampleId = 'PARENT-B';
  session.sampleMeasurements[1].linkedSurveySampleId = 'PARENT-B';
  const row = result(exp);
  assert.equal(row.initialSummary.mean, 100);
  assert.equal(row.finalSummary.mean, 40);
  assert.equal(row.verifiedDeltaConc, null);
  assert.equal(row.verifiedDeltaConcStatus, 'distinct_samples');
  assert.match(row.verifiedDeltaConcReason!, /parent sample/);
});

test('Integrity D04: differing unreviewed methods preserve valid stage summaries but block Delta C', () => {
  const { exp, session } = fixture();
  const aas = { ...structuredClone(session), id: 'integrity-aas', technique: 'Flame AAS' as const };
  aas.sampleMeasurements = [{ ...session.sampleMeasurements[1], sessionId: aas.id }];
  session.sampleMeasurements = session.sampleMeasurements.slice(0, 1);
  exp.analyticalSessions.push(aas);
  const row = result(exp);
  assert.equal(row.initialSummary.status, 'ready');
  assert.equal(row.finalSummary.status, 'ready');
  assert.equal(row.verifiedDeltaConc, null);
  assert.equal(row.verifiedDeltaConcStatus, 'incompatible_methods');
  assert.match(row.verifiedDeltaConcReason!, /no reviewed/);
});

test('Integrity D05: missing anchored Final does not discover an unrelated sample', () => {
  const { exp, session, record } = fixture();
  record.initialMeasurementIds = []; record.finalMeasurementIds = [];
  session.sampleMeasurements[1].linkedSurveySampleId = 'PARENT-B';
  session.sampleMeasurements[1].sampleId = 'PARENT-B';
  const row = result(exp);
  assert.equal(row.verifiedDeltaConc, null);
  assert.equal(row.finalSummary.replicateCount, 0);
  assert.equal(row.finalSummary.status, 'distinct_samples');
  assert.match(row.finalSummary.note, /anchor/);
  assert.ok(!buildIntegratedTrialMeasurementRows(exp).some(r => r.sourceMeasurementId === 'integrity-f'));
});

test('Integrity D06: one linked row cannot establish an unrelated unlinked row identity', () => {
  const { exp, session, record, measurement } = fixture();
  session.sampleMeasurements.push({ ...measurement('integrity-f2', 'Final', 80), sampleId: 'UNRELATED-B', linkedSurveySampleId: '' });
  record.finalMeasurementIds.push('integrity-f2');
  const row = result(exp);
  assert.equal(row.finalSummary.status, 'distinct_samples');
  assert.equal(row.finalSummary.mean, null);
  assert.equal(row.finalSummary.n, 2);
  assert.equal(row.finalSummary.replicateCount, 2);
  assert.equal(row.finalSummary.validCount, 0);
  session.sampleMeasurements[2].linkedSurveySampleId = 'PARENT-A';
  assert.equal(result(exp).finalSummary.mean, 60);
});

test('Integrity D07: tiny positive/negative dilution and derived CSV retain binary64 precision; zero remains valid', () => {
  const { exp, session, workspace } = fixture();
  session.sampleMeasurements[0].reportedValueBasis = 'as_measured_diluted';
  session.sampleMeasurements[0].dilutionFactor = 10;
  session.sampleMeasurements[1].reportedConc = 0;
  for (const input of [1e-8, -1e-8, 0]) {
    session.sampleMeasurements[0].reportedConc = input;
    const row = result(exp);
    if (input) near(row.verifiedDeltaConc, input > 0 ? 1e-7 : -1e-7);
    else assert.equal(row.verifiedDeltaConc, 0);
    const projected = buildConsolidatedResearchResults([exp], workspace.projects, workspace.supports, workspace.precursors, { includeDemo: true });
    const delta = projected.find(r => r.quantityKey === 'verified_delta_conc')!;
    assert.equal(delta.value, row.verifiedDeltaConc);
    assert.ok(exportConsolidatedResearchResultsCsv([delta]).includes(String(delta.value)));
  }
});

test('Integrity: deleted/foreign IDs and duplicate IDs cannot resolve to ready observations', () => {
  const { exp, session, record, workspace } = fixture();
  record.finalMeasurementIds = ['foreign-or-deleted'];
  let row = result(exp);
  assert.equal(row.verifiedDeltaConc, null);
  assert.equal(row.finalSummary.replicateCount, 0);
  assert.match(row.finalSummary.note, /missing from this experiment/);
  assert.deepEqual(record.finalMeasurementIds, ['foreign-or-deleted']);
  const deletedRows = buildConsolidatedResearchResults([exp], workspace.projects, workspace.supports, workspace.precursors, { includeDemo: true });
  assert.equal(deletedRows.find(r => r.quantityKey === 'final_conc_mean')!.qualifier, 'invalid_association');
  assert.equal(deletedRows.find(r => r.quantityKey === 'verified_delta_conc')!.qualifier, 'invalid_association');
  record.finalMeasurementIds = ['integrity-f'];
  session.sampleMeasurements.push(structuredClone(session.sampleMeasurements[1]));
  row = result(exp);
  assert.equal(row.finalSummary.status, 'invalid_association');
  assert.match(row.finalSummary.note, /ambiguous/);
});

test('Integrity: ownership/analyte-reference mismatches and trial sample context are enforced', () => {
  const { exp, session, trial } = fixture();
  session.experimentUuid = 'another-experiment';
  assert.equal(result(exp).initialSummary.status, 'invalid_association');
  session.experimentUuid = exp.uuid;
  session.sampleMeasurements[1].sessionId = 'other-session';
  assert.equal(result(exp).verifiedDeltaConc, null);
  session.sampleMeasurements[1].sessionId = session.id;
  session.sampleMeasurements[1].analyteId = 'missing-analyte';
  assert.equal(result(exp).verifiedDeltaConc, null);
  session.sampleMeasurements[1].analyteId = null;
  trial.associatedSampleIds = ['OTHER-PARENT'];
  assert.equal(result(exp).initialSummary.status, 'invalid_association');
});

test('Integrity: separate physical aliquot labels require a recorded common parent, not a guessed string stem', () => {
  const { exp, session } = fixture();
  session.sampleMeasurements[0].sampleId = 'PHYSICAL-INITIAL-ALIQUOT';
  session.sampleMeasurements[1].sampleId = 'PHYSICAL-FINAL-ALIQUOT';
  assert.equal(result(exp).verifiedDeltaConc, 60);
  for (const m of session.sampleMeasurements) m.linkedSurveySampleId = '';
  assert.equal(result(exp).verifiedDeltaConc, null);
  session.sampleMeasurements[0].sampleId = 'LOOKALIKE-R1';
  session.sampleMeasurements[1].sampleId = 'LOOKALIKE-R2';
  assert.equal(result(exp).verifiedDeltaConc, null);
});

test('Integrity: missing/unspecified methods block; a named same custom method is explicit', () => {
  const { exp, session } = fixture();
  session.technique = 'Other'; session.customTechniqueName = '';
  assert.equal(result(exp).initialSummary.status, 'incompatible_methods');
  session.customTechniqueName = 'Recorded ICP method A';
  assert.equal(result(exp).verifiedDeltaConc, 60);
  const finalSession = { ...structuredClone(session), id: 'same-technique-other-protocol', methodReference: 'Different recorded method',
    sampleMeasurements: [{ ...session.sampleMeasurements[1], sessionId: 'same-technique-other-protocol' }] };
  session.sampleMeasurements = session.sampleMeasurements.slice(0, 1);
  exp.analyticalSessions.push(finalSession);
  assert.equal(result(exp).verifiedDeltaConcStatus, 'incompatible_methods');
});

test('Integrity: legitimate replicates and qualified/excluded rows retain correct n, sample SD and SEM', () => {
  const { exp, session, record, measurement } = fixture();
  session.sampleMeasurements[0].reportedConc = 0;
  session.sampleMeasurements.push({ ...measurement('integrity-i2', 'Initial', 2), replicateId: 'R2' },
    { ...measurement('integrity-i3', 'Initial', 4), replicateId: 'R3' },
    { ...measurement('integrity-lod', 'Initial', 50), reportedConc: null, valueQualifier: 'below_lod' },
    { ...measurement('integrity-excluded', 'Initial', 500), qualityStatus: 'excluded_by_user' });
  record.initialMeasurementIds.push('integrity-i2', 'integrity-i3', 'integrity-lod', 'integrity-excluded');
  const summary = result(exp).initialSummary;
  assert.equal(summary.mean, 2); assert.equal(summary.sd, 2); near(summary.sem, 2 / Math.sqrt(3));
  assert.equal(summary.validCount, 3); assert.equal(summary.replicateCount, 5); assert.equal(summary.excludedOrQualifiedCount, 2);
});

test('Integrity: blocked validity/reason propagates to consolidation, comparisons and CSV without removing recorded results', () => {
  const { exp, session, record, workspace } = fixture();
  record.recordedDepositionMg = 12.345678901234;
  session.sampleMeasurements[1].analyte = 'Cu';
  const rows = buildConsolidatedResearchResults([exp], workspace.projects, workspace.supports, workspace.precursors, { includeDemo: true });
  const delta = rows.find(r => r.quantityKey === 'verified_delta_conc')!;
  assert.equal(delta.value, null); assert.equal(delta.qualifier, 'invalid_association');
  assert.match(delta.summaryNote, /analyte/);
  assert.equal(delta.calculationEngineVersion, CALC_ENGINE_VERSION);
  assert.equal(buildConsolidatedResultComparisonData(rows, [delta.rowKey]).points.length, 0);
  const csv = exportConsolidatedResearchResultsCsv([delta]);
  assert.match(csv, /invalid_association/);
  assert.match(csv, /Blocked \/ Unavailable Derived Summary/);
  assert.doesNotMatch(csv, /Verified Derived Statistical Summary/);
  assert.equal(rows.find(r => r.quantityKey === 'recorded_deposition_mg')!.value, 12.345678901234);
});

test('Integrity: JSON restoration retains incompatible source links and revalidates live results', () => {
  const { exp, session, workspace } = fixture(); session.sampleMeasurements[1].stage = 'Initial';
  const original = JSON.stringify(exp.batch.trials);
  const parsed = parseWorkspaceBackup(serializeWorkspaceBackup({ ...workspace, experiments: [exp] }));
  assert.equal(parsed.valid, true);
  const restored = parsed.data!.workspace.experiments[0];
  assert.equal(JSON.stringify(restored.batch.trials), original);
  assert.equal(result(restored).verifiedDeltaConc, null);
  assert.equal(restored.analyticalSessions[0].sampleMeasurements[1].reportedConc, 40);
});

test('Integrity: historical RC.4 snapshot projection stays historical; imported live data cannot request that policy', () => {
  const { exp, session, workspace } = fixture(); session.sampleMeasurements[1].analyte = 'Cu';
  const snapshot = createExperimentSnapshotRecord(exp, { snapshotId: 'historical-rc4', name: 'Original RC.4 report' });
  snapshot.calcEngineVersion = '1.0.0-rc.4';
  exp.snapshots = [snapshot];
  const report = { ...structuredClone(workspace.experiments[0].finalizedReports![0]), snapshotId: snapshot.snapshotId, reportConfig: structuredClone(exp.reportConfig) };
  exp.finalizedReports = [report];
  const before = JSON.stringify(snapshot);
  const frozen = resolveFinalizedReportContext(exp, report, [exp]).effectiveExperiment;
  assert.equal(result(exp).verifiedDeltaConc, null);
  assert.equal(result(frozen).verifiedDeltaConc, 60);
  assert.equal(result(structuredClone(frozen)).verifiedDeltaConc, null);
  const packaged = buildResearchExportPackage(exp, { snapshot });
  assert.equal(packaged.manifest.calcEngineVersion, '1.0.0-rc.4');
  assert.equal(JSON.stringify(snapshot), before);
  const currentSnapshot = createExperimentSnapshotRecord(exp, { snapshotId: 'hotfix', name: 'New revision' });
  exp.snapshots.push(currentSnapshot);
  assert.equal(currentSnapshot.calcEngineVersion, CALC_ENGINE_VERSION);
  assert.equal(result(resolveFinalizedReportContext(exp, { ...report, snapshotId: currentSnapshot.snapshotId }, [exp]).effectiveExperiment).verifiedDeltaConc, null);
});

test('Integrity: real store metadata edits immediately invalidate and restore affected live projections', () => {
  const { exp, workspace } = fixture();
  useWorkbenchStore.setState({ ...workspace, experiments: [exp], activeExperimentUuid: exp.uuid });
  const current = () => useWorkbenchStore.getState().experiments[0];
  useWorkbenchStore.getState().applyAnalyticalSamplePatches(exp.uuid, [{ rowId: 'integrity-f', patch: { analyte: 'Cu' } }]);
  assert.equal(result(current()).verifiedDeltaConc, null);
  useWorkbenchStore.getState().applyAnalyticalSamplePatches(exp.uuid, [{ rowId: 'integrity-f', patch: { analyte: 'Pt' } }]);
  assert.equal(result(current()).verifiedDeltaConc, 60);
});

test('Integrity: tiny pH/totals stay nonzero and presentation distinguishes signed nonzero, zero and missing', () => {
  const { exp, record, workspace } = fixture();
  exp.batch.trials![0].initialPh = 7; exp.batch.trials![0].finalPh = 7.00000001;
  assert.equal(result(exp).trialDeltaPh, 7.00000001 - 7);
  record.recordedSurfaceDensityUmolM2 = 1e-8; record.recordedWeightLoadingWtPct = 1e-8;
  const summary = buildConsolidatedSynthesisSummaryMatrix([exp], workspace.supports, workspace.precursors, { includeDemo: true })[0];
  assert.equal(summary.totalRecordedSurfaceDensityUmolM2, 1e-8);
  assert.equal(summary.totalRecordedWeightLoadingWtPct, 1e-8);
  assert.match(formatScientificNumber(1e-7, 2), /e-7/);
  assert.match(formatScientificNumber(-1e-7, 2), /^-.*e-7/);
  assert.equal(formatScientificNumber(0, 2), '0.00'); assert.equal(formatScientificNumber(null), '—');
});

test('Integrity: explicit survey association resolves its own analyte and missing sources without analytical fallback', () => {
  const { exp, record, component } = fixture();
  record.initialMeasurementIds = []; record.finalMeasurementIds = [];
  const survey = exp.surveyDatasets[0].measurements[0];
  survey.sampleId = 'PARENT-A'; survey.initialConcPpm = 100; survey.finalConcPpm = 40;
  record.linkedSurveyMeasurementId = survey.id;
  assert.equal(result(exp).verifiedDeltaConc, 60);
  assert.ok(buildIntegratedTrialMeasurementRows(exp).every(r => r.sourceKind === 'survey_dataset'));
  component.elementSymbol = 'Cu';
  assert.equal(result(exp).initialSummary.status, 'invalid_association');
  record.linkedSurveyMeasurementId = 'missing-survey-record';
  assert.equal(result(exp).initialSummary.status, 'no_measurements');
  assert.equal(record.linkedSurveyMeasurementId, 'missing-survey-record');
});
