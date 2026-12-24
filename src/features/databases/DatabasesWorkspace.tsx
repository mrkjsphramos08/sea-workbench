'use client';

import React, { useMemo, useState } from 'react';
import { BookOpen, ExternalLink, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  LiteratureDatabaseState,
  LiteratureObservation,
  LiteraturePublication,
  Precursor,
  PrecursorChargeClass,
  PrecursorMetalFamily,
  ReferenceProperty,
  ReferenceSourceType,
  ScientificReference,
  Support,
  SupportMaterialFamily,
  VerificationStatus,
} from '../../domain/models/types';
import { generateUuid } from '../../data/demo/demoWorkspace';
import { formatScientificNumber } from '../../domain/calculations/seaMath';
import {
  PRECURSOR_METAL_FAMILIES,
  SUPPORT_MATERIAL_FAMILIES,
  filterPrecursorsCatalog,
  filterSupportsCatalog,
  findDuplicatePrecursorCandidate,
  findDuplicateSupportCandidate,
} from '../../domain/materials/materialsEngine';
import {
  LITERATURE_VERIFICATION_LABELS,
  LiteratureImportValidationResult,
  formatAuthorYearCitation,
  formatObservationValueDisplay,
  formatSourceLocation,
} from '../../domain/literature/literatureEngine';
import { createInitialCuratedLiteratureDatabase } from '../../data/literature/curatedSeaLiterature';
import { LiteratureDatabaseTab } from './LiteratureDatabaseTab';
import {
  Button,
  ConfirmDialog,
  FieldLabel,
  Modal,
  NumericInput,
  Panel,
  PanelHeader,
  ProvenanceIndicator,
  VERIFICATION_LABELS,
  VerificationIndicator,
  WorkspaceHeader,
  handleTabListKeyDown,
  inputBaseClass,
} from '../../components/ui/Primitives';

type DbTab = 'supports' | 'precursors' | 'literature';
const DB_TABS: ReadonlyArray<{ id: DbTab }> = [
  { id: 'supports' },
  { id: 'precursors' },
  { id: 'literature' },
];

const VERIFICATION_OPTIONS: VerificationStatus[] = [
  'unverified',
  'synthetic_fixture',
  'internal_check',
  'literature_verified',
];

const CHARGE_OPTIONS: PrecursorChargeClass[] = [
  'Cationic',
  'Anionic',
  'Neutral',
  'Amphoteric',
  'Unspecified',
];

const REFERENCE_SOURCE_TYPES: { value: ReferenceSourceType; label: string }[] = [
  { value: 'peer_reviewed_publication', label: 'Peer-Reviewed Publication' },
  { value: 'manufacturer_datasheet', label: 'Manufacturer Datasheet' },
  { value: 'certificate_of_analysis', label: 'Certificate of Analysis (COA)' },
  { value: 'internal_measurement', label: 'Internal Lab Measurement' },
  { value: 'user_provided', label: 'User Provided / Other' },
  { value: 'synthetic_demo_fixture', label: 'Synthetic Demo Fixture' },
];

const SOURCE_TYPE_LABELS: Record<ReferenceSourceType, string> = {
  peer_reviewed_publication: 'Peer-Reviewed',
  manufacturer_datasheet: 'Datasheet',
  certificate_of_analysis: 'COA',
  internal_measurement: 'Internal Lab',
  user_provided: 'User Provided',
  synthetic_demo_fixture: 'Demo Fixture',
};

interface ReferenceFormDraft {
  title: string;
  authorOrOrganization: string;
  year: string;
  doiOrUrl: string;
  sourceType: ReferenceSourceType;
  relevantProperty: string;
  measurementConditions: string;
  verificationStatus: VerificationStatus;
  reviewerNotes: string;
}

function emptyReferenceDraft(): ReferenceFormDraft {
  return {
    title: '',
    authorOrOrganization: '',
    year: '',
    doiOrUrl: '',
    sourceType: 'peer_reviewed_publication',
    relevantProperty: '',
    measurementConditions: '',
    verificationStatus: 'unverified',
    reviewerNotes: '',
  };
}

function emptyRefProp(unit: string): ReferenceProperty<number | null> {
  return {
    value: null,
    unit,
    source: '',
    conditions: '',
    verificationStatus: 'unverified',
    provenance: 'user_entered',
    notes: '',
  };
}

function ReferencePropertyBlock({
  title,
  prop,
  decimals = 2,
  parentVerificationStatus,
}: {
  title: string;
  prop: ReferenceProperty<number | null>;
  decimals?: number;
  parentVerificationStatus?: VerificationStatus;
}) {
  const hideDuplicateSyntheticBadge =
    parentVerificationStatus === 'synthetic_fixture' &&
    prop.verificationStatus === 'synthetic_fixture';
  return (
    <div className="p-3 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] space-y-1.5 text-[12px]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] uppercase tracking-[0.05em] font-medium text-[#4B5563]">
          {title}
        </span>
        {!hideDuplicateSyntheticBadge && (
          <VerificationIndicator status={prop.verificationStatus} />
        )}
      </div>
      <div className="font-mono tabular-nums text-[15px] font-semibold text-[#111827]">
        {formatScientificNumber(prop.value, decimals)}{' '}
        <span className="text-[11.5px] font-normal text-[#6B7280]">
          {prop.unit}
        </span>
      </div>
      <div className="text-[11.5px] text-[#4B5563] space-y-0.5">
        <div>
          <span className="text-[#6B7280]">Source:</span> {prop.source || '—'}
        </div>
        <div>
          <span className="text-[#6B7280]">Conditions:</span>{' '}
          {prop.conditions || '—'}
        </div>
        {prop.notes && (
          <div>
            <span className="text-[#6B7280]">Notes:</span> {prop.notes}
          </div>
        )}
        {prop.literatureRef && (
          <div className="mt-1.5 pt-1.5 border-t border-[#E5E7EB] text-[11px] text-[#0F52BA]">
            <span className="font-medium">
              Study Ref: {prop.literatureRef.citationLabel}
            </span>{' '}
            · {prop.literatureRef.sourceLocation} ·{' '}
            {LITERATURE_VERIFICATION_LABELS[prop.literatureRef.verificationStatus]}
            {prop.literatureRef.doi && (
              <a
                href={`https://doi.org/${prop.literatureRef.doi}`}
                target="_blank"
                rel="noreferrer"
                className="ml-1.5 inline-flex items-center gap-0.5 font-mono underline"
              >
                DOI <ExternalLink className="w-2.5 h-2.5" />
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ReferenceListCard({
  references,
}: {
  references: ScientificReference[];
}) {
  if (references.length === 0) {
    return (
      <p className="text-[12px] text-[#6B7280]">
        No structured scientific references attached.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {references.map((r) => (
        <li
          key={r.id}
          className="p-2.5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] text-[12px] space-y-1"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="font-medium text-[#111827] leading-snug">
              {r.title || r.citation}
            </div>
            <VerificationIndicator status={r.verificationStatus} />
          </div>
          <div className="text-[11.5px] text-[#4B5563] flex flex-wrap gap-x-2 gap-y-0.5">
            {r.authorOrOrganization && <span>{r.authorOrOrganization}</span>}
            {r.year !== null && (
              <span className="font-mono tabular-nums">({r.year})</span>
            )}
            <span className="text-[#6B7280]">
              · {SOURCE_TYPE_LABELS[r.sourceType] ?? r.sourceType}
            </span>
            {r.relevantProperty && (
              <span className="font-mono text-[#0F52BA]">
                · Property: {r.relevantProperty}
              </span>
            )}
          </div>
          {r.measurementConditions && (
            <div className="text-[11px] text-[#6B7280]">
              Conditions: {r.measurementConditions}
            </div>
          )}
          {r.doiOrUrl && (
            <div className="font-mono text-[11px] text-[#0F52BA] break-all">
              {r.doiOrUrl}
            </div>
          )}
          {r.reviewerNotes && (
            <div className="text-[11px] text-[#6B7280]">
              Reviewer note: {r.reviewerNotes}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function StructuredReferenceEditor({
  draft,
  onChangeDraft,
  onAdd,
  references,
  onRemove,
}: {
  draft: ReferenceFormDraft;
  onChangeDraft: (patch: Partial<ReferenceFormDraft>) => void;
  onAdd: () => void;
  references: ScientificReference[];
  onRemove: (id: string) => void;
}) {
  return (
    <div className="pt-2 border-t border-[#E5E7EB] space-y-2.5">
      <div className="flex items-center justify-between">
        <FieldLabel>
          Structured Scientific References ({references.length})
        </FieldLabel>
        <span className="text-[11px] text-[#6B7280]">
          Multiple references &amp; differing literature values may coexist
        </span>
      </div>

      <div className="p-3 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="text"
            aria-label="Reference title or citation"
            placeholder="Title or document name *"
            value={draft.title}
            onChange={(e) => onChangeDraft({ title: e.target.value })}
            className={`${inputBaseClass} sm:col-span-6`}
          />
          <input
            type="text"
            aria-label="Author or organization"
            placeholder="Author / Organization"
            value={draft.authorOrOrganization}
            onChange={(e) =>
              onChangeDraft({ authorOrOrganization: e.target.value })
            }
            className={`${inputBaseClass} sm:col-span-4`}
          />
          <input
            type="number"
            aria-label="Publication year"
            placeholder="Year"
            value={draft.year}
            onChange={(e) => onChangeDraft({ year: e.target.value })}
            className={`${inputBaseClass} sm:col-span-2 font-mono`}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <select
            aria-label="Reference source type"
            value={draft.sourceType}
            onChange={(e) =>
              onChangeDraft({
                sourceType: e.target.value as ReferenceSourceType,
              })
            }
            className={`${inputBaseClass} sm:col-span-4`}
          >
            {REFERENCE_SOURCE_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            aria-label="Relevant material property"
            placeholder="Property (e.g., PZC, BET, MW)"
            value={draft.relevantProperty}
            onChange={(e) =>
              onChangeDraft({ relevantProperty: e.target.value })
            }
            className={`${inputBaseClass} sm:col-span-4`}
          />
          <input
            type="text"
            aria-label="DOI or URL"
            placeholder="DOI / URL (optional)"
            value={draft.doiOrUrl}
            onChange={(e) => onChangeDraft({ doiOrUrl: e.target.value })}
            className={`${inputBaseClass} sm:col-span-4 font-mono`}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="text"
            aria-label="Measurement conditions"
            placeholder="Measurement conditions (electrolyte, method, T)"
            value={draft.measurementConditions}
            onChange={(e) =>
              onChangeDraft({ measurementConditions: e.target.value })
            }
            className={`${inputBaseClass} sm:col-span-6`}
          />
          <select
            aria-label="Reference verification status"
            value={draft.verificationStatus}
            onChange={(e) =>
              onChangeDraft({
                verificationStatus: e.target.value as VerificationStatus,
              })
            }
            className={`${inputBaseClass} sm:col-span-4`}
          >
            {VERIFICATION_OPTIONS.map((v) => (
              <option key={v} value={v}>
                {VERIFICATION_LABELS[v]}
              </option>
            ))}
          </select>
          <Button
            variant="secondary"
            onClick={onAdd}
            disabled={!draft.title.trim()}
            className="sm:col-span-2"
          >
            Add Ref
          </Button>
        </div>
        <input
          type="text"
          aria-label="Reviewer notes"
          placeholder="Reviewer notes (optional)"
          value={draft.reviewerNotes}
          onChange={(e) => onChangeDraft({ reviewerNotes: e.target.value })}
          className={inputBaseClass}
        />
      </div>

      {references.length > 0 && (
        <ul className="text-[12px] space-y-1.5 text-[#4B5563]">
          {references.map((r) => (
            <li
              key={r.id}
              className="flex items-start justify-between gap-2 p-2 bg-white border border-[#E5E7EB] rounded-[4px]"
            >
              <div className="min-w-0">
                <div className="font-medium text-[#111827]">
                  {r.title || r.citation}
                </div>
                <div className="text-[11px] text-[#6B7280]">
                  {[
                    r.authorOrOrganization,
                    r.year !== null ? String(r.year) : '',
                    r.relevantProperty ? `Property: ${r.relevantProperty}` : '',
                    r.doiOrUrl,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onRemove(r.id)}
                className="text-[#991B1B] text-[11px] shrink-0 cursor-pointer"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function DatabasesWorkspace({
  precursors,
  supports,
  literatureDatabase,
  requestedTab,
  navigationNonce,
  highlightRecordId,
  onAddPrecursor,
  onUpdatePrecursor,
  onDeletePrecursor,
  onAddSupport,
  onUpdateSupport,
  onDeleteSupport,
  onAddLiteraturePublication,
  onUpdateLiteraturePublication,
  onDeleteLiteraturePublication,
  onAddLiteratureObservation,
  onUpdateLiteratureObservation,
  onImportLiteratureRecords,
  onAdoptLiteratureReferenceForSupport,
}: {
  precursors: Precursor[];
  supports: Support[];
  literatureDatabase?: LiteratureDatabaseState;
  requestedTab?: DbTab | null;
  navigationNonce?: number;
  highlightRecordId?: string | null;
  onAddPrecursor: (
    p: Omit<Precursor, 'id' | 'createdAt' | 'updatedAt'>
  ) => Precursor;
  onUpdatePrecursor: (id: string, patch: Partial<Precursor>) => void;
  onDeletePrecursor: (id: string) => void;
  onAddSupport: (s: Omit<Support, 'id' | 'createdAt' | 'updatedAt'>) => Support;
  onUpdateSupport: (id: string, patch: Partial<Support>) => void;
  onDeleteSupport: (id: string) => void;
  onAddLiteraturePublication?: (
    pub: Omit<LiteraturePublication, 'id' | 'isCuratedSeed' | 'revisionHistory'>
  ) => LiteraturePublication;
  onUpdateLiteraturePublication?: (
    publicationId: string,
    patch: Partial<
      Pick<
        LiteraturePublication,
        'verificationStatus' | 'fullTextAccess' | 'accessLimitations'
      >
    >,
    reason?: string
  ) => void;
  onDeleteLiteraturePublication?: (publicationId: string) => void;
  onAddLiteratureObservation?: (
    obs: Omit<LiteratureObservation, 'id' | 'isCuratedSeed' | 'revisionHistory'>
  ) => LiteratureObservation;
  onUpdateLiteratureObservation?: (
    observationId: string,
    patch: Partial<
      Pick<
        LiteratureObservation,
        | 'reportedValue'
        | 'reportedValueRange'
        | 'originalUnit'
        | 'reportedUncertainty'
        | 'measurementMethod'
        | 'measurementContext'
        | 'sourceLocation'
        | 'extractionMethod'
        | 'isApproximate'
        | 'verificationStatus'
        | 'researcherNotes'
      >
    >,
    reason?: string
  ) => void;
  onImportLiteratureRecords?: (result: LiteratureImportValidationResult) => void;
  onAdoptLiteratureReferenceForSupport?: (params: {
    supportId: string;
    field: 'betSurfaceArea' | 'pzc';
    observationId: string;
  }) => void;
}) {
  const litDb = useMemo(
    () => literatureDatabase ?? createInitialCuratedLiteratureDatabase(),
    [literatureDatabase]
  );

  const [tab, setTab] = useState<DbTab>(requestedTab ?? 'supports');
  const [focusedLitPubId, setFocusedLitPubId] = useState<string | null>(
    requestedTab === 'literature' ? (highlightRecordId ?? null) : null
  );
  const [search, setSearch] = useState('');
  const [verificationFilter, setVerificationFilter] = useState<
    VerificationStatus | 'All'
  >('All');
  const [supportFamilyFilter, setSupportFamilyFilter] = useState<
    SupportMaterialFamily | 'all'
  >('all');
  const [crystalPhaseFilter, setCrystalPhaseFilter] = useState<string>('all');
  const [commercialGradeFilter, setCommercialGradeFilter] = useState<
    'all' | 'commercial_grade' | 'study_specific' | 'reference_only'
  >('all');
  const [metalFamilyFilter, setMetalFamilyFilter] = useState<
    PrecursorMetalFamily | 'all'
  >('all');
  const [metalIdentityFilter, setMetalIdentityFilter] = useState<string>('all');
  const [chargeFilter, setChargeFilter] = useState<PrecursorChargeClass | 'all'>('all');
  const [sortAsc, setSortAsc] = useState(true);
  const [modalError, setModalError] = useState<string | null>(null);

  const [selectedPrecursorId, setSelectedPrecursorId] = useState<string | null>(
    precursors[0]?.id ?? null
  );
  const [selectedSupportId, setSelectedSupportId] = useState<string | null>(
    supports[0]?.id ?? null
  );

  const navSyncKey = `${requestedTab ?? ''}|${highlightRecordId ?? ''}|${navigationNonce ?? ''}`;
  const [prevNavSyncKey, setPrevNavSyncKey] = useState(navSyncKey);
  if (navSyncKey !== prevNavSyncKey) {
    setPrevNavSyncKey(navSyncKey);
    if (requestedTab) {
      setTab(requestedTab);
      if (requestedTab === 'literature' && highlightRecordId) {
        setFocusedLitPubId(highlightRecordId);
      } else if (requestedTab === 'supports' && highlightRecordId) {
        setSelectedSupportId(highlightRecordId);
      } else if (requestedTab === 'precursors' && highlightRecordId) {
        setSelectedPrecursorId(highlightRecordId);
      }
    }
  }

  // Modal state for Precursor editor
  const [precModalOpen, setPrecModalOpen] = useState(false);
  const [editingPrecId, setEditingPrecId] = useState<string | null>(null);
  const [precDraft, setPrecDraft] = useState<
    Omit<Precursor, 'id' | 'createdAt' | 'updatedAt'>
  >({
    name: '',
    formula: '',
    metalIdentity: '',
    metalFamily: 'Platinum Group Metals',
    chargeClassification: 'Cationic',
    casNumber: '',
    hydrationState: '',
    ionicCharacterNote: '',
    molarMass: emptyRefProp('g/mol'),
    metalWeightFraction: emptyRefProp('wt%'),
    purity: emptyRefProp('%'),
    solubilityNotes: '',
    verificationStatus: 'unverified',
    provenance: 'user_entered',
    references: [],
    notes: '',
  });

  // Modal state for Support editor
  const [suppModalOpen, setSuppModalOpen] = useState(false);
  const [editingSuppId, setEditingSuppId] = useState<string | null>(null);
  const [suppDraft, setSuppDraft] = useState<
    Omit<Support, 'id' | 'createdAt' | 'updatedAt'>
  >({
    name: '',
    composition: '',
    materialFamily: 'Silica-Based',
    crystalPhase: '',
    manufacturer: '',
    commercialGrade: '',
    materialHistory: '',
    supplierOrGrade: '',
    betSurfaceArea: emptyRefProp('m²/g'),
    pzc: emptyRefProp('pH'),
    poreVolume: emptyRefProp('cm³/g'),
    particleSizeRange: '',
    measurementConditions: '',
    surfaceCharacterizationNotes: '',
    verificationStatus: 'unverified',
    provenance: 'user_entered',
    references: [],
    notes: '',
  });

  const [refDraft, setRefDraft] = useState<ReferenceFormDraft>(
    emptyReferenceDraft()
  );
  const [deleteConfirm, setDeleteConfirm] = useState<{
    kind: 'precursor' | 'support';
    id: string;
    name: string;
  } | null>(null);

  const distinctMetalIdentities = useMemo(() => {
    const set = new Set<string>();
    for (const p of precursors) {
      if (p.metalIdentity && p.metalIdentity.trim()) {
        set.add(p.metalIdentity.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [precursors]);

  const distinctCrystalPhaseOptions = [
    { value: 'all', label: 'All Crystal Phases' },
    { value: 'Amorphous', label: 'Amorphous / Non-Crystalline' },
    { value: 'Mesoporous', label: 'Ordered Mesoporous (SBA-15 / MCM-41 / KIT-6)' },
    { value: 'Gamma', label: 'Gamma Phase (γ-Al2O3)' },
    { value: 'Alpha', label: 'Alpha / Corundum (α-Al2O3 / α-Fe2O3)' },
    { value: 'Delta', label: 'Delta Phase (δ-Al2O3)' },
    { value: 'Theta', label: 'Theta Phase (θ-Al2O3)' },
    { value: 'Boehmite', label: 'Boehmite (γ-AlOOH)' },
    { value: 'Anatase', label: 'Anatase (TiO2)' },
    { value: 'Rutile', label: 'Rutile / Cassiterite (TiO2 / SnO2)' },
    { value: 'Monoclinic', label: 'Monoclinic (m-ZrO2)' },
    { value: 'Tetragonal', label: 'Tetragonal (t-ZrO2)' },
    { value: 'Fluorite', label: 'Cubic Fluorite (CeO2)' },
    { value: 'Periclase', label: 'Cubic Periclase (MgO)' },
    { value: 'Wurtzite', label: 'Hexagonal Wurtzite (ZnO)' },
    { value: 'Spinel', label: 'Spinel / Inverse Spinel (MgAl2O4 / Fe3O4)' },
    { value: 'Faujasite', label: 'Zeolite FAU / *BEA / MFI' },
    { value: 'Graphit', label: 'Graphitic / Turbostratic Carbon' },
    { value: 'Layered', label: 'Layered Cathode Oxide (LCO / NMC / NCA)' },
    { value: 'Olivine', label: 'Olivine (LFP)' },
  ];

  const filteredPrecursors = useMemo(() => {
    const filtered = filterPrecursorsCatalog(precursors, {
      searchQuery: search,
      metalFamily: metalFamilyFilter,
      metalIdentity: metalIdentityFilter,
      chargeClassification: chargeFilter,
      verificationStatus:
        verificationFilter === 'All' ? 'all' : verificationFilter,
    });
    return [...filtered].sort((a, b) =>
      sortAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)
    );
  }, [
    precursors,
    search,
    metalFamilyFilter,
    metalIdentityFilter,
    chargeFilter,
    verificationFilter,
    sortAsc,
  ]);

  const filteredSupports = useMemo(() => {
    const filtered = filterSupportsCatalog(supports, {
      searchQuery: search,
      materialFamily: supportFamilyFilter,
      crystalPhase: crystalPhaseFilter,
      commercialGradeFilter,
      verificationStatus:
        verificationFilter === 'All' ? 'all' : verificationFilter,
    });
    return [...filtered].sort((a, b) =>
      sortAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)
    );
  }, [
    supports,
    search,
    supportFamilyFilter,
    crystalPhaseFilter,
    commercialGradeFilter,
    verificationFilter,
    sortAsc,
  ]);

  const activePrecursor =
    precursors.find((p) => p.id === selectedPrecursorId) ??
    filteredPrecursors[0] ??
    null;
  const activeSupport =
    supports.find((s) => s.id === selectedSupportId) ??
    filteredSupports[0] ??
    null;

  const openAddPrecursor = () => {
    setEditingPrecId(null);
    setModalError(null);
    setPrecDraft({
      name: '',
      formula: '',
      metalIdentity: '',
      metalFamily: 'Platinum Group Metals',
      chargeClassification: 'Cationic',
      casNumber: '',
      hydrationState: '',
      ionicCharacterNote: '',
      molarMass: emptyRefProp('g/mol'),
      metalWeightFraction: emptyRefProp('wt%'),
      purity: emptyRefProp('%'),
      solubilityNotes: '',
      verificationStatus: 'unverified',
      provenance: 'user_entered',
      references: [],
      notes: '',
    });
    setRefDraft(emptyReferenceDraft());
    setPrecModalOpen(true);
  };

  const openEditPrecursor = (p: Precursor) => {
    setEditingPrecId(p.id);
    setModalError(null);
    setPrecDraft({
      name: p.name,
      formula: p.formula,
      metalIdentity: p.metalIdentity,
      metalFamily: p.metalFamily ?? 'Platinum Group Metals',
      chargeClassification: p.chargeClassification,
      casNumber: p.casNumber,
      hydrationState: p.hydrationState ?? '',
      ionicCharacterNote: p.ionicCharacterNote ?? '',
      alternativeNames: p.alternativeNames,
      molarMass: { ...p.molarMass },
      metalWeightFraction: { ...p.metalWeightFraction },
      purity: { ...p.purity },
      solubilityNotes: p.solubilityNotes,
      verificationStatus: p.verificationStatus,
      provenance: p.provenance,
      references: [...p.references],
      linkedLiteratureIds: p.linkedLiteratureIds,
      notes: p.notes,
    });
    setRefDraft(emptyReferenceDraft());
    setPrecModalOpen(true);
  };

  const savePrecursor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!precDraft.name.trim() || !precDraft.formula.trim()) return;
    const duplicate = findDuplicatePrecursorCandidate(
      precursors,
      {
        id: editingPrecId ?? '',
        name: precDraft.name,
        formula: precDraft.formula,
        casNumber: precDraft.casNumber,
        hydrationState: precDraft.hydrationState,
        chargeClassification: precDraft.chargeClassification,
        metalIdentity: precDraft.metalIdentity,
      },
      editingPrecId ?? undefined
    );
    if (duplicate) {
      setModalError(
        `A precursor with identical identity already exists: "${duplicate.name}" (${duplicate.formula}). Edit the existing record or distinguish its hydration state / formula.`
      );
      return;
    }
    setModalError(null);
    if (editingPrecId) {
      onUpdatePrecursor(editingPrecId, precDraft);
      setSelectedPrecursorId(editingPrecId);
    } else {
      const created = onAddPrecursor(precDraft);
      setSelectedPrecursorId(created.id);
    }
    setPrecModalOpen(false);
  };

  const openAddSupport = () => {
    setEditingSuppId(null);
    setModalError(null);
    setSuppDraft({
      name: '',
      composition: '',
      materialFamily: 'Silica-Based',
      crystalPhase: '',
      manufacturer: '',
      commercialGrade: '',
      materialHistory: '',
      supplierOrGrade: '',
      betSurfaceArea: emptyRefProp('m²/g'),
      pzc: emptyRefProp('pH'),
      poreVolume: emptyRefProp('cm³/g'),
      particleSizeRange: '',
      measurementConditions: '',
      surfaceCharacterizationNotes: '',
      verificationStatus: 'unverified',
      provenance: 'user_entered',
      references: [],
      notes: '',
    });
    setRefDraft(emptyReferenceDraft());
    setSuppModalOpen(true);
  };

  const openEditSupport = (s: Support) => {
    setEditingSuppId(s.id);
    setModalError(null);
    setSuppDraft({
      name: s.name,
      composition: s.composition,
      materialFamily: s.materialFamily ?? 'Silica-Based',
      crystalPhase: s.crystalPhase ?? '',
      manufacturer: s.manufacturer ?? '',
      commercialGrade: s.commercialGrade ?? '',
      materialHistory: s.materialHistory ?? '',
      alternativeNames: s.alternativeNames,
      supplierOrGrade: s.supplierOrGrade,
      betSurfaceArea: { ...s.betSurfaceArea },
      pzc: { ...s.pzc },
      poreVolume: { ...s.poreVolume },
      poreDiameter: s.poreDiameter ? { ...s.poreDiameter } : undefined,
      particleSizeRange: s.particleSizeRange,
      measurementConditions: s.measurementConditions,
      surfaceCharacterizationNotes: s.surfaceCharacterizationNotes ?? '',
      verificationStatus: s.verificationStatus,
      provenance: s.provenance,
      references: [...s.references],
      linkedLiteratureIds: s.linkedLiteratureIds,
      notes: s.notes,
    });
    setRefDraft(emptyReferenceDraft());
    setSuppModalOpen(true);
  };

  const saveSupport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!suppDraft.name.trim() || !suppDraft.composition.trim()) return;
    const duplicate = findDuplicateSupportCandidate(
      supports,
      {
        id: editingSuppId ?? '',
        name: suppDraft.name,
        composition: suppDraft.composition,
        crystalPhase: suppDraft.crystalPhase,
        manufacturer: suppDraft.manufacturer,
        commercialGrade: suppDraft.commercialGrade,
        supplierOrGrade: suppDraft.supplierOrGrade,
      },
      editingSuppId ?? undefined
    );
    if (duplicate) {
      setModalError(
        `A support with identical identity already exists: "${duplicate.name}" (${duplicate.supplierOrGrade || duplicate.composition}). Edit the existing record or specify a distinct commercial grade, lot, or crystal phase.`
      );
      return;
    }
    setModalError(null);
    if (editingSuppId) {
      onUpdateSupport(editingSuppId, suppDraft);
      setSelectedSupportId(editingSuppId);
    } else {
      const created = onAddSupport(suppDraft);
      setSelectedSupportId(created.id);
    }
    setSuppModalOpen(false);
  };

  const addRefToCurrentDraft = (kind: 'precursor' | 'support') => {
    const title = refDraft.title.trim();
    if (!title) return;
    const parsedYear =
      refDraft.year.trim() && Number.isFinite(Number(refDraft.year))
        ? Math.trunc(Number(refDraft.year))
        : null;
    const citationParts = [
      refDraft.authorOrOrganization.trim(),
      parsedYear !== null ? `(${parsedYear})` : '',
      title,
    ].filter(Boolean);

    const ref: ScientificReference = {
      id: generateUuid('ref'),
      title,
      authorOrOrganization: refDraft.authorOrOrganization.trim(),
      citation: citationParts.join(' '),
      doiOrUrl: refDraft.doiOrUrl.trim(),
      year: parsedYear,
      sourceType: refDraft.sourceType,
      relevantProperty: refDraft.relevantProperty.trim(),
      measurementConditions: refDraft.measurementConditions.trim(),
      dateAccessed: new Date().toISOString().slice(0, 10),
      verificationStatus: refDraft.verificationStatus,
      reviewerNotes: refDraft.reviewerNotes.trim(),
      notes: refDraft.reviewerNotes.trim(),
    };

    if (kind === 'precursor') {
      setPrecDraft((prev) => ({
        ...prev,
        references: [...prev.references, ref],
      }));
    } else {
      setSuppDraft((prev) => ({
        ...prev,
        references: [...prev.references, ref],
      }));
    }
    setRefDraft(emptyReferenceDraft());
  };

  const activeSupportLiteratureObs = useMemo(() => {
    if (!activeSupport) return [];
    const comp = activeSupport.composition.toLowerCase();
    const name = activeSupport.name.toLowerCase();
    const linkedIds = new Set(activeSupport.linkedLiteratureIds ?? []);
    const pubMap = new Map(litDb.publications.map((p) => [p.id, p]));
    return litDb.observations
      .filter((obs) => {
        if (
          obs.scientificQuantity !== 'pzc' &&
          obs.scientificQuantity !== 'bet_surface_area' &&
          obs.scientificQuantity !== 'max_metal_uptake'
        ) {
          return false;
        }
        if (linkedIds.has(obs.publicationId)) return true;
        const ml = obs.materialLabel.toLowerCase();
        return (
          (comp.includes('sio2') && (ml.includes('silica') || ml.includes('sio2'))) ||
          (name.includes('silica') && (ml.includes('silica') || ml.includes('sio2'))) ||
          (comp.includes('al2o3') && (ml.includes('alumina') || ml.includes('al2o3'))) ||
          (name.includes('alumina') && (ml.includes('alumina') || ml.includes('al2o3'))) ||
          ((comp.includes('c') || name.includes('carbon')) && ml.includes('carbon'))
        );
      })
      .map((obs) => ({
        obs,
        pub: pubMap.get(obs.publicationId) ?? null,
      }))
      .filter((x): x is { obs: LiteratureObservation; pub: LiteraturePublication } =>
        Boolean(x.pub)
      );
  }, [activeSupport, litDb]);

  return (
    <div className="space-y-3">
      <WorkspaceHeader
        title="Materials"
        description="Oxide/carbon supports, metal precursors, and peer-reviewed SEA literature with source-level traceability."
        actions={
          <>
            <div
              role="tablist"
              aria-label="Material database category"
              onKeyDown={(e) => handleTabListKeyDown(e, DB_TABS, tab, setTab)}
              className="inline-flex items-center p-0.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-[6px]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'supports'}
                tabIndex={tab === 'supports' ? 0 : -1}
                onClick={() => setTab('supports')}
                className={`px-2.5 py-1 text-[12px] font-medium rounded-[4px] transition-colors cursor-pointer ${
                  tab === 'supports'
                    ? 'bg-white text-[#0F52BA] border border-[#E5E7EB]'
                    : 'text-[#4B5563] hover:text-[#111827] border border-transparent'
                }`}
              >
                Supports ({supports.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'precursors'}
                tabIndex={tab === 'precursors' ? 0 : -1}
                onClick={() => setTab('precursors')}
                className={`px-2.5 py-1 text-[12px] font-medium rounded-[4px] transition-colors cursor-pointer ${
                  tab === 'precursors'
                    ? 'bg-white text-[#0F52BA] border border-[#E5E7EB]'
                    : 'text-[#4B5563] hover:text-[#111827] border border-transparent'
                }`}
              >
                Precursors ({precursors.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'literature'}
                tabIndex={tab === 'literature' ? 0 : -1}
                onClick={() => setTab('literature')}
                className={`px-2.5 py-1 text-[12px] font-medium rounded-[4px] transition-colors cursor-pointer ${
                  tab === 'literature'
                    ? 'bg-white text-[#0F52BA] border border-[#E5E7EB]'
                    : 'text-[#4B5563] hover:text-[#111827] border border-transparent'
                }`}
              >
                Literature ({litDb.publications.length})
              </button>
            </div>
            {tab !== 'literature' && (
              <Button
                variant="primary"
                size="sm"
                onClick={tab === 'precursors' ? openAddPrecursor : openAddSupport}
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                {tab === 'precursors' ? 'Add Precursor' : 'Add Support'}
              </Button>
            )}
          </>
        }
      />

      {tab === 'literature' ? (
        <LiteratureDatabaseTab
          database={litDb}
          supports={supports}
          highlightPublicationId={focusedLitPubId}
          navigationNonce={navigationNonce}
          onAddPublication={(pub) =>
            onAddLiteraturePublication
              ? onAddLiteraturePublication(pub)
              : ({
                  ...pub,
                  id: generateUuid('LIT-USR'),
                  isCuratedSeed: false,
                  revisionHistory: [],
                } as LiteraturePublication)
          }
          onUpdatePublication={(id, patch, reason) =>
            onUpdateLiteraturePublication?.(id, patch, reason)
          }
          onDeletePublication={(id) => onDeleteLiteraturePublication?.(id)}
          onAddObservation={(obs) =>
            onAddLiteratureObservation
              ? onAddLiteratureObservation(obs)
              : ({
                  ...obs,
                  id: generateUuid('LOBS-USR'),
                  isCuratedSeed: false,
                  revisionHistory: [],
                } as LiteratureObservation)
          }
          onUpdateObservation={(id, patch, reason) =>
            onUpdateLiteratureObservation?.(id, patch, reason)
          }
          onImportRecords={(res) => onImportLiteratureRecords?.(res)}
          onAdoptReferenceForSupport={(params) =>
            onAdoptLiteratureReferenceForSupport?.(params)
          }
        />
      ) : (
      /* Master-Detail Split with inline search bar inside table panel */
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* Table List (7 cols) */}
        <Panel className="lg:col-span-7 overflow-hidden">
          <div className="px-3 py-2 border-b border-[#E5E7EB] bg-[#F8F9FA] space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <div className="sm:col-span-6 relative">
                <Search
                  className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  type="search"
                  aria-label={`Search ${tab}`}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    tab === 'precursors'
                      ? 'Filter precursor, formula, metal, CAS, species...'
                      : 'Filter support, composition, phase, grade, manufacturer...'
                  }
                  className={`${inputBaseClass} h-8 pl-8 text-[12.5px] bg-white`}
                />
              </div>
              <div className="sm:col-span-3">
                <select
                  aria-label="Filter by verification status"
                  value={verificationFilter}
                  onChange={(e) =>
                    setVerificationFilter(
                      e.target.value as VerificationStatus | 'All'
                    )
                  }
                  className={`${inputBaseClass} h-8 text-[12px] bg-white`}
                >
                  <option value="All">All Verification Statuses</option>
                  {VERIFICATION_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {VERIFICATION_LABELS[v]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <select
                  aria-label="Sort materials"
                  value={sortAsc ? 'asc' : 'desc'}
                  onChange={(e) => setSortAsc(e.target.value === 'asc')}
                  className={`${inputBaseClass} h-8 text-[12px] bg-white`}
                >
                  <option value="asc">Name (A–Z)</option>
                  <option value="desc">Name (Z–A)</option>
                </select>
              </div>
            </div>

            {tab === 'supports' ? (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <div className="sm:col-span-4">
                  <select
                    aria-label="Filter by support material family"
                    value={supportFamilyFilter}
                    onChange={(e) =>
                      setSupportFamilyFilter(
                        e.target.value as SupportMaterialFamily | 'all'
                      )
                    }
                    className={`${inputBaseClass} h-7 text-[11.5px] bg-white`}
                  >
                    <option value="all">All Material Families ({supports.length})</option>
                    {SUPPORT_MATERIAL_FAMILIES.map((fam) => (
                      <option key={fam} value={fam}>
                        {fam}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-4">
                  <select
                    aria-label="Filter by crystal phase"
                    value={crystalPhaseFilter}
                    onChange={(e) => setCrystalPhaseFilter(e.target.value)}
                    className={`${inputBaseClass} h-7 text-[11.5px] bg-white`}
                  >
                    {distinctCrystalPhaseOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-4">
                  <select
                    aria-label="Filter by commercial grade or source category"
                    value={commercialGradeFilter}
                    onChange={(e) =>
                      setCommercialGradeFilter(
                        e.target.value as
                          | 'all'
                          | 'commercial_grade'
                          | 'study_specific'
                          | 'reference_only'
                      )
                    }
                    className={`${inputBaseClass} h-7 text-[11.5px] bg-white`}
                  >
                    <option value="all">All Commercial Grades &amp; Lots</option>
                    <option value="commercial_grade">Commercial / Named Grades</option>
                    <option value="study_specific">Study-Specific Literature Lots</option>
                    <option value="reference_only">Phase / Specimen Reference Entries</option>
                  </select>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <div className="sm:col-span-5">
                  <select
                    aria-label="Filter by precursor metal family"
                    value={metalFamilyFilter}
                    onChange={(e) =>
                      setMetalFamilyFilter(
                        e.target.value as PrecursorMetalFamily | 'all'
                      )
                    }
                    className={`${inputBaseClass} h-7 text-[11.5px] bg-white`}
                  >
                    <option value="all">All Metal Families ({precursors.length})</option>
                    {PRECURSOR_METAL_FAMILIES.map((fam) => (
                      <option key={fam} value={fam}>
                        {fam}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <select
                    aria-label="Filter by metal identity"
                    value={metalIdentityFilter}
                    onChange={(e) => setMetalIdentityFilter(e.target.value)}
                    className={`${inputBaseClass} h-7 text-[11.5px] bg-white font-mono`}
                  >
                    <option value="all">All Metals ({distinctMetalIdentities.length})</option>
                    {distinctMetalIdentities.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-4">
                  <select
                    aria-label="Filter by ionic charge classification"
                    value={chargeFilter}
                    onChange={(e) =>
                      setChargeFilter(
                        e.target.value as PrecursorChargeClass | 'all'
                      )
                    }
                    className={`${inputBaseClass} h-7 text-[11.5px] bg-white`}
                  >
                    <option value="all">All Ionic Charge Classes</option>
                    {CHARGE_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] text-[#6B7280] pt-0.5">
              <span>
                Showing{' '}
                <strong className="font-mono text-[#111827]">
                  {tab === 'supports'
                    ? filteredSupports.length
                    : filteredPrecursors.length}
                </strong>{' '}
                of{' '}
                <strong className="font-mono text-[#111827]">
                  {tab === 'supports' ? supports.length : precursors.length}
                </strong>{' '}
                {tab}
              </span>
              {(search.trim() !== '' ||
                verificationFilter !== 'All' ||
                supportFamilyFilter !== 'all' ||
                crystalPhaseFilter !== 'all' ||
                commercialGradeFilter !== 'all' ||
                metalFamilyFilter !== 'all' ||
                metalIdentityFilter !== 'all' ||
                chargeFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setVerificationFilter('All');
                    setSupportFamilyFilter('all');
                    setCrystalPhaseFilter('all');
                    setCommercialGradeFilter('all');
                    setMetalFamilyFilter('all');
                    setMetalIdentityFilter('all');
                    setChargeFilter('all');
                  }}
                  className="text-[#0F52BA] hover:underline cursor-pointer"
                >
                  Reset filters
                </button>
              )}
            </div>
          </div>
          {tab === 'precursors' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[540px]">
                <thead>
                  <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] text-[11px] font-semibold tracking-[0.01em] text-[#4B5563]">
                    <th scope="col" className="py-2.5 px-3 font-semibold">
                      Precursor &amp; Formula
                    </th>
                    <th scope="col" className="py-2.5 px-2.5 font-semibold">
                      Metal / Charge
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 px-2.5 font-semibold text-right"
                    >
                      MW (g/mol)
                    </th>
                    <th scope="col" className="py-2.5 px-2.5 font-semibold">
                      Status
                    </th>
                    <th
                      scope="col"
                      className="sticky right-0 z-10 bg-[#F3F4F6] border-l border-[#E5E7EB] shadow-[-2px_0_4px_-2px_rgba(0,0,0,0.06)] py-2 px-2 font-semibold text-right"
                    >
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-[12.5px]">
                  {filteredPrecursors.map((p) => {
                    const selected = activePrecursor?.id === p.id;
                    return (
                      <tr
                        key={p.id}
                        className={`group ${
                          selected
                            ? 'bg-[#F5F9FF]'
                            : 'bg-white hover:bg-[#F8F9FA]'
                        }`}
                      >
                        <td className="py-2 px-2.5">
                          <button
                            type="button"
                            onClick={() => setSelectedPrecursorId(p.id)}
                            className="text-left cursor-pointer"
                          >
                            <div className="font-medium text-[#111827] hover:text-[#0F52BA]">
                              {p.name}
                            </div>
                            <div className="font-mono text-[11.5px] text-[#6B7280]">
                              {p.formula}
                              {p.hydrationState ? ` · ${p.hydrationState}` : ''}
                            </div>
                          </button>
                        </td>
                        <td className="py-2 px-2 text-[#4B5563] whitespace-nowrap">
                          <div>
                            <span className="font-mono font-medium text-[#111827]">
                              {p.metalIdentity || '—'}
                            </span>{' '}
                            · {p.chargeClassification}
                          </div>
                          {p.metalFamily && (
                            <div className="text-[10.5px] text-[#6B7280]">
                              {p.metalFamily}
                            </div>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-[#111827]">
                          {formatScientificNumber(p.molarMass.value, 2)}
                        </td>
                        <td className="py-2 px-2">
                          <VerificationIndicator status={p.verificationStatus} />
                        </td>
                        <td
                          className={`sticky right-0 z-10 border-l border-[#E5E7EB] shadow-[-2px_0_4px_-2px_rgba(0,0,0,0.06)] py-2 px-2 text-right whitespace-nowrap ${
                            selected
                              ? 'bg-[#F5F9FF]'
                              : 'bg-white group-hover:bg-[#F8F9FA]'
                          }`}
                        >
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditPrecursor(p)}
                              ariaLabel={`Edit ${p.name}`}
                            >
                              <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setDeleteConfirm({
                                  kind: 'precursor',
                                  id: p.id,
                                  name: p.name,
                                })
                              }
                              ariaLabel={`Delete ${p.name}`}
                              className="hover:text-[#991B1B] hover:bg-[#FEF2F2]"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredPrecursors.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 text-center text-[12.5px] text-[#6B7280]"
                      >
                        No precursors match the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[540px]">
                <thead>
                  <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] text-[11px] font-semibold tracking-[0.01em] text-[#4B5563]">
                    <th scope="col" className="py-2.5 px-3 font-semibold">
                      Support &amp; Composition
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 px-2.5 font-semibold text-right"
                    >
                      BET (m²/g)
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 px-2.5 font-semibold text-right"
                    >
                      PZC (pH)
                    </th>
                    <th scope="col" className="py-2.5 px-2.5 font-semibold">
                      Status
                    </th>
                    <th
                      scope="col"
                      className="sticky right-0 z-10 bg-[#F3F4F6] border-l border-[#E5E7EB] shadow-[-2px_0_4px_-2px_rgba(0,0,0,0.06)] py-2 px-2 font-semibold text-right"
                    >
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-[12.5px]">
                  {filteredSupports.map((s) => {
                    const selected = activeSupport?.id === s.id;
                    return (
                      <tr
                        key={s.id}
                        className={`group ${
                          selected
                            ? 'bg-[#F5F9FF]'
                            : 'bg-white hover:bg-[#F8F9FA]'
                        }`}
                      >
                        <td className="py-2 px-2.5">
                          <button
                            type="button"
                            onClick={() => setSelectedSupportId(s.id)}
                            className="text-left cursor-pointer"
                          >
                            <div className="font-medium text-[#111827] hover:text-[#0F52BA]">
                              {s.name}
                            </div>
                            <div className="font-mono text-[11.5px] text-[#6B7280]">
                              {s.composition} · {s.supplierOrGrade || 'Unspecified grade'}
                            </div>
                            {(s.materialFamily || s.crystalPhase) && (
                              <div className="text-[11px] text-[#4B5563]">
                                {[s.materialFamily, s.crystalPhase]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            )}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-[#111827]">
                          {formatScientificNumber(s.betSurfaceArea.value, 1)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-[#0F52BA] font-medium">
                          {formatScientificNumber(s.pzc.value, 2)}
                        </td>
                        <td className="py-2 px-2">
                          <VerificationIndicator status={s.verificationStatus} />
                        </td>
                        <td
                          className={`sticky right-0 z-10 border-l border-[#E5E7EB] shadow-[-2px_0_4px_-2px_rgba(0,0,0,0.06)] py-2 px-2 text-right whitespace-nowrap ${
                            selected
                              ? 'bg-[#F5F9FF]'
                              : 'bg-white group-hover:bg-[#F8F9FA]'
                          }`}
                        >
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditSupport(s)}
                              ariaLabel={`Edit ${s.name}`}
                            >
                              <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setDeleteConfirm({
                                  kind: 'support',
                                  id: s.id,
                                  name: s.name,
                                })
                              }
                              ariaLabel={`Delete ${s.name}`}
                              className="hover:text-[#991B1B] hover:bg-[#FEF2F2]"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredSupports.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 text-center text-[12.5px] text-[#6B7280]"
                      >
                        No supports match the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        {/* Material Detail Inspector (5 cols) */}
        <Panel className="lg:col-span-5">
          {tab === 'precursors' && activePrecursor ? (
            <>
              <PanelHeader
                title={activePrecursor.name}
                subtitle={`${activePrecursor.formula} · CAS ${activePrecursor.casNumber || '—'}`}
                actions={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openEditPrecursor(activePrecursor)}
                  >
                    <Pencil className="w-3 h-3" strokeWidth={1.75} />
                    Edit
                  </Button>
                }
              />
              <div className="p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <VerificationIndicator
                    status={activePrecursor.verificationStatus}
                  />
                  {!(
                    activePrecursor.verificationStatus === 'synthetic_fixture' &&
                    activePrecursor.provenance === 'synthetic_demo'
                  ) && (
                    <ProvenanceIndicator provenance={activePrecursor.provenance} />
                  )}
                  <span className="text-[12px] text-[#4B5563]">
                    {activePrecursor.metalIdentity} ·{' '}
                    {activePrecursor.chargeClassification}
                    {activePrecursor.metalFamily
                      ? ` · ${activePrecursor.metalFamily}`
                      : ''}
                  </span>
                </div>

                {(activePrecursor.hydrationState ||
                  activePrecursor.ionicCharacterNote ||
                  (activePrecursor.alternativeNames &&
                    activePrecursor.alternativeNames.length > 0)) && (
                  <div className="p-2.5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] text-[11.5px] text-[#4B5563] space-y-1">
                    {activePrecursor.hydrationState && (
                      <div>
                        <span className="text-[#6B7280]">Hydration State:</span>{' '}
                        <span className="font-mono text-[#111827]">
                          {activePrecursor.hydrationState}
                        </span>
                      </div>
                    )}
                    {activePrecursor.ionicCharacterNote && (
                      <div>
                        <span className="text-[#6B7280]">Ionic Character:</span>{' '}
                        {activePrecursor.ionicCharacterNote}
                      </div>
                    )}
                    {activePrecursor.alternativeNames &&
                      activePrecursor.alternativeNames.length > 0 && (
                        <div>
                          <span className="text-[#6B7280]">Synonyms:</span>{' '}
                          {activePrecursor.alternativeNames.join(', ')}
                        </div>
                      )}
                  </div>
                )}

                <ReferencePropertyBlock
                  title="Molar Mass"
                  prop={activePrecursor.molarMass}
                  parentVerificationStatus={activePrecursor.verificationStatus}
                />
                <ReferencePropertyBlock
                  title="Metal Weight Fraction"
                  prop={activePrecursor.metalWeightFraction}
                  parentVerificationStatus={activePrecursor.verificationStatus}
                />
                <ReferencePropertyBlock
                  title="Purity"
                  prop={activePrecursor.purity}
                  parentVerificationStatus={activePrecursor.verificationStatus}
                />

                {activePrecursor.solubilityNotes && (
                  <div className="text-[12px]">
                    <div className="text-[11px] uppercase tracking-[0.05em] text-[#6B7280]">
                      Solubility &amp; Speciation Notes
                    </div>
                    <p className="text-[#4B5563] mt-0.5">
                      {activePrecursor.solubilityNotes}
                    </p>
                  </div>
                )}

                <div className="pt-2 border-t border-[#E5E7EB]">
                  <div className="text-[11px] uppercase tracking-[0.05em] text-[#6B7280] mb-1.5">
                    Scientific References ({activePrecursor.references.length})
                  </div>
                  <ReferenceListCard references={activePrecursor.references} />
                </div>
              </div>
            </>
          ) : tab === 'supports' && activeSupport ? (
            <>
              <PanelHeader
                title={activeSupport.name}
                subtitle={`${activeSupport.composition} · ${activeSupport.supplierOrGrade || 'Unspecified'}`}
                actions={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openEditSupport(activeSupport)}
                  >
                    <Pencil className="w-3 h-3" strokeWidth={1.75} />
                    Edit
                  </Button>
                }
              />
              <div className="p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <VerificationIndicator
                    status={activeSupport.verificationStatus}
                  />
                  {!(
                    activeSupport.verificationStatus === 'synthetic_fixture' &&
                    activeSupport.provenance === 'synthetic_demo'
                  ) && (
                    <ProvenanceIndicator provenance={activeSupport.provenance} />
                  )}
                  {activeSupport.materialFamily && (
                    <span className="text-[12px] font-medium text-[#111827]">
                      {activeSupport.materialFamily}
                    </span>
                  )}
                  {activeSupport.particleSizeRange && (
                    <span className="text-[12px] font-mono text-[#4B5563]">
                      Size: {activeSupport.particleSizeRange}
                    </span>
                  )}
                </div>

                {(activeSupport.crystalPhase ||
                  activeSupport.manufacturer ||
                  activeSupport.commercialGrade ||
                  activeSupport.materialHistory ||
                  (activeSupport.alternativeNames &&
                    activeSupport.alternativeNames.length > 0)) && (
                  <div className="p-2.5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] text-[11.5px] text-[#4B5563] space-y-1">
                    {activeSupport.crystalPhase && (
                      <div>
                        <span className="text-[#6B7280]">Crystal Phase / Structure:</span>{' '}
                        <span className="font-medium text-[#111827]">
                          {activeSupport.crystalPhase}
                        </span>
                      </div>
                    )}
                    {(activeSupport.manufacturer || activeSupport.commercialGrade) && (
                      <div>
                        <span className="text-[#6B7280]">Manufacturer / Grade:</span>{' '}
                        {[activeSupport.manufacturer, activeSupport.commercialGrade]
                          .filter(Boolean)
                          .join(' — ')}
                      </div>
                    )}
                    {activeSupport.materialHistory && (
                      <div>
                        <span className="text-[#6B7280]">Material History / Pretreatment:</span>{' '}
                        {activeSupport.materialHistory}
                      </div>
                    )}
                    {activeSupport.alternativeNames &&
                      activeSupport.alternativeNames.length > 0 && (
                        <div>
                          <span className="text-[#6B7280]">Alternative Names:</span>{' '}
                          {activeSupport.alternativeNames.join(', ')}
                        </div>
                      )}
                  </div>
                )}

                <ReferencePropertyBlock
                  title="BET Surface Area"
                  prop={activeSupport.betSurfaceArea}
                  decimals={1}
                  parentVerificationStatus={activeSupport.verificationStatus}
                />
                <ReferencePropertyBlock
                  title="Point of Zero Charge (PZC)"
                  prop={activeSupport.pzc}
                  decimals={2}
                  parentVerificationStatus={activeSupport.verificationStatus}
                />
                <ReferencePropertyBlock
                  title="Pore Volume"
                  prop={activeSupport.poreVolume}
                  decimals={2}
                  parentVerificationStatus={activeSupport.verificationStatus}
                />
                {activeSupport.poreDiameter &&
                  activeSupport.poreDiameter.value !== null && (
                    <ReferencePropertyBlock
                      title="Pore Diameter"
                      prop={activeSupport.poreDiameter}
                      decimals={2}
                      parentVerificationStatus={activeSupport.verificationStatus}
                    />
                  )}

                {activeSupport.measurementConditions && (
                  <div className="text-[12px]">
                    <div className="text-[11px] uppercase tracking-[0.05em] text-[#6B7280]">
                      Measurement Conditions
                    </div>
                    <p className="text-[#4B5563] mt-0.5">
                      {activeSupport.measurementConditions}
                    </p>
                  </div>
                )}

                {activeSupport.surfaceCharacterizationNotes && (
                  <div className="text-[12px]">
                    <div className="text-[11px] uppercase tracking-[0.05em] text-[#6B7280]">
                      Surface Characterization Notes
                    </div>
                    <p className="text-[#4B5563] mt-0.5">
                      {activeSupport.surfaceCharacterizationNotes}
                    </p>
                  </div>
                )}

                {activeSupportLiteratureObs.length > 0 && (
                  <div className="pt-2 border-t border-[#E5E7EB] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] uppercase tracking-[0.05em] text-[#6B7280] flex items-center gap-1">
                        <BookOpen className="w-3 h-3 text-[#0F52BA]" />
                        Study-Specific Literature Values (
                        {activeSupportLiteratureObs.length})
                      </span>
                      <span className="text-[10.5px] text-[#6B7280]">
                        Never collapsed across studies
                      </span>
                    </div>
                    <ul className="space-y-1.5">
                      {activeSupportLiteratureObs.map(({ obs, pub }) => (
                        <li
                          key={obs.id}
                          className="p-2 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[11.5px] space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[#111827]">
                              {formatAuthorYearCitation(pub)} · {obs.quantityLabel}
                            </span>
                            <span className="font-mono font-semibold text-[#0F52BA]">
                              {formatObservationValueDisplay(obs)}
                            </span>
                          </div>
                          <div className="text-[10.5px] text-[#6B7280]">
                            {obs.materialLabel} ·{' '}
                            {formatSourceLocation(obs.sourceLocation)} ·{' '}
                            {LITERATURE_VERIFICATION_LABELS[obs.verificationStatus]}
                          </div>
                          <div className="flex items-center gap-2.5 pt-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setFocusedLitPubId(pub.id);
                                setTab('literature');
                              }}
                              className="text-[11px] text-[#0F52BA] hover:underline cursor-pointer"
                            >
                              Inspect source
                            </button>
                            {(obs.scientificQuantity === 'pzc' ||
                              obs.scientificQuantity === 'bet_surface_area') &&
                              obs.reportedValue !== null &&
                              onAdoptLiteratureReferenceForSupport && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAdoptLiteratureReferenceForSupport({
                                      supportId: activeSupport.id,
                                      field:
                                        obs.scientificQuantity === 'pzc'
                                          ? 'pzc'
                                          : 'betSurfaceArea',
                                      observationId: obs.id,
                                    })
                                  }
                                  className="text-[11px] font-medium text-[#111827] hover:text-[#0F52BA] hover:underline cursor-pointer"
                                >
                                  Adopt as reference
                                </button>
                              )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="pt-2 border-t border-[#E5E7EB]">
                  <div className="text-[11px] uppercase tracking-[0.05em] text-[#6B7280] mb-1.5">
                    Scientific References ({activeSupport.references.length})
                  </div>
                  <ReferenceListCard references={activeSupport.references} />
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-[12.5px] text-[#6B7280]">
              Select a material record to inspect reference properties and verification metadata.
            </div>
          )}
        </Panel>
      </div>
      )}

      {/* Precursor Add/Edit Modal */}
      <Modal
        open={precModalOpen}
        onClose={() => setPrecModalOpen(false)}
        title={editingPrecId ? 'Edit Precursor Record' : 'Add Metal Precursor'}
        description="Specify chemical identity, charge classification, reference properties, structured references, and verification status."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={savePrecursor} className="space-y-4">
          {modalError && (
            <div
              role="alert"
              className="p-2.5 bg-[#FEF2F2] border border-[#FECACA] rounded-[6px] text-[12px] text-[#991B1B]"
            >
              {modalError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="prec-name" required>
                Precursor Name
              </FieldLabel>
              <input
                id="prec-name"
                type="text"
                required
                value={precDraft.name}
                onChange={(e) =>
                  setPrecDraft({ ...precDraft, name: e.target.value })
                }
                className={inputBaseClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="prec-formula" required>
                Chemical Formula
              </FieldLabel>
              <input
                id="prec-formula"
                type="text"
                required
                value={precDraft.formula}
                onChange={(e) =>
                  setPrecDraft({ ...precDraft, formula: e.target.value })
                }
                className={`${inputBaseClass} font-mono`}
              />
            </div>
            <div>
              <FieldLabel htmlFor="prec-metal">Metal Identity</FieldLabel>
              <input
                id="prec-metal"
                type="text"
                value={precDraft.metalIdentity}
                onChange={(e) =>
                  setPrecDraft({ ...precDraft, metalIdentity: e.target.value })
                }
                placeholder="e.g., Pt, Pd, Ni"
                className={`${inputBaseClass} font-mono`}
              />
            </div>
            <div>
              <FieldLabel htmlFor="prec-metal-family">Metal Family</FieldLabel>
              <select
                id="prec-metal-family"
                value={precDraft.metalFamily ?? 'Platinum Group Metals'}
                onChange={(e) =>
                  setPrecDraft({
                    ...precDraft,
                    metalFamily: e.target.value as PrecursorMetalFamily,
                  })
                }
                className={inputBaseClass}
              >
                {PRECURSOR_METAL_FAMILIES.map((fam) => (
                  <option key={fam} value={fam}>
                    {fam}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="prec-charge">Charge Classification</FieldLabel>
              <select
                id="prec-charge"
                value={precDraft.chargeClassification}
                onChange={(e) =>
                  setPrecDraft({
                    ...precDraft,
                    chargeClassification: e.target.value as PrecursorChargeClass,
                  })
                }
                className={inputBaseClass}
              >
                {CHARGE_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="prec-hydration">Hydration State</FieldLabel>
              <input
                id="prec-hydration"
                type="text"
                value={precDraft.hydrationState ?? ''}
                onChange={(e) =>
                  setPrecDraft({ ...precDraft, hydrationState: e.target.value })
                }
                placeholder="e.g., Anhydrous, Hexahydrate (·6H2O)"
                className={inputBaseClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="prec-cas">CAS Number</FieldLabel>
              <input
                id="prec-cas"
                type="text"
                value={precDraft.casNumber}
                onChange={(e) =>
                  setPrecDraft({ ...precDraft, casNumber: e.target.value })
                }
                className={`${inputBaseClass} font-mono`}
              />
            </div>
            <div>
              <FieldLabel htmlFor="prec-verif">Verification Status</FieldLabel>
              <select
                id="prec-verif"
                value={precDraft.verificationStatus}
                onChange={(e) =>
                  setPrecDraft({
                    ...precDraft,
                    verificationStatus: e.target.value as VerificationStatus,
                  })
                }
                className={inputBaseClass}
              >
                {VERIFICATION_OPTIONS.map((v) => (
                  <option key={v} value={v}>
                    {VERIFICATION_LABELS[v]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E5E7EB]">
            <div>
              <FieldLabel htmlFor="prec-mw">Molar Mass</FieldLabel>
              <NumericInput
                id="prec-mw"
                value={precDraft.molarMass.value}
                min={0}
                unit="g/mol"
                onChange={(v) =>
                  setPrecDraft({
                    ...precDraft,
                    molarMass: { ...precDraft.molarMass, value: v },
                  })
                }
              />
              <input
                type="text"
                aria-label="Molar mass source or COA"
                placeholder="Source / COA"
                value={precDraft.molarMass.source}
                onChange={(e) =>
                  setPrecDraft({
                    ...precDraft,
                    molarMass: { ...precDraft.molarMass, source: e.target.value },
                  })
                }
                className={`${inputBaseClass} mt-1.5 text-[12px]`}
              />
            </div>
            <div>
              <FieldLabel htmlFor="prec-wt">Metal wt%</FieldLabel>
              <NumericInput
                id="prec-wt"
                value={precDraft.metalWeightFraction.value}
                min={0}
                max={100}
                unit="wt%"
                onChange={(v) =>
                  setPrecDraft({
                    ...precDraft,
                    metalWeightFraction: {
                      ...precDraft.metalWeightFraction,
                      value: v,
                    },
                  })
                }
              />
              <input
                type="text"
                aria-label="Metal weight fraction assay source"
                placeholder="Assay source"
                value={precDraft.metalWeightFraction.source}
                onChange={(e) =>
                  setPrecDraft({
                    ...precDraft,
                    metalWeightFraction: {
                      ...precDraft.metalWeightFraction,
                      source: e.target.value,
                    },
                  })
                }
                className={`${inputBaseClass} mt-1.5 text-[12px]`}
              />
            </div>
            <div>
              <FieldLabel htmlFor="prec-purity">Purity</FieldLabel>
              <NumericInput
                id="prec-purity"
                value={precDraft.purity.value}
                min={0}
                max={100}
                unit="%"
                onChange={(v) =>
                  setPrecDraft({
                    ...precDraft,
                    purity: { ...precDraft.purity, value: v },
                  })
                }
              />
              <input
                type="text"
                aria-label="Purity COA or basis"
                placeholder="COA / basis"
                value={precDraft.purity.source}
                onChange={(e) =>
                  setPrecDraft({
                    ...precDraft,
                    purity: { ...precDraft.purity, source: e.target.value },
                  })
                }
                className={`${inputBaseClass} mt-1.5 text-[12px]`}
              />
            </div>
          </div>

          <StructuredReferenceEditor
            draft={refDraft}
            onChangeDraft={(patch) =>
              setRefDraft((prev) => ({ ...prev, ...patch }))
            }
            onAdd={() => addRefToCurrentDraft('precursor')}
            references={precDraft.references}
            onRemove={(id) =>
              setPrecDraft({
                ...precDraft,
                references: precDraft.references.filter((x) => x.id !== id),
              })
            }
          />

          <div className="pt-3 border-t border-[#E5E7EB] flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setPrecModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editingPrecId ? 'Save Changes' : 'Add Precursor'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Support Add/Edit Modal */}
      <Modal
        open={suppModalOpen}
        onClose={() => setSuppModalOpen(false)}
        title={editingSuppId ? 'Edit Support Record' : 'Add Support Material'}
        description="Record support identity, composition, BET surface area, PZC, measurement conditions, and structured scientific references."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={saveSupport} className="space-y-4">
          {modalError && (
            <div
              role="alert"
              className="p-2.5 bg-[#FEF2F2] border border-[#FECACA] rounded-[6px] text-[12px] text-[#991B1B]"
            >
              {modalError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="supp-name" required>
                Support Name
              </FieldLabel>
              <input
                id="supp-name"
                type="text"
                required
                value={suppDraft.name}
                onChange={(e) =>
                  setSuppDraft({ ...suppDraft, name: e.target.value })
                }
                className={inputBaseClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="supp-comp" required>
                Composition
              </FieldLabel>
              <input
                id="supp-comp"
                type="text"
                required
                value={suppDraft.composition}
                onChange={(e) =>
                  setSuppDraft({ ...suppDraft, composition: e.target.value })
                }
                placeholder="e.g., SiO2, γ-Al2O3, Carbon"
                className={`${inputBaseClass} font-mono`}
              />
            </div>
            <div>
              <FieldLabel htmlFor="supp-family">Material Family</FieldLabel>
              <select
                id="supp-family"
                value={suppDraft.materialFamily ?? 'Silica-Based'}
                onChange={(e) =>
                  setSuppDraft({
                    ...suppDraft,
                    materialFamily: e.target.value as SupportMaterialFamily,
                  })
                }
                className={inputBaseClass}
              >
                {SUPPORT_MATERIAL_FAMILIES.map((fam) => (
                  <option key={fam} value={fam}>
                    {fam}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="supp-phase">Crystal Phase / Structure</FieldLabel>
              <input
                id="supp-phase"
                type="text"
                value={suppDraft.crystalPhase ?? ''}
                onChange={(e) =>
                  setSuppDraft({ ...suppDraft, crystalPhase: e.target.value })
                }
                placeholder="e.g., Amorphous, Gamma (γ-Al2O3), Anatase"
                className={inputBaseClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="supp-grade">Supplier / Grade / Lot</FieldLabel>
              <input
                id="supp-grade"
                type="text"
                value={suppDraft.supplierOrGrade}
                onChange={(e) =>
                  setSuppDraft({
                    ...suppDraft,
                    supplierOrGrade: e.target.value,
                    commercialGrade: e.target.value,
                  })
                }
                className={inputBaseClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="supp-verif">Verification Status</FieldLabel>
              <select
                id="supp-verif"
                value={suppDraft.verificationStatus}
                onChange={(e) =>
                  setSuppDraft({
                    ...suppDraft,
                    verificationStatus: e.target.value as VerificationStatus,
                  })
                }
                className={inputBaseClass}
              >
                {VERIFICATION_OPTIONS.map((v) => (
                  <option key={v} value={v}>
                    {VERIFICATION_LABELS[v]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E5E7EB]">
            <div>
              <FieldLabel htmlFor="supp-bet">BET Surface Area</FieldLabel>
              <NumericInput
                id="supp-bet"
                value={suppDraft.betSurfaceArea.value}
                min={0}
                unit="m²/g"
                onChange={(v) =>
                  setSuppDraft({
                    ...suppDraft,
                    betSurfaceArea: { ...suppDraft.betSurfaceArea, value: v },
                  })
                }
              />
              <input
                type="text"
                aria-label="BET surface area source or method"
                placeholder="BET source / method"
                value={suppDraft.betSurfaceArea.source}
                onChange={(e) =>
                  setSuppDraft({
                    ...suppDraft,
                    betSurfaceArea: {
                      ...suppDraft.betSurfaceArea,
                      source: e.target.value,
                    },
                  })
                }
                className={`${inputBaseClass} mt-1.5 text-[12px]`}
              />
            </div>
            <div>
              <FieldLabel htmlFor="supp-pzc">Point of Zero Charge</FieldLabel>
              <NumericInput
                id="supp-pzc"
                value={suppDraft.pzc.value}
                min={0}
                max={14}
                unit="pH"
                onChange={(v) =>
                  setSuppDraft({
                    ...suppDraft,
                    pzc: { ...suppDraft.pzc, value: v },
                  })
                }
              />
              <input
                type="text"
                aria-label="PZC method or measurement conditions"
                placeholder="PZC method / conditions"
                value={suppDraft.pzc.conditions}
                onChange={(e) =>
                  setSuppDraft({
                    ...suppDraft,
                    pzc: { ...suppDraft.pzc, conditions: e.target.value },
                  })
                }
                className={`${inputBaseClass} mt-1.5 text-[12px]`}
              />
            </div>
            <div>
              <FieldLabel htmlFor="supp-pv">Pore Volume</FieldLabel>
              <NumericInput
                id="supp-pv"
                value={suppDraft.poreVolume.value}
                min={0}
                unit="cm³/g"
                onChange={(v) =>
                  setSuppDraft({
                    ...suppDraft,
                    poreVolume: { ...suppDraft.poreVolume, value: v },
                  })
                }
              />
              <input
                type="text"
                aria-label="Pore volume source"
                placeholder="Source"
                value={suppDraft.poreVolume.source}
                onChange={(e) =>
                  setSuppDraft({
                    ...suppDraft,
                    poreVolume: {
                      ...suppDraft.poreVolume,
                      source: e.target.value,
                    },
                  })
                }
                className={`${inputBaseClass} mt-1.5 text-[12px]`}
              />
            </div>
          </div>

          <StructuredReferenceEditor
            draft={refDraft}
            onChangeDraft={(patch) =>
              setRefDraft((prev) => ({ ...prev, ...patch }))
            }
            onAdd={() => addRefToCurrentDraft('support')}
            references={suppDraft.references}
            onRemove={(id) =>
              setSuppDraft({
                ...suppDraft,
                references: suppDraft.references.filter((x) => x.id !== id),
              })
            }
          />

          <div className="pt-3 border-t border-[#E5E7EB] flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setSuppModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editingSuppId ? 'Save Changes' : 'Add Support'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteConfirm)}
        title={`Delete ${deleteConfirm?.name ?? 'Material'}?`}
        message="This removes the material from the shared database. Existing experiments that already snapshotted this material will retain their historical property snapshots."
        confirmLabel="Delete Material"
        onConfirm={() => {
          if (deleteConfirm?.kind === 'precursor') {
            onDeletePrecursor(deleteConfirm.id);
          } else if (deleteConfirm?.kind === 'support') {
            onDeleteSupport(deleteConfirm.id);
          }
          setDeleteConfirm(null);
        }}
        onCancel={() => setDeleteConfirm(null)}
      />
    </div>
  );
}
