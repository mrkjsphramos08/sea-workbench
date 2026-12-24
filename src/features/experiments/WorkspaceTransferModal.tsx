'use client';

import React, { useMemo, useState } from 'react';
import {
  Download,
  Upload,
  AlertTriangle,
  CheckCircle2,
  GitMerge,
} from 'lucide-react';
import {
  WorkspaceBackupEnvelope,
  WorkspaceStateData,
} from '../../domain/models/types';
import {
  ExperimentMergeResult,
  ExperimentMergeSelection,
  parseWorkspaceBackup,
  serializeWorkspaceBackup,
  suggestUniqueExperimentId,
  triggerFileDownload,
} from '../../services/import-export/backup';
import {
  StorageDiagnostics,
  formatStorageBytes,
} from '../../services/persistence/storage';
import { Button, FieldLabel, Modal } from '../../components/ui/Primitives';

type TransferImportMode = 'merge' | 'replace';

export function WorkspaceTransferModal({
  open,
  onClose,
  getSerializableWorkspace,
  onImportWorkspace,
  onMergeExperiments,
  storageDiagnostics,
  onBackupExported,
  recoveryJson,
}: {
  open: boolean;
  onClose: () => void;
  getSerializableWorkspace: () => WorkspaceStateData;
  onImportWorkspace: (workspace: WorkspaceStateData) => void;
  onMergeExperiments?: (
    incoming: WorkspaceStateData,
    selections: ExperimentMergeSelection[]
  ) => ExperimentMergeResult;
  storageDiagnostics?: StorageDiagnostics | null;
  onBackupExported?: () => void;
  recoveryJson?: string | null;
}) {
  const [rawText, setRawText] = useState('');
  const [validatedEnvelope, setValidatedEnvelope] =
    useState<WorkspaceBackupEnvelope | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [validationWarnings, setValidationWarnings] = useState<string[]>([]);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [importMode, setImportMode] = useState<TransferImportMode>('merge');
  const [selectedUuids, setSelectedUuids] = useState<Set<string>>(new Set());
  const [conflictActions, setConflictActions] = useState<
    Record<string, 'rename' | 'skip'>
  >({});
  const [renameInputs, setRenameInputs] = useState<Record<string, string>>({});

  const currentWorkspace = useMemo(() => {
    if (!open) return null;
    return getSerializableWorkspace();
  }, [open, getSerializableWorkspace]);

  const existingUuids = useMemo(
    () => new Set((currentWorkspace?.experiments ?? []).map((e) => e.uuid)),
    [currentWorkspace]
  );

  const existingIdsLower = useMemo(
    () =>
      new Set(
        (currentWorkspace?.experiments ?? []).map((e) =>
          e.experimentId.trim().toLowerCase()
        )
      ),
    [currentWorkspace]
  );

  const resetImportState = () => {
    setRawText('');
    setValidatedEnvelope(null);
    setValidationErrors([]);
    setValidationWarnings([]);
    setConfirmOverwrite(false);
    setImportMode('merge');
    setSelectedUuids(new Set());
    setConflictActions({});
    setRenameInputs({});
  };

  const handleClose = () => {
    resetImportState();
    onClose();
  };

  const handleExportJson = () => {
    if (recoveryJson !== null && recoveryJson !== undefined) {
      triggerFileDownload(
        recoveryJson,
        `sea-workbench-preserved-workspace-${new Date().toISOString().slice(0, 10)}.json`,
        'application/json;charset=utf-8'
      );
      return;
    }
    const workspace = getSerializableWorkspace();
    const json = serializeWorkspaceBackup(workspace);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      json,
      `sea-workbench-backup-${stamp}.json`,
      'application/json;charset=utf-8'
    );
    onBackupExported?.();
  };

  const initializeMergeSelections = (envelope: WorkspaceBackupEnvelope) => {
    const incomingExps = envelope.workspace.experiments;
    const nextSelected = new Set<string>(incomingExps.map((e) => e.uuid));
    const nextActions: Record<string, 'rename' | 'skip'> = {};
    const nextRenames: Record<string, string> = {};
    const reservedLower = new Set(existingIdsLower);

    for (const exp of incomingExps) {
      const hasConflict =
        existingUuids.has(exp.uuid) ||
        reservedLower.has(exp.experimentId.trim().toLowerCase());
      if (hasConflict) {
        const suggested = suggestUniqueExperimentId(
          exp.experimentId,
          reservedLower
        );
        nextActions[exp.uuid] = 'rename';
        nextRenames[exp.uuid] = suggested;
        reservedLower.add(suggested.trim().toLowerCase());
      } else {
        reservedLower.add(exp.experimentId.trim().toLowerCase());
      }
    }

    setSelectedUuids(nextSelected);
    setConflictActions(nextActions);
    setRenameInputs(nextRenames);
    setImportMode(onMergeExperiments ? 'merge' : 'replace');
  };

  const validateText = (text: string) => {
    setRawText(text);
    setConfirmOverwrite(false);
    if (!text.trim()) {
      setValidatedEnvelope(null);
      setValidationErrors([]);
      setValidationWarnings([]);
      setSelectedUuids(new Set());
      setConflictActions({});
      setRenameInputs({});
      return;
    }
    const result = parseWorkspaceBackup(text);
    if (result.valid && result.data) {
      setValidatedEnvelope(result.data);
      setValidationErrors([]);
      setValidationWarnings(result.warnings);
      initializeMergeSelections(result.data);
    } else {
      setValidatedEnvelope(null);
      setValidationErrors(result.errors);
      setValidationWarnings(result.warnings);
      setSelectedUuids(new Set());
      setConflictActions({});
      setRenameInputs({});
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      validateText(content);
    };
    reader.onerror = () => {
      setValidationErrors(['Failed to read selected file from disk.']);
      setValidatedEnvelope(null);
    };
    reader.readAsText(file);
  };

  const toggleSelectedUuid = (uuid: string) => {
    setSelectedUuids((prev) => {
      const next = new Set(prev);
      if (next.has(uuid)) {
        next.delete(uuid);
      } else {
        next.add(uuid);
      }
      return next;
    });
  };

  const effectiveSelectedToImport = useMemo(() => {
    if (!validatedEnvelope) return [];
    return validatedEnvelope.workspace.experiments.filter((exp) => {
      if (!selectedUuids.has(exp.uuid)) return false;
      const isConflict =
        existingUuids.has(exp.uuid) ||
        existingIdsLower.has(exp.experimentId.trim().toLowerCase());
      if (isConflict && (conflictActions[exp.uuid] ?? 'rename') === 'skip') {
        return false;
      }
      return true;
    });
  }, [
    validatedEnvelope,
    selectedUuids,
    existingUuids,
    existingIdsLower,
    conflictActions,
  ]);

  const handleCommitImport = () => {
    if (!validatedEnvelope) return;
    if (importMode === 'merge' && onMergeExperiments) {
      try {
        const selections: ExperimentMergeSelection[] =
          validatedEnvelope.workspace.experiments
            .filter((e) => selectedUuids.has(e.uuid))
            .map((e) => {
              const isConflict =
                existingUuids.has(e.uuid) ||
                existingIdsLower.has(e.experimentId.trim().toLowerCase());
              const resolution = isConflict
                ? (conflictActions[e.uuid] ?? 'rename')
                : 'rename';
              return {
                sourceUuid: e.uuid,
                conflictResolution: resolution,
                newExperimentId: isConflict
                  ? (renameInputs[e.uuid] ?? '').trim() || undefined
                  : undefined,
              };
            });
        onMergeExperiments(validatedEnvelope.workspace, selections);
        handleClose();
      } catch (error) {
        setValidationErrors([
          error instanceof Error
            ? error.message
            : 'Experiment merge failed. Your existing workspace was preserved.',
        ]);
      }
      return;
    }

    if (!confirmOverwrite) return;
    try {
      onImportWorkspace(validatedEnvelope.workspace);
      handleClose();
    } catch (error) {
      setValidationErrors([
        error instanceof Error
          ? error.message
          : 'Backup could not be imported. The existing workspace was preserved.',
      ]);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Workspace Backup — Load & Export JSON"
      description="Export a full local workspace snapshot, selectively import/merge experiments non-destructively, or replace the entire workspace."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Storage Diagnostics Breakdown */}
        {storageDiagnostics && (
          <div className="p-3 bg-white border border-[#E5E7EB] rounded-[6px] space-y-2 text-[11.5px]">
            <div className="flex items-center justify-between font-mono">
              <span className="font-semibold text-[#111827] font-sans">
                Local Storage Diagnostics (UTF-8)
              </span>
              <span
                className={
                  storageDiagnostics.level === 'critical'
                    ? 'text-[#DC2626] font-semibold'
                    : storageDiagnostics.level === 'elevated'
                      ? 'text-[#B45309] font-semibold'
                      : 'text-[#4B5563]'
                }
              >
                {formatStorageBytes(storageDiagnostics.totalBytes)} /{' '}
                {formatStorageBytes(storageDiagnostics.budgetBytes)} (
                {(storageDiagnostics.usageRatio * 100).toFixed(1)}%)
              </span>
            </div>
            {(() => {
              const coreOtherBytes = Math.max(
                0,
                storageDiagnostics.experimentsBytes -
                  storageDiagnostics.snapshotsBytes -
                  storageDiagnostics.analyticalBytes -
                  storageDiagnostics.surveyBytes
              );
              const lastBackupTs =
                currentWorkspace?.preferences?.lastBackupExportedAt ?? null;
              return (
                <div
                  data-testid="storage-accounting-breakdown"
                  className="space-y-1.5 font-mono tabular-nums text-[10.5px] text-[#374151]"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-sans font-medium text-[#111827]">
                        Experiments &amp; Workspace
                      </span>
                      <span className="font-semibold text-[#111827]">
                        {formatStorageBytes(storageDiagnostics.experimentsBytes)}
                      </span>
                    </div>
                    <div className="pl-2.5 ml-1 border-l-2 border-[#E5E7EB] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-[#6B7280]">
                      <span>
                        incl. Snapshots:{' '}
                        {formatStorageBytes(storageDiagnostics.snapshotsBytes)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Analytical:{' '}
                        {formatStorageBytes(storageDiagnostics.analyticalBytes)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Surveys:{' '}
                        {formatStorageBytes(storageDiagnostics.surveyBytes)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Core / Other: {formatStorageBytes(coreOtherBytes)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-[#F3F4F6]">
                    <span className="font-sans font-medium text-[#111827]">
                      Materials DB
                    </span>
                    <span className="font-semibold text-[#111827]">
                      {formatStorageBytes(storageDiagnostics.databasesBytes)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-[#E5E7EB] text-[#6B7280]">
                    <span className="font-sans">Last Backup</span>
                    <span>{lastBackupTs ? lastBackupTs.slice(0, 10) : 'Never'}</span>
                  </div>
                </div>
              );
            })()}
            {storageDiagnostics.recommendationReason && (
              <p className="text-[11px] text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] px-2 py-1">
                {storageDiagnostics.recommendationReason}
              </p>
            )}
          </div>
        )}

        {/* Export Section */}
        <div className="p-3.5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[13px] font-semibold text-[#111827]">
              {recoveryJson != null
                ? 'Preserved Workspace JSON'
                : 'Export Full Workspace Backup'}
            </h3>
            <p className="text-[12px] text-[#6B7280] mt-0.5">
              {recoveryJson != null
                ? 'Download the original saved JSON unchanged for recovery. The temporary demo records will not replace it.'
                : 'Includes projects, experiments, material databases, immutable snapshots, measurements, notes, and report settings.'}
            </p>
          </div>
          <Button variant="primary" onClick={handleExportJson}>
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
            {recoveryJson != null ? 'Export Preserved JSON' : 'Export JSON'}
          </Button>
        </div>

        {/* Import Section */}
        <div className="space-y-3">
          <div>
            <FieldLabel htmlFor="backup-file-input">
              Load Backup File (.json)
            </FieldLabel>
            <input
              id="backup-file-input"
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="block w-full text-[12.5px] text-[#4B5563] file:mr-3 file:py-1.5 file:px-3 file:rounded-[6px] file:border file:border-[#E5E7EB] file:text-[12px] file:font-medium file:bg-white file:text-[#111827] hover:file:bg-[#F3F4F6] cursor-pointer"
            />
          </div>

          <div>
            <FieldLabel htmlFor="backup-json-paste">
              Or Paste Backup JSON Directly
            </FieldLabel>
            <textarea
              id="backup-json-paste"
              rows={4}
              value={rawText}
              onChange={(e) => validateText(e.target.value)}
              placeholder='{"format": "sea-workbench-backup", "schemaVersion": "1.0.0", ...}'
              className="w-full p-2.5 font-mono text-[11.5px] text-[#111827] bg-[#F3F4F6] border border-[#E5E7EB] rounded-[6px] focus:bg-white focus:border-[#0F52BA]"
            />
          </div>

          {validationErrors.length > 0 && (
            <div
              role="alert"
              className="p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-[6px] text-[12px] text-[#991B1B] space-y-1"
            >
              <div className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.75} />
                Import Rejected — Validation Failed
              </div>
              {validationErrors.map((err) => (
                <div key={err} className="pl-5">
                  {err}
                </div>
              ))}
            </div>
          )}

          {validatedEnvelope && (
            <div className="p-3 bg-[#F8FAFC] border border-[#CBD5E1] rounded-[6px] text-[12px] text-[#111827] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold flex items-center gap-1.5 text-[#065F46]">
                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Valid Backup (Schema {validatedEnvelope.schemaVersion}) ·{' '}
                  {validatedEnvelope.workspace.experiments.length} exp.
                </div>

                {onMergeExperiments && (
                  <div
                    role="tablist"
                    aria-label="Import mode"
                    className="inline-flex items-center p-0.5 bg-[#E5E7EB] rounded-[5px] text-[11.5px]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={importMode === 'merge'}
                      data-testid="transfer-mode-merge"
                      onClick={() => setImportMode('merge')}
                      className={`px-2.5 py-1 rounded-[4px] font-medium cursor-pointer transition-colors ${
                        importMode === 'merge'
                          ? 'bg-white text-[#0F52BA] shadow-xs'
                          : 'text-[#374151] hover:text-[#111827]'
                      }`}
                    >
                      Import / Merge Experiment(s)
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={importMode === 'replace'}
                      data-testid="transfer-mode-replace"
                      onClick={() => setImportMode('replace')}
                      className={`px-2.5 py-1 rounded-[4px] font-medium cursor-pointer transition-colors ${
                        importMode === 'replace'
                          ? 'bg-white text-[#991B1B] shadow-xs'
                          : 'text-[#374151] hover:text-[#111827]'
                      }`}
                    >
                      Replace Workspace
                    </button>
                  </div>
                )}
              </div>

              {validationWarnings.length > 0 && (
                <div className="text-[11.5px] text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-1.5 rounded-[4px]">
                  {validationWarnings.join(' ')}
                </div>
              )}

              {importMode === 'merge' && onMergeExperiments ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#4B5563]">
                    <span>
                      Select experiments to add without wiping unrelated local
                      records. Referenced missing materials/projects merge
                      safely.
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedUuids(
                            new Set(
                              validatedEnvelope.workspace.experiments.map(
                                (e) => e.uuid
                              )
                            )
                          )
                        }
                        className="text-[#0F52BA] hover:underline font-medium cursor-pointer"
                      >
                        Select All
                      </button>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => setSelectedUuids(new Set())}
                        className="text-[#4B5563] hover:underline font-medium cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div
                    data-testid="merge-experiment-list"
                    className="max-h-56 overflow-y-auto border border-[#E5E7EB] rounded-[6px] bg-white divide-y divide-[#E5E7EB]"
                  >
                    {validatedEnvelope.workspace.experiments.map((exp) => {
                      const checked = selectedUuids.has(exp.uuid);
                      const hasConflict =
                        existingUuids.has(exp.uuid) ||
                        existingIdsLower.has(
                          exp.experimentId.trim().toLowerCase()
                        );
                      const resolution =
                        conflictActions[exp.uuid] ?? 'rename';
                      return (
                        <div
                          key={exp.uuid}
                          className="p-2.5 space-y-2 hover:bg-[#F8FAFC]"
                        >
                          <label className="flex items-start gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelectedUuid(exp.uuid)}
                              className="mt-0.5 accent-[#0F52BA]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono font-semibold text-[#0F52BA]">
                                  {exp.experimentId}
                                </span>
                                <span className="text-[#111827] font-medium truncate">
                                  {exp.title}
                                </span>
                                {hasConflict && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-medium rounded-[3px] bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
                                    ID Conflict
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono tabular-nums text-[#6B7280] mt-0.5">
                                {exp.type} · {exp.analyticalSessions.length}{' '}
                                analytical · {exp.surveyDatasets.length} survey
                                · {(exp.snapshots ?? []).length} snapshots
                              </div>
                            </div>
                          </label>

                          {checked && hasConflict && (
                            <div className="ml-6 p-2 bg-[#FFFBEB] border border-[#FDE68A] rounded-[5px] flex flex-wrap items-center gap-2 text-[11.5px]">
                              <span className="text-[#92400E] font-medium">
                                Conflict:
                              </span>
                              <label className="inline-flex items-center gap-1 cursor-pointer">
                                <input
                                  type="radio"
                                  name={`conflict-${exp.uuid}`}
                                  checked={resolution === 'rename'}
                                  onChange={() =>
                                    setConflictActions((prev) => ({
                                      ...prev,
                                      [exp.uuid]: 'rename',
                                    }))
                                  }
                                  className="accent-[#0F52BA]"
                                />
                                <span>Assign new ID</span>
                              </label>
                              {resolution === 'rename' && (
                                <input
                                  type="text"
                                  aria-label={`New experiment ID for ${exp.experimentId}`}
                                  value={renameInputs[exp.uuid] ?? ''}
                                  onChange={(e) =>
                                    setRenameInputs((prev) => ({
                                      ...prev,
                                      [exp.uuid]: e.target.value,
                                    }))
                                  }
                                  className="h-6 px-2 text-[11.5px] font-mono bg-white border border-[#D1D5DB] rounded-[4px] w-40 focus:border-[#0F52BA] focus:outline-none"
                                />
                              )}
                              <label className="inline-flex items-center gap-1 cursor-pointer ml-1">
                                <input
                                  type="radio"
                                  name={`conflict-${exp.uuid}`}
                                  checked={resolution === 'skip'}
                                  onChange={() =>
                                    setConflictActions((prev) => ({
                                      ...prev,
                                      [exp.uuid]: 'skip',
                                    }))
                                  }
                                  className="accent-[#0F52BA]"
                                />
                                <span>Skip</span>
                              </label>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-2 p-2.5 bg-[#ECFDF5] border border-[#A7F3D0] rounded-[5px]">
                  <div className="font-mono tabular-nums text-[11.5px] grid grid-cols-2 gap-1 text-[#065F46]">
                    <span>
                      Projects: {validatedEnvelope.workspace.projects.length}
                    </span>
                    <span>
                      Experiments:{' '}
                      {validatedEnvelope.workspace.experiments.length}
                    </span>
                    <span>
                      Precursors:{' '}
                      {validatedEnvelope.workspace.precursors.length}
                    </span>
                    <span>
                      Supports: {validatedEnvelope.workspace.supports.length}
                    </span>
                  </div>
                  <label className="flex items-start gap-2 pt-2 border-t border-[#A7F3D0] text-[#111827] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmOverwrite}
                      onChange={(e) => setConfirmOverwrite(e.target.checked)}
                      className="mt-0.5 accent-[#0F52BA]"
                    />
                    <span className="text-[12px]">
                      I confirm that importing this backup will replace all
                      current local workspace records.
                    </span>
                  </label>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={handleClose}>
            Close
          </Button>
          {importMode === 'merge' && onMergeExperiments ? (
            <Button
              variant="primary"
              data-testid="commit-merge-import"
              disabled={
                !validatedEnvelope || effectiveSelectedToImport.length === 0
              }
              onClick={handleCommitImport}
            >
              <GitMerge className="w-3.5 h-3.5" strokeWidth={1.75} />
              Import Selected ({effectiveSelectedToImport.length})
            </Button>
          ) : (
            <Button
              variant="primary"
              data-testid="commit-replace-import"
              disabled={!validatedEnvelope || !confirmOverwrite}
              onClick={handleCommitImport}
            >
              <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
              Replace Workspace
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
