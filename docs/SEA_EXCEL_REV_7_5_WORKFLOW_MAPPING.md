# SEA Workbench — Phase 10.0: Excel Rev 7.5 Workflow Mapping & Functional Assessment

**Application Version:** `1.0.0-rc.4`  
**Calculation Engine Version:** `1.0.0-rc.4`  
**Workspace Schema Version:** `6.0.0` (preserved)  
**Curated Materials Version:** `2026.12-materials-rc4` (47 supports, 38 precursors, 20 metal identities)  
**Literature Corpus Version:** `2026.12-phase9.3` (18 publications, 38 observations, 19 findings)  
**Authoritative Reference Artifact:** `SEA Synthesis Template Rev 7.5.pdf` (`/public/assets/aistudio/SEA_Synthesis_Template_Rev_7.5_5f6a2b96.pdf`)

---

## 1. Verified Workbook Structure & Read-Only Inspection Scope

### 1.1 Inspection Evidence & Explicit Access Scope (§3)

- **Directly Inspected Artifact:** The 4-page printed PDF export `SEA Synthesis Template Rev 7.5.pdf` (mounted at `/public/assets/aistudio/SEA_Synthesis_Template_Rev_7.5_5f6a2b96.pdf`, `665,439` bytes, PDF-1.7, `Author: Andy`, `Producer: Foxit PDF Creator Version 2025.3.0.1124`, timestamped `2026-12-03T12:53:08+08:00`) was inspected in read-only mode via PDF structural metadata, bookmark outlines, OCR text layers, and high-resolution page renders.
- **Explicit Limitation Report (`SEA Synthesis Template Rev 7.5.xlsm`):** The raw binary macro-enabled workbook archive (`SEA Synthesis Template Rev 7.5.xlsm`) is not mounted in the container filesystem (AI Studio attaches the printed PDF artifact `/public/assets/aistudio/SEA_Synthesis_Template_Rev_7.5_5f6a2b96.pdf`). In accordance with §3:
  - No VBA macros, external workbook links, or embedded executable scripts were executed.
  - Every assessment in this document distinguishes **directly observed evidence** in the printed `Rev 07.5` worksheet from **unprinted `.xlsm`-only internals** (unprinted hidden sheets, named range definitions, raw cell formula strings behind cached outputs, and VBA macro source), which are explicitly flagged as unavailable from the PDF print stream rather than guessed.

### 1.2 Worksheet Organization & Print Layout Forensics

The PDF outline tree (`<</Title(Bimetallic Template\(n1\))>>`, `/S/Worksheet`) confirms that the printed record comes from a primary working sheet named **`Bimetallic Template(n1)`** (titled in-sheet as **`Tri/Mono-metallic Moderate Ratio/DLA co-SEA Synthesis — Rev 07.5`**). Because the worksheet exceeds a single portrait page in both width and height, Excel's print pagination splits the sheet across 4 PDF pages:

| Printed PDF Page | Worksheet Region | Observed Contents | Layout / Print Artifact Observed |
| --- | --- | --- | --- |
| **Page 1** | Upper worksheet (left columns) | Top Experiment/Material Header (`Co0/SiO2 (Aerosil)`, `PEB1S01`), **Sample Calculations** (`Select Basis of Synthesis Calculation` + `Precursor Preparation Calculations` for Metal 1 & Metal 2), **Synthesis** (`Metal Complex Preparation` for `Soln` and `Solid` pathways), and **Adsorption/Uptake** (`T1 / T2 / T3` support mass and solution volume). | Clips the right side of the header (`Prepared By:`, `SET 01`) and clips the `() Metal 3 Precursor` calculation block mid-column. |
| **Page 2** | Upper worksheet (right overflow columns) | Rightmost columns clipped from Page 1: `et 01 )`, `Prepared By:`, `01`, the right half of `() Metal 3 Precursor` (`HexaammineCobalt(III) Chloride`, `MW 267.5`, `Precursor to Metal Mole Ratio = 1`, `#VALUE! gm`, `0.00 ppm`, `#VALUE! ppm`), an isolated `Surface Density | 0` mini-box, and `Rev 07.5`. | Demonstrates fragile horizontal spreadsheet pagination: Metal 3 precursor values are separated from their row labels on Page 1. |
| **Page 3** | Lower worksheet (left columns) | Repeated Experiment/Material Header (`Co0/SiO2 (Aerosil)`, `PEB1S01`, `Co-0- on Aerosil Batch 1 (set 01 )`), **Drying/Reduction Conditions**, and **Measurement (Concentration)** containing stacked **`TRIAL 1`**, **`TRIAL 2`**, and **`TRIAL 3`** blocks plus **`REMARKS`**. | Main post-synthesis record surface; slightly clips the right edge of `Prepared By:`. |
| **Page 4** | Lower worksheet (right overflow border) | Empty rightmost column borders clipped from Page 3 (`REMARKS`, `PEB1S01`, `Co-0- on Aerosil Batch 1 (set 01 )`, `Prepared By:`). | Wasted print page caused by wide upper-sheet columns bleeding into the lower print area. |

### 1.3 Reference Sheets, Lookups & Data Validation Structure

From the visible lookup cells, dropdown selections, and `#N/A` lookup error states on Pages 1 and 3, the workbook relies on three structured reference lookup catalogs (typically stored on hidden or secondary tabs in the `.xlsm` template):

1. **Support / Support Batch Reference Table:**
   - Populates or validates `Support Name` (`Aerosil`), `Support Formula` (`SiO2`), `Surface Area` (`380 m²/gm`), and `Support Batch` (`Area, m2/gm`).
2. **Elements Reference Table:**
   - Maps `Metal1/2/3 on Support` (`Cobalt`) ↔ element `Symbol` (`Co`) ↔ atomic weight `MW` (`58.9 gm/mole` formatted to 1 decimal place on Page 1; `58.9332 gm/mole` formatted to 4 decimal places on Page 3).
   - **Observed Lookup Fragility:** When `Metal2 on Support` is set to `0`, the element lookup cell in `Metal Complex Preparation` evaluates to cached error **`#N/A`**, while on Page 3 the `MW` cells for Metal 2 (`0`) and Metal 3 (`0`) display `58.9332 gm/mole` (a stale or fallback copy of Cobalt's atomic weight).
3. **Precursors Reference Table:**
   - Maps selected `Chemicals/Precursors` dropdown names (`HexaammineCobalt(III) Chloride`, `Copper (II) Nitrate Hydrate`) to their `MW (gm/mole)` (`267.5`, `295.6`), chemical `Formula` (`Co(NH3)6Cl3`, `Cu(NO3)2.6H2O`), and `Precursor to Metal Mole Ratio` (`1`).

### 1.4 Classification of Inputs, Recorded Measurements, Derived Outputs & Cached Error States

| Worksheet Block | User Inputs / Selections | Reference Lookups | Recorded Bench / Analytical Measurements | Derived / Formula Outputs | Cached Excel Error States Observed |
| --- | --- | --- | --- | --- | --- |
| **Header Block** | `Support Name` (`Aerosil`), `Surface Area` (`380`), `Surface Loading` (`10000 m²/L`), `Support Batch`, `Metal1` (`Cobalt`), `Metal2` (`0`), `Metal3` (`0`), `PROJECT` (`E`), `BATCH` (`1`), `SET` (`01`), `Date Prepared`, `Prepared By` | `Support Formula` (`SiO2`), Element `Symbol` (`Co`, `0`, blank), Element `MW` (`58.9` / `58.9332 gm/mole`) | `Date Prepared`, `Prepared By` | Shorthand title `Co0/SiO2 (Aerosil)`, batch label `Co-0- on Aerosil Batch 1 (set 01 )`, experiment code `PEB1S01` | Malformed string concatenation (`Co0/SiO2` and `Co-0-`) because unused Metal 2 holds `0`; duplicate row label `Metal2 on Support:` used for both Slot 2 and Slot 3. |
| **Sample Calculations — Basis of Synthesis** | `Synthesis Volume` (`1000.0000 mL`), target `Surface Density` per metal (`Co = 1.2000 umole/m^2`, `0 = 0.0000`, `blank = 0.0000`), `Desired Ratio wrt M1` (`1, 0, 0`) | Support `Surface Area` (`380`), Element `MW` (`58.9332`) | None (planning block) | `Mass of Support` (`26.3158 gm`), `Total SD` (`1.2000`), `Metal Loading` (`0.0000 wt%`, `Total Wt% = 0.00`), `Metal Mass` (`0.0000 gm`), `Target Ratio` (`Co/0`, `Co/`), `Metal Mole Ratio` (`mole/mole`) | **`#VALUE!`** (×2) in `Metal Mole Ratio` (`Co/0` cells) due to division/arithmetic on unused metal slots. |
| **Precursor Preparation Calculations** | `Adsorption Volume of Metal Solution` (`1000.0000 mL`), Precursor 1/2/3 selection (`HexaammineCobalt(III) Chloride`, `Copper (II) Nitrate Hydrate`, `HexaammineCobalt(III) Chloride`) | `MW (gm/mole)` (`267.5`, `295.6`, `267.5`), `Precursor to Metal Mole Ratio` (`1, 1, 1`) | None (planning block) | `Mass of Precursor` (`0.0000 gm` for M1), `Metal 1/2/3 Conc` (`0.00 ppm`), `Precursor 1/2/3 Conc` (`0 ppm` for M1) | **`#VALUE!`** (×4): `Mass of Precursor` and `Precursor Conc` for Metal 2 and Metal 3 evaluate to `#VALUE!` even though Metal 2 & 3 are unused (`0` / blank), while stale precursor dropdown values (`Copper (II) Nitrate Hydrate`) remain populated. |
| **Synthesis — Metal Complex Preparation** | `Adsorption Initial pH` (`12.0`), `Adsorption Time` (`15 min`), `Shaking Speed` (`100 rpm`), `Analysis Sample Volume` (`10 mL`), Pathway choice (`Soln` stock conc `1452 ppm`, `210 ppm`, `%X's = 10%` vs. `Solid` `wt% = 100%`, `%X's = 10%`), `5N NH4OH` volume | `Metal` (`Co`, `0`, blank), Metal `MW` (`58.9`, `#N/A`), Precursor `MW` (`267.5`, `295.6`), `Formula` (`Co(NH3)6Cl3`, `Cu(NO3)2.6H2O`, `5N NH4OH`, `H2O`, `MW 18.0`) | `Date Prepared`, actual dispensed amounts in `T1`, `T2`, `T3` (`mL` for `Soln`, `gm` for `Solid`) | `Initial Metal Complex Volume Preparation` (`1010 mL` = $1000 + 10\text{ mL}$), `Plan ppm` (`0.00`), `Calc. Amt` (`0.00 mL`, `1010.00 mL` DI Water, `0.0000 gm`), `Ref / Calc. Amt Metal Concn` (`0.00 ppm`) | **`#N/A`** (×2) in Metal 2 `MW` (both `Soln` and `Solid` tables); **`#VALUE!`** (×4) in `Solid` table `Calc. Amt (gm)` and `Metal Concn (ppm)` for Metal 2 and Metal 3. |
| **Adsorption / Uptake** | `Basis of Calculation: Volume` (`1000.00 mL`), `INITIAL pH` (`12.0`) | `Support Name/Source` (`Aerosil`), Metal Complex names | Per-trial `Intial pH` / `Final PH`, Trial support mass (`T1 = 6 gm`, `T2`, `T3`), Trial solution volume (`T1 = 900 mL`, `T2`, `T3`) | `Calc. Amt` Support (`26.3158 gm`), `Calc. Amt` Solution (`1000 mL`), Component `Concn` (`0.00 ppm`) | None, but notice `T1` executes at `6 gm` support and `900 mL` solution ($SL = 6 \times 380 / 0.900 = 2533.3\text{ m}^2/\text{L}$) rather than the basis `26.3158 gm` in `1000 mL` ($10000\text{ m}^2/\text{L}$). |
| **Drying / Reduction Conditions** | Step parameters (`1. Ambient Air Overnight Drying @ RT`, `2. Oven drying 120C 4h`; Reduction `Ambient Gas: 20%H2+ 80%N2`, `Heating Rate: 5 C/min`, `Reduction Temperature/Time: 400C | 1 hr`) | None | Execution `Date/Time` per drying and reduction step | None | None |
| **Measurement (Concentration) — TRIAL 1, 2, 3** | Trial `Date/Time`, `REMARKS` | Metal symbols/names (`Co / Cobalt`, `0`, blank) | Per-trial, per-metal `Initial Concentration` replicates (`m1, m2, m3`) and `Final Concentration` replicates (`m1, m2, m3`) in `ppm` | Per-metal `Actual` initial & final conc (`ppm`), `Change in Concn.` (`ppm`), `Amount Deposited` (`mg`), `Surface Density` (`µmole/m²` per metal + `Total`), `Weight Loading` (`wt%` per metal + `Total`), `MolarRatio` (`Co/0`, `Co/`), catalyst tag (`Co10`) | Unused Metal 2 & Metal 3 rows clutter every trial block with `0` and blank rows (`Co/0 MolarRatio`). |

---

## 2. Functional Requirements Mapping (§4)

Each meaningful capability in `SEA Synthesis Template Rev 7.5` is mapped below against SEA Workbench `v1.0.0-rc.4` (`schemaVersion: 6.0.0`):

| # | Workbook Worksheet / Section | Intended Research Purpose | Existing SEA Workbench Equivalent | Existing Authoritative Data Model | Current Implementation Status | Current Workflow Limitations | Required Presentation Improvements | Potential Data-Model Changes | Scientific Review Requirements | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **F-01** | **Header: Project / Batch / Set & Experiment Code (`PEB1S01`, `Date Prepared`, `Prepared By`)** | Uniquely identify the synthesis record, project hierarchy, batch/set numbering, researcher, and preparation date. | `Experiments` library + `Planning -> Batch & Materials -> Experiment Metadata` drawer. | `Experiment` (`experimentId`, `title`, `projectId`, `researcher`, `experimentDate`, `status`), `ResearchProject` (`code`, `name`). | **Supported but fragmented** | Metadata is collapsed in a right-hand drawer in `BatchSynthesisWorkspace` or edited via `ExperimentLibrary`, separated from material and trial tables. | Surface compact inline experiment identity (`Experiment ID`, `Project`, `Batch/Set`, `Date`, `Researcher`, `Status`) in the top header strip of the Unified Synthesis Worksheet. | Optional `batchNumber?: string` and `setNumber?: string` metadata fields on `BatchConfiguration` (backward-compatible). | None (administrative record). | **P1** |
| **F-02** | **Header: Support Assignment & Lot-Specific Surface Area (`Aerosil`, `SiO2`, `380 m²/gm`, `Support Batch`, `10000 m²/L`)** | Assign catalyst support, record batch/lot identifier, BET surface area, and target surface loading. | `Planning -> Batch & Materials -> Support & Precursor` panel + `Materials -> Supports`. | `Support`, `MaterialSnapshot` (`supportSnapshot`), `BatchConfiguration` (`supportId`, `plannedSurfaceLoadingM2L`, `actualSurfaceLoadingM2L`). | **Already supported** | Selecting a support locks a `MaterialSnapshot`, but recording an experiment-specific lot/batch ID or lot-measured BET override requires editing the global `Materials` catalog first. | Display assigned support snapshot (`Name`, `Formula`, `Lot/Batch`, `BET m²/g`, `PZC`) directly in the worksheet header with inline lot/batch note and 1-click snapshot refresh. | Optional `supportBatchLotId?: string` and `recordedLotBetSurfaceAreaM2G?: number \| null` (with explicit provenance) on `BatchConfiguration`. | None for recording lot metadata; surface-loading math remains governed under §10. | **P1** |
| **F-03** | **Header & Calculations: Multi-Metal Component Slots (`Metal 1`, `Metal 2`, `Metal 3` + Precursors + Ratios)** | Define mono-, bi-, or trimetallic co-SEA systems with distinct metal identities, precursors, target surface densities, wt% loadings, and molar ratios. | `BatchConfiguration.precursorId` / `precursorSnapshot` (single precursor only). | `BatchConfiguration` (`precursorId`, `precursorSnapshot`, `plannedTargetMetalLoadingWtPct`, `plannedPrecursorConcPpm`). | **Missing** (Single-precursor restriction) | Current `BatchConfiguration` and `SurveyDataset` store only a single `precursorId` and `precursorSnapshot`. Bimetallic/trimetallic co-SEA experiments cannot assign multiple precursors or record component-specific target/actual loadings. | Replace the single precursor selector with a compact, dynamic **Metal Components Table** ($1 \dots N$ rows) with `+ Add Metal Component` and zero empty placeholder slots. | Add normalized `metalComponents?: SynthesisMetalComponentRecord[]` while preserving legacy `precursorId` / `precursorSnapshot` sync for 1st component. | Data representation requires no calculation activation; multi-metal stoichiometry math remains deferred (§10). | **P1** |
| **F-04** | **Sample Calculations: Basis of Synthesis & Precursor Stoichiometry (`26.3158 gm`, `Mass of Precursor`, `Precursor Conc`)** | Calculate required support mass, metal mass, precursor mass, and solution concentration from target surface loading ($10000\text{ m}^2/\text{L}$) and target surface density ($1.2000\ \mu\text{mol/m}^2$) or wt%. | `BatchSynthesisWorkspace` Planned vs. Actual inputs + `evaluateBatchSynthesisBoundary` (`unavailable_phase_1`). | `BatchConfiguration` (`plannedSupportMassG`, `plannedSolutionVolumeMl`, `plannedSurfaceLoadingM2L`, `plannedTargetMetalLoadingWtPct`, `plannedPrecursorConcPpm`). | **Requires independent scientific validation** | All stoichiometric synthesis calculations are intentionally inactive under `evaluateBatchSynthesisBoundary`; researchers compute values externally and enter them as planned records. | Present planned vs. recorded component quantities (`Target Surface Density µmol/m²`, `Target Loading wt%`, `Planned Conc. ppm`, `Planned Precursor Mass g`) in a clean tabular grid with explicit provenance (`user_entered` vs. `external_workbook`). | Store per-component planned & recorded fields on `SynthesisMetalComponentRecord`. | **Mandatory catalysis domain review** before enabling any automated stoichiometric or precursor-mass derivation (§10). | **P2 (Record fields) / Deferred (Math)** |
| **F-05** | **Synthesis: Process Conditions (`Adsorption Initial pH: 12.0`, `Time: 15 min`, `Shaking: 100 rpm`, `Analysis Sample Vol: 10 mL`, `Prep Vol: 1010 mL`)** | Record target and actual adsorption operating parameters and initial aliquot sampling volume. | `BatchSynthesisWorkspace` (`plannedInitialPh`, `actualInitialPh`, `actualFinalPh`, `contactTimeMin`, `temperatureC`, `agitationMode`). | `BatchConfiguration`. | **Partially supported** | `contactTimeMin`, `temperatureC`, `plannedInitialPh`, `actualInitialPh`, `actualFinalPh`, and `agitationMode` exist, but `shakingSpeedRpm`, `analysisSampleVolumeMl`, and `initialComplexPrepVolumeMl` are not discrete fields. | Consolidate synthesis operating parameters into a single compact horizontal strip (`Initial pH`, `Contact Time min`, `Temp °C`, `Agitation / RPM`, `Aliquot Vol mL`). | Optional `shakingSpeedRpm?: number \| null` and `analysisAliquotVolumeMl?: number \| null` on `BatchConfiguration`. | None (recorded experimental conditions). | **P2** |
| **F-06** | **Synthesis: Metal Complex Preparation (`Soln` vs. `Solid` Precursor Tables, `%X's`, `5N NH4OH`, `DI Water`)** | Calculate operational bench recipe for dissolving solid precursor in `5N NH4OH` or diluting liquid stock with `%X's` excess to `1010 mL`. | Intentionally excluded (`evaluateBatchSynthesisBoundary`). | None (operational chemical preparation excluded by governance). | **Unnecessary to reproduce (Operational Recipe) / Partially supported (Precursor Form Metadata)** | Excel duplicates the entire 3-metal table twice (`Soln` and `Solid`), generating `#N/A` and `#VALUE!` errors. Operational chemical dosing (`5N NH4OH` dissolution recipes) is outside SEA Workbench's safety/governance boundary. | Allow each metal component row to record its **Precursor Form** (`Solid Salt` vs. `Stock Solution` + optional recorded stock concentration / solvent note) without duplicating tables or issuing operational dosing instructions. | Optional `precursorForm?: 'solid_salt' \| 'stock_solution'` and `stockSolutionConcPpm?: number \| null` on `SynthesisMetalComponentRecord`. | **Hard governance prohibition:** Do not implement automated `%X's` excess dosing or `5N NH4OH` chemical preparation recipes (§3, §10). | **P3 (Metadata only)** |
| **F-07** | **Adsorption / Uptake Execution Table (`T1`, `T2`, `T3` Support Mass `6 gm`, Solution Volume `900 mL`, `Initial pH`, `Final pH`)** | Record actual per-trial support mass, solution volume, and initial/final pH when a synthesis batch is executed across 1 or more bench trials. | Split between `BatchConfiguration` (single `actualSupportMassG`, `actualSolutionVolumeMl`, `actualInitialPh`, `actualFinalPh`) and `SurveyDataset.measurements`. | `BatchConfiguration`, `SurveyMeasurement`. | **Supported but fragmented** | `BatchConfiguration` only holds one global `actualSupportMassG` and `actualSolutionVolumeMl`, whereas in the workbook `Basis = 1000 mL / 26.3158 g` is the master calculation basis and `T1` executes at `6 g / 900 mL`. | Provide a dynamic **Synthesis Trials Table** (`Trial 1..K`) inside the Unified Synthesis Worksheet capturing per-trial `Support Mass (g)`, `Solution Volume (mL)`, `Initial pH`, `Final pH`, and `Date/Time`. | Normalized `trials?: SynthesisTrialRecord[]` on `BatchConfiguration` (or linked to `SurveyMeasurement`). | None for recording trial execution masses, volumes, and pH; derived $\Delta\text{pH} = \text{pH}_f - \text{pH}_i$ is already verified. | **P1** |
| **F-08** | **Drying & Reduction Conditions (`1. Ambient Air Overnight @ RT`, `2. Oven 120C 4h`; Reduction `20%H2+80%N2`, `5 C/min`, `400C`, `1 hr`, `Date/Time`)** | Record post-adsorption filtration, multi-stage drying temperatures/durations, and thermal reduction gas/ramp/dwell conditions with timestamps. | `BatchConfiguration.filtrationNotes` and `BatchConfiguration.dryingNotes` (two free-text inputs) + `BenchRunnerWorkspace` milestones. | `BatchConfiguration` (`filtrationNotes`, `dryingNotes`), `ResearchMilestone`. | **Partially supported** | Currently stored as two unstructured text strings (`filtrationNotes`, `dryingNotes`); structured reduction parameters (`Ambient Gas`, `Heating Rate °C/min`, `Reduction Temp °C`, `Dwell Time`, `Date/Time`) lack dedicated fields. | Add a compact, collapsible **Post-Processing: Drying & Reduction Conditions** bar in the Unified Synthesis Worksheet with structured fields for Drying Step 1/2 and Reduction Gas, Ramp Rate (`°C/min`), Temp (`°C`), Duration, and Date/Time. | Optional structured `postProcessing?: SynthesisPostProcessingRecord` on `BatchConfiguration` while preserving `filtrationNotes` and `dryingNotes`. | None (experimental condition logging). | **P2** |
| **F-09** | **Measurement (Concentration): Per-Trial, Per-Metal Initial & Final Replicates (`m1, m2, m3` -> `Actual` in `ppm`)** | Record triplicate ICP/AAS instrument concentration readings (`m1, m2, m3`) for `Initial` and `Final` solution aliquots of each metal in each trial, and compute the mean (`Actual`). | `AnalyticalWorkspace -> SampleMeasurementsTab` (`InstrumentMeasurement` with `replicateId`, `stage: 'Initial' \| 'Final'`, `analyte`, `reportedConc`) + `computeAnalyticalReplicateGroups` + `SurveyWorkspace` (`initialConcPpm`, `finalConcPpm`). | `AnalyticalSession`, `InstrumentMeasurement`, `SurveyMeasurement`, `AnalyticalReplicateGroupSummary`. | **Supported but fragmented** | SEA Workbench already computes verified replicate means, SD, SEM, and %RSD in `Analytical Data` and syncs linked concentrations to `Survey Data`, but researchers working in `Planning` (`Batch Synthesis`) cannot view or enter trial `Initial`/`Final` concentrations (`m1, m2, m3`) without switching across three workspaces. | Embed an integrated **Trial Concentration & Analytical Measurements** table in the Unified Synthesis Worksheet that displays linked `Analytical Data` replicates (`m1..mR` + live verified mean `Actual ± SD`) or allows direct spreadsheet entry synced with `AnalyticalSession`. | Link `SynthesisTrialComponentMeasurement` to `AnalyticalSession.sampleMeasurements` by stable `measurementIds` (or `replicateGroupId`) plus user-entered fallback. | Replicate mean/SD/SEM/%RSD is **already implemented and verified** (`computeDescriptiveStatistics`, Tests 61, 80, 82); mixed-unit and qualifier guards apply automatically. | **P1** |
| **F-10** | **Trial Results: `Change in Concn. (ppm)`, `Amount Deposited (mg)`, `Surface Density (µmole/m²)`, `Weight Loading (wt%)`, `Molar Ratio`, Catalyst Tag (`Co10`)** | Summarize per-trial, per-metal and total adsorption uptake (`µmol/m²`), metal weight loading (`wt%`), mass deposited (`mg`), and bimetallic molar ratios. | `BatchConfiguration.actualMeasuredMetalLoadingWtPct`, `SurveyMeasurement.recordedUptakeUmolM2` (user-entered). | `BatchConfiguration`, `SurveyMeasurement`. | **Partially supported (Recorded values) / Requires independent scientific validation (Auto-calculation)** | Researchers can record one global `actualMeasuredMetalLoadingWtPct` in `Batch & Materials` or per-row `recordedUptakeUmolM2` in `Survey Data`, but cannot record per-trial, per-metal `Surface Density (µmol/m²)`, `Weight Loading (wt%)`, `Amount Deposited (mg)`, and `Molar Ratio` in a unified trial summary table. | Provide a structured **Trial Results Summary** section per trial showing per-metal and total recorded results (`ΔC ppm`, `Deposited mg`, `Surface Density µmol/m²`, `Weight Loading wt%`, `Molar Ratio`) with explicit provenance badges (`Recorded / External` vs. `Verified Replicate Mean`). | Store per-component recorded result fields on `SynthesisTrialComponentRecord`; keep mass-balance auto-derivation gated behind specialist review (§10). | **Mandatory catalysis review** before auto-computing `Amount Deposited`, `Surface Density`, or `Weight Loading` from raw concentrations (§10). | **P1 (Recorded display) / Deferred (Mass-balance math)** |
| **F-11** | **Footer: `REMARKS` & Synthesis Observations** | Capture free-text experimental observations, colour changes, precipitation notes, and anomalies. | `BatchSynthesisWorkspace -> Synthesis Observations` + `ExperimentalObservation` log. | `ExperimentalObservation`, `Experiment.generalObservations`. | **Already supported** | Already present in the right-hand column of `BatchSynthesisWorkspace` with author, timestamp, and provenance tracking. | Keep concise inline **Remarks & Observations** anchored at the bottom/side of the Unified Synthesis Worksheet. | None required (`ExperimentalObservation` is already authoritative). | None. | **Already Supported** |

---

## 3. Multi-Metal Research Record Assessment (§5)

### 3.1 How the Excel Workbook Handles Multiple Metals — and Where It Fails

`SEA Synthesis Template Rev 7.5` (`Bimetallic Template(n1)`) hardcodes **three fixed metal slots** (`Metal1 on Support`, `Metal2 on Support`, and a third slot mislabeled `Metal2 on Support`). Inspecting the printed PDF exposes five structural defects caused by fixed 3-slot spreadsheet layout:

1. **Cached `#N/A` and `#VALUE!` Propagation from Unused Slots:** Even in a mono-metallic Cobalt synthesis (`Metal1 = Cobalt`, `Metal2 = 0`, `Metal3 = blank`), the unused slots remain active in formulas, producing **2 `#N/A` cells** and **10 `#VALUE!` cells** across `Metal Mole Ratio`, `Precursor Preparation Calculations`, and `Metal Complex Preparation`.
2. **Stale Precursor Ghost Records:** In `Precursor Preparation Calculations` and `Metal Complex Preparation`, Slot 2 still displays `Copper (II) Nitrate Hydrate` (`MW 295.6`, `Cu(NO3)2.6H2O`, `210 ppm`) and Slot 3 still displays `HexaammineCobalt(III) Chloride` (`MW 267.5`, `Co(NH3)6Cl3`, `210 ppm`) even though `Metal2` is set to `0` and `Metal3` is blank. A researcher reviewing the printout cannot immediately tell whether Copper was actually used or left over from a previous template edit.
3. **Corrupted Catalyst Shorthand Titles:** Concatenation formulas blindly join all slots, producing `Co0/SiO2 (Aerosil)`, `Co-0- on Aerosil Batch 1 (set 01 )`, and `Co/0 MolarRatio`.
4. **Rigid Upper Bound ($N \le 3$):** High-entropy or multimetallic catalysts ($N \ge 4$) cannot be represented without breaking cell references across the entire sheet.
5. **Visual Clutter in Trial Tables:** Every trial (`TRIAL 1`, `TRIAL 2`, `TRIAL 3`) repeats 3 concentration rows (`Co Ave`, `0 Ave`, `blank Ave`), 4 surface density rows, 4 weight loading rows, and 2 molar ratio columns even when only 1 metal is present.

### 3.2 Single-Metal Assumptions in Current SEA Workbench (`v1.0.0-rc.4`)

A direct audit of `src/domain/models/types.ts` and `src/features/*` identified the exact places where SEA Workbench assumes a single metal/precursor per experiment or dataset:

1. **`BatchConfiguration` (`src/domain/models/types.ts:231–255`):**
   - `precursorId: string | null` (scalar)
   - `precursorSnapshot: MaterialSnapshot | null` (scalar)
   - `plannedTargetMetalLoadingWtPct: number | null` (scalar)
   - `actualMeasuredMetalLoadingWtPct: number | null` (scalar)
   - `plannedPrecursorConcPpm: number | null` (scalar)
   - `actualPrecursorConcPpm: number | null` (scalar)
2. **`SurveyDataset` (`src/domain/models/types.ts:435–459`):**
   - `precursorSnapshot: MaterialSnapshot | null` (scalar)
   - `SurveyMeasurement` (`src/domain/models/types.ts:282–310`) stores a single `initialConcPpm`, `finalConcPpm`, `recordedUptakeUmolM2`, `linkedInitialMeasurementId`, and `linkedFinalMeasurementId` per row.
3. **`AnalyticalSession` (`src/domain/models/types.ts:746–779`) — Already Multi-Analyte Ready:**
   - Unlike `BatchConfiguration`, `AnalyticalSession` **already supports multiple metals** natively via `analytes: AnalyticalAnalyte[]`, `calibrationDatasets: CalibrationDataset[]` (keyed by `analyteId`), and `sampleMeasurements: InstrumentMeasurement[]` (each carrying `analyteId` and `analyte` symbol, e.g., `Co`, `Cu`, `Pt`, `Pd`).

### 3.3 Recommended Normalized Multi-Metal Representation

To support single-metal ($N=1$), bimetallic ($N=2$), trimetallic ($N=3$), and arbitrary $N$-component co-SEA or sequential-SEA experiments without fixed empty slots or breaking schema `6.0.0` compatibility:

```ts
export type PrecursorPhysicalForm = 'solid_salt' | 'stock_solution' | 'unspecified';

export interface SynthesisMetalComponentRecord {
  /** Stable component UUID (e.g., 'comp-1') */
  id: string;
  /** 1-based display order (1 = primary / reference metal M1) */
  componentOrder: number;
  /** Role in synthesis (e.g., 'primary' | 'co_adsorbate' | 'promoter') */
  role: 'primary' | 'co_adsorbate' | 'promoter';
  /** Authoritative reference to Precursor.id in Materials catalog */
  precursorId: string | null;
  /** Immutable snapshot captured at assignment time */
  precursorSnapshot: MaterialSnapshot | null;
  /** Resolved metal symbol (e.g., 'Co', 'Cu', 'Pt') from snapshot or user entry */
  metalIdentity: string;
  /** Physical form used in preparation (replaces duplicated Soln vs Solid tables) */
  precursorForm: PrecursorPhysicalForm;
  /** Optional stock solution metal concentration (ppm) when precursorForm === 'stock_solution' */
  stockSolutionConcPpm: number | null;
  /** Researcher-supplied target molar ratio relative to Component 1 (M1 = 1.0) */
  targetMolarRatioWrtM1: number | null;
  /** Planned and recorded component quantities (strictly provenance-tagged) */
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
```

**Key Design Invariants:**
- **Zero Empty Slots:** A mono-metallic experiment has `metalComponents.length === 1` (`[Co]`). Adding a second metal appends a second row (`[Co, Cu]`); removing it deletes the row cleanly so `#N/A`, `#VALUE!`, and `Co0/SiO2` never occur.
- **Automatic Catalyst Title Formatting:** The catalyst shorthand badge derives dynamically from active components only: e.g., `Co/SiO2 (Aerosil)` for 1 component, `Co-Cu/SiO2 (Aerosil)` for 2 components, and `Pt-Pd-Au/SiO2 (Aerosil)` for 3 components.
- **Backward Compatibility with Schema `6.0.0`:** Component 1 (`metalComponents[0]`) automatically mirrors `BatchConfiguration.precursorId`, `precursorSnapshot`, `plannedTargetMetalLoadingWtPct`, `actualMeasuredMetalLoadingWtPct`, `plannedPrecursorConcPpm`, and `actualPrecursorConcPpm`, ensuring all 101 existing tests, reports, and snapshots continue to work without breaking changes.

---

## 4. Trial-Based Research Record Assessment (§6)

### 4.1 How the Workbook Organizes Trials vs. Replicate Measurements

Inspecting Page 1 (`Adsorption/Uptake`) and Page 3 (`Measurement (Concentration)`) reveals a **two-level hierarchy** in the research team's workflow:

1. **Level 1 — Experimental Synthesis Trials (`T1`, `T2`, `T3` / `TRIAL 1`, `TRIAL 2`, `TRIAL 3`):**
   - Each Trial is an **independent bench execution** (or scaled sub-batch) under the parent synthesis record (`PEB1S01`).
   - Crucially, in `SEA Synthesis Template Rev 7.5`, while the theoretical `Basis of Calculation` is `1000.00 mL` solution and `26.3158 gm` support ($SL = 10000\text{ m}^2/\text{L}$), **`T1` (`TRIAL 1`) actually uses `6 gm` support and `900 mL` solution**, has its own `Date/Time`, its own `Initial pH` and `Final pH`, and produces its own catalyst batch results (`Surface Density`, `Weight Loading`, `Molar Ratio`).
2. **Level 2 — Analytical Instrument Replicates (`m1`, `m2`, `m3` -> `Actual`):**
   - Within each Trial and for each Metal component, the researcher takes an **`Initial` aliquot** (before support contact, e.g., `Analysis Sample Volume = 10 mL`) and a **`Final` aliquot** (after adsorption filtration) and measures each aliquot up to 3 times on ICP-OES / AAS (`m1`, `m2`, `m3` in `ppm`).
   - `Actual` is the replicate mean ($\bar{C}_{\text{initial}} = \frac{1}{n}\sum m_i$, $\bar{C}_{\text{final}} = \frac{1}{n}\sum m_i$) for that trial, metal, and stage (`Initial` vs. `Final`).

### 4.2 Comparison with Existing SEA Workbench Models

| Concept | Excel Rev 7.5 Representation | Existing SEA Workbench Representation | Alignment & Gap Assessment |
| --- | --- | --- | --- |
| **Experiment / Synthesis Record** | Single `.xlsm` file or tab (`PEB1S01`, `Co-0- on Aerosil Batch 1 (set 01 )`). | `Experiment` (`experimentId`, `batch: BatchConfiguration`, `surveyDatasets`, `analyticalSessions`). | **Aligned**, except `BatchConfiguration` currently lacks a list of per-trial execution records (`T1..TK`). |
| **Independent Bench Trial (`T1, T2, T3`)** | Hardcoded 3 columns (`T1, T2, T3`) in upper tables + 3 stacked blocks (`TRIAL 1, 2, 3`) on Page 3. | Either separate `Experiment` records, or separate rows in a `SurveyDataset` (`SurveyMeasurement`), or single scalar `actualSupportMassG` / `actualSolutionVolumeMl` in `BatchConfiguration`. | **Gap Identified:** Creating 3 separate `Experiment` records forces 3× administrative setup; using a `SurveyDataset` works for pH-varying uptake surveys (`pH 3..11`), whereas in co-SEA batch synthesis `Trial 1..K` are repeat or scaled synthesis runs of the target recipe with multiple metals per trial. |
| **Analytical Replicates (`m1, m2, m3` -> `Actual`)** | Fixed 3 cells (`m1, m2, m3`) + `Actual` cell per metal per trial for `Initial` and `Final` concentrations. | `AnalyticalSession.sampleMeasurements` (`InstrumentMeasurement` rows sharing `sampleId` / `linkedSurveySampleId`, `analyte`, `stage: 'Initial' \| 'Final'`, `replicateId: 'R1' \| 'R2' \| 'R3'`), aggregated by `computeAnalyticalReplicateGroups`. | **SEA Workbench Model Is Superior:** `InstrumentMeasurement` + `computeAnalyticalReplicateGroups` supports arbitrary replicate counts ($R = 1 \dots M$), preserves 9 measurement qualifiers (`<LOD`, `<LOQ`, `ND`, `valid_zero`), checks OLS calibration compatibility, and blocks mixed-unit averaging. However, it must be **viewable and editable directly from the Unified Synthesis Worksheet** without forcing manual transcription. |
| **Sample Registry & Provenance** | Implicit row positions (`TRIAL 1` + `Co`); no unique sample IDs. | `SampleRegistryTab` (`deriveRegisteredSamples`), linking `SurveyMeasurement` ↔ `InstrumentMeasurement` by stable IDs. | Extending `deriveRegisteredSamples` to recognize trial sample IDs (e.g., `PEB1S01-T1-INIT`, `PEB1S01-T1-FINAL`) provides full sample traceability automatically. |

### 4.3 Recommended Flexible Trial Organization ($1 \dots K$ Trials)

Instead of hardcoding 3 trials (`TRIAL 1..3`) and 3 readings (`m1..m3`), SEA Workbench should represent trials as a dynamic ordered list `SynthesisTrialRecord[]` ($K \ge 1$, defaulting to 1 active trial `Trial 1` with `+ Add Trial`):

- **Per-Trial Header Fields (`SynthesisTrialRecord`):**
  - `id: string`, `trialNumber: number`, `trialLabel: string` (e.g., `'Trial 1'`), `executedAt: string` (`Date/Time`), `supportMassG: number | null`, `solutionVolumeMl: number | null`, `initialPh: number | null`, `finalPh: number | null`, `remarks: string`.
- **Per-Trial, Per-Component Measurement & Result Record (`SynthesisTrialComponentRecord`):**
  - `componentId: string` (references `SynthesisMetalComponentRecord.id`), `metalIdentity: string`.
  - **Initial & Final Concentration Replicates:**
    - Can either link directly to `InstrumentMeasurement.id[]` in the experiment's active `AnalyticalSession` (matching `trialId`, `metalIdentity`, and `stage: 'Initial' | 'Final'`) **or** hold inline replicate readings (`initialReplicatesPpm: (number | null)[]`, `finalReplicatesPpm: (number | null)[]`, `concUnit: string`).
    - **Verified Replicate Summary (`Actual`):** Automatically computed via SEA Workbench's existing verified `computeDescriptiveStatistics` (`mean`, `sd`, `rsdPct`, `n`) over valid numeric replicates, with an optional researcher override (`recordedInitialConcPpm`, `recordedFinalConcPpm`) when only a pre-averaged concentration is available.
  - **Component Results (Provenance-Distinguished):**
    - `recordedConcChangePpm: number | null` (and live read-only $\Delta C = \bar{C}_{\text{initial}} - \bar{C}_{\text{final}}$ when units match),
    - `recordedAmountDepositedMg: number | null`,
    - `recordedSurfaceDensityUmolM2: number | null`,
    - `recordedWeightLoadingWtPct: number | null`,
    - `recordedMolarRatioWrtM1: number | null`,
    - `resultProvenance: DataProvenance`.

---

## 5. Reference Catalog Reconciliation (§8)

We compared every support, element, and precursor record visible in `SEA Synthesis Template Rev 7.5.pdf` against SEA Workbench's curated reference catalogs (`CURATED_SUPPORTS_CATALOG`: 47 records; `CURATED_PRECURSORS_CATALOG`: 38 records; 20 distinct metal identities):

### 5.1 Support Reference Reconciliation

| Workbook Entry | Workbook Properties | Matching SEA Workbench Curated Record(s) | Reconciliation Finding & Scientific Integrity Decision |
| --- | --- | --- | --- |
| **`Aerosil` (`SiO2`)** | `Surface Area: 380 m²/gm`, `Support Batch: [blank]` | 1. `supp-demo-sio2` (`Amorphous Silica — Grade S-300 (Demo Fixture)`, `BET = 300 m²/g`, `PZC = 3.8 pH`)<br>2. `supp-sio2-aerosil300-lot1` (`Fumed Silica — Evonik Aerosil 300 (Lot 1, Lipp et al. 2026)`, `BET = 330 m²/g`, `PZC = 3.9 pH`)<br>3. `supp-sio2-aerosil300-lot2` (`Fumed Silica — Evonik Aerosil 300 (Lot 2, Lipp et al. 2026)`, `BET = 304 m²/g`, `PZC = 3.4 pH`)<br>4. `supp-sio2-aerosil200` (`Fumed Silica — Evonik Aerosil 200`, `BET = 200 m²/g`, `PZC = null`) | **Lot/Grade Distinction Identified:** The workbook uses a generic name `Aerosil` with a batch-specific BET surface area of `380 m²/gm` (characteristic of either Evonik Aerosil 380 or a specific high-surface-area fumed silica batch from the workbook's `Support Batch` sheet). Per §6 & §8, this lot-specific workbook value (`380 m²/g`) is **not** imported as a universal verified property and existing curated Aerosil records (`330`, `304`, `200 m²/g`) are preserved intact. In the Unified Synthesis Worksheet, researchers can record a lot-specific BET override (`supportBatchLotId` / `recordedLotBetSurfaceAreaM2G` with `user_entered` or `internal_check` provenance) without mutating verified literature catalog records. |

### 5.2 Element Reference Reconciliation

| Workbook Element | Workbook Symbol & MW | SEA Workbench Coverage | Reconciliation Finding |
| --- | --- | --- | --- |
| **`Cobalt`** | `Symbol: Co`, `MW: 58.9 gm/mole` (Page 1) / `58.9332 gm/mole` (Page 3) | `metalIdentity: 'Co'` (`Transition Metals`, standard atomic weight `58.933 g/mol` in `prec-co-hexaammine-chloride` and `prec-co-nitrate-hexahydrate`) | **Exact Match:** `58.9332 g/mol` matches IUPAC standard atomic weight for Cobalt ($58.933194\text{ g/mol}$). Page 1 formats the cell to 1 decimal place (`58.9`), whereas Page 3 displays 4 decimal places (`58.9332`). |
| **`0` / Blank (Slots 2 & 3)** | `Symbol: 0`, `MW: #N/A` (Page 1 `Metal Complex Preparation`) / `58.9332` (Page 3 header fallback) | N/A (placeholder in fixed 3-slot template) | **Confirmed Workbook Defect:** Using `0` as an empty-slot sentinel causes `#N/A` in `VLOOKUP` on Page 1 and leaks Cobalt's `58.9332` MW into unused slots on Page 3. Eliminated in SEA Workbench via dynamic `metalComponents` rows. |

### 5.3 Precursor Reference Reconciliation

| Workbook Precursor Name | Workbook Formula & MW | Matching SEA Workbench Precursor Record | Property Comparison & Hydration-State Analysis | Action Taken (§8) |
| --- | --- | --- | --- | --- |
| **`HexaammineCobalt(III) Chloride`** | Formula: `Co(NH3)6Cl3`<br>`MW (gm/mole): 267.5`<br>Stoichiometry: `Precursor to Metal Mole Ratio = 1` | **`prec-co-hexaammine-chloride`**<br>Name: `Hexaamminecobalt(III) Chloride`<br>Formula: `[Co(NH3)6]Cl3`<br>CAS: `10534-89-1`<br>Molar Mass: `267.48 g/mol` (`literature_verified`)<br>Metal Fraction: `22.03 wt% Co` | **Exact Chemical Identity Match:** The workbook's `267.5 gm/mole` is the 1-decimal rounded value of `267.48 g/mol`. The workbook writes the coordination formula without square brackets (`Co(NH3)6Cl3`) and capitalizes `Cobalt` mid-word (`HexaammineCobalt(III) Chloride`). | Preserved `prec-co-hexaammine-chloride` (`267.48 g/mol`, `[Co(NH3)6]Cl3`). Added `'Co(NH3)6Cl3'` and `'HexaammineCobalt(III) Chloride'` to `alternativeNames` so searching by the workbook's exact string or unbracketed formula resolves immediately. |
| **`Copper (II) Nitrate Hydrate`** | Formula: `Cu(NO3)2.6H2O`<br>`MW (gm/mole): 295.6`<br>Stoichiometry: `Precursor to Metal Mole Ratio = 1` | **`prec-cu-nitrate-trihydrate`**<br>Name: `Copper(II) Nitrate Trihydrate`<br>Formula: `Cu(NO3)2·3H2O`<br>CAS: `10031-43-3`<br>Molar Mass: `241.60 g/mol` (`internal_check`)<br>Metal Fraction: `26.30 wt% Cu` | **Hydration-State Distinction Identified (`·6H2O` vs. `·3H2O` / `·2.5H2O`):** The workbook specifies the **hexahydrate** formula `Cu(NO3)2.6H2O` ($63.546 + 2 \times 62.0049 + 6 \times 18.01528 = 295.65\text{ g/mol}$, rounded to `295.6`), whereas commercial reagent bottles in catalysis labs are most commonly the **trihydrate** (`Cu(NO3)2·3H2O`, `241.60 g/mol`) or **hemipentahydrate** (`Cu(NO3)2·2.5H2O`, `232.59 g/mol`). Using `295.6 g/mol` when weighing a trihydrate bottle introduces an **18.3% stoichiometric copper dosing error**! | Preserved the 38 curated precursor records per §8. Updated `prec-cu-nitrate-trihydrate` notes, conditions, and `alternativeNames` to explicitly document the `·3H2O` (`241.60 g/mol`), `·2.5H2O` (`232.59 g/mol`), and `·6H2O` (`295.65 g/mol`) hydration states so researchers verify their bottle's exact hydrate before synthesis. |

---

## 6. Results Presentation Assessment (§9)

### 6.1 How the Workbook Presents Trial & Replicate Results

On Page 3 (`Measurement (Concentration)`), the workbook combines **four distinct epistemic categories of numbers** inside the same visual table without provenance differentiation:
1. **Raw Analytical Replicate Readings (`m1, m2, m3` in `ppm`):** Direct instrument outputs for `Initial Concentration` and `Final Concentration`.
2. **Replicate Summary Means (`Actual` in `ppm`):** Arithmetic average of `m1..m3` (with no SD, %RSD, qualifier handling, or outlier visibility).
3. **Derived Mass-Balance Quantities (`Change in Concn. ppm`, `Amount Deposited mg`, `Surface Density µmole/m²`, `Weight Loading wt%`, `MolarRatio`):** Formula outputs that depend on trial support mass (`6 gm`), trial solution volume (`900 mL`), support BET area (`380 m²/gm`), metal atomic weight (`58.9332 gm/mole`), and dilute-aqueous density assumptions ($1\text{ ppm} \equiv 1\text{ mg/L}$).
4. **Consolidated Multi-Metal Totals & Catalyst Tags (`Total µmole/m²`, `Total wt%`, `Co10`, `REMARKS`):** Summed surface densities and weight loadings across all metal components plus researcher remarks.

### 6.2 How SEA Workbench Must Present These Records

In the Unified Synthesis Worksheet (`Planning -> Batch & Materials`), SEA Workbench can present these related records **together in one unified view** while maintaining strict scientific transparency:

| Data Category | Visual & Provenance Representation in SEA Workbench | Calculation / Governance Rule |
| --- | --- | --- |
| **1. Raw Replicate Measurements (`m1..mR`)** | Displayed in compact monospace cells with full 9-qualifier support (`valid_numeric`, `valid_zero`, `<LOD`, `<LOQ`, `ND`, `excluded_by_user`) and 1-click deep link to the source `AnalyticalSession`. | Never coerces `<LOD`, `ND`, or blank cells to `0`. |
| **2. Verified Replicate Summaries (`Actual` Mean, SD, %RSD)** | Rendered in a read-only **`Derived (Live)`** summary column using SEA Workbench's verified `computeDescriptiveStatistics` / `computeAnalyticalReplicateGroups` (`Mean ± SD`, `n`, `%RSD`), or badged **`Recorded (User)`** if the researcher enters a pre-averaged concentration directly. | Blocks mixed-unit averaging (`status: 'incompatible_units'`) and excludes non-comparable qualifiers automatically. |
| **3. Researcher-Supplied / External Workbook Result Quantities (`Deposited mg`, `Surface Density µmol/m²`, `Weight Loading wt%`, `Molar Ratio`)** | Editable numeric fields badged with explicit `DataProvenance` (`user_entered`, `measured_experimental`, `theoretical_estimate`, or `synthetic_demo`). | Clearly separated from live verified replicate statistics so externally calculated Excel numbers are never misrepresented as application-verified physical derivations. |
| **4. Research Remarks & Interpretations** | Structured `ExperimentalObservation` entries and trial-level `remarks` anchored directly below the trial results table. | Preserves author, timestamp, and record linkage. |

---

## 7. Scientific Calculation Governance (§10)

Every mathematical formula discovered in `SEA Synthesis Template Rev 7.5` has been mapped to SEA Workbench's **Deferred Model Governance Register** (`docs/SCIENTIFIC_FUNCTIONALITY_ASSESSMENT_PHASE_9_0.md` §5 & §11):

| Workbook Formula / Model Category | Workbook Location | Intended Scientific Purpose | Current SEA Workbench Status | Governance Tier & Independent Review Requirements Before Any Future Activation |
| --- | --- | --- | --- | --- |
| **G-01: Replicate Concentration Mean (`Actual` from `m1, m2, m3`)** | Page 3: `TRIAL 1..3 -> Initial & Final Concentration -> Actual` | Compute average initial and final metal concentration across instrument replicates. | **Implemented & Verified (`T1`)** via `computeDescriptiveStatistics` & `computeAnalyticalReplicateGroups`. | **Active & Verified.** Uses compensated two-pass variance, preserves homogeneous units, and excludes censored/flagged qualifiers. |
| **G-02: Concentration Difference ($\Delta C = C_{\text{initial}} - C_{\text{final}}$)** | Page 3: `TRIAL 1..3 -> Change in Concn. (ppm)` | Compute net concentration depletion from solution during adsorption. | **Candidate Low-Risk Subtraction (`T3`)** when `Initial` and `Final` concentrations share identical/converted units; currently user-recorded or inspected via paired differences. | Requires homogeneous unit verification (`convertUnit`) and explicit propagation of dilute-aqueous assumptions if crossing `ppm` ↔ `mg/L`. Must remain read-only alongside recorded values. |
| **G-03: Basis Support Mass from Target Surface Loading ($m_{\text{support}} = \frac{SL \cdot V}{S_{\text{BET}}}$)** | Page 1: `Sample Calculations -> Mass of Support (26.3158 gm)` from `1000 mL`, `10000 m²/L`, `380 m²/gm` | Determine support mass needed to achieve target surface loading ($m^2/\text{L}$) in a given solution volume. | **Deferred (`T3 / T4` — `evaluateBatchSynthesisBoundary`)**. Recorded via `plannedSupportMassG` / `actualSupportMassG`. | Requires catalysis domain sign-off on unit scaling (`mL` → `L`, `m²/g`) and non-destructive display alongside user-entered masses. |
| **G-04: Precursor Stoichiometry & Target Metal Loading / Surface Density Conversion** | Page 1–2: `Sample Calculations` & `Precursor Preparation Calculations` (`Surface Density umole/m^2`, `Metal Loading wt%`, `Metal Mass gm`, `Mass of Precursor gm`, `Metal Conc ppm`, `Precursor Conc ppm`) | Convert between target surface density ($\mu\text{mol/m}^2$) and metal weight loading ($\text{wt\%}$), and compute precursor salt mass from precursor-to-metal mole ratio and precursor molar mass. | **Strictly Deferred (`T4` — `evaluateBatchSynthesisBoundary`)**. | **Requires Independent Catalysis Specialist Review:** Must formally specify (1) support-only vs. total-catalyst denominator for $\text{wt\%}$ ($\frac{m_{\text{metal}}}{m_{\text{support}}}$ vs. $\frac{m_{\text{metal}}}{m_{\text{support}} + \sum m_{\text{metal}}}$), (2) hydration-state and purity accounting, and (3) multi-metal molar ratio conventions. |
| **G-05: Operational Stock Solution & Solid Dissolution Preparation (`%X's` Excess, `5N NH4OH`, `1010 mL` Prep Volume)** | Page 1: `Synthesis -> Metal Complex Preparation` (`Soln` and `Solid` tables, `%X's = 10%`, `5N NH4OH`, `DI Water 1010.00 mL`) | Calculate operational bench volumes/masses including overage (`%X's = 10%` or $+10\text{ mL}$ aliquot volume) and ammonia dissolution. | **Explicitly Out of Scope / Prohibited (`T5`)**. | **Hard Governance Prohibition (§3, §10):** SEA Workbench must **never** translate operational chemical preparation procedures, acid/base dissolution instructions (`5N NH4OH`), or `%X's` overage dosing recipes into executable application logic. |
| **G-06: Trial Mass-Balance Deposition, Uptake Surface Density & Weight Loading (`Amount Deposited mg`, `Surface Density µmole/m²`, `Weight Loading wt%`, `MolarRatio`)** | Page 3: `TRIAL 1..3` lower summary blocks | Derive deposited metal mass $m_{\text{dep}} = (C_0 - C_f)V_{\text{trial}}$, surface density $\Gamma = \frac{m_{\text{dep}}}{M_{\text{metal}} \cdot m_{\text{support, trial}} \cdot S_{\text{BET}}}$, actual weight loading $\text{wt\%}$, and adsorbed molar ratios (`Co/M2`). | **Strictly Deferred (`T3 / T4`)**. Researchers currently record values manually (`recordedUptakeUmolM2`, `actualMeasuredMetalLoadingWtPct`). | **Requires Independent Catalysis Specialist Review:** Notice a subtle scientific hazard in the Excel workbook: `Adsorption/Uptake` on Page 1 shows `Initial Metal Complex Volume = 1010 mL` with `Analysis Sample Volume = 10 mL`, `Basis = 1000 mL`, and `T1 = 900 mL` solution with `6 gm` support, while the header above Page 3 still displays `Adsorption Volume: 1000 mL | Mass of Support: 26.3158 gm | 6 gm`. Without independent verification of whether the workbook's Page 3 formulas divide by the basis volume (`1000 mL`) or trial volume (`900 mL` minus aliquot volume), translating the workbook's formulas blindly could bake a systematic mass-balance error into code! |

---

## 8. Excel-to-Web Improvement Matrix (§11)

| Workflow Dimension | `SEA Synthesis Template Rev 7.5.xlsm / .pdf` | SEA Workbench `v1.0.0-rc.4` Today | Proposed Phase 10.1 Unified Synthesis Worksheet | Practical Advantage Over Excel |
| --- | --- | --- | --- | --- |
| **1. Ease of Starting a New Experiment** | Duplicate `.xlsm` file in Windows Explorer, manually clear old cells, risk leaving stale values (like `Copper (II) Nitrate Hydrate` in Slot 2 or `58.9332` MW in unused slots). | 1-click `New Experiment` modal or template application with clean blank state. | 1-click `New Synthesis Record` (or template clone) opening directly into the Unified Synthesis Worksheet with clean 1-metal default and zero ghost cells. | Eliminates copy-paste residue errors (`Co0/SiO2`, stale precursor dropdowns) that plague reused `.xlsm` files. |
| **2. Material Discovery & Hydration Safety** | Flat `VLOOKUP` dropdown lists with inconsistent naming (`HexaammineCobalt(III) Chloride`, `Copper (II) Nitrate Hydrate` assuming `·6H2O` at `295.6 g/mol`). | 47 curated supports & 38 precursors with multi-facet filters (Family, Phase, Grade/Lot, Metal, Charge, Verification Status) and explicit hydration state metadata. | Inline `<optgroup>` material picker in the worksheet header & metal components table displaying formula, hydration state (`·3H2O` vs `·6H2O`), MW, metal wt%, BET, and PZC immediately. | Prevents 18% stoichiometric hydration errors (`Cu(NO3)2·3H2O` vs `·6H2O`) and distinguishes study-specific lots (`Aerosil 300 Lot 1` vs `Lot 2`). |
| **3. Flexible Metal Component Records** | Hardcoded 3 slots (`Metal 1, 2, 3`); unused slots show `0`, `#N/A`, and `#VALUE!`; cannot exceed 3 metals. | Restricted to 1 precursor (`BatchConfiguration.precursorId`). | Dynamic `1..N` **Metal Components Table** (`+ Add Metal Component`): mono-, bi-, tri-, or multimetallic without empty slots or `#VALUE!` errors. | Supports 1, 2, 3, or $N$ metals cleanly; auto-generates clean catalyst titles (`Co/SiO2`, `Co-Cu/SiO2`). |
| **4. Flexible Trial Organization** | Hardcoded 3 trial columns (`T1, T2, T3`) and 3 stacked blocks (`TRIAL 1, 2, 3`). Unused trials waste 60% of Page 3; 4th trial requires redesigning the sheet. | Single global `actualSupportMassG` / `actualSolutionVolumeMl` in `Batch & Materials`; pH surveys in `Survey Data`. | Dynamic `1..K` **Synthesis Trials** (`Trial 1` by default, `+ Add Trial`, `Duplicate Trial`): each trial records its own support mass (`6 g`), solution volume (`900 mL`), initial/final pH, timestamp, and per-metal measurements. | Zero wasted vertical space for 1-trial syntheses; scales effortlessly to $4+$ trials without breaking formulas. |
| **5. Data Entry Efficiency** | Fast keyboard grid navigation, but split across disconnected upper (`T1/T2/T3`) and lower (`TRIAL 1/2/3`) regions. | Shared spreadsheet interaction engine (arrow/Tab/Enter navigation, rectangular copy/paste, fill-down, 50-step Undo/Redo) in `Survey Data` and `Analytical Data`. | Shared spreadsheet keyboard interaction inside the Unified Synthesis Worksheet's Metal Components and Trial Concentration grids, plus 1-click sync from `Analytical Data`. | Matches Excel keyboard speed while keeping trial parameters and trial measurements in one cohesive table. |
| **6. Duplicate-Entry Prevention** | High duplication: Support mass (`26.3158` / `6 gm`), volume (`1000` / `900 mL`), metal names, and precursor names are repeated 4–6 times across Pages 1 and 3. | Single-source-of-truth material snapshots and Phase 9.1 `Sync Analytical -> Survey` action. | Support, Metal Components, and Trial parameters are entered **once** and referenced across trial concentration and result rows automatically. | Eliminates re-typing metal symbols, precursor names, support masses, and ICP concentrations across multiple blocks. |
| **7. Missing-Value Handling** | Blank or `0` entries trigger `#N/A` and `#VALUE!` (12 error cells printed on Pages 1–2) or silently evaluate to `0.0000`. | Strict `null` semantics (`—` display); never coerces `null` to `0`. | Strict `null` (`—`) handling across all unused optional fields, unloaded trials, and unmeasured replicates. | Zero `#N/A` or `#VALUE!` print errors; clear visual distinction between `0.00` (measured zero) and `—` (not measured). |
| **8. Measurement Qualification** | None — cannot represent `<LOD`, `<LOQ`, or `ND` in `m1, m2, m3` without breaking `AVERAGE` (`#VALUE!`). | Full 9-state `MeasurementValueQualifier` (`valid_numeric`, `valid_zero`, `below_lod`, `below_loq`, `not_detected`, etc.) with inline limit tokens (`<0.02`). | Preserves all 9 measurement qualifiers on trial concentration replicates (`m1..mR`) without breaking replicate mean calculation. | Researchers can record `<LOD` on a final filtrate reading (`Cf < 0.02 ppm`) without crashing trial summary rows. |
| **9. Numerical Result Transparency** | Opaque cell formulas; unclear whether Page 3 divides by basis volume (`1000 mL`) or trial volume (`900 mL`). | Explicit `Derived (Live)` vs. `User Entered` provenance badges, homogeneous unit guards, and dilute-aqueous density disclosures ($\rho \approx 1.000\text{ g/mL}$). | Every trial result cell displays its exact provenance (`Derived Replicate Mean`, `Synced from Analytical`, or `User / External Entry`) and unit. | Eliminates silent basis-vs-trial volume mismatches and mixed-unit errors. |
| **10. Analytical Record Linkage** | Manual transcription of ICP-OES `m1, m2, m3` numbers into Page 3 cells; zero link to calibration curves or dilution factors. | Stable-ID linking between `SurveyMeasurement` and `InstrumentMeasurement` with tolerance checks and atomic batch sync. | Direct linkage between each Trial's `Initial`/`Final` metal rows and `AnalyticalSession` sample measurements (showing OLS calibration $R^2$ and dilution basis). | Full chain of custody from raw ICP intensity + calibration curve + dilution factor → Trial `m1..mR` → Trial `Actual` mean. |
| **11. Scientific Visualization** | No charts in template; researchers copy numbers to another sheet or Origin/JMP. | Publication-grade SVG/PNG Uptake, PZC, Calibration, Residual, and Cross-Experiment plots with provenance footers. | Contextual inline preview or 1-click toggle to Trial Concentration Comparison / Survey Uptake & PZC figures. | Immediate visual inspection of initial vs. final concentration depletion and replicate spread without leaving the workbench. |
| **12. Literature Integration** | None. | 18 DOI-verified SEA publications, 38 observations (with open-access full-text vs. abstract evidence tiers), side-by-side comparison, and BibTeX/RIS export. | Contextual **Literature Benchmarks** drawer showing published SEA observations for the active support family and metal precursors (e.g., D'Souza et al. 2007 / Jiao & Regalbuto 2008 for `[Co(NH3)6]Cl3` on `SiO2`). | Places published SEA uptake/PZC benchmarks (`[Co(NH3)6]3+` on silica) one click away from the active synthesis worksheet. |
| **13. Historical Reproducibility** | Mutable file; overwriting a lookup table or cell silently alters historical numbers. | Immutable `MaterialSnapshot`s, `ExperimentSnapshot`s, `FinalizedReportSnapshot`s, and CRC-32 verified ZIP archives. | Snapshot-locked material properties and trial records per experiment revision. | Guarantees that editing the global Materials database never alters historical synthesis records. |
| **14. Report Generation** | Manual print-to-PDF producing 4 fragmented pages with clipped columns (Pages 2 & 4) and `#VALUE!` cells. | Structured 15-section Lab Report generator with live preview and clean print/PDF pagination. | Clean single-flow synthesis & trial summary tables in Lab Reports with zero horizontal clipping or formula error strings. | Publication- and notebook-ready PDF reports in one click. |

---

## 9. Prioritized Implementation Plan & Phase 10.1 Scope (§14)

### 9.1 Prioritized Phasing

| Phase | Scope & Deliverables | Risk & Complexity | Migration Impact |
| --- | --- | --- | --- |
| **Phase 10.0 (Current — Completed)** | Read-only forensic inspection of `SEA Synthesis Template Rev 7.5`, complete functional requirements mapping, multi-metal and trial data-model architecture, reference catalog reconciliation (preserving 47 supports & 38 precursors with `Co(NH3)6Cl3` and `Cu(NO3)2` hydration documentation), and concrete Unified Synthesis Worksheet specification. | Low (Design & Reference Alignment) | Preserves schema `6.0.0` and all 101+ automated tests. |
| **Phase 10.1 (Next — Recommended Implementation Scope)** | **Unified Synthesis Worksheet & Multi-Metal / Trial Records:**<br>1. Extend `BatchConfiguration` with backward-compatible optional `metalComponents?: SynthesisMetalComponentRecord[]`, `trials?: SynthesisTrialRecord[]`, `postProcessing?: SynthesisPostProcessingRecord`, `batchNumber?: string`, `setNumber?: string`, `supportBatchLotId?: string`, `shakingSpeedRpm?: number \| null`, and `analysisAliquotVolumeMl?: number \| null`.<br>2. Upgrade `Planning -> Batch & Materials` (`BatchSynthesisWorkspace.tsx`) into the **Unified Synthesis Worksheet** containing: (a) Compact Experiment & Support Header Bar, (b) Dynamic `1..N` Metal Components Table, (c) Synthesis Operating & Post-Processing (Drying/Reduction) Strip, (d) Dynamic `1..K` Synthesis Trials & Replicate Concentration (`m1..mR` → live verified `Actual` mean) + Recorded Results Table, and (e) Inline Remarks & Contextual Literature/Analytical Inspectors.<br>3. Maintain 2-way synchronization between `metalComponents[0]` and legacy scalar `precursorId`/`precursorSnapshot` fields so schema `6.0.0`, existing reports, and all existing tests remain 100% compatible. | Medium (Additive schema-6.0.0-compatible model extension + focused `BatchSynthesisWorkspace` UI upgrade) | Non-destructive additive hydration in `migrateWorkspaceToCurrentSchema`: existing single-precursor experiments auto-hydrate `metalComponents[0]` and `trials[0]` from existing `BatchConfiguration` scalars. |
| **Phase 10.2 (Future — Post-Domain Review Only)** | **Domain-Reviewed Synthesis & Trial Mass-Balance Calculations:**<br>Activate read-only derived Surface Loading ($SL$), basis support mass, and trial mass-balance uptake/deposition preview columns **only after** independent catalysis specialist sign-off on basis conventions (§7 `G-03`, `G-04`, `G-06`). | High (Scientific Governance Gated) | No schema change required; calculation engine version bump upon formal specialist sign-off. |

### 9.2 Concise Implementation-Ready Scope for Phase 10.1

1. **Data Model (`src/domain/models/types.ts` & `src/services/persistence/migration.ts`):**
   - Add `SynthesisMetalComponentRecord`, `SynthesisTrialRecord`, `SynthesisTrialComponentRecord`, and `SynthesisPostProcessingRecord` as optional properties on `BatchConfiguration` (preserving `WORKSPACE_SCHEMA_VERSION = '6.0.0'`).
   - Add a pure helper `ensureNormalizedSynthesisRecords(batch: BatchConfiguration): BatchConfiguration` that initializes `metalComponents` (from `precursorId`/`precursorSnapshot` when present) and `trials` (1 default trial from `actualSupportMassG`, `actualSolutionVolumeMl`, `actualInitialPh`, `actualFinalPh`) non-destructively, and keeps `metalComponents[0]` synchronized with scalar fields.
2. **Pure Domain Logic (`src/domain/synthesis/synthesisWorksheetEngine.ts`):**
   - `formatCatalystShorthandTitle(support, metalComponents)`: generates clean titles (`Co/SiO2 (Aerosil)`, `Co-Cu/SiO2 (Aerosil)`) without `Co0/SiO2` artifacts.
   - `computeTrialComponentReplicateSummary(trialComponent, linkedAnalyticalMeasurements)`: reuses verified `computeDescriptiveStatistics` to compute `Actual` (`mean`, `sd`, `rsdPct`, `n`) for `Initial` and `Final` concentration replicates while enforcing homogeneous units and excluding `<LOD`/`<LOQ`/`ND`/flagged records.
3. **Unified Synthesis Worksheet UI (`src/features/batch-synthesis/BatchSynthesisWorkspace.tsx`):**
   - Render the unified single-surface worksheet inside `Planning -> Batch & Materials` (see `docs/UNIFIED_SYNTHESIS_WORKSHEET_SPECIFICATION.md` for exact layout and component hierarchy) without adding any new primary sidebar destination.
4. **Verification (`src/tests/workbench.test.ts`):**
   - Add unit tests covering 1-, 2-, 3-, and $N$-metal component management, $1 \dots K$ trial management, replicate `m1..mR` → `Actual` mean derivation, analytical session linkage, non-destructive migration of existing experiments, and snapshot/report preservation.

---

## 10. Actual Verification Results for Phase 10.0 Changes (§14.12)

1. **Catalog Synonym & Hydration Metadata Alignment (`src/data/materials/curatedPrecursorsCatalog.ts`):**
   - Added `'Co(NH3)6Cl3'` and `'HexaammineCobalt(III) Chloride'` to `prec-co-hexaammine-chloride.alternativeNames`.
   - Documented the hexahydrate (`Cu(NO3)2·6H2O`, `MW = 295.65 g/mol`, listed as `295.6 g/mol` in `SEA Synthesis Template Rev 7.5`) vs. trihydrate (`Cu(NO3)2·3H2O`, `MW = 241.60 g/mol`) and hemipentahydrate (`Cu(NO3)2·2.5H2O`, `MW = 232.59 g/mol`) distinction on `prec-cu-nitrate-trihydrate`.
   - Confirmed total curated counts remain strictly **47 support records**, **38 precursor records**, and **20 distinct metal identities**.
2. **Automated Test Suite (`npx --yes tsx --test src/tests/workbench.test.ts`):**
   - **102 / 102 passing tests** (all 101 baseline tests preserved + Test 102 verifying Phase 10.0 Excel Rev 7.5 catalog reconciliation, unbracketed `Co(NH3)6Cl3` search resolution, `Cu(NO3)2` hydration state disambiguation, and governance boundaries).
3. **Static Analysis & Build (`npx tsc --noEmit`, `eslint .`, `next build`):**
   - TypeScript: **0 errors** | ESLint: **0 errors, 0 warnings** | Production Build: **Succeeded**.
