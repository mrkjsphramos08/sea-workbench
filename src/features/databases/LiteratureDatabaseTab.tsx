'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  History,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  LiteratureDatabaseState,
  LiteratureExtractionMethod,
  LiteratureFullTextAccess,
  LiteratureObservation,
  LiteraturePublication,
  LiteraturePublicationType,
  LiteratureQuantityKey,
  LiteratureSourceLocationType,
  LiteratureVerificationStatus,
  Support,
} from '../../domain/models/types';
import {
  LITERATURE_EXTRACTION_LABELS,
  LITERATURE_FULL_TEXT_ACCESS_LABELS,
  LITERATURE_FULL_TEXT_SHORT_LABELS,
  LITERATURE_PUBLICATION_TYPE_LABELS,
  LITERATURE_QUANTITY_LABELS,
  LITERATURE_VERIFICATION_LABELS,
  LiteratureImportValidationResult,
  buildFilteredLiteratureTableRows,
  exportLiteratureDatabaseJson,
  exportPublicationsBibTeX,
  exportPublicationsRis,
  formatAuthorYearCitation,
  formatBibliographyEntry,
  formatObservationValueDisplay,
  formatSourceLocation,
  validateLiteratureImportJson,
} from '../../domain/literature/literatureEngine';
import { triggerTextDownload } from '../../services/import-export/backup';
import {
  Button,
  ConfirmDialog,
  FieldLabel,
  Modal,
  Panel,
  PanelHeader,
  inputBaseClass,
} from '../../components/ui/Primitives';

interface LiteratureDatabaseTabProps {
  database: LiteratureDatabaseState;
  supports: Support[];
  highlightPublicationId?: string | null;
  navigationNonce?: number;
  onAddPublication: (
    pub: Omit<LiteraturePublication, 'id' | 'isCuratedSeed' | 'revisionHistory'>
  ) => LiteraturePublication;
  onUpdatePublication: (
    publicationId: string,
    patch: Partial<
      Pick<
        LiteraturePublication,
        'verificationStatus' | 'fullTextAccess' | 'accessLimitations'
      >
    >,
    reason?: string
  ) => void;
  onDeletePublication: (publicationId: string) => void;
  onAddObservation: (
    obs: Omit<LiteratureObservation, 'id' | 'isCuratedSeed' | 'revisionHistory'>
  ) => LiteratureObservation;
  onUpdateObservation: (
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
  onImportRecords: (result: LiteratureImportValidationResult) => void;
  onAdoptReferenceForSupport: (params: {
    supportId: string;
    field: 'betSurfaceArea' | 'pzc';
    observationId: string;
  }) => void;
}

const VERIFICATION_OPTIONS: LiteratureVerificationStatus[] = [
  'source_checked',
  'needs_review',
  'unreviewed',
  'source_unavailable',
  'corrected_or_superseded',
];

const PUBLICATION_TYPES: LiteraturePublicationType[] = [
  'primary_experimental',
  'review',
  'methods_standard',
  'reference_compilation',
  'modeling_study',
];

const QUANTITY_KEYS: LiteratureQuantityKey[] = [
  'pzc',
  'bet_surface_area',
  'max_metal_uptake',
  'metal_uptake',
  'particle_size',
  'final_ph',
  'delta_ph',
  'metal_loading',
  'other',
];

const EXTRACTION_METHODS: LiteratureExtractionMethod[] = [
  'direct_reported_value',
  'published_supplementary_data',
  'figure_digitized_approximate',
  'qualitative_author_statement',
  'abstract_or_secondary_summary',
  'externally_supplied_record',
];

const LOCATION_TYPES: Array<{ value: LiteratureSourceLocationType; label: string }> = [
  { value: 'table', label: 'Table' },
  { value: 'figure', label: 'Figure' },
  { value: 'section', label: 'Section / Text' },
  { value: 'page', label: 'Page' },
  { value: 'supplementary_file', label: 'Supplementary Info' },
  { value: 'abstract', label: 'Abstract' },
  { value: 'unspecified', label: 'Unspecified' },
];

function LitVerificationDot({
  status,
}: {
  status: LiteratureVerificationStatus;
}) {
  const styles: Record<
    LiteratureVerificationStatus,
    { dot: string; text: string }
  > = {
    source_checked: { dot: 'bg-[#15803D]', text: 'text-[#15803D]' },
    needs_review: { dot: 'bg-[#B45309]', text: 'text-[#92400E]' },
    unreviewed: { dot: 'bg-[#6B7280]', text: 'text-[#4B5563]' },
    source_unavailable: { dot: 'bg-[#B91C1C]', text: 'text-[#991B1B]' },
    corrected_or_superseded: { dot: 'bg-[#0F52BA]', text: 'text-[#0F52BA]' },
  };
  const s = styles[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11.5px] font-medium ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${s.dot}`} />
      {LITERATURE_VERIFICATION_LABELS[status]}
    </span>
  );
}

export function LiteratureDatabaseTab({
  database,
  supports,
  highlightPublicationId,
  navigationNonce,
  onAddPublication,
  onUpdatePublication,
  onDeletePublication,
  onAddObservation,
  onUpdateObservation,
  onImportRecords,
  onAdoptReferenceForSupport,
}: LiteratureDatabaseTabProps) {
  const [query, setQuery] = useState('');
  const [pubTypeFilter, setPubTypeFilter] = useState<
    LiteraturePublicationType | 'all'
  >('all');
  const [quantityFilter, setQuantityFilter] = useState<
    LiteratureQuantityKey | 'all'
  >('all');
  const [verificationFilter, setVerificationFilter] = useState<
    LiteratureVerificationStatus | 'all'
  >('all');

  const [selectedPubId, setSelectedPubId] = useState<string | null>(
    highlightPublicationId ?? null
  );

  const highlightSyncKey = `${highlightPublicationId ?? ''}|${navigationNonce ?? ''}`;
  const [prevHighlightSyncKey, setPrevHighlightSyncKey] = useState(highlightSyncKey);
  if (highlightSyncKey !== prevHighlightSyncKey) {
    setPrevHighlightSyncKey(highlightSyncKey);
    if (
      highlightPublicationId &&
      database.publications.some((p) => p.id === highlightPublicationId)
    ) {
      setSelectedPubId(highlightPublicationId);
    }
  }

  // Modals & inline editors
  const [addPubOpen, setAddPubOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [deleteConfirmPub, setDeleteConfirmPub] =
    useState<LiteraturePublication | null>(null);

  // Add Publication Form state
  const [newPubTitle, setNewPubTitle] = useState('');
  const [newPubAuthors, setNewPubAuthors] = useState('');
  const [newPubYear, setNewPubYear] = useState('');
  const [newPubJournal, setNewPubJournal] = useState('');
  const [newPubVolume, setNewPubVolume] = useState('');
  const [newPubPages, setNewPubPages] = useState('');
  const [newPubDoi, setNewPubDoi] = useState('');
  const [newPubUrl, setNewPubUrl] = useState('');
  const [newPubType, setNewPubType] =
    useState<LiteraturePublicationType>('primary_experimental');
  const [newPubAccess, setNewPubAccess] =
    useState<LiteratureFullTextAccess>('institutional_or_subscription_pdf');
  const [newPubTags, setNewPubTags] = useState('');
  const [newPubRelevance, setNewPubRelevance] = useState('');

  // Import JSON state
  const [importText, setImportText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Add Observation inline form state
  const [addObsOpen, setAddObsOpen] = useState(false);
  const [obsQty, setObsQty] = useState<LiteratureQuantityKey>('pzc');
  const [obsMatLabel, setObsMatLabel] = useState('');
  const [obsMetal, setObsMetal] = useState('Support-only');
  const [obsValStr, setObsValStr] = useState('');
  const [obsUnit, setObsUnit] = useState('pH');
  const [obsMethod, setObsMethod] = useState('');
  const [obsContext, setObsContext] = useState('');
  const [obsLocType, setObsLocType] =
    useState<LiteratureSourceLocationType>('table');
  const [obsLocator, setObsLocator] = useState('');
  const [obsExtraction, setObsExtraction] =
    useState<LiteratureExtractionMethod>('direct_reported_value');
  const [obsStatus, setObsStatus] =
    useState<LiteratureVerificationStatus>('source_checked');
  const [obsNotes, setObsNotes] = useState('');

  // Edit / Verify Observation inline state
  const [editingObsId, setEditingObsId] = useState<string | null>(null);
  const [editObsVal, setEditObsVal] = useState('');
  const [editObsUnit, setEditObsUnit] = useState('');
  const [editObsLocator, setEditObsLocator] = useState('');
  const [editObsExtraction, setEditObsExtraction] =
    useState<LiteratureExtractionMethod>('direct_reported_value');
  const [editObsStatus, setEditObsStatus] =
    useState<LiteratureVerificationStatus>('source_checked');
  const [editObsNotes, setEditObsNotes] = useState('');
  const [editObsReason, setEditObsReason] = useState('');

  // Adopt observation to Support picker
  const [adoptObsId, setAdoptObsId] = useState<string | null>(null);
  const [adoptSupportId, setAdoptSupportId] = useState<string>(
    supports[0]?.id ?? ''
  );

  // Expanded revision history
  const [openHistoryObsId, setOpenHistoryObsId] = useState<string | null>(null);

  const filteredRows = useMemo(
    () =>
      buildFilteredLiteratureTableRows(database, {
        query,
        publicationType: pubTypeFilter,
        quantity: quantityFilter,
        verificationStatus: verificationFilter,
        metalOrSupport: '',
      }),
    [database, query, pubTypeFilter, quantityFilter, verificationFilter]
  );

  const activeRow =
    filteredRows.find((r) => r.publication.id === selectedPubId) ??
    filteredRows[0] ??
    null;

  const importValidation = useMemo<LiteratureImportValidationResult | null>(() => {
    if (!importText.trim()) return null;
    return validateLiteratureImportJson(importText, database);
  }, [importText, database]);

  const handleCreatePublication = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newPubTitle.trim();
    const doi = newPubDoi.trim();
    const url = newPubUrl.trim();
    if (!title || (!doi && !url)) return;

    const authors = newPubAuthors
      .split(/[;\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedYear =
      newPubYear.trim() && Number.isFinite(Number(newPubYear))
        ? Math.trunc(Number(newPubYear))
        : null;
    const firstSurname = (authors[0] || 'Ref')
      .split(',')[0]
      .replace(/[^A-Za-z]/g, '')
      .slice(0, 10);
    const citationKey = `${firstSurname || 'Ref'}${parsedYear ?? ''}`;

    const created = onAddPublication({
      citationKey,
      title,
      authors: authors.length > 0 ? authors : ['Unspecified Author'],
      year: parsedYear,
      journal: newPubJournal.trim() || 'Unspecified Journal',
      volume: newPubVolume.trim() || undefined,
      pages: newPubPages.trim() || undefined,
      doi,
      authoritativeUrl: url || (doi ? `https://doi.org/${doi}` : ''),
      publicationType: newPubType,
      topicTags: newPubTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      fullTextAccess: newPubAccess,
      bibliographicStatus: doi ? 'doi_metadata_verified' : 'url_verified',
      verificationStatus:
        newPubAccess === 'institutional_or_subscription_pdf' ||
        newPubAccess === 'open_access_full_text'
          ? 'unreviewed'
          : 'needs_review',
      researchRelevance: newPubRelevance.trim(),
      sourceAccessDate: new Date().toISOString().slice(0, 10),
      accessLimitations: '',
    });

    setSelectedPubId(created.id);
    setAddPubOpen(false);
    setNewPubTitle('');
    setNewPubAuthors('');
    setNewPubYear('');
    setNewPubJournal('');
    setNewPubVolume('');
    setNewPubPages('');
    setNewPubDoi('');
    setNewPubUrl('');
    setNewPubTags('');
    setNewPubRelevance('');
  };

  const handleStartEditObs = (obs: LiteratureObservation) => {
    setEditingObsId(obs.id);
    setEditObsVal(obs.reportedValue !== null ? String(obs.reportedValue) : '');
    setEditObsUnit(obs.originalUnit);
    setEditObsLocator(obs.sourceLocation.locator);
    setEditObsExtraction(obs.extractionMethod);
    setEditObsStatus(obs.verificationStatus);
    setEditObsNotes(obs.researcherNotes);
    setEditObsReason('');
  };

  const handleSaveEditObs = (obs: LiteratureObservation) => {
    const trimmed = editObsVal.trim();
    const numericVal =
      trimmed === ''
        ? null
        : Number.isFinite(Number(trimmed))
          ? Number(trimmed)
          : obs.reportedValue;
    if (numericVal !== null && !editObsUnit.trim()) return;
    if (!editObsLocator.trim()) return;

    onUpdateObservation(
      obs.id,
      {
        reportedValue: numericVal,
        originalUnit: editObsUnit.trim(),
        sourceLocation: {
          ...obs.sourceLocation,
          locator: editObsLocator.trim(),
        },
        extractionMethod: editObsExtraction,
        isApproximate:
          editObsExtraction === 'figure_digitized_approximate'
            ? true
            : obs.isApproximate,
        verificationStatus: editObsStatus,
        researcherNotes: editObsNotes.trim(),
      },
      editObsReason.trim() || 'Source verification update'
    );
    setEditingObsId(null);
  };

  const handleCreateObservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRow) return;
    const locator = obsLocator.trim();
    if (!obsMatLabel.trim() || !locator) return;

    const trimmedVal = obsValStr.trim();
    let reportedValue: number | null = null;
    if (trimmedVal !== '') {
      const parsed = Number(trimmedVal);
      if (!Number.isFinite(parsed)) return;
      reportedValue = parsed;
    }
    if (reportedValue !== null && !obsUnit.trim()) return;

    onAddObservation({
      publicationId: activeRow.publication.id,
      materialRecordId: null,
      materialLabel: obsMatLabel.trim(),
      metalIdentity: obsMetal.trim() || 'Support-only',
      scientificQuantity: obsQty,
      quantityLabel: LITERATURE_QUANTITY_LABELS[obsQty],
      reportedValue,
      reportedValueRange: null,
      originalUnit: obsUnit.trim(),
      reportedUncertainty: null,
      uncertaintyUnit: null,
      measurementMethod: obsMethod.trim(),
      measurementContext: obsContext.trim(),
      sourceLocation: {
        locationType: obsLocType,
        locator,
      },
      extractionMethod: obsExtraction,
      isApproximate: obsExtraction === 'figure_digitized_approximate',
      verificationStatus: obsStatus,
      researcherNotes: obsNotes.trim(),
    });

    setAddObsOpen(false);
    setObsMatLabel('');
    setObsValStr('');
    setObsMethod('');
    setObsContext('');
    setObsLocator('');
    setObsNotes('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportJson = () => {
    triggerTextDownload(
      exportLiteratureDatabaseJson(database),
      `sea-literature-database-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json;charset=utf-8'
    );
  };

  const handleExportBibTeX = () => {
    const pubs = filteredRows.map((r) => r.publication);
    triggerTextDownload(
      exportPublicationsBibTeX(pubs),
      `sea-literature-${pubs.length}-refs.bib`,
      'application/x-bibtex;charset=utf-8'
    );
  };

  const handleExportRis = () => {
    const pubs = filteredRows.map((r) => r.publication);
    triggerTextDownload(
      exportPublicationsRis(pubs),
      `sea-literature-${pubs.length}-refs.ris`,
      'application/x-research-info-systems;charset=utf-8'
    );
  };

  return (
    <div className="space-y-3">
      {/* Compact Governance & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#FFFFFF] border border-[#E5E7EB] rounded-[6px] text-[12px]">
        <div className="text-[#4B5563]">
          <span className="font-medium text-[#111827]">
            Published SEA Literature
          </span>{' '}
          — kept strictly separate from experimental records. Bibliographic DOI
          verification does not equal full-text scientific data verification.
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setImportOpen(true)}
          >
            <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
            Import JSON
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportJson}>
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
            JSON
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportBibTeX}>
            BibTeX
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportRis}>
            RIS
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setAddPubOpen(true)}
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
            Add Publication
          </Button>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* Left: Searchable Literature Table (7 cols) */}
        <Panel className="lg:col-span-7 overflow-hidden">
          <div className="px-3 py-2 border-b border-[#E5E7EB] bg-[#F8F9FA] grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-4 relative">
              <Search
                className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                type="search"
                aria-label="Search SEA literature"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search author, year, title, DOI, SiO2..."
                className={`${inputBaseClass} h-8 pl-8 text-[12px] bg-white`}
              />
            </div>
            <div className="sm:col-span-2">
              <select
                aria-label="Filter publication type"
                value={pubTypeFilter}
                onChange={(e) =>
                  setPubTypeFilter(
                    e.target.value as LiteraturePublicationType | 'all'
                  )
                }
                className={`${inputBaseClass} h-8 text-[11.5px] bg-white`}
              >
                <option value="all">All Types</option>
                {PUBLICATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {LITERATURE_PUBLICATION_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <select
                aria-label="Filter scientific quantity"
                value={quantityFilter}
                onChange={(e) =>
                  setQuantityFilter(
                    e.target.value as LiteratureQuantityKey | 'all'
                  )
                }
                className={`${inputBaseClass} h-8 text-[11.5px] bg-white`}
              >
                <option value="all">All Properties</option>
                {QUANTITY_KEYS.map((qKey) => (
                  <option key={qKey} value={qKey}>
                    {LITERATURE_QUANTITY_LABELS[qKey]}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <select
                aria-label="Filter verification status"
                value={verificationFilter}
                onChange={(e) =>
                  setVerificationFilter(
                    e.target.value as LiteratureVerificationStatus | 'all'
                  )
                }
                className={`${inputBaseClass} h-8 text-[11.5px] bg-white`}
              >
                <option value="all">All Verification</option>
                {VERIFICATION_OPTIONS.map((v) => (
                  <option key={v} value={v}>
                    {LITERATURE_VERIFICATION_LABELS[v]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[660px]">
              <thead>
                <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] text-[11px] font-semibold tracking-[0.01em] text-[#4B5563]">
                  <th scope="col" className="py-2 px-3">
                    Publication
                  </th>
                  <th scope="col" className="py-2 px-2 text-right">
                    Year
                  </th>
                  <th scope="col" className="py-2 px-2">
                    Material / Topic
                  </th>
                  <th scope="col" className="py-2 px-2">
                    Reported Property
                  </th>
                  <th scope="col" className="py-2 px-2">
                    Verification
                  </th>
                  <th scope="col" className="py-2 px-2.5 text-right">
                    Source
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-[12px]">
                {filteredRows.map((row) => {
                  const pub = row.publication;
                  const selected = activeRow?.publication.id === pub.id;
                  return (
                    <tr
                      key={pub.id}
                      onClick={() => {
                        setSelectedPubId(pub.id);
                        setEditingObsId(null);
                        setAdoptObsId(null);
                      }}
                      className={`cursor-pointer transition-colors ${
                        selected ? 'bg-[#EFF6FF]/70' : 'hover:bg-[#F8F9FA]'
                      }`}
                    >
                      <td className="py-2 px-3 max-w-[230px]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPubId(pub.id);
                          }}
                          className="text-left w-full cursor-pointer"
                        >
                          <div className="font-medium text-[#111827] hover:text-[#0F52BA] leading-snug">
                            {row.authorYear}
                          </div>
                          <div className="text-[11px] text-[#4B5563] line-clamp-1">
                            {pub.title}
                          </div>
                          <div className="text-[10.5px] text-[#6B7280] font-mono">
                            {pub.journal} ·{' '}
                            {LITERATURE_PUBLICATION_TYPE_LABELS[pub.publicationType]}
                          </div>
                        </button>
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-[#111827] whitespace-nowrap">
                        {pub.year ?? '—'}
                      </td>
                      <td className="py-2 px-2 text-[#4B5563] max-w-[130px]">
                        <div className="line-clamp-2 leading-snug">
                          {row.primaryMaterialSummary}
                        </div>
                      </td>
                      <td className="py-2 px-2 font-mono text-[11px] text-[#111827] max-w-[165px]">
                        <div className="line-clamp-2 leading-snug">
                          {row.reportedPropertySummary}
                        </div>
                      </td>
                      <td className="py-2 px-2 whitespace-nowrap">
                        <LitVerificationDot status={pub.verificationStatus} />
                        <div className="text-[10px] text-[#6B7280] font-mono">
                          {pub.bibliographicStatus === 'doi_metadata_verified'
                            ? 'DOI'
                            : pub.bibliographicStatus === 'url_verified'
                              ? 'URL'
                              : 'Unverified'}{' '}
                          · {LITERATURE_FULL_TEXT_SHORT_LABELS[pub.fullTextAccess]}
                        </div>
                      </td>
                      <td className="py-2 px-2.5 text-right whitespace-nowrap">
                        {pub.doi ? (
                          <a
                            href={`https://doi.org/${pub.doi}`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-[11px] font-mono text-[#0F52BA] hover:underline"
                            title={`Open DOI ${pub.doi}`}
                          >
                            DOI
                            <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                          </a>
                        ) : pub.authoritativeUrl ? (
                          <a
                            href={pub.authoritativeUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-[11px] font-mono text-[#0F52BA] hover:underline"
                          >
                            Source
                            <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                          </a>
                        ) : (
                          <span className="text-[11px] text-[#6B7280]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredRows.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 text-center text-[12.5px] text-[#6B7280]"
                    >
                      No SEA publications match the current filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="px-3 py-1.5 bg-[#F8F9FA] border-t border-[#E5E7EB] flex items-center justify-between text-[11px] text-[#6B7280] font-mono">
            <span>
              Showing {filteredRows.length} of {database.publications.length}{' '}
              publications · {database.observations.length} observations ·{' '}
              {
                database.observations.filter(
                  (o) => o.verificationStatus === 'source_checked'
                ).length
              }{' '}
              source-checked
            </span>
            <span>Seed {database.curatedSeedVersion}</span>
          </div>
        </Panel>

        {/* Right: Compact Record Inspector (5 cols) */}
        <Panel className="lg:col-span-5">
          {activeRow ? (
            <>
              <PanelHeader
                title={activeRow.authorYear}
                subtitle={`${activeRow.publication.journal}${activeRow.publication.volume ? ` ${activeRow.publication.volume}` : ''}${activeRow.publication.pages ? `, ${activeRow.publication.pages}` : ''}`}
                actions={
                  <div className="flex items-center gap-1.5">
                    {activeRow.publication.doi && (
                      <a
                        href={`https://doi.org/${activeRow.publication.doi}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11.5px] font-medium text-[#0F52BA] border border-[#BFDBFE] bg-[#EFF6FF] rounded-[5px] hover:bg-[#DBEAFE]"
                      >
                        Open DOI
                        <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                      </a>
                    )}
                    {!activeRow.publication.isCuratedSeed && (
                      <Button
                        variant="ghost"
                        size="sm"
                        ariaLabel="Delete user-added publication"
                        onClick={() =>
                          setDeleteConfirmPub(activeRow.publication)
                        }
                        className="hover:text-[#991B1B] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </Button>
                    )}
                  </div>
                }
              />

              <div className="p-3.5 space-y-3.5 text-[12px]">
                {/* Full Title & Bibliographic Details */}
                <div className="space-y-1.5">
                  <div className="font-medium text-[#111827] leading-snug text-[13px]">
                    {activeRow.publication.title}
                  </div>
                  <div className="text-[11.5px] text-[#4B5563]">
                    {activeRow.publication.authors.join('; ')}
                  </div>
                  <div className="font-mono text-[11px] text-[#6B7280] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className="break-all">
                      DOI: {activeRow.publication.doi || 'None'}
                    </span>
                    <span>·</span>
                    <span>ID: {activeRow.publication.id}</span>
                    <span>·</span>
                    <span className="whitespace-nowrap">
                      {activeRow.publication.isCuratedSeed
                        ? 'Curated seed'
                        : 'User-added'}
                    </span>
                  </div>
                </div>

                {/* Bibliographic vs Full-Text Access vs Scientific Data Verification Control */}
                <div className="p-2.5 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[6px] space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <div className="text-[10.5px] uppercase tracking-[0.04em] text-[#6B7280]">
                        Bibliographic
                      </div>
                      <div className="text-[11.5px] font-medium text-[#15803D] mt-0.5">
                        {activeRow.publication.bibliographicStatus ===
                        'doi_metadata_verified'
                          ? 'DOI metadata verified'
                          : activeRow.publication.bibliographicStatus ===
                              'url_verified'
                            ? 'URL verified'
                            : 'Unverified metadata'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] uppercase tracking-[0.04em] text-[#6B7280]">
                        Full-Text Access
                      </div>
                      <div
                        className={`text-[11.5px] font-medium mt-0.5 ${
                          activeRow.publication.fullTextAccess ===
                            'open_access_full_text' ||
                          activeRow.publication.fullTextAccess ===
                            'institutional_or_subscription_pdf'
                            ? 'text-[#0F52BA]'
                            : 'text-[#4B5563]'
                        }`}
                      >
                        {
                          LITERATURE_FULL_TEXT_ACCESS_LABELS[
                            activeRow.publication.fullTextAccess
                          ]
                        }
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="pub-verification-select"
                        className="block text-[10.5px] uppercase tracking-[0.04em] text-[#6B7280]"
                      >
                        Data Verification
                      </label>
                      <select
                        id="pub-verification-select"
                        value={activeRow.publication.verificationStatus}
                        onChange={(e) =>
                          onUpdatePublication(
                            activeRow.publication.id,
                            {
                              verificationStatus: e.target
                                .value as LiteratureVerificationStatus,
                            },
                            'Updated publication verification status in inspector'
                          )
                        }
                        className={`${inputBaseClass} h-7 text-[11.5px] mt-0.5 bg-white`}
                      >
                        {VERIFICATION_OPTIONS.map((v) => (
                          <option key={v} value={v}>
                            {LITERATURE_VERIFICATION_LABELS[v]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {activeRow.publication.sourceAccessDate && (
                    <div className="text-[10.5px] font-mono text-[#6B7280]">
                      Source access checked: {activeRow.publication.sourceAccessDate}
                    </div>
                  )}
                  {activeRow.publication.accessLimitations && (
                    <div className="text-[11px] text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-[4px] px-2 py-1">
                      {activeRow.publication.accessLimitations}
                    </div>
                  )}
                </div>

                {/* Study-Specific Materials */}
                {activeRow.materials.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] uppercase tracking-[0.05em] font-semibold text-[#4B5563]">
                      Study-Specific Materials ({activeRow.materials.length})
                    </div>
                    <div className="space-y-1.5">
                      {activeRow.materials.map((m) => (
                        <div
                          key={m.id}
                          className="p-2 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[11.5px] space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[#111827]">
                              {m.reportedMaterialIdentity}
                            </span>
                            <span className="font-mono text-[10.5px] text-[#6B7280]">
                              {m.chemicalComposition}
                            </span>
                          </div>
                          <div className="font-mono text-[11px] text-[#4B5563]">
                            BET:{' '}
                            {m.reportedBetSurfaceArea !== null
                              ? `${m.reportedBetSurfaceArea} ${m.reportedBetUnit}`
                              : 'null (not extracted)'}{' '}
                            · PZC:{' '}
                            {m.reportedPzc !== null
                              ? `${m.reportedPzc} pH`
                              : 'null (not extracted)'}
                          </div>
                          <div className="text-[10.5px] text-[#6B7280]">
                            Source: {formatSourceLocation(m.sourceLocation)}
                            {m.measurementContext
                              ? ` · ${m.measurementContext}`
                              : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Value-Level Observations */}
                <div className="space-y-2 pt-1 border-t border-[#E5E7EB]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] uppercase tracking-[0.05em] font-semibold text-[#4B5563]">
                      Value-Level Observations ({activeRow.observations.length})
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setAddObsOpen((v) => !v)}
                    >
                      <Plus className="w-3 h-3" strokeWidth={1.75} />
                      Add Observation
                    </Button>
                  </div>

                  {addObsOpen && (
                    <form
                      onSubmit={handleCreateObservation}
                      className="p-2.5 bg-[#F8F9FA] border border-[#BFDBFE] rounded-[6px] space-y-2"
                    >
                      <div className="text-[11px] font-semibold text-[#0F52BA]">
                        Record Source-Traced Observation
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <FieldLabel htmlFor="new-obs-qty">Quantity</FieldLabel>
                          <select
                            id="new-obs-qty"
                            value={obsQty}
                            onChange={(e) => {
                              const k = e.target.value as LiteratureQuantityKey;
                              setObsQty(k);
                              if (k === 'pzc' || k === 'final_ph' || k === 'delta_ph')
                                setObsUnit('pH');
                              else if (k === 'bet_surface_area') setObsUnit('m²/g');
                              else if (k === 'max_metal_uptake' || k === 'metal_uptake')
                                setObsUnit('µmol/m²');
                              else if (k === 'particle_size') setObsUnit('nm');
                              else if (k === 'metal_loading') setObsUnit('wt%');
                            }}
                            className={`${inputBaseClass} h-7 text-[11.5px] bg-white`}
                          >
                            {QUANTITY_KEYS.map((k) => (
                              <option key={k} value={k}>
                                {LITERATURE_QUANTITY_LABELS[k]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <FieldLabel htmlFor="new-obs-metal">Metal</FieldLabel>
                          <input
                            id="new-obs-metal"
                            type="text"
                            value={obsMetal}
                            onChange={(e) => setObsMetal(e.target.value)}
                            placeholder="Pt, Pd, Support-only"
                            className={`${inputBaseClass} h-7 text-[11.5px] bg-white font-mono`}
                          />
                        </div>
                      </div>
                      <div>
                        <FieldLabel htmlFor="new-obs-mat" required>
                          Material / Support Identity
                        </FieldLabel>
                        <input
                          id="new-obs-mat"
                          type="text"
                          required
                          value={obsMatLabel}
                          onChange={(e) => setObsMatLabel(e.target.value)}
                          placeholder="e.g., Amorphous silica (Aerosil 300)"
                          className={`${inputBaseClass} h-7 text-[11.5px] bg-white`}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <FieldLabel htmlFor="new-obs-val">
                            Value (blank = null)
                          </FieldLabel>
                          <input
                            id="new-obs-val"
                            type="text"
                            value={obsValStr}
                            onChange={(e) => setObsValStr(e.target.value)}
                            placeholder="e.g., 3.8"
                            className={`${inputBaseClass} h-7 text-[11.5px] bg-white font-mono`}
                          />
                        </div>
                        <div>
                          <FieldLabel htmlFor="new-obs-unit">
                            Original Unit
                          </FieldLabel>
                          <input
                            id="new-obs-unit"
                            type="text"
                            value={obsUnit}
                            onChange={(e) => setObsUnit(e.target.value)}
                            placeholder="pH, m²/g, µmol/m²"
                            className={`${inputBaseClass} h-7 text-[11.5px] bg-white font-mono`}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <FieldLabel htmlFor="new-obs-loctype">
                            Location Type
                          </FieldLabel>
                          <select
                            id="new-obs-loctype"
                            value={obsLocType}
                            onChange={(e) =>
                              setObsLocType(
                                e.target.value as LiteratureSourceLocationType
                              )
                            }
                            className={`${inputBaseClass} h-7 text-[11.5px] bg-white`}
                          >
                            {LOCATION_TYPES.map((lt) => (
                              <option key={lt.value} value={lt.value}>
                                {lt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <FieldLabel htmlFor="new-obs-loc" required>
                            Source Locator
                          </FieldLabel>
                          <input
                            id="new-obs-loc"
                            type="text"
                            required
                            value={obsLocator}
                            onChange={(e) => setObsLocator(e.target.value)}
                            placeholder="Table 1, p. 193"
                            className={`${inputBaseClass} h-7 text-[11.5px] bg-white`}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <FieldLabel htmlFor="new-obs-ext">
                            Extraction Method
                          </FieldLabel>
                          <select
                            id="new-obs-ext"
                            value={obsExtraction}
                            onChange={(e) =>
                              setObsExtraction(
                                e.target.value as LiteratureExtractionMethod
                              )
                            }
                            className={`${inputBaseClass} h-7 text-[11px] bg-white`}
                          >
                            {EXTRACTION_METHODS.map((em) => (
                              <option key={em} value={em}>
                                {LITERATURE_EXTRACTION_LABELS[em]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <FieldLabel htmlFor="new-obs-ver">
                            Verification
                          </FieldLabel>
                          <select
                            id="new-obs-ver"
                            value={obsStatus}
                            onChange={(e) =>
                              setObsStatus(
                                e.target.value as LiteratureVerificationStatus
                              )
                            }
                            className={`${inputBaseClass} h-7 text-[11px] bg-white`}
                          >
                            {VERIFICATION_OPTIONS.map((v) => (
                              <option key={v} value={v}>
                                {LITERATURE_VERIFICATION_LABELS[v]}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <input
                        type="text"
                        aria-label="Measurement method and context"
                        value={obsContext}
                        onChange={(e) => setObsContext(e.target.value)}
                        placeholder="Experimental conditions (electrolyte, loading, method)"
                        className={`${inputBaseClass} h-7 text-[11.5px] bg-white`}
                      />
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setAddObsOpen(false)}
                        >
                          Cancel
                        </Button>
                        <Button variant="primary" size="sm" type="submit">
                          Save Observation
                        </Button>
                      </div>
                    </form>
                  )}

                  {activeRow.observations.length === 0 ? (
                    <p className="text-[11.5px] text-[#6B7280]">
                      No numeric observations extracted yet. Add verified values
                      after consulting the full-text PDF.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {activeRow.observations.map((obs) => {
                        const isEditing = editingObsId === obs.id;
                        const canAdoptToSupport =
                          (obs.scientificQuantity === 'pzc' ||
                            obs.scientificQuantity === 'bet_surface_area') &&
                          obs.reportedValue !== null &&
                          supports.length > 0;
                        const isAdopting = adoptObsId === obs.id;
                        const histOpen = openHistoryObsId === obs.id;

                        return (
                          <div
                            key={obs.id}
                            className="p-2.5 bg-white border border-[#E5E7EB] rounded-[6px] space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-[11px] uppercase tracking-[0.04em] text-[#6B7280]">
                                  {obs.quantityLabel} · {obs.materialLabel}
                                </div>
                                <div className="font-mono tabular-nums text-[14px] font-semibold text-[#111827]">
                                  {formatObservationValueDisplay(obs)}
                                  {obs.isApproximate && (
                                    <span className="ml-1.5 text-[10.5px] font-normal text-[#92400E]">
                                      (approx.)
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <LitVerificationDot
                                  status={obs.verificationStatus}
                                />
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  ariaLabel={`Edit or verify ${obs.quantityLabel}`}
                                  onClick={() =>
                                    isEditing
                                      ? setEditingObsId(null)
                                      : handleStartEditObs(obs)
                                  }
                                >
                                  <Pencil className="w-3 h-3" strokeWidth={1.75} />
                                </Button>
                              </div>
                            </div>

                            <div className="text-[11px] text-[#4B5563] space-y-0.5">
                              <div>
                                <span className="text-[#6B7280]">Source:</span>{' '}
                                {formatSourceLocation(obs.sourceLocation)} ·{' '}
                                {LITERATURE_EXTRACTION_LABELS[obs.extractionMethod]}
                              </div>
                              <div>
                                <span className="text-[#6B7280]">Uncertainty:</span>{' '}
                                {obs.reportedUncertainty !== null &&
                                Number.isFinite(obs.reportedUncertainty)
                                  ? `± ${obs.reportedUncertainty} ${obs.uncertaintyUnit || obs.originalUnit}`
                                  : 'Not reported in source'}
                              </div>
                              {obs.measurementMethod && (
                                <div>
                                  <span className="text-[#6B7280]">Method:</span>{' '}
                                  {obs.measurementMethod}
                                </div>
                              )}
                              {obs.measurementContext && (
                                <div>
                                  <span className="text-[#6B7280]">Context:</span>{' '}
                                  {obs.measurementContext}
                                </div>
                              )}
                            </div>

                            {/* Action Row: Adopt to Support + Revision History */}
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {canAdoptToSupport && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAdoptObsId(isAdopting ? null : obs.id);
                                    if (!adoptSupportId && supports[0]) {
                                      setAdoptSupportId(supports[0].id);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F52BA] hover:underline cursor-pointer"
                                >
                                  <Link2 className="w-3 h-3" strokeWidth={1.75} />
                                  Adopt as Support Reference
                                </button>
                              )}
                              {(obs.revisionHistory ?? []).length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenHistoryObsId(
                                      histOpen ? null : obs.id
                                    )
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] text-[#4B5563] hover:text-[#111827] cursor-pointer"
                                >
                                  <History className="w-3 h-3" strokeWidth={1.75} />
                                  History ({(obs.revisionHistory ?? []).length})
                                </button>
                              )}
                            </div>

                            {/* Adopt to Support Confirmation Bar */}
                            {isAdopting && canAdoptToSupport && (
                              <div className="p-2 bg-[#EFF6FF] border border-[#BFDBFE] rounded-[5px] space-y-1.5">
                                <div className="text-[11px] text-[#1E3A8A]">
                                  Adopt{' '}
                                  <span className="font-mono font-semibold">
                                    {formatObservationValueDisplay(obs)}
                                  </span>{' '}
                                  as study-specific literature reference (existing
                                  experiment snapshots remain untouched):
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <select
                                    aria-label="Target support for literature reference"
                                    value={adoptSupportId}
                                    onChange={(e) =>
                                      setAdoptSupportId(e.target.value)
                                    }
                                    className={`${inputBaseClass} h-7 text-[11.5px] bg-white flex-1`}
                                  >
                                    {supports.map((s) => (
                                      <option key={s.id} value={s.id}>
                                        {s.name} ({s.composition})
                                      </option>
                                    ))}
                                  </select>
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() => {
                                      if (!adoptSupportId) return;
                                      onAdoptReferenceForSupport({
                                        supportId: adoptSupportId,
                                        field:
                                          obs.scientificQuantity === 'pzc'
                                            ? 'pzc'
                                            : 'betSurfaceArea',
                                        observationId: obs.id,
                                      });
                                      setAdoptObsId(null);
                                    }}
                                  >
                                    Confirm
                                  </Button>
                                </div>
                              </div>
                            )}

                            {/* Inline Verify / Edit Form */}
                            {isEditing && (
                              <div className="p-2.5 bg-[#F8F9FA] border border-[#D1D5DB] rounded-[5px] space-y-2">
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <FieldLabel>Value (blank = null)</FieldLabel>
                                    <input
                                      type="text"
                                      value={editObsVal}
                                      onChange={(e) =>
                                        setEditObsVal(e.target.value)
                                      }
                                      className={`${inputBaseClass} h-7 text-[11.5px] bg-white font-mono`}
                                    />
                                  </div>
                                  <div>
                                    <FieldLabel>Original Unit</FieldLabel>
                                    <input
                                      type="text"
                                      value={editObsUnit}
                                      onChange={(e) =>
                                        setEditObsUnit(e.target.value)
                                      }
                                      className={`${inputBaseClass} h-7 text-[11.5px] bg-white font-mono`}
                                    />
                                  </div>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <FieldLabel>Source Locator *</FieldLabel>
                                    <input
                                      type="text"
                                      value={editObsLocator}
                                      onChange={(e) =>
                                        setEditObsLocator(e.target.value)
                                      }
                                      className={`${inputBaseClass} h-7 text-[11.5px] bg-white`}
                                    />
                                  </div>
                                  <div>
                                    <FieldLabel>Verification Status</FieldLabel>
                                    <select
                                      value={editObsStatus}
                                      onChange={(e) =>
                                        setEditObsStatus(
                                          e.target
                                            .value as LiteratureVerificationStatus
                                        )
                                      }
                                      className={`${inputBaseClass} h-7 text-[11.5px] bg-white`}
                                    >
                                      {VERIFICATION_OPTIONS.map((v) => (
                                        <option key={v} value={v}>
                                          {LITERATURE_VERIFICATION_LABELS[v]}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                                <div>
                                  <FieldLabel>Extraction Method</FieldLabel>
                                  <select
                                    value={editObsExtraction}
                                    onChange={(e) =>
                                      setEditObsExtraction(
                                        e.target
                                          .value as LiteratureExtractionMethod
                                      )
                                    }
                                    className={`${inputBaseClass} h-7 text-[11px] bg-white`}
                                  >
                                    {EXTRACTION_METHODS.map((em) => (
                                      <option key={em} value={em}>
                                        {LITERATURE_EXTRACTION_LABELS[em]}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <FieldLabel>
                                    Revision Reason (logged non-destructively)
                                  </FieldLabel>
                                  <input
                                    type="text"
                                    value={editObsReason}
                                    onChange={(e) =>
                                      setEditObsReason(e.target.value)
                                    }
                                    placeholder="e.g., Verified against Table 2 of full-text PDF"
                                    className={`${inputBaseClass} h-7 text-[11.5px] bg-white`}
                                  />
                                </div>
                                <div className="flex justify-end gap-1.5">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setEditingObsId(null)}
                                  >
                                    Cancel
                                  </Button>
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() => handleSaveEditObs(obs)}
                                  >
                                    Save Revision
                                  </Button>
                                </div>
                              </div>
                            )}

                            {/* Non-Destructive Revision History */}
                            {histOpen && (obs.revisionHistory ?? []).length > 0 && (
                              <div className="p-2 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[4px] space-y-1 text-[10.5px] font-mono text-[#4B5563]">
                                {(obs.revisionHistory ?? []).map((rev, idx) => (
                                  <div
                                    key={`${rev.timestamp}-${idx}`}
                                    className="border-b last:border-b-0 border-[#E5E7EB] pb-1 last:pb-0"
                                  >
                                    <div className="text-[#111827]">
                                      {rev.timestamp.slice(0, 16).replace('T', ' ')}{' '}
                                      · {rev.editor} — {rev.reason}
                                    </div>
                                    <div className="text-[#6B7280]">
                                      {rev.previousSummary} → {rev.newSummary}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Author-Attributed Findings */}
                {activeRow.findings.length > 0 && (
                  <div className="space-y-1.5 pt-1 border-t border-[#E5E7EB]">
                    <div className="text-[11px] uppercase tracking-[0.05em] font-semibold text-[#4B5563]">
                      Key Author Findings ({activeRow.findings.length})
                    </div>
                    <ul className="space-y-1.5">
                      {activeRow.findings.map((f) => (
                        <li
                          key={f.id}
                          className="p-2 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[5px] text-[11.5px] space-y-0.5"
                        >
                          <div className="text-[#111827] leading-snug">
                            {f.paraphrasedFinding}
                          </div>
                          <div className="text-[10.5px] text-[#6B7280]">
                            {f.researchTopic} ·{' '}
                            {formatSourceLocation(f.supportingSourceLocation)}
                          </div>
                          {f.authorStatedLimitations && (
                            <div className="text-[10.5px] text-[#4B5563]">
                              Limitations: {f.authorStatedLimitations}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Formatted Citation Copy Block */}
                <div className="pt-2 border-t border-[#E5E7EB] text-[11px] text-[#4B5563]">
                  <div className="text-[10.5px] uppercase tracking-[0.04em] text-[#6B7280] mb-0.5">
                    Formatted Reference
                  </div>
                  <div className="p-2 bg-[#F8F9FA] border border-[#E5E7EB] rounded-[4px] font-mono text-[10.5px] leading-relaxed select-all">
                    {formatBibliographyEntry(activeRow.publication)}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-[12.5px] text-[#6B7280]">
              Select a publication to inspect verified bibliographic metadata,
              study-specific material observations, and source traceability.
            </div>
          )}
        </Panel>
      </div>

      {/* Add Publication Modal */}
      <Modal
        open={addPubOpen}
        onClose={() => setAddPubOpen(false)}
        title="Add Peer-Reviewed SEA Publication"
        description="Provide bibliographic details with a DOI or authoritative URL. Added entries remain separate from experimental records."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreatePublication} className="space-y-3">
          <div>
            <FieldLabel htmlFor="lit-title" required>
              Publication Title
            </FieldLabel>
            <input
              id="lit-title"
              type="text"
              required
              value={newPubTitle}
              onChange={(e) => setNewPubTitle(e.target.value)}
              className={inputBaseClass}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-9">
              <FieldLabel htmlFor="lit-authors" required>
                Authors (semicolon-separated)
              </FieldLabel>
              <input
                id="lit-authors"
                type="text"
                required
                placeholder="Schreier, M.; Regalbuto, J. R."
                value={newPubAuthors}
                onChange={(e) => setNewPubAuthors(e.target.value)}
                className={inputBaseClass}
              />
            </div>
            <div className="sm:col-span-3">
              <FieldLabel htmlFor="lit-year">Year</FieldLabel>
              <input
                id="lit-year"
                type="number"
                placeholder="2024"
                value={newPubYear}
                onChange={(e) => setNewPubYear(e.target.value)}
                className={`${inputBaseClass} font-mono`}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-6">
              <FieldLabel htmlFor="lit-journal" required>
                Journal / Venue
              </FieldLabel>
              <input
                id="lit-journal"
                type="text"
                required
                placeholder="Journal of Catalysis"
                value={newPubJournal}
                onChange={(e) => setNewPubJournal(e.target.value)}
                className={inputBaseClass}
              />
            </div>
            <div className="sm:col-span-3">
              <FieldLabel htmlFor="lit-vol">Volume</FieldLabel>
              <input
                id="lit-vol"
                type="text"
                value={newPubVolume}
                onChange={(e) => setNewPubVolume(e.target.value)}
                className={`${inputBaseClass} font-mono`}
              />
            </div>
            <div className="sm:col-span-3">
              <FieldLabel htmlFor="lit-pages">Pages</FieldLabel>
              <input
                id="lit-pages"
                type="text"
                value={newPubPages}
                onChange={(e) => setNewPubPages(e.target.value)}
                className={`${inputBaseClass} font-mono`}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <FieldLabel htmlFor="lit-doi">DOI (preferred)</FieldLabel>
              <input
                id="lit-doi"
                type="text"
                placeholder="10.1016/j.jcat...."
                value={newPubDoi}
                onChange={(e) => setNewPubDoi(e.target.value)}
                className={`${inputBaseClass} font-mono`}
              />
            </div>
            <div>
              <FieldLabel htmlFor="lit-url">Authoritative URL</FieldLabel>
              <input
                id="lit-url"
                type="url"
                placeholder="https://doi.org/..."
                value={newPubUrl}
                onChange={(e) => setNewPubUrl(e.target.value)}
                className={`${inputBaseClass} font-mono`}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <FieldLabel htmlFor="lit-type">Publication Type</FieldLabel>
              <select
                id="lit-type"
                value={newPubType}
                onChange={(e) =>
                  setNewPubType(e.target.value as LiteraturePublicationType)
                }
                className={inputBaseClass}
              >
                {PUBLICATION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {LITERATURE_PUBLICATION_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="lit-access">Full-Text Access</FieldLabel>
              <select
                id="lit-access"
                value={newPubAccess}
                onChange={(e) =>
                  setNewPubAccess(e.target.value as LiteratureFullTextAccess)
                }
                className={inputBaseClass}
              >
                <option value="institutional_or_subscription_pdf">
                  Subscription PDF (User Verified)
                </option>
                <option value="open_access_full_text">
                  Open-Access Full Text
                </option>
                <option value="abstract_and_secondary_metadata">
                  Abstract &amp; Metadata Only
                </option>
              </select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="lit-tags">
              Topics / Material Tags (comma-separated)
            </FieldLabel>
            <input
              id="lit-tags"
              type="text"
              placeholder="Pt, SiO2, PZC, uptake survey"
              value={newPubTags}
              onChange={(e) => setNewPubTags(e.target.value)}
              className={inputBaseClass}
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
            <Button variant="secondary" onClick={() => setAddPubOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              disabled={!newPubTitle.trim() || (!newPubDoi.trim() && !newPubUrl.trim())}
            >
              Add Publication
            </Button>
          </div>
        </form>
      </Modal>

      {/* Structured Literature JSON Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => {
          setImportOpen(false);
          setImportText('');
        }}
        title="Import Structured Literature Dataset (JSON)"
        description="Validates DOIs, observation IDs, required source locations, finite numeric values with original units, and strict null missing-value semantics. Never silently merges or overwrites existing records."
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileUpload}
              className="hidden"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
              Choose JSON File
            </Button>
            <span className="text-[11px] text-[#6B7280] font-mono">
              Format: sea-workbench-literature-dataset
            </span>
          </div>

          <textarea
            rows={7}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='Paste JSON containing { "publications": [...], "observations": [...] }'
            aria-label="Literature import JSON payload"
            className={`${inputBaseClass} font-mono text-[11.5px]`}
          />

          {importValidation && (
            <div
              className={`p-2.5 rounded-[6px] border text-[12px] space-y-1.5 ${
                importValidation.valid
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              <div className="flex items-center gap-1.5 font-medium">
                {importValidation.valid ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Validation passed: {importValidation.acceptedPublications.length}{' '}
                    publication(s), {importValidation.acceptedMaterials.length}{' '}
                    material(s), {importValidation.acceptedObservations.length}{' '}
                    observation(s), {importValidation.acceptedFindings.length}{' '}
                    finding(s) ready to import.
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    Import blocked ({importValidation.errors.length} validation
                    error{importValidation.errors.length === 1 ? '' : 's'}):
                  </>
                )}
              </div>
              {importValidation.errors.length > 0 && (
                <ul className="list-disc pl-5 text-[11.5px] space-y-0.5">
                  {importValidation.errors.slice(0, 6).map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              )}
              {importValidation.warnings.length > 0 && (
                <ul className="list-disc pl-5 text-[11px] text-[#92400E] space-y-0.5">
                  {importValidation.warnings.slice(0, 4).map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
            <Button
              variant="secondary"
              onClick={() => {
                setImportOpen(false);
                setImportText('');
              }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!importValidation?.valid}
              onClick={() => {
                if (!importValidation?.valid) return;
                onImportRecords(importValidation);
                setImportOpen(false);
                setImportText('');
              }}
            >
              Confirm Import
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteConfirmPub)}
        onCancel={() => setDeleteConfirmPub(null)}
        title="Remove Literature Publication"
        message={
          deleteConfirmPub
            ? `Remove "${formatAuthorYearCitation(deleteConfirmPub)}" and its linked observations from the active literature database? Existing finalized reports and historical material snapshots will remain completely intact.`
            : ''
        }
        confirmLabel="Remove"
        onConfirm={() => {
          if (deleteConfirmPub) {
            onDeletePublication(deleteConfirmPub.id);
            setDeleteConfirmPub(null);
          }
        }}
      />
    </div>
  );
}
