# SEA Workbench — Researcher User Guide (`v1.0.0-rc.5`)

**Application Version:** `1.0.0-rc.5`  
**Workspace Schema Version:** `7.0.0`  
**Calculation Engine Version:** `1.0.0-rc.5-phase10.4b-r1`  
**Curated Literature Corpus Version:** `2026.12-phase9.3`

---

## 1. Purpose & Scientific Scope

SEA Workbench is a local-first research workbench for **Strong Electrostatic Adsorption (SEA)** catalyst preparation, oxide/carbon Point of Zero Charge (PZC) characterization, equilibrium pH and uptake survey recording, analytical chemistry measurement management, curated SEA literature comparison, and A4 laboratory report generation.

For a practical experiment, start with the [RC.5 quick acceptance guide](RESEARCHER_QUICK_ACCEPTANCE_GUIDE.md). Planning → Plan now contains support sizing, solid/stock and nominal offered-density preparation. Results shows apparent depletion and qualified inferred uptake, surface density, primary metal+support wt% and explicit molar/mass ratios. Per-element native-metal assessment and evidence are beside each result's existing details. Survey Data can select source-linked inferred uptake while preserving recorded values. Missing evidence remains unavailable.

Supplier BET is preliminary; measured matching-lot BET refines eligible area-based results without changing actual doses or retained mass. The plan stays pinned until explicit revision. Export schema-7 JSON for restoration using RC.5; imports from 1.0.0–6.0.0 are supported. Older apps reject schema 7. Frozen reports preserve captured capabilities and provenance. This release is for researcher acceptance, not experimentally validated stable use or full Excel replacement.

### Implemented Calculations vs. Deferred Scientific Models
- **Implemented (`CALC_ENGINE_VERSION = 1.0.0-rc.5-phase10.4b-r1`):**
  - Survey pH shift ($\Delta\text{pH} = \text{pH}_f - \text{pH}_i$) and replicate group descriptive statistics ($n$, mean, SD, SEM, %RSD, Type 7 quartiles, IQR, unscaled $\text{MAD} = \operatorname{median}(|x_i - \tilde{x}|)$, and Tukey $1.5 \times \text{IQR}$ flag-only outlier bounds).
  - Survey-to-analytical concentration linkage and tolerance comparison (`resolveSurveyAnalyticalLinks`) plus preview-first batch concentration synchronization ($C_0$, $C_f$).
  - Exploratory ordinary least squares (OLS) linear calibration regression ($y = mx + b$, $R^2$, RSS, TSS, SEE, and point residuals $e_i = y_i - \hat{y}_i$) and analytical replicate summaries.
  - Cross-experiment ID-aligned paired differences ($d_i = y_i - x_i$), exploratory Pearson $r$ and Spearman rank $\rho$ correlations, and GUM first-order linear/multiplicative uncertainty propagation.
  - Bounded M-01–M-04 models and source-linked survey projection described above; all original analytical/statistical guards remain.
- **Explicitly Deferred (`pending_scientific_review`):**
  - Monolayer capacity prediction, native-metal correction/digestion, unsupported sequential aggregates, M-05–M-07 and full covariance-aware uptake/ratio uncertainty.
  - Automated PZC zero-crossing interpolation or plateau extraction (PZC plots render discrete $\text{pH}_f$ vs. $\text{pH}_i$ or $\Delta\text{pH}$ vs. $\text{pH}_i$ points with optional geometric reference lines $y = x$ and $\Delta\text{pH} = 0$).
  - Calibration back-calculation of unknown sample concentrations from raw signal, standard `% Recovery`, blank subtraction, and automated MDL/LOD/LOQ estimation.
  - Langmuir/Freundlich isotherm fitting and Revised Physical Adsorption (RPA) modeling.

---

## 2. Simplified Data-First Navigation

The sidebar provides **7 primary workspaces**:

1. **Experiments:** Browse, filter, create, duplicate, or import experiments. Selecting or creating an experiment opens directly into **Survey Data** so you can enter measurements immediately.
2. **Planning:** Record hypothesis, planned vs. actual synthesis parameters, immutable support/precursor material snapshots, milestones, protocol deviations, and persistent wall-clock timers.
3. **Survey Data:** Primary spreadsheet workspace for Uptake Survey and PZC Determination datasets, live derived numerical summaries, analytical synchronization, dataset comparison, and the SVG/PNG Figure Studio.
4. **Analytical Data:** Multi-session instrument measurement tables (ICP-OES, AAS, ICP-MS, UV-Vis), 9-state measurement qualifiers, OLS calibration standards & regression plots, dilution tracking, CSV/TSV import wizard, and analytical-to-survey concentration synchronization.
5. **Analytics:** Portfolio-wide research matrix, cross-experiment comparison series, paired difference & correlation analysis, GUM uncertainty propagation, and side-by-side **Published Literature** comparison.
6. **Reports:** Live A4 research report generator with customizable section ordering, figure deduplication, literature citation selection, print/PDF output, and immutable **Finalized Report** snapshots.
7. **Materials:** Precursor chemicals, catalyst supports (with study-specific literature PZC/BET adoption), and the curated **SEA Literature Database**.

### On-Demand Secondary Drawers
To keep the primary workspace clean and data-first:
- **Snapshots & Revisions**, **Sample Registry**, **Review Center**, and **Timeline** open from the top header bar whenever an experiment is active.
- **Characterization Refs** opens as a slide-over drawer inside `Survey Data` when inspecting support PZC reference markers or replicate group metadata.

---

## 3. Spreadsheet Keyboard, Clipboard & Undo/Redo Engine

Both the **Survey Data** measurement table and the **Analytical Data → Sample Measurements** table share an Excel-style interaction engine:

- **Navigation:** Arrow keys move between cells; `Tab` / `Shift+Tab` moves horizontally; `Enter` / `Shift+Enter` commits and moves vertically; `Home` / `End` jumps to the first or last column in the row.
- **Direct Typing & In-Cell Editing:** Typing on any selected editable cell replaces its value immediately; pressing `F2` or double-clicking places the cursor inside the cell; pressing `Escape` cancels uncommitted edits.
- **Strict Clear (`Delete` / `Backspace`):** Clearing a numeric cell or range resets values to `null` (`—`), never `0`.
- **Rectangular Range Selection & Fill Down:** Hold `Shift` and click (or drag) across cells to select a rectangle. Press `Ctrl/Cmd+D` (or click **Fill Down**) to copy the top cell of each selected column down the selection.
- **Clipboard Copy & Validated TSV Paste:** Press `Ctrl/Cmd+C` to copy selected cells as tab-separated values for Excel. Press `Ctrl/Cmd+V` (or click **Paste TSV**) to paste rectangular blocks from Excel; if any cell contains invalid tokens (e.g., `pH > 14`, negative concentrations, or non-numeric text), a **Paste Validation Preview** modal shows exact cell warnings before you apply valid cells.
- **Atomic Undo / Redo (`Ctrl/Cmd+Z` / `Ctrl/Cmd+Y`):** Up to 50 bounded history steps per active table restore multi-cell pastes, batch clears, fill-down actions, and analytical concentration synchronizations in a single step.

---

## 4. Analytical-to-Survey Synchronization & Live Summaries

- **Honest Linkage Statuses:** Linked sample rows display `Aligned`, `Discrepancy`, `Awaiting Survey Entry`, `Analytical Value Missing`, `Stage Mismatch`, `Unit Mismatch`, `Unlinked`, or `Ambiguous Match`.
- **Preview-First Concentration Sync:** Click **Sync Analytical** in `Survey Data` or **Sync to Survey** in `Analytical Data` to preview all eligible `valid_numeric` / `valid_zero` initial ($C_0$) and final ($C_f$) concentrations before applying them to Survey rows.
- **Bidirectional Jump Navigation:** Click any linkage pill in `Survey Data` or `Analytical Data` to jump directly to the linked record in the counterpart workspace with automatic row highlighting.
- **Live Derived Summary Strips:** Compact header strips in `Survey Data` and `Analytical Data` summarize $\Delta\text{pH}$, replicate group statistics, OLS calibration parameters ($y = mx + b$, $R^2$, SEE), and sync readiness in real time.

---

## 5. Curated SEA Literature Database & Evidence Quality

Navigate to **Materials → Literature** (or press `Ctrl/Cmd+K` for global search) to inspect the curated Strong Electrostatic Adsorption literature collection (`CURATED_LITERATURE_SEED_VERSION = 2026.12-phase9.3`):

- **Corpus Baseline:** **18 DOI-verified publications** (1978–2026), **14 study/lot-specific material records**, **38 observations**, and **19 author-attributed research findings**.
- **4-Dimension Evidence Classification:**
  1. **Bibliographic Verification:** `DOI Metadata Verified` (confirmed against Crossref/OpenAlex) vs. `URL Verified` vs. `Unverified`.
  2. **Full-Text Access:** `Open-Access Full Text (Inspected)` (3 primary OA papers verified verbatim via Europe PMC XML: van de Poll et al. 2025, Matsuo & Urakawa 2025, Lipp et al. 2026) vs. `Abstract & Metadata Only` (15 foundational subscription/closed papers).
  3. **Extraction Method:** `Directly reported value` vs. `Abstract / secondary summary (verify PDF)` vs. `Approximate figure-digitized value` vs. `Qualitative author statement`. Also explicitly labels author-cited literature reference values (such as ST-01 $\text{TiO}_2$ PZC = 6.3 pH cited in Matsuo & Urakawa 2025) and supplier specifications so cited values are never mistaken for primary experimental titrations.
  4. **Observation Verification Status:** `Source checked` (`25` OA full-text observations), `Needs review` (`12` abstract/secondary summary observations), and `Source unavailable` (`1` explicit `null` gap marker where full-text tables were not opened).
- **Non-Pooled Side-by-Side Comparison (`Analytics → Published Literature`):** Compare your experimental uptake ($\mu\text{mol/m}^2$), metal loading ($\text{wt\%}$), equilibrium pH, or support PZC side-by-side against published records. Published and experimental values are **never statistically pooled**.
- **Support Property Adoption (`Materials → Supports`):** Adopt a study- or lot-specific literature PZC or BET value onto a Support record with full DOI, locator, and material-context provenance without altering historical experiment `MaterialSnapshot` records.
- **Immutable Report Citation Snapshots (`Reports`):** Attach curated or user-added literature citations (with usage notes and selected observations) to an experiment report. When you click **Finalize Report Snapshot**, the selected bibliography and cited observations are frozen into `literatureCitationsSnapshot`.

---

## 6. Local-First Persistence, Demo Separation & Backups

- **Demonstration Fixtures:** The default workspace includes two clearly badged synthetic experiments (`SEA-DEMO-001` and `SEA-DEMO-002`). Synthetic demonstration records are excluded from portfolio analytics by default unless explicitly toggled on.
- **Full Workspace Backup & Restore:** Use **Export JSON Backup** and **Import / Restore** in the bottom sidebar footer to save or restore a structurally validated full workspace backup (`.json`) containing all experiments, survey datasets, analytical sessions, snapshots, finalized reports, and literature records.


### Phase 10.3.1 result integrity and historical reports

Live synthesis projections revalidate the current source owner, analyte, stage, sample context, method, basis and units. A blocked association is retained for inspection and correction; it is never converted to zero. Separate Initial/Final aliquots can use different labels when their recorded common parent sample link establishes their relationship. Similar-looking labels alone do not establish a parent. Unreviewed cross-method differences are blocked; individual valid stage means remain available.

Calculation engine `1.0.0-rc.4-phase10.3.1` preserves available binary64 precision. Display rounding is separate from stored precision and measurement significance; very small nonzero values use scientific notation. It is not arbitrary decimal arithmetic.

Existing finalized reports keep their captured engine identifier and pre-hotfix synthesis projection. An archive notice outside the frozen report identifies historical RC.4 behavior that may be affected by the integrity findings. Review the Live sources and create a new report revision after correction; the hotfix does not retroactively certify the old report.

JSON validation checks structure and supported schema; it is not a checksum or cryptographic signature. Research ZIP exports contain selected research CSV/JSON/figures and entry CRC integrity checks, not a full workspace restore envelope. Restore complete workspaces using JSON backups; ZIP is not accepted as a full-workspace import.
