# SEA Workbench — Release Notes (`v1.0.0-rc.4`)

- **Application Version:** `1.0.0-rc.4`
- **Workspace Schema Version:** `6.0.0` (preserved; backward-compatible with `1.0.0`–`6.0.0`)
- **Calculation Engine Version:** `1.0.0-rc.4` (updated to reflect Phases 8.1, 9.0, and 9.1 mathematical and workflow calculations; historical `calcEngineVersion` identifiers preserved on existing snapshots and finalized reports)
- **Curated Literature Corpus Version:** `2026.12-phase9.3` (preserved)
- **Automated Verification Suite:** `97` passing tests (`src/tests/workbench.test.ts`)

---

## 1. Release Overview

`v1.0.0-rc.4` consolidates **Phases 8 through 9.3** into a cohesive release candidate focused on researcher speed, data-first usability, spreadsheet interaction efficiency, mathematical integrity, cross-workspace workflow integration, and source-traced Strong Electrostatic Adsorption (SEA) literature comparison.

---

## 2. Consolidated Capabilities (Phases 8 – 9.3)

### 2.1 Simplified Data-First Interface (Phases 8 & 8.1)
- **7 Primary Workspaces:** `Experiments`, `Planning`, `Survey Data`, `Analytical Data`, `Analytics`, `Reports`, and `Materials`.
- **Direct Measurement Entry:** Opening or creating an experiment lands immediately in `Survey Data` rather than an intermediary administrative overview.
- **On-Demand Secondary Tools:** Snapshots & Revisions, Unified Sample Registry, Consolidated Review Center, Research Timeline, and Material Characterization References are accessible from compact top-bar drawers without crowding the primary table viewport.
- **Fast Dataset & Session Creation:** Direct `New Blank Dataset` and `New Blank Session` buttons allow immediate blank table creation without modal wizard overhead.

### 2.2 Spreadsheet Keyboard, Clipboard & Atomic Undo/Redo Engine (Phases 8.2 & 9.0)
- **Keyboard Navigation & Editing:** Arrow keys, `Tab` / `Shift+Tab`, `Enter` / `Shift+Enter`, `Home` / `End`, `F2` in-cell edit mode, `Escape` cancel, and `Delete` / `Backspace` clear to `null`.
- **Rectangular Range Selection & Fill Down:** Shift-click or mouse-drag range selection with `Ctrl/Cmd+D` (or `Fill Down` toolbar button) to propagate top-row values downward.
- **Excel-Compatible TSV Copy & Validated Paste Preview:** `Ctrl/Cmd+C` copies selected cells as tab-separated values. Multi-cell paste (`Ctrl/Cmd+V` or `Paste TSV`) validates all target cells before committing and opens an explicit preview modal when invalid tokens, protected columns, or automatic row expansions occur.
- **Atomic Undo/Redo (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Y`):** Up to 50 bounded history states per active table, restoring multi-cell pastes, clears, fill-down operations, and batch analytical synchronizations in one step.

### 2.3 Scientific Measurement Validation & Analytical-to-Survey Synchronization (Phases 8.1, 9.0 & 9.1)
- **Strict Null vs. Zero & 9-State Qualifiers:** Blank inputs remain `null`; explicit `0` is preserved as `valid_zero`. Analytical sample rows support 9 qualifiers (`valid_numeric`, `valid_zero`, `missing`, `not_measured`, `not_detected`, `below_lod`, `below_loq`, `instrument_invalid`, `excluded_by_user`).
- **Physical Domain Validation:** Enforces pH bounds ($[0, 14]$), non-negative concentrations/masses/volumes/uptakes ($\ge 0$), positive dilution factors ($> 0$), and blocks non-numeric strings from numeric fields.
- **Corrected Linkage Statuses:** `resolveSurveyAnalyticalLinks` accurately distinguishes `Aligned`, `Discrepancy`, `Awaiting Survey Entry`, `Analytical Value Missing`, `Stage Mismatch`, `Unit Mismatch`, `Unlinked`, and `Ambiguous Match` (never displaying `Aligned` when both concentrations are blank).
- **Preview-First Analytical-to-Survey Sync:** Researchers can preview and synchronize eligible analytical concentrations ($C_0$, $C_f$) into linked Survey Data rows individually or in batch (`Sync to Survey`), with full undo support and provenance logging.
- **Bidirectional Cross-Workspace Navigation:** Clicking linkage pills in `Survey Data` or `Analytical Data` jumps directly to the linked counterpart record and highlights the target row.

### 2.4 Live Derived Numerical Summaries (Phase 9.1)
- **Survey Data Live Summary Strip:** Real-time $\Delta\text{pH} = \text{pH}_f - \text{pH}_i$, replicate group statistics ($n$, mean, SD, %RSD, median, IQR), and analytical linkage summary counts.
- **Analytical Data Live Summary Strip:** Real-time OLS calibration regression parameters ($y = mx + b$, $R^2$, SEE, residual flags), measurement qualifier breakdown, and sync readiness counts.

### 2.5 Curated SEA Literature Database, Evidence Classifications & Report Citations (Phases 9.2 & 9.3)
- **Curated Baseline (`2026.12-phase9.3`):** **18 DOI-verified publications**, **14 study/lot-specific material records**, **38 observations** (`25` `source_checked` from directly inspected open-access Europe PMC full-text XML, `12` `needs_review` from abstract/secondary summaries of subscription articles, `1` `source_unavailable` explicit `null` gap marker), and **19 author-attributed research findings**.
- **Secondary/Cited Value & Variability Classification:** Author-cited literature reference values (e.g., ST-01 anatase $\text{TiO}_2$ PZC = 6.3 pH cited in Matsuo & Urakawa 2025) and supplier specifications (BET = 300 $\text{m}^2/\text{g}$) are explicitly distinguished from primary experimental measurements performed within a study. `auditLiteratureDatabaseIntegrity()` programmatically classifies value spreads into commercial lot/grade variability, cross-study/secondary conflicts, and intentional surface-treatment differences.
- **Non-Pooled Comparison & Immutable Report Citations:** Side-by-side comparison in `Analytics → Published Literature` never pools published values with user experimental data. Selected literature references in `Reports` are frozen into `literatureCitationsSnapshot` upon report finalization so historical reports remain reproducible even if the live literature database is later edited.

---

## 3. Scientific Scope Limitations (Implemented vs. Deferred Calculations)

SEA Workbench enforces a strict governance boundary between verified implemented mathematics and deferred laboratory models:
- **Implemented:** $\Delta\text{pH}$, descriptive and non-parametric statistics (mean, SD, SEM, %RSD, Type 7 quartiles, IQR, unscaled MAD, Tukey $1.5 \times \text{IQR}$ outlier flags), exploratory OLS linear calibration ($y = mx + b$, $R^2$, RSS, TSS, SEE, residuals), ID-aligned paired differences, Pearson $r$ and Spearman $\rho$ correlations, and GUM first-order linear/multiplicative uncertainty propagation.
- **Deferred (Not Computed):** Automated metal uptake calculation from raw concentrations ($q = \frac{(C_0 - C_f)V}{M \cdot m \cdot S_{\text{BET}}}$), automated PZC zero-crossing interpolation, calibration back-calculation of unknown sample concentrations, `% Recovery`, blank subtraction, automated LOD/LOQ estimation, batch synthesis stoichiometry/surface-loading dosing formulas, isotherm fitting, and Revised Physical Adsorption (RPA) electrostatic modeling.
- **Release Governance Note:** `v1.0.0-rc.4` is a Release Candidate intended for practical researcher acceptance testing by the project owner before declaring stable `v1.0.0` release status.
