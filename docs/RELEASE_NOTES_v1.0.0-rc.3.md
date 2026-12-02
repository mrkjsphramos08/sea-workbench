# SEA Workbench — Release Notes & Changelog (v1.0.0-rc.3)

**Application Version:** `1.0.0-rc.3`  
**Workspace Schema Version:** `6.0.0` (unchanged; backward-compatible migrations `1.0.0` → `6.0.0` preserved)  
**Calculation Engine Version:** `1.0.0-rc.2-release-candidate` (unchanged; no scientific algorithm modifications)  
**Release Date:** November 2026  

---

## 1. Release Summary

`v1.0.0-rc.3` consolidates the evidence-based UI/UX, accessibility, responsive layout, scientific typography, and A4 report presentation fixes identified in the multi-viewport browser audit of `v1.0.0-rc.2`. All verified scientific calculations (`src/domain/calculations/*`), local persistence and schema migrations (`src/services/persistence/*`), backup/ZIP/chart export pipelines (`src/services/import-export/*`), finalized cross-experiment snapshot isolation (`resolveFinalizedReportContext`), and all 67 automated tests remain preserved.

---

## 2. Changelog by Implementation Batch

### Batch 1 — Global Design System, Shell & Shared Primitives
- **Files modified:** `app/globals.css`, `src/components/ui/Primitives.tsx`, `src/components/layout/TopBar.tsx`, `src/components/layout/Sidebar.tsx`, `src/app/SEAWorkbenchApp.tsx`
- Enforced single-line ellipsis rendering on native `<select>` elements, standardized Laboratory Cobalt (`#0F52BA`) focus outlines, and enforced light-mode-only color scheme.
- Replaced low-contrast `#9CA3AF` text/placeholders with WCAG-compliant `#6B7280`.
- Added mobile and tablet (`< lg`) slide-over navigation drawer with backdrop click and `Escape` dismissal, plus compact quick-action buttons (`Save Run`, `Load / Backup`, `Print Report`, `Guide & Scope`).
- Updated `TopBar` with an Experiment Switcher dropdown, cross-platform `Ctrl+K` shortcut badge (replacing `⌘K`), adaptive action collapsing across breakpoints without button clipping, and single `<header>` (`banner`) landmark discipline.
- Added skip-to-main-content link, `aria-modal` / `aria-labelledby` / `Escape` / focus-restoration handling on shared `Modal`, shared `handleTabListKeyDown` keyboard navigation helper (`ArrowLeft`, `ArrowRight`, `Home`, `End`), human-readable formatting helpers (`formatQualityStatus`, `formatProvenanceLabel`, `STALENESS_LABELS`, `TARGET_KIND_LABELS`, `MATRIX_GRANULARITY_LABELS`), and stacked mobile `WorkspaceHeader` layout.

### Batch 2 — Experiment Library, Batch & Planning, Databases, Bench Runner, Overview & Global Modals
- **Files modified:** `src/features/experiments/NewExperimentModal.tsx`, `src/features/experiments/ExperimentLibrary.tsx`, `src/features/batch-synthesis/BatchSynthesisWorkspace.tsx`, `src/features/databases/DatabasesWorkspace.tsx`, `src/features/bench-runner/BenchRunnerWorkspace.tsx`, `src/features/overview/ExperimentOverviewWorkspace.tsx`, `src/features/overview/SampleRegistryTab.tsx`, `src/features/overview/ResearchTimelineTab.tsx`, `src/features/overview/SnapshotsRevisionTab.tsx`, `src/features/overview/ResearchReviewCenterTab.tsx`, `src/features/search/WorkspaceSearchModal.tsx`, `src/features/documentation/DocumentationModal.tsx`
- Defaulted New Experiment modal project assignment cleanly, wired explicit `htmlFor`/`id` and `aria-label` associations across all inputs/selects/textareas, and added roving `tabIndex` + arrow-key support on Overview and Documentation tablists.
- Removed CSS `uppercase` from all table headers, added `scope="col"` and keyboard-focusable horizontal scroll regions, and fitted Experiment Library table columns and action buttons cleanly inside desktop (`1280px`–`1440px`) viewports without clipping the `Actions` column.
- Updated `DocumentationModal` to document `v1.0.0-rc.3` release notes and scope boundaries.

### Batch 3 — Uptake & PZC Survey Workspace & Analytical Chemistry Workspace
- **Files modified:** `src/features/uptake-survey/UptakeSurveyWorkspace.tsx`, `src/features/uptake-survey/MeasurementDataTab.tsx`, `src/features/uptake-survey/StatisticalAnalysisTab.tsx`, `src/features/uptake-survey/FiguresComparisonTab.tsx`, `src/features/uptake-survey/CsvImportModal.tsx`, `src/features/uptake-survey/ResearchInterpretationTab.tsx`, `src/features/analytical/DilutionStandardsWorkspace.tsx`, `src/features/analytical/AnalyticalOverviewTab.tsx`, `src/features/analytical/CalibrationRegressionTab.tsx`, `src/features/analytical/SampleMeasurementsTab.tsx`, `src/features/analytical/DilutionRecordsTab.tsx`, `src/features/analytical/AnalyticalFiguresComparisonTab.tsx`, `src/features/analytical/InstrumentImportModal.tsx`, `src/features/analytical/QualityReviewTab.tsx`
- Removed CSS `uppercase` from all survey and analytical table headers to preserve exact SI unit and chemical symbol casing (`µmol/m²`, `mL`, `m²/L`, `pHi`, `pHf`, `ΔpH`, `ppm`, `mg/L`).
- Replaced raw status/provenance enums with human-readable labels, wired accessible labels on all editable grid/filter/modal inputs, added keyboard tablist navigation, and preserved standalone SVG and high-resolution PNG export controls in both Figure Studios.

### Batch 4 — Research Analytics & Measurement Uncertainty Workspace
- **Files modified:** `src/features/analytics/ResearchAnalyticsWorkspace.tsx`
- Removed redundant outer padding and leaked `Phase 6` eyebrow text; added keyboard-navigable 4-tab `role="tablist"` and explicit accessible labels across scope, comparison, uncertainty, propagation, and matrix controls.
- Corrected `"Mixed Provenance Active"` banner logic so demo-only workspaces display only the synthetic demonstration scope notice rather than a false mixed-provenance warning.
- Disambiguated box-plot labels (`experimentId · datasetOrSessionId` with surface loading, sample size, and unit subtitles) so `DS-UPT-01` and `DS-UPT-02` render distinctly.
- Replaced raw enum strings (`synthetic_demo`, `saved_current`, `requires_regeneration`, `source_unavailable`, granularity/target-kind codes) with human-readable labels, improved Uncertainty propagation table spacing and HTML subscripts (`xᵢ`, `u(xᵢ)`, `cᵢ`, `r₁₂`), centered the empty Research Comparison Matrix state, and made the Matrix `recordId` column sticky on horizontal scroll.

### Batch 5 — A4 Lab Report Workspace & Print Presentation
- **Files modified:** `src/features/reports/LabReportWorkspace.tsx`
- Removed CSS `uppercase` from all 11 report tables and added `scope="col"` and `overflow-x-auto print:overflow-visible` wrappers so SI units (`µmol/m²`, `mL`, `m²/L`, `pHi`, `pHf`, `ΔpH`, `ppm`) render with exact scientific casing in screen preview and print CSS.
- Deduplicated default dataset/session figures against identical selected saved figures while preserving distinct saved figures.
- Wired `activeSectionOrder` across all 15 report sections inside `<article>` with dynamic section numbering and `data-report-section` attributes, while preserving `resolveFinalizedReportContext` and frozen cross-experiment snapshot isolation.
- Collapsed secondary report customization controls into a toggleable drawer (`Customize Report Content & Metadata`) while keeping Report View, Planning/Post-Experiment mode tabs, and all 6 Report Type Presets immediately accessible above the A4 preview.
- Replaced raw measurement qualifier and quality status enum strings in rendered report tables with human-readable labels, and replaced the inner A4 `<header>` element with `<div>` to maintain single-banner landmark compliance.

---

## 3. Version Metadata Consistency
- `package.json`: `1.0.0-rc.3`
- `src/domain/models/types.ts`: `APP_VERSION = '1.0.0-rc.3'`, `WORKSPACE_SCHEMA_VERSION = '6.0.0'`, `EXPERIMENT_DATA_VERSION = '6.0.0'`, `CALC_ENGINE_VERSION = '1.0.0-rc.2-release-candidate'`
- `docs/USER_GUIDE.md` & `src/features/documentation/DocumentationModal.tsx`: aligned to `v1.0.0-rc.3`
