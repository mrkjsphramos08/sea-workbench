# SEA Workbench — Deferred Model Review Plan

Date: 2026-12-04 (Asia/Manila). Baseline: `900fba0843762fa615e70d0fca5e684bb752cd4e`; app/engine RC.4, schema 6.0.0.

This replaces the missing-source placeholder. Exact definitions are in `docs/SCIENTIFIC_READINESS_ASSESSMENT_PHASE_10_3.md:56-59`. All four remain deferred calculations; the app stores researcher-supplied results. `evaluateBatchSynthesisBoundary` in `src/domain/calculations/seaMath.ts` retains its pending-scientific-review boundary. No model was implemented or activated.

## Purpose, inputs, outputs and dependency matrix

| Model | Scientific purpose / Excel role | Required inputs | Expected outputs | Dependency and priority |
| --- | --- | --- | --- | --- |
| **M-01: Surface Loading (SL) & Support/Volume Sizing** | Synthesis input block; size mass/volume against available surface area | Effective lot BET m²/g; support mass g; solution volume L/mL; synthesis basis | SL m²/L or required support mass g | Independent with approved raw quantities; can supply M-02 sizing. **Essential for Excel replacement** |
| **M-02: Target Precursor Salt Mass & Stock Solution Aliquot Volume** | Metal-preparation blocks; convert target metal amount/concentration to reagent dose | Target C0 or loading; volume; precursor molar mass; metal atomic weight; metal stoichiometry; hydration; purity/assay; stock concentration | Salt mass g/mg or stock aliquot mL | Uses M-01 if SL-sized, but can accept independently recorded mass/volume. Loading-to-dose route needs an approved convention. **Essential for Excel replacement** |
| **M-03: Adsorbed Metal Mass (mg), Surface Density (Γ), & Weight Loading (wt%)** | ICP results block; convert concentration change to SEA reporting quantities | Compatible validated ΔC mg/L; actual relevant volume; support mass g; lot BET; metal atomic weight; all component masses for total-catalyst basis | Adsorbed mg; Γ µmol/m²; loading wt% | Depends on trustworthy measurement projection/ΔC. Does not require M-01/M-02 algorithms if actual inputs independently recorded. **Essential for Excel replacement** |
| **M-04: Actual Multi-Component Molar & Weight Composition Ratios** | Multi-metal result blocks and Summary Data | Compatible component moles or weight loadings; identified reference; nonzero denominator | Explicit molar or mass ratio with stated orientation | Uses M-03 outputs or independently validated external quantities. **Essential for Excel replacement within this multi-component/co-SEA scope** |

No formula was reconstructed from PDF labels or cached values. Provisional equations in the governance register are not scientific sign-off. The demonstrated application link/sample/method/precision defects must be corrected before ΔC is a dependable M-03 input.

## Assumptions, references and required validation

| Model | Scientific assumptions requiring decisions | Available reference evidence | Required numerical validation / reviewer |
| --- | --- | --- | --- |
| M-01 | Effective dried/pretreated lot BET; actual/planned volume; units, inverse sizing and displacement approximation | Live `Bimetallic Template(n1)!G12`, S11, O43:O44; printed PDF | Register requests ≥5 historical/published preparations across silica/alumina/carbon and <0.01% agreement. Independently derive both sizing directions, dimensional checks and invalid/zero/missing cases. Primary researcher + supervisor |
| M-02 | Exact hydration/metal count; assay meaning; stock concentration; ppm mass-fraction versus mg/L; overage/sample volume and precipitation limits | Live P16/T16/X16, Q29:Q30, Q36:Q38; material snapshots/catalogs | Register requests ≥6 mono-/bimetal recipes spanning solid salts/hydrates/stocks. Validate mg↔g, mL↔L, purity and stoichiometry against independent references. Primary researcher + supervisor |
| M-03 | Total-catalyst versus support-only wt%; canonical mg/g units; actual per-trial mass/volume; sampling/evaporation/wall-loss assumptions; negative/qualified ΔC; uncertainty treatment | Live AS21, AH24, AP24, AS39, AH42, AP42; actual formulas accessible but review concerns remain | Register requests ≥10 historical ICP SEA runs plus literature benchmarks. Validate mono-/multi-metal examples, actual trial quantities, mass balance, percent/fraction, Γ scaling and censored/missing inputs. Primary researcher + supervisor; analytical compatibility review |
| M-04 | Ratio orientation, molar versus mass basis, same preparation/sample, denominator validity, planned versus actual separation | Live trial AS25/AS26 and Summary Data O2/P2 have reciprocal orientations | Register requests ≥4 bi-/trimetal runs. Include different atomic weights, reciprocals, zero/missing/qualified denominators and changed reference component. Primary researcher + supervisor |

Dataset counts are existing register proposals, not completed evidence or sufficient proof. No signed historical validation set was supplied. Preapprove tolerances and validity domains; distinguish analytical replicates, independent trials and measurement/model uncertainty.

## Original Excel access and reference concerns

The user opened **SEA Synthesis Template Rev 7.5.xlsm**; a connected read-only session was verified. Seven visible sheets were observed. Localized formulas, values and number formats were read. No cells, inputs, formatting or macros were changed/executed; no refresh/recalculation was requested. The workbook-access gap is resolved, while scientific approval remains pending.

1. **Volume:** AK17 reads planned O44=1000 mL, while actual Trial 1 R44=900 mL. AS21 uses AK17 for deposition; AJ21 uses R44 for a concentration-to-surface quantity. Resolve the physical volume needed by each output.
2. **Independent trials:** AS39 uses shared AK17; AP42 uses Trial 1 AS21:AS23 and R43 in its denominator, while AH42 uses Trial 3 T43. These references cannot be assumed correct for different independent trials.
3. **Γ units:** AH24's mg/molar-mass ×10³ scaling yields a µmol quantity numerically; AI24 labels `(mmole/m2)`. Lock the intended units.
4. **Percent contract:** AP24 returns a fraction formatted `0.00%`. App `...WtPct` quantities need an explicit percent-number storage contract to avoid a factor-of-100 error.
5. **Ratios:** AS25 is primary/secondary; Summary Data O2 is secondary/primary. The M-04 register describes component/reference. Choose and label orientation rather than treating reciprocals as identical.
6. **Reference reliability:** Summary Data B2:Q4 contains #REF! to absent sheets. Blank/error-masked/cached-zero results do not establish expected scientific calculations.

`verification/excel-live-evidence.json` records metadata, searches and main localized formula reads. Additional cell/format reads are described above. UDF/VBA source (`GetUnits`, `GetNextParam`), all named-range definitions and external links were not exhaustively reviewed. Do not treat the workbook as an independently validated numerical oracle or silently repair it during this gate.

## Review sequence

1. Correct the proven measurement/result-integrity defects, without activating models.
2. Freeze quantity definitions, units, percent representation, ratio orientation, planned/actual scope, assumptions, validity domain and failure behavior. Resolve workbook concerns with its owner and scientific supervisor.
3. Review M-01/M-02 for preparation and M-03 for reverse mass balance using independently checked actual inputs. Review M-04 once its quantities/basis are approved. Forward and reverse branches need not be forced into an artificial serial dependency.
4. Establish independent expected values and invalid-input outcomes before any later authorized implementation. Matching a spreadsheet defect is failed validation, not parity.
5. Obtain researcher/supervisor approval, then conduct the actual comparative protocol. Numerical agreement, scientific method suitability and researcher preference require separate evidence.

The register separately defines M-05–M-07, but they are outside this requested model plan. Nothing here recommends activating them or widening RC.5 scope.
