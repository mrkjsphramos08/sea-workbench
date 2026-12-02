'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  Experiment,
  ExperimentType,
  ResearchProject,
} from '../../domain/models/types';
import { generateUniqueExperimentId } from '../../data/demo/demoWorkspace';
import { validateNewExperimentInput } from '../../domain/validation/validators';
import { Button, FieldLabel, Modal, inputBaseClass } from '../../components/ui/Primitives';

const EXPERIMENT_TYPES: ExperimentType[] = [
  'Uptake Survey',
  'PZC / pH Shift Survey',
  'Batch Synthesis',
];

interface NewExperimentFormProps {
  onClose: () => void;
  projects: ResearchProject[];
  existingExperiments: Experiment[];
  defaultResearcher: string;
  onCreate: (input: {
    experimentId: string;
    title: string;
    projectId: string | null;
    researcher: string;
    type: ExperimentType;
    objective: string;
    experimentDate: string;
    tags: string[];
  }) => void;
}

export function NewExperimentModal({
  open,
  ...rest
}: NewExperimentFormProps & { open: boolean }) {
  return (
    <Modal
      open={open}
      onClose={rest.onClose}
      title="New Experiment"
      maxWidthClass="max-w-lg"
    >
      {open && <NewExperimentForm {...rest} />}
    </Modal>
  );
}

function NewExperimentForm({
  onClose,
  projects,
  existingExperiments,
  defaultResearcher,
  onCreate,
}: NewExperimentFormProps) {
  const [experimentId, setExperimentId] = useState(() =>
    generateUniqueExperimentId(existingExperiments)
  );
  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState<string>('');
  const [researcher, setResearcher] = useState(
    defaultResearcher || 'Research Scientist'
  );
  const [type, setType] = useState<ExperimentType>('Uptake Survey');
  const [objective, setObjective] = useState('');
  const [experimentDate, setExperimentDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [tagsRaw, setTagsRaw] = useState('');
  const [showOptional, setShowOptional] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveResearcher = researcher.trim() || defaultResearcher || 'Research Scientist';
    const validation = validateNewExperimentInput({
      experimentId,
      title,
      researcher: effectiveResearcher,
      existingExperiments,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    onCreate({
      experimentId: experimentId.trim(),
      title: title.trim(),
      projectId: projectId || null,
      researcher: effectiveResearcher,
      type,
      objective: objective.trim(),
      experimentDate,
      tags,
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      {errors.length > 0 && (
        <div
          role="alert"
          className="p-2.5 bg-[#FEF2F2] border border-[#FECACA] rounded-[6px] text-[12px] text-[#991B1B] space-y-0.5"
        >
          {errors.map((err) => (
            <div key={err}>{err}</div>
          ))}
        </div>
      )}

      <div>
        <FieldLabel htmlFor="new-exp-title" required>
          Experiment Title
        </FieldLabel>
        <input
          id="new-exp-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputBaseClass}
          placeholder="e.g., Pt(NH3)4(NO3)2 Uptake on Silica S-300"
          autoFocus
          required
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
        <div className="min-w-0">
          <FieldLabel htmlFor="new-exp-type" required>
            Experiment Type
          </FieldLabel>
          <select
            id="new-exp-type"
            value={type}
            onChange={(e) => setType(e.target.value as ExperimentType)}
            className={inputBaseClass}
          >
            {EXPERIMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <FieldLabel htmlFor="new-exp-id" required>
            Experiment ID
          </FieldLabel>
          <input
            id="new-exp-id"
            type="text"
            value={experimentId}
            onChange={(e) => setExperimentId(e.target.value)}
            className={`${inputBaseClass} font-mono`}
            placeholder="SEA-2026-001"
            required
          />
        </div>
      </div>

      {/* Progressive Disclosure for Optional Metadata */}
      <div className="border-t border-[#E5E7EB] pt-2.5">
        <button
          type="button"
          onClick={() => setShowOptional((v) => !v)}
          aria-expanded={showOptional}
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#4B5563] hover:text-[#111827] cursor-pointer"
        >
          {showOptional ? (
            <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
          )}
          <span>Optional details (Researcher, Project, Date, Objective, Tags)</span>
        </button>

        {showOptional && (
          <div className="mt-3 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              <div className="min-w-0">
                <FieldLabel htmlFor="new-exp-researcher">
                  Researcher
                </FieldLabel>
                <input
                  id="new-exp-researcher"
                  type="text"
                  value={researcher}
                  onChange={(e) => setResearcher(e.target.value)}
                  className={inputBaseClass}
                />
              </div>
              <div className="min-w-0">
                <FieldLabel htmlFor="new-exp-date">Date</FieldLabel>
                <input
                  id="new-exp-date"
                  type="date"
                  value={experimentDate}
                  onChange={(e) => setExperimentDate(e.target.value)}
                  className={`${inputBaseClass} font-mono`}
                />
              </div>
              <div className="min-w-0">
                <FieldLabel htmlFor="new-exp-project">Project</FieldLabel>
                <select
                  id="new-exp-project"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className={inputBaseClass}
                >
                  <option value="">Unassigned</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="new-exp-objective">Objective</FieldLabel>
              <textarea
                id="new-exp-objective"
                rows={2}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                className="w-full p-2 text-[12.5px] text-[#111827] bg-[#F3F4F6] border border-[#E5E7EB] rounded-[6px] hover:border-[#D1D5DB] focus:bg-white focus:border-[#0F52BA] transition-colors"
                placeholder="Hypothesis or analytical scope..."
              />
            </div>

            <div>
              <FieldLabel htmlFor="new-exp-tags">Tags (comma-separated)</FieldLabel>
              <input
                id="new-exp-tags"
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                className={inputBaseClass}
                placeholder="Pt, SiO2, baseline"
              />
            </div>
          </div>
        )}
      </div>

      <div className="pt-2.5 border-t border-[#E5E7EB] flex items-center justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm">
          Create &amp; Open
        </Button>
      </div>
    </form>
  );
}

