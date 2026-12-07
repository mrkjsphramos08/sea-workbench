import test from 'node:test';
import assert from 'node:assert/strict';
import { scientificFixture } from './scientificModelFixture';
import { createInitialDemoWorkspace, createBlankExperiment } from '../data/demo/demoWorkspace';
import { parseWorkspaceBackup, serializeWorkspaceBackup } from '../services/import-export/backup';
import { useWorkbenchStore } from '../store/useWorkbenchStore';
import { WORKSPACE_STORAGE_KEY } from '../services/persistence/storage';

function fixture() {
  const f = scientificFixture();
  f.workspace.experiments = [f.exp];
  return JSON.parse(serializeWorkspaceBackup(f.workspace));
}
const defects: [string, (e: ReturnType<typeof fixture>) => void, string][] = [
  ['missing tags', b => { delete b.workspace.experiments[0].tags; }, '.tags'],
  ['missing observations', b => { delete b.workspace.experiments[0].observations; }, '.observations'],
  ['missing pore-volume container', b => { delete b.workspace.experiments[0].batch.supportSnapshot.supportData.poreVolume; }, '.poreVolume'],
  ['missing snapshot timestamp', b => { delete b.workspace.experiments[0].batch.supportSnapshot.capturedAt; }, '.capturedAt'],
  ['malformed trial container', b => { b.workspace.experiments[0].batch.trials = {}; }, '.trials'],
  ['null trial', b => { b.workspace.experiments[0].batch.trials = [null]; }, '.trials[0]'],
  ['malformed observation', b => { b.workspace.experiments[0].observations = [null]; }, '.observations[0]'],
  ['null project', b => { b.workspace.projects = [null]; }, '.projects[0]'],
  ['null support', b => { b.workspace.supports = [null]; }, '.supports[0]'],
  ['null precursor', b => { b.workspace.precursors = [null]; }, '.precursors[0]'],
  ['numeric string', b => { b.workspace.experiments[0].batch.plannedSupportMassG = '6'; }, '.plannedSupportMassG'],
  ['missing quantity value', b => { delete b.workspace.experiments[0].batch.supportSnapshot.supportData.betSurfaceArea.value; }, '.value'],
  ['missing scientific provenance', b => { delete b.workspace.experiments[0].batch.supportSnapshot.supportData.betSurfaceArea.provenance; }, '.provenance'],
  ['wrong snapshot kind', b => { b.workspace.experiments[0].batch.supportSnapshot.materialKind = 'precursor'; }, '.materialKind'],
  ['mismatched snapshot identity', b => { b.workspace.experiments[0].batch.supportSnapshot.sourceMaterialId = 'foreign'; }, 'source identity'],
  ['duplicate component', b => { const c = b.workspace.experiments[0].batch.metalComponents; c.push(structuredClone(c[0])); }, 'duplicate id'],
  ['unknown component relationship', b => { b.workspace.experiments[0].batch.trials[0].componentRecords[0].componentId = 'foreign'; }, 'unknown componentId'],
  ['null analytical session', b => { b.workspace.experiments[0].analyticalSessions = [null]; }, '.analyticalSessions[0]'],
  ['malformed analytical readings', b => { b.workspace.experiments[0].analyticalSessions[0].sampleMeasurements = {}; }, '.sampleMeasurements'],
  ['duplicate measurement identity', b => { const m = b.workspace.experiments[0].analyticalSessions[0].sampleMeasurements; m.push(structuredClone(m[0])); }, 'duplicate id'],
  ['foreign session relationship', b => { b.workspace.experiments[0].analyticalSessions[0].sampleMeasurements[0].sessionId = 'foreign'; }, 'sessionId'],
  ['null survey dataset', b => { b.workspace.experiments[0].surveyDatasets = [null]; }, '.surveyDatasets[0]'],
  ['malformed survey readings', b => { b.workspace.experiments[0].surveyDatasets[0].measurements = {}; }, '.measurements'],
  ['malformed report selection', b => { b.workspace.experiments[0].reportConfig.selectedFigureIds = 'bad'; }, '.selectedFigureIds'],
  ['invalid measurement quality', b => { b.workspace.experiments[0].analyticalSessions[0].sampleMeasurements[0].qualityStatus = 'ready'; }, '.qualityStatus'],
  ['invalid measurement qualifier', b => { b.workspace.experiments[0].analyticalSessions[0].sampleMeasurements[0].valueQualifier = 'approved'; }, '.valueQualifier'],
  ['missing current record schema metadata', b => { delete b.workspace.experiments[0].dataVersion; }, '.dataVersion'],
];
for (const [name, mutate, diagnostic] of defects) test(`Import integrity: rejects ${name} without modifying input, store or persisted workspace`, () => {
  const raw = fixture();
  mutate(raw);
  const before = JSON.stringify(raw);
  const storeBefore = useWorkbenchStore.getState();
  const persisted = new Map([[WORKSPACE_STORAGE_KEY, 'existing synthetic workspace bytes']]);
  let writes = 0;
  const windowBefore = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: {
    getItem: (key: string) => persisted.get(key) ?? null,
    setItem: (key: string, value: string) => { writes++; persisted.set(key, value); },
    removeItem: (key: string) => { writes++; persisted.delete(key); },
  } } });
  try {
    const result = parseWorkspaceBackup(before);
    assert.equal(result.valid, false);
    assert.equal(result.data, undefined);
    assert.ok(result.errors.some(error => error.includes(diagnostic)), result.errors.join('; '));
    assert.throws(() => storeBefore.replaceWorkspace(raw.workspace), /Workspace import rejected/);
    assert.equal(useWorkbenchStore.getState(), storeBefore);
    assert.equal(writes, 0);
    assert.equal(persisted.get(WORKSPACE_STORAGE_KEY), 'existing synthetic workspace bytes');
    assert.equal(JSON.stringify(raw), before);
  } finally {
    if (windowBefore) Object.defineProperty(globalThis, 'window', windowBefore);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('Import integrity: one incomplete record rejects the entire mixed workspace', () => {
  const raw = fixture();
  const second = structuredClone(raw.workspace.experiments[0]);
  second.uuid += '-second'; second.experimentId += '-SECOND';
  delete second.observations;
  raw.workspace.experiments.push(second);
  const result = parseWorkspaceBackup(JSON.stringify(raw));
  assert.equal(result.valid, false);
  assert.equal(result.data, undefined);
  assert.ok(result.errors.some(error => error.includes('experiments[1].observations')));
});

test('Import integrity: complete generated backups, blank experiments and null quantities retain scientific and frozen records', () => {
  const workspace = createInitialDemoWorkspace();
  workspace.experiments.push(createBlankExperiment({ experimentId: 'IMPORT-BLANK', title: 'Synthetic blank', researcher: 'Synthetic researcher', projectId: null, type: 'Batch Synthesis' }));
  const source = workspace.experiments[0];
  source.batch.supportSnapshot!.supportData!.poreVolume.value = null;
  source.batch.supportSnapshot!.supportData!.betSurfaceArea.value = null;
  source.batch.plannedSupportMassG = null;
  const historical = JSON.stringify([source.snapshots, source.finalizedReports]);
  const imported = parseWorkspaceBackup(serializeWorkspaceBackup(workspace));
  assert.equal(imported.valid, true, imported.errors.join('; '));
  const restored = imported.data!.workspace.experiments[0];
  assert.equal(restored.batch.plannedSupportMassG, null);
  assert.equal(restored.batch.supportSnapshot!.supportData!.poreVolume.value, null);
  assert.equal(restored.batch.supportSnapshot!.supportData!.betSurfaceArea.value, null);
  assert.equal(JSON.stringify([restored.snapshots, restored.finalizedReports]), historical);
});

test('Import integrity: unresolved analytical source links remain recorded and never get guessed or relinked', () => {
  const raw = fixture();
  const cr = raw.workspace.experiments[0].batch.trials[0].componentRecords[0];
  cr.initialMeasurementIds = ['deleted-source'];
  const imported = parseWorkspaceBackup(JSON.stringify(raw));
  assert.equal(imported.valid, true, imported.errors.join('; '));
  assert.deepEqual(imported.data!.workspace.experiments[0].batch.trials![0].componentRecords[0].initialMeasurementIds, ['deleted-source']);
});
