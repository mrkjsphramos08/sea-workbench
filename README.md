# SEA Workbench

**Version:** `1.0.0-rc.5` (researcher acceptance candidate)  
**Workspace Schema Version:** `7.0.0`  
**Calculation Engine Version:** `1.0.0-rc.5-phase10.4b-r1`  
**Curated Literature Corpus Version:** `2026.12-phase9.3`

SEA Workbench is a local-first scientific research workbench for **Strong Electrostatic Adsorption (SEA)** catalyst preparation, oxide/carbon support Point of Zero Charge (PZC) characterization, uptake survey recording, analytical instrument measurement tracking, curated SEA literature comparison, and reproducible A4 laboratory reporting.

---

## 1. Core Capabilities (`v1.0.0-rc.5`)

### Simplified Data-First Interface (Phase 8 & 8.1)
- **7 Primary Workspaces:** `Experiments`, `Planning`, `Survey Data`, `Analytical Data`, `Analytics`, `Reports`, and `Materials`.
- **Direct Table Entry:** Selecting or creating an experiment opens directly into its primary measurement table (`Survey Data`) with zero intermediary administrative dashboards.
- **Secondary Drawers:** Snapshots & Revisions, Unified Sample Registry, Review Center, Research Timeline, and Material Characterization References open on demand via top-bar or drawer controls without cluttering the primary canvas.

### Spreadsheet Keyboard, Clipboard & Atomic Undo/Redo Engine (Phase 8.2 & 9.0)
- **Excel-Style Keyboard Navigation:** Arrow keys, `Tab` / `Shift+Tab`, `Enter` / `Shift+Enter`, `Home` / `End`, `F2` (or double-click) for in-cell cursor editing, `Escape` to cancel uncommitted edits, and `Delete` / `Backspace` to clear cells to `null` (never `0`).
- **Rectangular Selection & Fill Down:** Shift-click or drag to select rectangular cell ranges; `Ctrl/Cmd+D` or `Fill Down` copies the top cell of each selected column downward.
- **TSV Clipboard Copy & Validated Paste Preview:** `Ctrl/Cmd+C` copies selected ranges as tab-delimited text compatible with Microsoft Excel. Multi-cell paste (`Ctrl/Cmd+V` or `Paste TSV`) validates every target cell and opens a preview modal when invalid tokens, protected columns, or row expansions are detected.
- **Atomic Undo/Redo (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Y`):** Up to 50 bounded history steps per active table, restoring multi-cell pastes, batch clears, and row additions as single atomic operations.

### Scientific Measurement Validation & Analytical-to-Survey Synchronization (Phase 8.1, 9.0 & 9.1)
- **Strict Null & Qualifier Semantics:** Empty cells remain `null`; zero (`0`) is preserved only when explicitly entered. Analytical measurements support 9 explicit qualifiers (`valid_numeric`, `valid_zero`, `missing`, `not_measured`, `not_detected`, `below_lod`, `below_loq`, `instrument_invalid`, `excluded_by_user`).
- **Honest Linkage Statuses:** Survey-to-analytical linkage distinguishes `Aligned`, `Discrepancy`, `Awaiting Survey Entry`, `Analytical Value Missing`, `Stage Mismatch`, `Unit Mismatch`, `Unlinked`, and `Ambiguous Match`.
- **Preview-First Analytical-to-Survey Sync:** Eligible valid analytical concentrations ($C_0$, $C_f$) can be previewed and applied to linked Survey Data rows individually or in batch, updating the atomic Undo/Redo history and recording provenance.
- **Live Derived Numerical Summaries:** Collapsible live strips in `Survey Data` and `Analytical Data` display real-time $\Delta\text{pH} = \text{pH}_f - \text{pH}_i$, replicate group statistics ($n$, mean, SD, %RSD, median, IQR), linkage status counts, and OLS linear calibration parameters ($y = mx + b$, $R^2$, SEE, residual diagnostics).

### Curated SEA Literature Database & Evidence Quality Governance (Phase 9.2 & 9.3)
- **Curated Baseline (`2026.12-phase9.3`):** Ships with **18 DOI-verified publications** (1978–2026), **14 study/lot-specific material records**, **38 value-level observations**, and **19 author-attributed research findings**.
- **4-Dimension Evidence Classification:** Every literature record separates:
  1. Bibliographic status (`doi_metadata_verified`, `url_verified`, `unverified`)
  2. Full-text access (`open_access_full_text`, `institutional_or_subscription_pdf`, `abstract_and_secondary_metadata`, `abstract_only`, `unavailable`)
  3. Extraction method (`direct_reported_value`, `published_supplementary_data`, `figure_digitized_approximate`, `qualitative_author_statement`, `abstract_or_secondary_summary`, `externally_supplied_record`)
  4. Scientific verification status (`source_checked`, `needs_review`, `source_unavailable`, `unreviewed`, `corrected_or_superseded`)
- **Non-Pooled Side-by-Side Comparison & Report Citations:** Researchers can compare compatible experimental and published observations side-by-side in `Analytics → Published Literature` without statistical pooling, adopt study-specific literature PZC/BET values onto Support records with full DOI provenance, export BibTeX/RIS citations, and freeze immutable citation snapshots into finalized Lab Reports.

---

## 2. Scientific Scope & Deferred Calculation Boundaries

SEA Workbench strictly separates **implemented calculations** from **deferred laboratory-facing models**:

| Area | Implemented in `v1.0.0-rc.5` | Explicitly Deferred (Not Computed) |
| --- | --- | --- |
| **Uptake & PZC Survey** | $\Delta\text{pH} = \text{pH}_f - \text{pH}_i$, replicate descriptive statistics ($n$, mean, SD, SEM, %RSD, Type 7 quartiles, IQR, unscaled MAD, Tukey $1.5 \times \text{IQR}$ flags), analytical linkage & batch concentration sync, source-linked qualified inferred uptake with recorded values preserved, SVG/PNG figure generation | automated PZC zero-crossing interpolation, Langmuir/Freundlich isotherm fitting, Revised Physical Adsorption (RPA) modeling |
| **Analytical Chemistry** | Exploratory OLS linear calibration ($y = mx + b$, $R^2$, RSS, TSS, SEE, residuals), dilution factor tracking, 9-state measurement qualifiers, analytical replicate summaries | Calibration back-calculation of unknown sample concentrations, `% Recovery`, blank subtraction, automated MDL/LOD/LOQ estimation, weighted ($1/x, 1/x^2$) regression |
| **Batch Planning** | M-01 support sizing/SL, M-02 elemental solid/stock and nominal offered-density dosing, qualified M-03 depletion/weight loading, M-04 molar/mass ratios; supplier → measured BET refinement; native-metal evidence controls | M-05–M-07, native-content correction/digestion, sequential aggregates, monolayer capacity bounds, operational recipe predictions |
| **Cross-Experiment & Literature Analytics** | ID-aligned paired differences ($d_i = y_i - x_i$), exploratory Pearson $r$ & Spearman $\rho$, GUM first-order uncertainty propagation, non-pooled side-by-side literature comparison | Hypothesis tests ($p$-values, ANOVA), pooling experimental with published literature data, automated reaction condition recommendations |

---

## 3. Development & Verification

```bash
# Recorded verification environment: Node 24.19.0, Bun 1.4.5
bun install --frozen-lockfile

# Run 234 tests: 219 pass, 15 explicit unsupported/deferred skips
# tsx is pinned to 4.23.15 in devDependencies and bun.lock.
bun run test

# Run TypeScript type checking
bun run typecheck

# Run ESLint validation
bun run lint

# Build production bundle
bun run build
```

## 4. Documentation Index

- [`CHANGELOG.md`](./CHANGELOG.md) — Chronological release history through `v1.0.0-rc.5`.
- [`docs/USER_GUIDE.md`](./docs/USER_GUIDE.md) — Practical researcher user guide.
- [`docs/RELEASE_NOTES_v1.0.0-rc.4.md`](./docs/RELEASE_NOTES_v1.0.0-rc.4.md) — Consolidated release notes for `v1.0.0-rc.4`.
- [`docs/SCIENTIFIC_FUNCTIONALITY_ASSESSMENT_PHASE_9_0.md`](./docs/SCIENTIFIC_FUNCTIONALITY_ASSESSMENT_PHASE_9_0.md) — Mathematical verification and implemented vs. deferred calculation boundary ledger.
- [`docs/SEA_LITERATURE_CURATION_LEDGER_PHASE_9_3.md`](./docs/SEA_LITERATURE_CURATION_LEDGER_PHASE_9_3.md) — Programmatically verified literature corpus and evidence classification ledger.

RC.5 preserves the verified Phase 10.4B equations. Schema 7 prevents older 6.x readers from silently losing scientific context; legacy schema 1.0.0–6.0.0 imports remain supported and frozen snapshots retain their captured versions. Do not relabel schema-7 backups to import them into older apps.

Start with [the quick acceptance guide](docs/RESEARCHER_QUICK_ACCEPTANCE_GUIDE.md). See [RC.5 release notes](docs/RELEASE_NOTES_v1.0.0-rc.5.md), [the readiness gate](docs/RC5_READINESS_GATE.md) and [the consolidation report](docs/RC5_RELEASE_CONSOLIDATION_REPORT.md) for verification, packaging and remaining limits. RC.5 is not experimental validation or full Excel replacement approval.

For Windows builds, use a physical project-local dependency installation on the same drive. A cross-drive `node_modules` junction prevents webpack resolution; a same-drive junction can compile but fail standalone packaging on symlink permissions. No administrator or security-policy change is required. See the consolidation report for separately recorded compilation, production serving, standalone packaging and Vercel status.

