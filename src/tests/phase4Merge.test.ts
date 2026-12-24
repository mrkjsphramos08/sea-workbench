import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialDemoWorkspace } from '../data/demo/demoWorkspace';
import {
  mergeExperimentsIntoWorkspace,
  suggestUniqueExperimentId,
} from '../services/import-export/backup';

describe('Phase 4 — Non-destructive experiment JSON merge', () => {
  it('suggests unique experiment IDs without colliding case-insensitively', () => {
    const existing = new Set(['sea-demo-001', 'sea-demo-001-imp1']);
    const next = suggestUniqueExperimentId('SEA-DEMO-001', existing);
    assert.equal(existing.has(next.toLowerCase()), false);
    assert.match(next, /^SEA-DEMO-001-IMP\d+$/i);
  });

  it('merges a conflicting experiment via rename while preserving unrelated local records', () => {
    const current = createInitialDemoWorkspace();
    const originalCount = current.experiments.length;
    const originalUuids = new Set(current.experiments.map((e) => e.uuid));
    const sourceExp = current.experiments[0];

    const incoming = structuredClone(current);
    const incomingExp = structuredClone(sourceExp);
    incomingExp.title = 'Imported Revised Copy';
    incoming.experiments = [incomingExp];

    const result = mergeExperimentsIntoWorkspace(current, incoming, [
      {
        sourceUuid: incomingExp.uuid,
        conflictResolution: 'rename',
        newExperimentId: 'SEA-IMP-CUSTOM-01',
      },
    ]);

    assert.equal(result.importedCount, 1);
    assert.equal(result.renamedCount, 1);
    assert.equal(result.skippedCount, 0);
    assert.equal(result.workspace.experiments.length, originalCount + 1);

    for (const uuid of originalUuids) {
      assert.equal(
        result.workspace.experiments.some((e) => e.uuid === uuid),
        true,
        `existing experiment ${uuid} must remain intact`
      );
    }

    const imported = result.workspace.experiments.find(
      (e) => e.experimentId === 'SEA-IMP-CUSTOM-01'
    );
    assert.ok(imported, 'renamed imported experiment must exist');
    assert.notEqual(imported.uuid, sourceExp.uuid);
    assert.equal(imported.title, 'Imported Revised Copy');
    assert.equal(
      (imported.snapshots ?? []).length,
      (sourceExp.snapshots ?? []).length,
      'snapshot records must be preserved'
    );
    assert.equal(result.workspace.activeExperimentUuid, imported.uuid);
  });

  it('skips conflicting experiments cleanly when conflictResolution is skip', () => {
    const current = createInitialDemoWorkspace();
    const incoming = structuredClone(current);
    const conflictExp = incoming.experiments[0];

    const result = mergeExperimentsIntoWorkspace(current, incoming, [
      {
        sourceUuid: conflictExp.uuid,
        conflictResolution: 'skip',
      },
    ]);

    assert.equal(result.importedCount, 0);
    assert.equal(result.skippedCount, 1);
    assert.equal(result.workspace.experiments.length, current.experiments.length);
  });

  it('merges missing referenced support, precursor, and project without overwriting existing catalog entries', () => {
    const current = createInitialDemoWorkspace();
    const incoming = structuredClone(current);

    const existingSupport = current.supports[0];
    const incomingSupportClone = structuredClone(existingSupport);
    incomingSupportClone.name = 'SHOULD NOT OVERWRITE EXISTING SUPPORT';

    const newProject = {
      id: 'proj-imported-unique',
      code: 'IMP-PRJ',
      name: 'Imported Project',
      description: 'Added by merge test',
      principalInvestigator: 'Dr. Import',
      isDemonstration: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };
    const newSupport = {
      ...structuredClone(existingSupport),
      id: 'sup-imported-unique',
      name: 'Imported Gamma Alumina',
    };
    const newPrecursor = {
      ...structuredClone(current.precursors[0]),
      id: 'prec-imported-unique',
      name: 'Imported Pt Salt',
    };
    const newExp = structuredClone(incoming.experiments[0]);
    newExp.uuid = 'exp-imported-unique-uuid';
    newExp.experimentId = 'SEA-UNIQUE-901';
    newExp.projectId = newProject.id;
    newExp.batch.supportId = newSupport.id;
    newExp.batch.precursorId = newPrecursor.id;
    newExp.batch.metalComponents = newExp.batch.metalComponents?.map((c) => ({
      ...c,
      precursorId: newPrecursor.id,
    }));

    incoming.projects = [newProject];
    incoming.supports = [incomingSupportClone, newSupport];
    incoming.precursors = [newPrecursor];
    incoming.experiments = [newExp];

    const result = mergeExperimentsIntoWorkspace(current, incoming, [
      { sourceUuid: newExp.uuid, conflictResolution: 'rename' },
    ]);

    assert.equal(result.importedCount, 1);
    assert.equal(result.mergedProjectsCount, 1);
    assert.equal(result.mergedSupportsCount, 1);
    assert.equal(result.mergedPrecursorsCount, 1);

    // Existing support must NOT be overwritten
    const preservedSupport = result.workspace.supports.find(
      (s) => s.id === existingSupport.id
    );
    assert.equal(preservedSupport?.name, existingSupport.name);

    // New support, precursor, and project must be added
    assert.equal(
      result.workspace.supports.some((s) => s.id === newSupport.id),
      true
    );
    assert.equal(
      result.workspace.precursors.some((p) => p.id === newPrecursor.id),
      true
    );
    assert.equal(
      result.workspace.projects.some((p) => p.id === newProject.id),
      true
    );
  });
});
