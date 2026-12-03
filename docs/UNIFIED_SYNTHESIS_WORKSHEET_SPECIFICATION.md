# SEA Workbench — Phase 10.0: Unified Synthesis Worksheet Specification

**Application Version:** `1.0.0-rc.4`  
**Calculation Engine Version:** `1.0.0-rc.4`  
**Workspace Schema Version:** `6.0.0` (preserved)  
**Target Workspace Location:** `Planning -> Batch & Materials` (`src/features/batch-synthesis/BatchSynthesisWorkspace.tsx`)  
**Companion Assessment:** `docs/SEA_EXCEL_REV_7_5_WORKFLOW_MAPPING.md`

---

## 1. Design Objective & Architectural Constraints (§2, §7)

The **Unified Synthesis Worksheet** upgrades the existing `Planning -> Batch & Materials` view (`BatchSynthesisWorkspace.tsx`) so researchers can plan, execute, record, and review mono-metallic and multi-metal Strong Electrostatic Adsorption (SEA / co-SEA) syntheses on a **single, high-density scientific working surface** modeled on `SEA Synthesis Template Rev 7.5`.

### 1.1 Non-Negotiable Constraints
1. **No New Primary Navigation Destination:** The worksheet lives directly inside **`Planning -> Batch & Materials`**. Do not add another sidebar item or create a parallel experiment database.
2. **Reuse Authoritative Domain Models:** Reuse `Experiment`, `BatchConfiguration`, `Support`, `Precursor`, `MaterialSnapshot`, `AnalyticalSession`, `InstrumentMeasurement`, `SurveyDataset`, `FigureConfiguration`, `ExperimentalObservation`, and `LiteratureDatabase`.
3. **Scientific Working Surface Dominates:** Use compact tables, shared spreadsheet keyboard navigation, inline unit labels, contextual drawers, and progressive disclosure. Avoid dashboard cards, long explanatory paragraphs, or redundant metadata boxes.
4. **Eliminate Excel's Structural Failure Modes:**
   - Replace fixed 3-metal slots (which cause `#N/A`, `#VALUE!`, stale `Copper (II) Nitrate Hydrate` ghost cells, and `Co0/SiO2` title corruption) with a dynamic **`1..N` Metal Components Table**.
   - Replace duplicate `Soln` vs. `Solid` tables with a per-component **`Precursor Form`** selector (`Solid Salt` vs. `Stock Solution`).
   - Replace fixed `T1/T2/T3` columns and stacked `TRIAL 1/2/3` blocks with a dynamic **`1..K` Synthesis Trials & Replicate Measurements Table**.
   - Maintain strict `null` (`—`) handling and 9-state measurement qualifiers (`<LOD`, `<LOQ`, `ND`, `valid_zero`, etc.).
5. **Strict Calculation Governance:** Use already-verified statistical routines (`computeDescriptiveStatistics`, `computeAnalyticalReplicateGroups`, `convertUnit`) for replicate means (`Actual ± SD`) and $\Delta\text{pH} = \text{pH}_f - \text{pH}_i$. Keep unreviewed stoichiometric dosing and operational chemical preparation (`5N NH4OH` dissolution, `%X's` overage recipes) strictly excluded.

---

## 2. Unified Synthesis Worksheet Layout Architecture (§7)

The worksheet is organized vertically into **five compact, high-density zones** within a single scrollable container (`max-w-[1600px]`), keeping the primary synthesis and trial tables immediately visible on load:

```text
+--------------------------------------------------------------------------------------------------------------------+
| ZONE A: COMPACT EXPERIMENT & SUPPORT IDENTITY HEADER                                                               |
| [Co/SiO2 (Aerosil)]  Exp ID: PEB1S01  Project: PRJ-DEMO-01  Batch: [ 1 ]  Set: [ 01 ]  Date: [2026-12-02]  Status  |
| Support: [Fumed Silica — Evonik Aerosil 300 (Lot 1) v]  Lot/Batch: [Lot-A1]  BET: 330.0 m²/g  PZC: 3.90 pH         |
| Basis Vol: [ 1000.0 ] mL   Target Surface Loading: [ 10000 ] m²/L   Planned Support Mass: [ 26.3158 ] g            |
+--------------------------------------------------------------------------------------------------------------------+
| ZONE B: METAL COMPONENTS & PRECURSOR ASSIGNMENT TABLE (1..N Components)                     [+ Add Metal Component]|
| #  | Metal & MW      | Precursor Identity (38 catalog) | Form & Basis     | Ratio | Target SD | Target | Planned   |
|    |                 |                                 |                  | wrt M1| (µmol/m²) | (wt%)  | Conc (ppm)|
|----|-----------------|---------------------------------|------------------|-------|-----------|--------|-----------|
| M1 | Co (58.93 g/mol)| [Co(NH3)6]Cl3 (267.48 g/mol)    | [Stock Soln  v]  |  1.00 | [ 1.2000 ]| [ —  ] | [  0.00 ] |
|    |                 | Anhydrous · 22.03 wt% Co · Cat. | Stock: 1452 ppm  |       |           |        |           |
|----|-----------------|---------------------------------|------------------|-------|-----------|--------|-----------|
| Summary: 1 active component (Mono-metallic Co/SiO2) | Total Target SD: 1.2000 µmol/m² | Total Target Wt%: —        |
+--------------------------------------------------------------------------------------------------------------------+
| ZONE C: SYNTHESIS OPERATING PARAMETERS & POST-PROCESSING (DRYING / REDUCTION)                                      |
| Operating: Initial pH [ 12.0 ] | Contact Time [ 15 ] min | Shaking [ 100 ] rpm | Temp [ 22 ] °C | Aliquot [ 10 ] mL|
| > Post-Processing: Drying (1. RT Overnight; 2. 120 °C, 4 h) · Reduction (20%H2/80%N2, 5 °C/min, 400 °C, 1 h) [Edit]|
+--------------------------------------------------------------------------------------------------------------------+
| ZONE D: SYNTHESIS TRIALS, REPLICATE CONCENTRATIONS (m1..mR -> Actual) & RECORDED RESULTS                           |
| [ Trial 1 (Active) ]  [ + Add Trial ]  [ Duplicate Trial ]                    [ Sync from Analytical Session (0) ] |
| Trial 1 Execution: Date/Time [2026-12-02 10:30] | Support Mass [ 6.000 ] g | Solution Vol [ 900.0 ] mL             |
|                    Initial pH [ 12.00 ] | Final pH [ 11.65 ] | Derived ΔpH: -0.35 pH                               |
|--------------------------------------------------------------------------------------------------------------------|
| Metal | Stage   | Replicate Readings (ppm)    | Actual Conc (ppm)    | Link   | ΔConcn | Deposited| Surf.Dens.| Wt% |
|       |         | m1      | m2      | m3      | (Verified Mean ± SD) | Status | (ppm)  | (mg)     | (µmol/m²) |     |
|-------|---------|---------|---------|---------|----------------------|--------|--------|----------|-----------|-----|
| Co    | Initial | [ 198.2]| [ 198.6]| [ 198.4]| 198.40 ± 0.20 (n=3)  | Aligned| 56.20  | [ 50.58 ]| [ 1.152 ] |[0.84|
| (M1)  | Final   | [ 142.1]| [ 142.3]| [ 142.2]| 142.20 ± 0.10 (n=3)  | Aligned| (Live) | (User)   | (User)    |User]|
|-------|---------|---------|---------|---------|----------------------|--------|--------|----------|-----------|-----|
| Trial 1 Totals & Ratios: Total Surface Density: 1.152 µmol/m² | Total Weight Loading: 0.84 wt% | Tag: Co10        |
+--------------------------------------------------------------------------------------------------------------------+
| ZONE E: CONTEXTUAL REMARKS, FIGURES & LITERATURE INSPECTOR DRAWERS (Progressive Disclosure)                        |
| [ Synthesis & Trial Remarks (1) ]   [ Linked Figures & Survey Data (2) ]   [ SEA Literature Benchmarks (4) ]       |
+--------------------------------------------------------------------------------------------------------------------+
```

---

## 3. Detailed Zone-by-Zone Specification

### 3.1 Zone A — Compact Experiment & Support Identity Header

Replaces the disconnected `Experiment Metadata` accordion and right-column `Support & Precursor` card with a unified 2-row header bar matching the top block of `SEA Synthesis Template Rev 7.5`:

1. **Row 1 — Experiment Identity & Provenance Bar:**
   - **Dynamic Catalyst Shorthand Badge:** Derived automatically from active `metalComponents` and assigned `Support` (`formatCatalystShorthandTitle`), e.g.:
     - 1 metal (`Co`) on `Aerosil`: **`Co/SiO2 (Aerosil)`**
     - 2 metals (`Co`, `Cu`) on `Aerosil`: **`Co-Cu/SiO2 (Aerosil)`**
     - 3 metals (`Pt`, `Pd`, `Au`) on `γ-Al2O3`: **`Pt-Pd-Au/γ-Al2O3 (Puralox)`**
     - Never renders `0` or trailing hyphens (`Co0/SiO2` or `Co-0-`).
   - **Experiment ID & Project:** Displays `experiment.experimentId` (e.g., `PEB1S01` or `SEA-DEMO-001`), Project dropdown (`ResearchProject`), inline compact inputs for `Batch #` (`batchNumber`) and `Set #` (`setNumber`), `Date Prepared` (`experimentDate`), `Prepared By` (`researcher`), `Status` badge, and record `DataProvenance` selector.
2. **Row 2 — Support Material & Basis Parameters Strip:**
   - **Support Selector (`<optgroup>` by `SupportMaterialFamily`):** Selects from all 47 curated + user supports.
   - **Snapshot Properties & Optional Lot Override:** Displays locked `supportSnapshot` composition (`SiO2`), BET Surface Area (`m²/g`), and PZC (`pH`) with verification badge (`Literature Verified`, `Internal Check`, `Unverified`, `Synthetic Fixture`). Includes an inline `Support Batch / Lot ID` field (`supportBatchLotId`) and an optional `Lot BET Override (m²/g)` field (`recordedLotBetSurfaceAreaM2G`, tagged `user_entered`) so a researcher with a `380 m²/g` Aerosil batch can record that lot's exact BET without corrupting the global catalog.
   - **Synthesis Calculation Basis Inputs:**
     - `Basis Solution Volume (mL)` (`plannedSolutionVolumeMl`, e.g., `1000.0 mL`)
     - `Target Surface Loading (m²/L)` (`plannedSurfaceLoadingM2L`, e.g., `10000 m²/L`)
     - `Planned Support Mass (g)` (`plannedSupportMassG`, e.g., `26.3158 g`)

### 3.2 Zone B — Dynamic Metal Components & Precursor Assignment Table ($1 \dots N$ Components)

Replaces the single `precursorId` dropdown and consolidates the workbook's `Metal1/2/3 on Support`, `Sample Calculations`, `Precursor Preparation Calculations`, and `Metal Complex Preparation` (`Soln` vs. `Solid`) into **one normalized table**:

| Column | Field / Source | Interaction & Provenance Rules |
| --- | --- | --- |
| **`#` / Role** | `M1`, `M2`, `M3`, ... (`componentOrder`, `role`) | `M1` is the primary reference metal for molar ratios (`targetMolarRatioWrtM1 = 1.0`). |
| **Precursor Identity** | `precursorId` → `precursorSnapshot` (`<optgroup>` by `PrecursorMetalFamily`) | Selects from 38 curated + user precursors. Displays formula (`[Co(NH3)6]Cl3`), hydration state (`Anhydrous`, `·3H2O`, `·6H2O`), molar mass (`267.48 g/mol`), metal weight fraction (`22.03 wt% Co`), and ionic charge class (`Cationic`). Includes 1-click snapshot drift refresh when catalog updates. |
| **Metal & Atomic Mass** | `metalIdentity` (`Co`, `Cu`, `Pt`, ...) + IUPAC standard atomic mass (`g/mol`) | Auto-populated from `precursorSnapshot.precursorData.metalIdentity` (or selectable from the 20 metal identities if precursor is not yet assigned). Never shows `#N/A`. |
| **Precursor Form & Stock Basis** | `precursorForm` (`'solid_salt' \| 'stock_solution'`) + `stockSolutionConcPpm` | Eliminates Excel's duplicate `Soln` and `Solid` tables. When `'stock_solution'` is selected, displays an inline input for `Stock Metal Conc. (ppm)` (e.g., `1452 ppm`). When `'solid_salt'` is selected, displays purity/hydration basis from the precursor snapshot. |
| **Target Ratio (wrt M1)** | `targetMolarRatioWrtM1` | Defaults to `1.0` for `M1`; editable numeric ratio for `M2..MN` (never divides by `0` or produces `#VALUE!`). |
| **Target Surface Density** | `plannedSurfaceDensityUmolM2` (`µmol/m²`) | Editable numeric cell (e.g., `1.2000 µmol/m²`). |
| **Target Loading** | `plannedMetalLoadingWtPct` (`wt%`) | Editable numeric cell (`wt%`). |
| **Planned Precursor Amt** | `plannedPrecursorMassG` (`g`) or `plannedStockVolumeMl` (`mL`) | Researcher-entered planned precursor mass (`g`) or stock aliquot (`mL`) with explicit provenance (`user_entered`). |
| **Planned Initial Metal Conc** | `plannedInitialMetalConcPpm` (`ppm`) | Researcher-entered planned initial metal concentration in the adsorption solution (`ppm`). |
| **Actions** | `Inspect` / `Remove` | Opens precursor reference popover or removes component ($N \ge 1$; removing `M2` cleanly re-indexes remaining components). |

**Footer Summary Strip:**
- Displays **Total Target Surface Density** ($\sum \Gamma_{\text{plan}, i}$ in `µmol/m²` when all active components have numeric values, else partial sum with note), **Total Target Metal Loading** ($\sum w_{\text{plan}, i}$ in `wt%`), and **Target Atomic/Molar Ratio** (e.g., `Co : Cu = 1.00 : 0.50`).

### 3.3 Zone C — Synthesis Operating Parameters & Post-Processing (Drying / Reduction) Strip

1. **Always-Visible Adsorption Operating Bar:**
   - `Planned Initial pH` (`plannedInitialPh`, e.g., `12.0`)
   - `Adsorption Contact Time (min)` (`contactTimeMin`, e.g., `15 min`)
   - `Shaking Speed (rpm)` (`shakingSpeedRpm`, e.g., `100 rpm`) & `Agitation Mode` (`agitationMode`)
   - `Temperature (°C)` (`temperatureC`, e.g., `22 °C`)
   - `Analysis Sample Aliquot (mL)` (`analysisAliquotVolumeMl`, e.g., `10 mL`)
2. **Progressive-Disclosure Drying & Reduction Conditions Bar (`SynthesisPostProcessingRecord`):**
   - Collapsed by default into a single summary line showing active drying and reduction parameters (or `"No drying/reduction conditions recorded — click to edit"`).
   - When expanded, presents two side-by-side compact fieldsets matching Page 3 of `SEA Synthesis Template Rev 7.5`:
     - **Drying Conditions:**
       - `Step 1 (Ambient / Primary Drying)`: description (`Ambient Air Overnight Drying @ RT`), `Date/Time`
       - `Step 2 (Oven / Secondary Drying)`: temperature (`120 °C`), duration (`4 h`), `Date/Time`
       - `Filtration / Washing Note`: syncs with `BatchConfiguration.filtrationNotes` & `dryingNotes`
     - **Reduction Conditions:**
       - `Ambient Gas Composition`: text input (`20% H2 + 80% N2`)
       - `Heating Ramp Rate`: numeric input (`5 °C/min`)
       - `Reduction Temperature`: numeric input (`400 °C`)
       - `Reduction Dwell Time`: text/numeric input (`1 hr`)
       - `Reduction Date/Time`: timestamp/text input

### 3.4 Zone D — Unified Synthesis Trials, Replicate Concentrations (`m1..mR` → `Actual`) & Results Table ($1 \dots K$ Trials)

Replaces the disconnected upper `T1/T2/T3` columns and lower Page 3 `TRIAL 1 / TRIAL 2 / TRIAL 3` blocks with an integrated, dynamic Trial Workspace:

1. **Trial Selector & Action Bar:**
   - Compact pill tabs for **`Trial 1`**, **`Trial 2`**, ..., **`Trial K`** (plus an **`All Trials Summary`** comparison toggle when $K \ge 2$).
   - Actions: **`+ Add Trial`**, **`Duplicate Active Trial`**, and **`Sync Linked Analytical Concentrations`**.
   - Single-trial experiments ($K=1$) display **only `Trial 1`**, eliminating the 60% empty vertical space wasted by unused `TRIAL 2` and `TRIAL 3` blocks in Excel.
2. **Trial Execution Parameters Row (Per Trial):**
   - `Trial ID / Label` (`TRIAL 1`), `Execution Date/Time` (`executedAt`), `Actual Support Mass (g)` (`supportMassG`, e.g., `6.000 g`), `Actual Solution Volume (mL)` (`solutionVolumeMl`, e.g., `900.0 mL`), `Measured Initial pH` (`initialPh`), `Measured Final pH` (`finalPh`), and **Live Derived $\Delta\text{pH} = \text{pH}_f - \text{pH}_i$** (`Derived (Live)` badge).
3. **Per-Trial Multi-Metal Concentration & Results Table:**
   - Renders **2 sub-rows per active Metal Component** (`Initial` and `Final` stages for concentration replicates) paired with component-level result columns:
   - **Concentration Replicate Columns (`m1`, `m2`, `m3`, with `+ Replicate` support):**
     - Supports full spreadsheet keyboard navigation (Arrow keys, `Tab`, `Enter`, rectangular paste, `Ctrl+Z`/`Ctrl+Y` Undo/Redo).
     - Each replicate cell supports numeric values or 9-state measurement qualifiers (`valid_numeric`, `valid_zero`, `below_lod`, `below_loq`, `not_detected`, `excluded_by_user`).
   - **`Actual` Concentration Column (`Live Verified Mean ± SD`):**
     - When $\ge 1$ valid numeric replicate (`m1..mR`) is present, computes `Actual` automatically using SEA Workbench's verified `computeDescriptiveStatistics` (`Mean`, `SD`, `%RSD`, `n`) and badges it **`Derived (Live)`**.
     - If no individual replicates `m1..m3` are entered, allows the researcher to enter a pre-averaged `Actual` concentration directly (badged **`User Entered`**).
   - **Analytical Session Linkage Column:**
     - Displays the linkage status against `experiment.analyticalSessions` (`Aligned`, `Discrepancy`, `Awaiting Measurement`, or `Unlinked`) with a 1-click **`View in Analytical`** deep link that jumps directly to the corresponding `InstrumentMeasurement` rows in `Analytical Data`.
   - **Component Result Columns (Provenance-Distinguished):**
     - **`Change in Concn. (ΔC, ppm)`:** Displays live read-only $\Delta C = \bar{C}_{\text{initial}} - \bar{C}_{\text{final}}$ when both `Initial` and `Final` actual concentrations are valid and share homogeneous units (`Derived (Live)`), alongside any user-recorded override.
     - **`Amount Deposited (mg)`:** Researcher-recorded numeric input (`recordedAmountDepositedMg`, badged with provenance).
     - **`Surface Density (µmol/m²)`:** Researcher-recorded numeric input (`recordedSurfaceDensityUmolM2`, badged with provenance).
     - **`Weight Loading (wt%)`:** Researcher-recorded numeric input (`recordedWeightLoadingWtPct`, badged with provenance; syncs `Trial 1 / M1` with `BatchConfiguration.actualMeasuredMetalLoadingWtPct`).
     - **`Molar Ratio (wrt M1)`:** Researcher-recorded molar ratio (`recordedMolarRatioWrtM1`) + catalyst composition tag (e.g., `Co10`).
4. **Trial Totals Footer Row:**
   - Displays sum of recorded `Surface Density (µmol/m²)` across active components, sum of recorded `Weight Loading (wt%)` across active components, recorded molar ratio string, and per-trial `Remarks` input.

### 3.5 Zone E — Contextual Remarks, Figures & Literature Inspector Drawers

Anchored at the bottom of the Unified Synthesis Worksheet as compact, on-demand tabs/drawers (never cluttering the primary table surface):

1. **Remarks & Synthesis Observations (`ExperimentalObservation`):**
   - Inline single-line quick-entry input (`Record synthesis observation or trial remark...`) + chronological list of logged observations.
2. **Associated Scientific Figures & Survey Datasets:**
   - Displays a compact preview of the experiment's active Uptake / PZC Survey figures or Analytical Calibration / Concentration comparison plots, with 1-click navigation to `Survey Data` or `Analytical Data`.
3. **Contextual SEA Literature Benchmarks:**
   - Automatically filters the 18 curated SEA publications and 38 observations (`curatedSeaLiterature.ts`) by the active Support's `materialFamily` / composition (e.g., `SiO2`) and active Metal Components' `metalIdentity` (e.g., `Co`, `Pt`, `Pd`, `Ni`, `Cu`), displaying published PZC, BET, and maximum uptake benchmarks (such as D'Souza et al. 2007 and Jiao & Regalbuto 2008a/b for `[Co(NH3)6]Cl3` on silica) with evidence-tier badges (`Open-Access Full-Text Verified` vs. `Abstract / Secondary Summary`).
4. **Collapsed Secondary Administrative Drawers:**
   - `Research Plan, Deviations & Templates` and `Snapshot Provenance Details` remain accessible via compact 1-line disclosure toggles at the bottom of the worksheet.

---

## 4. Data-Model & Schema `6.0.0` Compatibility Specification (§5, §6, §14.11)

### 4.1 Additive TypeScript Interfaces (`src/domain/models/types.ts`)

All new fields on `BatchConfiguration` are **optional (`?`)**, preserving `WORKSPACE_SCHEMA_VERSION = '6.0.0'` and backward compatibility with all existing JSON backups, snapshots, and tests:

```ts
export type PrecursorPhysicalForm = 'solid_salt' | 'stock_solution' | 'unspecified';

export interface SynthesisMetalComponentRecord {
  id: string;
  componentOrder: number;
  role: 'primary' | 'co_adsorbate' | 'promoter';
  precursorId: string | null;
  precursorSnapshot: MaterialSnapshot | null;
  metalIdentity: string;
  precursorForm: PrecursorPhysicalForm;
  stockSolutionConcPpm: number | null;
  targetMolarRatioWrtM1: number | null;
  plannedSurfaceDensityUmolM2: number | null;
  recordedSurfaceDensityUmolM2: number | null;
  plannedMetalLoadingWtPct: number | null;
  recordedMetalLoadingWtPct: number | null;
  plannedMetalMassG: number | null;
  recordedMetalMassG: number | null;
  plannedPrecursorMassG: number | null;
  recordedPrecursorMassG: number | null;
  plannedInitialMetalConcPpm: number | null;
  recordedInitialMetalConcPpm: number | null;
  notes: string;
}

export interface SynthesisReplicateReading {
  replicateIndex: number; // 1, 2, 3, ...
  label: string;          // 'm1', 'm2', 'm3', ...
  valuePpm: number | null;
  valueQualifier: MeasurementValueQualifier;
  suppliedLimitValue?: number | null;
  linkedInstrumentMeasurementId?: string | null;
}

export interface SynthesisTrialComponentRecord {
  componentId: string;
  metalIdentity: string;
  concUnit: string; // default 'ppm'
  initialReplicates: SynthesisReplicateReading[];
  finalReplicates: SynthesisReplicateReading[];
  /** Optional direct entry when individual m1..m3 replicates are not used */
  recordedInitialConcActualPpm: number | null;
  recordedFinalConcActualPpm: number | null;
  recordedConcChangePpm: number | null;
  recordedAmountDepositedMg: number | null;
  recordedSurfaceDensityUmolM2: number | null;
  recordedWeightLoadingWtPct: number | null;
  recordedMolarRatioWrtM1: number | null;
  provenance: DataProvenance;
  notes: string;
}

export interface SynthesisTrialRecord {
  id: string;
  trialNumber: number;
  trialLabel: string; // 'TRIAL 1', 'TRIAL 2', ...
  executedAt: string;
  supportMassG: number | null;
  solutionVolumeMl: number | null;
  initialPh: number | null;
  finalPh: number | null;
  componentMeasurements: SynthesisTrialComponentRecord[];
  catalystShorthandTag: string; // e.g., 'Co10'
  remarks: string;
}

export interface SynthesisPostProcessingRecord {
  ambientDryingDescription: string;
  ambientDryingDateTime: string;
  ovenDryingTempC: number | null;
  ovenDryingDurationHours: number | null;
  ovenDryingDateTime: string;
  reductionGasComposition: string;
  reductionHeatingRateCPerMin: number | null;
  reductionTempC: number | null;
  reductionDurationHours: number | null;
  reductionDateTime: string;
}
```

### 4.2 Non-Destructive Bidirectional Synchronization Rules

To guarantee that existing single-metal features, Lab Reports (`LabReportWorkspace.tsx`), Research Analytics (`ResearchAnalyticsWorkspace.tsx`), and all 101+ unit tests continue to operate seamlessly:

1. **Legacy → Normalized Hydration (`ensureNormalizedSynthesisRecords`):**
   - When loading any existing `Experiment` whose `batch.metalComponents` is undefined or empty, `metalComponents[0]` is automatically hydrated from `batch.precursorId`, `batch.precursorSnapshot`, `batch.plannedTargetMetalLoadingWtPct`, `batch.actualMeasuredMetalLoadingWtPct`, `batch.plannedPrecursorConcPpm`, and `batch.actualPrecursorConcPpm`.
   - When `batch.trials` is undefined or empty, `trials[0]` (`TRIAL 1`) is automatically hydrated from `batch.actualSupportMassG`, `batch.actualSolutionVolumeMl`, `batch.actualInitialPh`, `batch.actualFinalPh`, and `batch.actualPrecursorConcPpm`.
2. **Normalized → Legacy Mirroring:**
   - Any edit to `metalComponents[0]` (`M1`) automatically updates `batch.precursorId`, `batch.precursorSnapshot`, `batch.plannedTargetMetalLoadingWtPct`, and `batch.plannedPrecursorConcPpm`.
   - Any edit to `trials[0]` (`TRIAL 1`) execution parameters or `M1` weight loading automatically updates `batch.actualSupportMassG`, `batch.actualSolutionVolumeMl`, `batch.actualInitialPh`, `batch.actualFinalPh`, and `batch.actualMeasuredMetalLoadingWtPct`.
3. **Immutable Historical Snapshot Preservation:**
   - Existing `ExperimentSnapshot`s, `MaterialSnapshot`s, `finalizedReportSnapshot`s, and `literatureCitationsSnapshot`s are never mutated during hydration or migration.

---

## 5. Scientific Integrity & Epistemic Provenance Rules (§9, §10)

The Unified Synthesis Worksheet enforces four strict visual and data-level boundaries:

1. **Raw Replicate Readings vs. Derived Replicate Means:**
   - Replicate inputs (`m1, m2, m3`) are stored distinctly from the verified replicate mean (`Actual`).
   - `Actual` is computed live via `computeDescriptiveStatistics` over finite numeric replicates with valid qualifiers (`valid_numeric`, `valid_zero`), displaying `Mean ± SD (n=k)` and a **`Derived (Live)`** indicator.
   - If a researcher manually overrides `Actual` without entering replicates, the cell displays a **`User Entered`** indicator.
2. **Application-Derived Quantities vs. Researcher-Recorded / External Quantities:**
   - Live verified calculations ($\Delta\text{pH} = \text{pH}_f - \text{pH}_i$, Replicate Mean `Actual ± SD`, and homogeneous-unit $\Delta C = \bar{C}_{\text{initial}} - \bar{C}_{\text{final}}$) are visually badged **`Derived (Live)`** and are read-only.
   - Stoichiometric and mass-balance quantities (`Planned Precursor Mass g`, `Amount Deposited mg`, `Surface Density µmol/m²`, `Weight Loading wt%`, `Molar Ratio`) are editable inputs badged with their explicit `DataProvenance` (`User Entered`, `Measured Experimental`, `Theoretical Estimate`, `Synthetic Demo`) until independent catalysis domain sign-off activates derived mass-balance models.
3. **No Operational Chemical Dosing or Recipe Generation:**
   - The worksheet records which precursor and physical form (`Solid Salt` vs. `Stock Solution`) were used, but never computes or recommends acid/base dissolution volumes (e.g., `5N NH4OH` volumes) or `%X's` overage recipes.
4. **Strict Null & Qualifier Preservation:**
   - Unentered replicates, unmeasured pH values, or optional parameters remain strictly `null` and render as `—`.
   - Censored readings (`<LOD`, `<LOQ`, `ND`) render with their explicit qualifier token (e.g., `<0.02 ppm`) and are never coerced to `0` in replicate means.

---

## 6. Phase 10.1 Implementation & Verification Checklist

When executing Phase 10.1 from this specification, verify the following acceptance criteria:

1. **Multi-Metal Lifecycle:** Creating or editing an experiment supports 1, 2, 3, or $N$ metal components with independent precursor snapshots, zero `#N/A` or `#VALUE!` states, and clean catalyst shorthand titles (`Co/SiO2`, `Co-Cu/SiO2`).
2. **Trial Lifecycle:** Researchers can add, edit, duplicate, and remove trials (`Trial 1..K`), record trial-specific support mass (`6 g`) and solution volume (`900 mL`) distinct from basis calculation volume (`1000 mL`), and enter or sync `Initial` and `Final` concentration replicates (`m1..mR`).
3. **Live Verified Replicate Math:** Entering `m1, m2, m3` updates `Actual (Mean ± SD)` and `ΔConcn` immediately using `computeDescriptiveStatistics`, while excluding `<LOD`/`<LOQ`/`ND`/flagged readings and blocking mixed units.
4. **Analytical Linkage:** Clicking `Sync from Analytical Session` or `View in Analytical` resolves trial metal replicates against `AnalyticalSession.sampleMeasurements` accurately with atomic Undo/Redo support.
5. **Backward Compatibility:** All 101+ existing automated tests pass without modification, workspace schema remains `6.0.0`, and existing single-metal experiments, snapshots, and finalized reports render without regression.
