import test from 'node:test';
import assert from 'node:assert/strict';
import { scientificFixture } from './scientificModelFixture';
import { CALC_ENGINE_VERSION, WORKSPACE_SCHEMA_VERSION, type Experiment } from '../domain/models/types';
import { parseWorkspaceBackup, serializeWorkspaceBackup } from '../services/import-export/backup';
import { migrateWorkspaceToCurrentSchema } from '../services/persistence/migration';
import { buildIntegratedTrialMeasurementRows, buildTrialComponentResultMatrix, buildConsolidatedResearchResults } from '../domain/synthesis/synthesisWorksheetEngine';
import { buildScientificTrialResults } from '../domain/synthesis/scientificModelProjection';
import { createExperimentSnapshotRecord, resolveFinalizedReportContext } from '../domain/calculations/workflowEngine';
import { buildResearchExportPackage } from '../services/import-export/researchPackage';
import { useWorkbenchStore } from '../store/useWorkbenchStore';

const project = (exp: Experiment) => buildScientificTrialResults(exp, buildTrialComponentResultMatrix(exp), buildIntegratedTrialMeasurementRows(exp));
function backup() {
  const f = scientificFixture();
  f.workspace.experiments = [f.exp];
  return { ...f, raw: JSON.parse(serializeWorkspaceBackup(f.workspace)) };
}

test('RC5: legacy schema 1–6 imports retain missing optional inputs and frozen payloads', () => {
  for (let version = 1; version <= 6; version++) {
    const { raw } = backup();
    raw.schemaVersion = raw.workspace.schemaVersion = `${version}.0.0`;
    const e = raw.workspace.experiments[0];
    e.dataVersion = '6.0.0';
    delete e.batch.scientificPlanningBasis;
    delete e.batch.metalComponents[0].precursorQuantityBasis;
    delete e.batch.trials[0].metalBalanceBasis;
    const frozen = JSON.stringify([e.snapshots, e.finalizedReports]);
    const parsed = parseWorkspaceBackup(JSON.stringify(raw));
    assert.equal(parsed.valid, true, parsed.errors.join(';'));
    const exp = parsed.data!.workspace.experiments[0];
    assert.equal(parsed.data!.workspace.schemaVersion, WORKSPACE_SCHEMA_VERSION);
    assert.equal(exp.batch.scientificPlanningBasis, undefined);
    assert.equal(exp.batch.trials![0].metalBalanceBasis, undefined);
    assert.equal(project(exp)[0].apparent.value, null);
    assert.equal(JSON.stringify([exp.snapshots, exp.finalizedReports]), frozen);
  }
});

test('RC5: new scientific metadata survives two JSON round trips with identifiers, nulls and evidence', () => {
  const { workspace, exp, t } = backup();
  t.metalBalanceBasis!.nativeMetalAssessment = { Pt: { conclusion: 'known_risk', source: 'Synthetic support-lot control: native Pt detected' } };
  t.metalBalanceBasis!.filterSequenceUm = [0.45, 0.22];
  const before = structuredClone(exp.batch);
  const once = parseWorkspaceBackup(serializeWorkspaceBackup(workspace));
  assert.equal(once.valid, true, once.errors.join(';'));
  const twice = parseWorkspaceBackup(serializeWorkspaceBackup(once.data!.workspace));
  assert.equal(twice.valid, true, twice.errors.join(';'));
  assert.deepEqual(twice.data!.workspace.experiments[0].batch.scientificPlanningBasis, before.scientificPlanningBasis);
  assert.deepEqual(twice.data!.workspace.experiments[0].batch.trials, before.trials);
  assert.deepEqual(twice.data!.workspace.experiments[0].batch.metalComponents![0].precursorQuantityBasis, before.metalComponents![0].precursorQuantityBasis);
});

test('RC5: future envelope, workspace, experiment and malformed versions fail before migration', () => {
  for (const version of ['7.1.0', '7.0.1', '8.0.0', '6.99.0', '7', '7.0.0-extra']) {
    for (const target of ['envelope', 'workspace', 'experiment']) {
      const { raw } = backup();
      if (target === 'envelope') raw.schemaVersion = version;
      if (target === 'workspace') raw.workspace.schemaVersion = version;
      if (target === 'experiment') raw.workspace.experiments[0].dataVersion = version;
      assert.equal(parseWorkspaceBackup(JSON.stringify(raw)).valid, false, `${target} ${version}`);
      if (target !== 'envelope') assert.equal(migrateWorkspaceToCurrentSchema(raw.workspace).ok, false);
    }
  }
});

test('RC5: native-risk evidence never removes apparent depletion or bypasses analytical guards', () => {
  const f = scientificFixture();
  f.exp.batch.supportSnapshot!.supportData!.materialFamily = 'Battery-Derived';
  for (const assessment of [undefined, { conclusion: 'unresolved' as const, source: '' },
    { conclusion: 'negligible_supported' as const, source: '   ' }, { conclusion: 'absent' as const, source: '' },
    { conclusion: 'known_risk' as const, source: 'Synthetic native-element assay' }]) {
    f.t.metalBalanceBasis!.nativeMetalAssessment = assessment ? { Pt: assessment } : undefined;
    assert.equal(project(f.exp)[0].apparent.value, 54);
    assert.equal(project(f.exp)[0].inferredMass.value, null);
  }
  f.t.metalBalanceBasis!.nativeMetalAssessment = { Pt: { conclusion: 'negligible_supported', source: 'Synthetic matched-lot leaching control / method / result' } };
  assert.equal(project(f.exp)[0].inferredMass.value, 54);
  f.session.sampleMeasurements[1].analyte = 'Cu';
  assert.equal(project(f.exp)[0].apparent.value, null);
  assert.equal(project(f.exp)[0].inferredMass.value, null);
});

test('RC5: a known native-metal risk is respected even on an unflagged support', () => {
  const f = scientificFixture();
  f.t.metalBalanceBasis!.nativeMetalAssessment = { Pt: { conclusion: 'known_risk', source: '' } };
  assert.equal(project(f.exp)[0].apparent.value, 54);
  assert.equal(project(f.exp)[0].inferredMass.value, null);
  const rows = buildConsolidatedResearchResults([f.exp], [], [], [], { includeDemo: true });
  assert.equal(rows.find(r => r.quantityKey === 'calculated_apparent_removed_mg')!.value, 54);
  assert.equal(rows.find(r => r.quantityKey === 'calculated_inferred_uptake_mg')!.value, null);
});

test('RC5: native assessment edits use ordinary store updates and retain other elements', () => {
  const f = scientificFixture();
  const basis = { ...f.t.metalBalanceBasis!, nativeMetalAssessment: { Cu: { conclusion: 'unresolved' as const, source: 'No control' } } };
  f.t.metalBalanceBasis = basis;
  useWorkbenchStore.setState({ ...f.workspace, experiments: [f.exp], activeExperimentUuid: f.exp.uuid });
  useWorkbenchStore.getState().updateBatchConfig(f.exp.uuid, { trials: [{ ...f.t, metalBalanceBasis: { ...basis,
    nativeMetalAssessment: { ...basis.nativeMetalAssessment, Pt: { conclusion: 'known_risk', source: 'Synthetic source' } } } }] });
  const exp = useWorkbenchStore.getState().experiments[0];
  assert.equal(exp.batch.trials![0].metalBalanceBasis!.nativeMetalAssessment!.Cu.source, 'No control');
  assert.equal(exp.batch.trials![0].metalBalanceBasis!.nativeMetalAssessment!.Pt.conclusion, 'known_risk');
  assert.deepEqual(exp.analyticalSessions, f.exp.analyticalSessions);
});

test('RC5: RC4, hotfix, Phase104B and RC5 frozen capabilities and provenance survive live edits and JSON', () => {
  const { workspace, exp } = backup();
  const versions = ['1.0.0-rc.4', '1.0.0-rc.4-phase10.3.1', '1.0.0-rc.4-phase10.4b', CALC_ENGINE_VERSION];
  exp.snapshots = versions.map((version, i) => {
    const snapshot = createExperimentSnapshotRecord(exp, { snapshotId: `frozen-${i}`, name: version });
    snapshot.calcEngineVersion = version;
    snapshot.schemaVersion = i < 3 ? '6.0.0' : WORKSPACE_SCHEMA_VERSION;
    snapshot.payload.calcEngineVersion = version;
    return snapshot;
  });
  const captured = JSON.stringify(exp.snapshots);
  exp.batch.supportBatchInstance!.measuredBetSurfaceAreaM2G = 292;
  const parsed = parseWorkspaceBackup(serializeWorkspaceBackup(workspace));
  assert.equal(parsed.valid, true, parsed.errors.join(';'));
  const restored = parsed.data!.workspace.experiments[0];
  assert.equal(JSON.stringify(restored.snapshots), captured);
  versions.forEach((version, i) => {
    const snapshot = restored.snapshots![i];
    const report = { ...structuredClone(workspace.experiments[0].finalizedReports![0]), snapshotId: snapshot.snapshotId };
    const context = resolveFinalizedReportContext(restored, report, [restored]).effectiveExperiment;
    const results = project(context);
    if (i < 2) assert.equal(results.length, 0);
    else {
      assert.equal(results[0].density.value, 0.6);
      assert.equal(results[0].density.engineVersion, version);
      assert.equal(results[0].density.calculationVersion, version);
    }
    const pkg = buildResearchExportPackage(restored, { snapshot });
    assert.equal(pkg.manifest.includedFiles.some(x => x.path === 'synthesis/calculated_results.csv'), i >= 2);
  });
  assert.equal(JSON.stringify(restored.snapshots), captured);
});
