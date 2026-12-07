# Changelog — SEA Workbench

All notable changes to SEA Workbench are documented in this file.

---

## [1.0.0-rc.5] — 2026-12-07

Researcher acceptance candidate retaining the verified Phase 10.4B M-01–M-04 equations. Engine `1.0.0-rc.5-phase10.4b-r1`; workspace/experiment schema `7.0.0` prevents older 6.x readers from silently losing scientific metadata. Legacy imports and RC.4/hotfix/Phase 10.4B frozen capabilities/provenance are preserved.

- Added compact per-element native-metal conclusion/evidence controls in existing trial and survey details; unknown/known risk blocks new-metal attribution while preserving apparent depletion.
- Clarified numerical entry units and the calculated reference ratio; no new workspace or dependencies.
- Added strict future-version rejection, JSON/report preservation coverage, release evidence and a practical laboratory acceptance guide.
- See [release notes](docs/RELEASE_NOTES_v1.0.0-rc.5.md) and [the gate](docs/RC5_READINESS_GATE.md) for verification and packaging limits. No push/deployment, experimental validation, stable-release or Excel-replacement claim.

## [1.0.0-rc.4] — 2026-12-02

### Release Consolidation Summary
Consolidates **Phases 8, 8.1, 8.2, 9.0, 9.1, 9.2, and 9.3** into **SEA Workbench `v1.0.0-rc.4`** while preserving Workspace Schema **`6.0.0`** and advancing the Calculation Engine to **`1.0.0-rc.4`**. Historical calculation engine identifiers (`calcEngineVersion`) on existing experiment snapshots, analysis snapshots, and finalized reports are strictly preserved without retroactive overwriting.

### Added & Improved
- **Simplified Data-First Interface (Phase 8 & 8.1):**
  - Streamlined primary sidebar navigation to 7 core workspaces (`Experiments`, `Planning`, `Survey Data`, `Analytical Data`, `Analytics`, `Reports`, `Materials`).
  - Selecting or creating an experiment opens directly into `Survey Data` measurement entry.
  - Relocated Snapshots & Revisions, Unified Sample Registry, Consolidated Review Center, and Research Timeline into on-demand drawers.
  - Added immediate header metadata editing (Title, Status, Researcher, Date, Support, Precursor, Surface Loading, Temperature) and direct `New Blank Dataset` / `New Blank Session` actions.
- **Spreadsheet Interaction & Atomic Undo/Redo Engine (Phase 8.2 & 9.0):**
  - Added shared spreadsheet engine (`src/domain/spreadsheet/spreadsheetEngine.ts` and `src/hooks/useSpreadsheetTable.ts`) across `Survey Data` and `Analytical Data` sample measurement tables.
  - Implemented keyboard cell navigation (Arrows, `Tab`/`Shift+Tab`, `Enter`/`Shift+Enter`, `Home`/`End`, `F2` edit mode, `Escape` cancel, `Delete`/`Backspace` clear to `null`), rectangular shift/drag range selection, `Ctrl/Cmd+D` Fill Down, Excel-compatible TSV copy (`Ctrl/Cmd+C`), and validated multi-cell paste preview (`Ctrl/Cmd+V`).
  - Added bounded 50-step atomic Undo/Redo (`Ctrl/Cmd+Z` / `Ctrl/Cmd+Y`) for cell edits, rectangular pastes, clears, fill-down, row additions, and analytical-to-survey concentration synchronization.
- **Mathematical Hardening & Scientific Functionality Assessment (Phase 9.0):**
  - Hardened spreadsheet numeric validation to reject non-numeric strings, `NaN`, and `Infinity`, enforce pH bounds ($[0, 14]$), and block non-negative violations on concentrations, masses, volumes, uptake, and dilution factors (> 0).
  - Updated `CALC_ENGINE_VERSION` to `1.0.0-rc.4` to reflect mathematical hardening, analytical linkage status resolution, and live workflow summary derivations while preserving historical calculation provenance on existing records.
  - Documented the authoritative boundary between implemented mathematical calculations and deferred laboratory models in `docs/SCIENTIFIC_FUNCTIONALITY_ASSESSMENT_PHASE_9_0.md`.
- **Scientific Workflow Integration & Manual Work Reduction (Phase 9.1):**
  - Added preview-first individual and batch synchronization of eligible analytical concentrations ($C_0$, $C_f$) into linked Survey Data rows (`resolveAnalyticalToSurveySyncCandidates`, `buildSyncedSurveyMeasurements`).
  - Added collapsible live derived numerical summary strips in `Survey Data` ($\Delta\text{pH}$, replicate group statistics, analytical sync status) and `Analytical Data` (OLS calibration slope, intercept, $R^2$, SEE, residual diagnostics, qualifier and linkage breakdown).
  - Added one-click bidirectional jump navigation between linked `Survey Data` and `Analytical Data` rows with target row highlight.
- **Curated SEA Literature Database & Evidence Quality Governance (Phase 9.2 & 9.3):**
  - Integrated a curated, source-traced SEA & oxide/carbon PZC literature database (`CURATED_LITERATURE_SEED_VERSION = '2026.12-phase9.3'`) under `Materials → Literature` containing **18 DOI-verified publications**, **14 study/lot-specific material records**, **38 observations**, and **19 author-attributed research findings**.
  - Enforced 4-dimension evidence classification separating bibliographic verification (`doi_metadata_verified`), full-text access (`open_access_full_text` vs. `abstract_and_secondary_metadata`), extraction method (`direct_reported_value` vs. `abstract_or_secondary_summary`), and observation verification (`25` `source_checked`, `12` `needs_review`, `1` `source_unavailable` null gap marker).
  - Explicitly distinguished primary experimental measurements from author-cited literature reference values and commercial supplier specifications inside open-access articles, and classified material lot/grade variability vs. cross-study conflicts vs. surface-treatment differences in `auditLiteratureDatabaseIntegrity()`.
  - Added non-pooled side-by-side literature comparison in `Analytics → Published Literature`, traceable support PZC/BET adoption in `Materials → Supports`, BibTeX/RIS/JSON export & validated JSON import, and immutable `literatureCitationsSnapshot` freezing in finalized Lab Reports.

---

## [1.0.0-rc.3] — 2026-12-01

- Completed five UI/UX corrective batches: scientific unit casing (`mL`, `µmol/m²`, `m²/g`, `m²/L`, `wt%`, `pH`), figure deduplication across multi-dataset and multi-session views, unified report section ordering in live preview and print/PDF output, standalone SVG/PNG figure exports, and responsive modal/mobile drawer ergonomics.

---

## [1.0.0-rc.2] — 2026-11-28

- Completed Phase 7 release engineering, migration hardening (`v1.0.0`–`v5.0.0` to `v6.0.0`), storage diagnostics, and reproducibility audit checks.

---

## [1.0.0-rc.1] — 2026-11-24

- Initial release candidate integrating Phases 1–6 (Experiments, Materials & Snapshots, Multi-Dataset Uptake & PZC Survey, Multi-Session Analytical Chemistry, Research Workflow & Reproducibility, and Cross-Experiment Research Analytics).
