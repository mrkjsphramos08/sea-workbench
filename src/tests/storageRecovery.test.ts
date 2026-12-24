import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialDemoWorkspace } from '../data/demo/demoWorkspace';
import { useWorkbenchStore } from '../store/useWorkbenchStore';
import { loadWorkspaceFromStorage, WORKSPACE_STORAGE_KEY, type StorageLike } from '../services/persistence/storage';

class RecoveryStorage implements StorageLike {
  records = new Map<string, string>();
  writes = 0;
  failWrites = false;
  getItem(key: string) { return this.records.get(key) ?? null; }
  setItem(key: string, value: string) {
    if (this.failWrites) throw new Error('Synthetic quota failure');
    this.writes++;
    this.records.set(key, value);
  }
  removeItem(key: string) { this.records.delete(key); }
}
async function withStorage(storage: StorageLike, run: () => void | Promise<void>) {
  const previous = useWorkbenchStore.getState();
  const windowBefore = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: storage } });
  useWorkbenchStore.setState({ hydrated: false, storageRecoveryRequired: false, storageRecoveryJson: null });
  try { await run(); }
  finally {
    // Cancel any ordinary pending save before restoring the test environment.
    useWorkbenchStore.setState({ storageRecoveryRequired: true });
    useWorkbenchStore.getState().saveNow();
    useWorkbenchStore.setState(previous, true);
    if (windowBefore) Object.defineProperty(globalThis, 'window', windowBefore);
    else Reflect.deleteProperty(globalThis, 'window');
  }
}
const pauseAutosave = () => new Promise(resolve => setTimeout(resolve, 350));
const incomplete = () => {
  const workspace = createInitialDemoWorkspace();
  Reflect.deleteProperty(workspace.experiments[0], 'tags');
  return JSON.stringify(workspace);
};

for (const [label, raw] of [
  ['malformed JSON', '{broken synthetic JSON'],
  ['incomplete stored record', incomplete()],
  ['unsupported future schema', JSON.stringify({ ...createInitialDemoWorkspace(), schemaVersion: '99.0.0' })],
]) test(`Storage recovery: ${label} retains exact original bytes through edits, autosave, manual save and export bookkeeping`, async () => {
  const storage = new RecoveryStorage();
  storage.records.set(WORKSPACE_STORAGE_KEY, raw);
  await withStorage(storage, async () => {
    useWorkbenchStore.getState().hydrateFromStorage();
    assert.equal(useWorkbenchStore.getState().storageRecoveryRequired, true);
    assert.equal(useWorkbenchStore.getState().storageRecoveryJson, raw);
    assert.ok(useWorkbenchStore.getState().storageError!.length < 400);
    useWorkbenchStore.getState().toggleSidebar();
    useWorkbenchStore.getState().markBackupExported();
    await pauseAutosave();
    assert.equal(useWorkbenchStore.getState().saveNow(), false);
    assert.equal(storage.writes, 0);
    assert.equal(storage.getItem(WORKSPACE_STORAGE_KEY), raw);
    assert.equal(useWorkbenchStore.getState().saveStatus, 'error');
  });
});

test('Storage recovery: pending autosave cannot overwrite data after hydration fails', async () => {
  const storage = new RecoveryStorage();
  const raw = incomplete();
  storage.records.set(WORKSPACE_STORAGE_KEY, raw);
  await withStorage(storage, async () => {
    useWorkbenchStore.getState().toggleSidebar();
    useWorkbenchStore.getState().hydrateFromStorage();
    await pauseAutosave();
    assert.equal(storage.getItem(WORKSPACE_STORAGE_KEY), raw);
    assert.equal(storage.writes, 0);
  });
});

test('Storage recovery: inaccessible storage remains protected and does not attempt writes', async () => {
  let writes = 0;
  await withStorage({ getItem() { throw new Error('Synthetic denied read'); }, setItem() { writes++; }, removeItem() {} }, async () => {
    useWorkbenchStore.getState().hydrateFromStorage();
    useWorkbenchStore.getState().toggleSidebar();
    await pauseAutosave();
    assert.equal(useWorkbenchStore.getState().storageRecoveryRequired, true);
    assert.equal(useWorkbenchStore.getState().storageRecoveryJson, null);
    assert.equal(useWorkbenchStore.getState().saveNow(), false);
    assert.equal(writes, 0);
  });
});

test('Storage recovery: failed validated restore keeps original bytes and active workspace unchanged', async () => {
  const storage = new RecoveryStorage();
  const raw = incomplete();
  storage.records.set(WORKSPACE_STORAGE_KEY, raw);
  await withStorage(storage, () => {
    useWorkbenchStore.getState().hydrateFromStorage();
    const before = useWorkbenchStore.getState();
    storage.failWrites = true;
    assert.throws(() => before.replaceWorkspace(createInitialDemoWorkspace()), /Synthetic quota failure/);
    assert.equal(useWorkbenchStore.getState(), before);
    assert.equal(storage.getItem(WORKSPACE_STORAGE_KEY), raw);
  });
});

test('Storage recovery: successful validated restore clears recovery and resumes ordinary persistence', async () => {
  const storage = new RecoveryStorage();
  storage.records.set(WORKSPACE_STORAGE_KEY, incomplete());
  await withStorage(storage, async () => {
    useWorkbenchStore.getState().hydrateFromStorage();
    const restored = createInitialDemoWorkspace();
    restored.preferences.defaultResearcher = 'Synthetic recovered researcher';
    useWorkbenchStore.getState().replaceWorkspace(restored);
    assert.equal(useWorkbenchStore.getState().storageRecoveryRequired, false);
    assert.equal(useWorkbenchStore.getState().storageRecoveryJson, null);
    assert.equal(loadWorkspaceFromStorage(storage).status, 'loaded');
    assert.equal(useWorkbenchStore.getState().storageError, null);
    assert.match(useWorkbenchStore.getState().statusBanner!.message, /Imported workspace/);
    const writesBefore = storage.writes;
    useWorkbenchStore.getState().toggleSidebar();
    await pauseAutosave();
    assert.ok(storage.writes > writesBefore);
    assert.equal(loadWorkspaceFromStorage(storage).data!.preferences.defaultResearcher, 'Synthetic recovered researcher');
  });
});

test('Storage recovery: valid existing workspace loads and saves without recovery mode', async () => {
  const storage = new RecoveryStorage();
  storage.records.set(WORKSPACE_STORAGE_KEY, JSON.stringify(createInitialDemoWorkspace()));
  await withStorage(storage, () => {
    useWorkbenchStore.getState().hydrateFromStorage();
    assert.equal(useWorkbenchStore.getState().storageRecoveryRequired, false);
    assert.equal(useWorkbenchStore.getState().storageRecoveryJson, null);
    assert.equal(useWorkbenchStore.getState().saveNow(), true);
  });
});
