# SEA scientific model specification — Phase 10.4A

Date: 2026-12-04 (Asia/Manila). Revision: proposed specification 0.1. **No scientific approval or model activation.** Companion documents: [reference cases](SEA_MODEL_VALIDATION_REFERENCE_CASES.md), [review decisions](SEA_SCIENTIFIC_MODEL_REVIEW_DECISIONS.md), [implementation plan](PHASE_10_4B_IMPLEMENTATION_PLAN.md).

## 1. Baseline and evidence boundary

Inspected `D:\sea-workbench`, branch `main`, HEAD `900fba0843762fa615e70d0fca5e684bb752cd4e`. The hotfix is uncommitted. On this date all **107/107** entries in the previous `tested-input-manifest.json` matched their saved SHA-256 values. Recomputing its path/hash/LF algorithm reproduced **`0ceb41e81c822c1bfda525b5582fef0b220461215aee3169d91882efae72becc`**. App `1.0.0-rc.4`, engine `1.0.0-rc.4-phase10.3.1`, workspace/experiment `6.0.0` remain unchanged. Existing tracked modifications and untracked hotfix/review files are preserved.

This is fresh artifact-identity verification, **not a fresh execution** of the earlier 134 regressions, 26 independent cases, 15 workflow steps, 62 browser checks, typecheck, lint or build. Their dated outcomes remain the evidence for the identical implementation. No relevant implementation difference warrants repeating that exercise. CONDITIONAL GO remains limited to the hotfix scope; scientific approval and researcher acceptance remain pending.

Readiness, deferred review, hotfix, independent verification, RC.5 gate, Excel mapping, unified worksheet specification and comparative protocol were reviewed together with the actual source. Earlier readiness/mapping statements about missing multi-component structures are historical; current `types.ts` and the corrected projection own the integration design. The governance register's abbreviated M-03 equation leaves unit factors implicit; the explicit equations below supersede that shorthand as a **proposal**, not an edit to historical evidence.

Recovered prior read-only observations from:

- `C:\Users\mjram\Documents\Codex\2026-12-04\files-pasted-by-the-user-sea\outputs\verification\excel-live-evidence.json` (metadata, anchors, localized formula XML).
- Same directory: `excel-additional-read-observations.json` (selected formulas and number formats).
- Hotfix manifest: sibling `outputs\hotfix\verification\tested-input-manifest.json`.

Copies of both Excel evidence files and this phase's baseline/preservation checks are under `C:\Users\mjram\OneDrive\Documents\ChatGPT\SEA Workbench\outputs\phase10-4`. The originals were not changed. These saved observations identify the workbook by name and seven-sheet metadata, not a whole-workbook file checksum. They suffice for the six convention decisions. This phase did not open, edit, refresh, recalculate or execute macros in `SEA Synthesis Template Rev 7.5.xlsm`. UDFs, all named ranges and external links remain outside the recovered inspection. Excel is lineage evidence, never the numerical oracle.

## 2. Evidence classes and calculation policy

Each equation/assumption is marked: **[1]** definition/conservation; **[2]** independently checked reference; **[3]** conditional experimental assumption; **[4]** laboratory reporting convention; **[5]** unresolved qualified review. Algebra and exact unit factors require no researcher vote. Choosing whether an experiment satisfies an assumption does.

Every result has an experiment/trial/component/sample context, a quantity basis, unit, model revision, input references, assumptions, exclusions, and interpretation. `null` means unavailable, never zero. Nonfinite inputs/results block. Denominators must be strictly positive; no arbitrary epsilon turns a small nonzero quantity into zero. Binary64 calculation/export precision is retained, with rounding confined to presentation. Detect overflow and nonzero mathematical results that underflow to zero; report a numerical-range block. Uncertainty is separate from arithmetic tolerance and display precision.

Planned quantities are not actual quantities. Recorded/external results are not derived results. A compatible numerical input is not automatically a validated laboratory measurement. No derived output writes into an existing `recorded*` field.

## 3. Common quantity dictionary

Canonical units below are the **proposed model-boundary units**, not a wholesale replacement of existing storage. Existing g/mL/percent-number fields retain their representation through explicit adapters. Every row inherits the null/nonfinite rules above. Scope notation: E = experiment planning/material basis, T = trial, C = component, S = physical sample/parent and stage. Derived total area and ratios do not need independent persisted scalar fields.

| Explicit quantity / symbol | Meaning and canonical unit; supported input/display conversion | Domain and zero semantics | Context/scope; provenance and uncertainty |
| --- | --- | --- | --- |
| `supportMassG`, m_s | Dry/pretreated support mass, g; mg ×10^-3, kg ×10^3 | ≥0; zero is an empty-support calculation, blocks density/loading denominators | Planned E versus actual T; balance/source record, dry basis and pretreatment; weighing and moisture uncertainty |
| `effectiveSupportBetM2G`, a_s | Chosen mass-specific BET area, m²/g; m2/g alias | >0 for these models; absent is unknown, zero lot value is invalid, not a signal to fall back | E lot linked to T/S; lot measurement preferred, otherwise explicitly selected snapshot estimate; method, conditioning and uncertainty |
| `totalSupportAreaM2`, A_s | m_s a_s, m²; no unit alias with m²/g | ≥0; zero cannot normalize uptake | Planned E or actual T, references both factors; correlated mass/area effects retained |
| `liquidVolumeL`, V; V_i,V_f | Bulk liquid solution volume within defined balance boundary, L; mL ×10^-3, µL ×10^-6 | >0 in active preparation/balance; zero volume blocks, never missing-as-zero | Planned final E; actual initial/final T/S; temperature, meniscus, additions, losses and sampling boundary |
| `supportSurfaceLoadingM2L`, SL | Support BET area per liquid volume, m²/L; m²/mL ×1000 | ≥0 forward; positive for finite inverse volume sizing | E planned or T actual; not metal coverage; mass/area/volume uncertainty |
| `initialMetalMassConcMgL`, C_i; `finalMetalMassConcMgL`, C_f | Elemental metal mass per original bulk-solution volume, mg/L; g/L ×1000, µg/L ×10^-3 | Physical concentrations ≥0, measured zero retained. Signed analytical estimates remain visible but negative estimates block this physical balance route pending method treatment | Actual T/C/S/stage only from corrected projection; analyte, method, sample, dilution, limits, source IDs; calibration/recovery uncertainty |
| `targetMetalMassConcMgL`, C_target | Planned elemental metal mg/L of final solution | ≥0; target zero yields zero requirement if remaining route is defined | E/C, explicit concentration subject and final-volume basis; target precision is not measurement uncertainty |
| `targetPrecursorAmountConcMolL`, c_p; `targetPurePrecursorMassConcMgL`, C_p | Planned formula-unit mol/L or pure identified precursor mg/L | ≥0; distinguish as-supplied reagent mass concentration | E/C; identity/hydration and preparation definition; no automatic mapping from a field labelled ppm |
| `precursorFormula`, formula; `precursorMolarMassGPerMol`, M_p | Exact chemical identity including hydration; g/mol; kg/mol ×1000 | Formula nonempty and consistent with M_p>0; variable hydrate/speciation not guessed | E/C snapshot plus reagent/bottle evidence; molar mass source and atomic-weight convention |
| `metalMolarMassGPerMol`, M_i | Molar mass of specified element, g/mol; numeric standard atomic-weight value used in g/mol with stated convention | >0; no generic default atomic mass | E/C captured value/source. Isotope-enriched material needs its own value; reference rounding/variation matters |
| `metalAtomsPerFormulaUnit`, ν_i | Number of atoms of element i per precursor formula unit, 1 | Positive integer for a defined precursor; zero means wrong element, blocks | E/C with formula/snapshot evidence; manually verified stoichiometry, not inferred from search normalization |
| `precursorIdentityMassFraction`, p | Mass fraction of the exact defined precursor in as-received solid, g/g | 0<p≤1; unknown is not 1; p=0 invalid for inverse dosing | E/C reagent lot/CoA, dry/as-received basis and assay meaning; trace-metals purity is not this quantity |
| `elementalMetalAssayFraction`, f_assay | Direct g element per g as-received reagent | 0<f≤1 for a mass fraction; relative analytical assays >100% are not stored here as fractions | E/C CoA/method/lot. Alternative to p×νM_i/M_p, never multiplied by it again; assay uncertainty |
| `stockMetalMassConcMgL`, C_stock; `stockPrecursorAmountConcMolL`, c_stock | Existing solution's elemental mg/L or precursor formula-unit mol/L; precursor mg/L only when explicitly identified | >0 for an aliquot solve; unknown/zero cannot divide | E/C stock identity/lot, subject, measured or preparation source, date and volume basis; stock/aliquot uncertainty |
| `requiredPrecursorMassG`, m_p; `stockAliquotVolumeL`, V_stock | Calculated reagent g or stock L; g↔mg and L↔mL explicit | ≥0; zero target can produce genuine zero, remaining identity/route requirements still apply | E/C planned derived values; never evidence of an executed preparation |
| `apparentRemovedMetalMassMg`, d_i | Initial plus added minus final and withdrawn dissolved inventory, mg | Signed finite; zero is valid, negative is diagnostic, never clipped | T/C/S; balance boundary and source measurements. Does not establish support deposition |
| `inferredRetainedMetalMassMg`, m_i | Nonnegative support-retained elemental mass inferred under accepted balance assumptions, mg | ≥0 only after interpretation gate; otherwise null while d_i remains visible | T/C/S plus method/blank/recovery evidence; distinguish independent solid analysis and recorded external mass |
| `apparentRemovedMetalAmountUmol`, n_app; `retainedMetalAmountUmol`, n_i | d_i×1000/M_i or m_i×1000/M_i, µmol; mol ×10^6, mmol ×1000 | Apparent amount signed; retained amount ≥0 | T/C/S; references mass and M_i; uncertainty of mass and reference mass |
| `metalSurfaceDensityUmolM2`, Γ_i | Retained elemental amount / chosen support BET area, µmol/m²; mmol/m² ×1000 | ≥0 retained density; separately labelled apparent density may be signed | T/C/S; initial support area unless another reviewed basis; not site coverage, dispersion or true Gibbs surface excess |
| `supportBasisMetalLoadingPct`, P_s,i | 100×metal mass/support mass, numerical percent (g metal per 100 g support) | ≥0; may exceed 100; not a composition fraction | Planned E/C or actual T/C; common support mass/dry basis required |
| `metalPlusSupportMassFraction`, w_i; `metalPlusSupportLoadingPct`, P_cat,i | Metal / (support + all retained elemental metals), fraction 1; P_cat=100w | 0≤w<1 with positive support; 0≤P_cat<100 | E/C target or T/C inferred, all components required; excludes unaccounted counterions, oxygen, water etc. |
| `measuredCatalystMetalMassFraction`, w_solid,i | Elemental mass / independently measured whole catalyst mass, 1; percent display ×100 | 0≤w≤1; positive measured denominator | T/C/S/post-treatment state from direct analysis; not equal to idealized metal-plus-support basis without evidence |
| `metalMolarRatioToReference`, R_n,i:r; `metalMassRatioToReference`, R_m,i:r | n_i/n_r mol/mol; m_i/m_r g/g; unitless with subject labels | Numerator ≥0, denominator >0; 0/reference valid, 0/0 unavailable | Same actual T/S/state, explicit stable reference component ID r; each component keeps independent provenance |
| `metalOnlyAmountFraction`, x_i; `metalOnlyMassFraction`, y_i | n_i/Σn or m_i/Σm within declared complete metal set, 1 | 0..1, sum denominator >0; zero-total blocked | T/S; metals-only, excludes support. Do not call y_i catalyst wt% |

**Percent contract [1,4]:** a dimensionless fraction `0.02` is `2%`. Existing `...WtPct` fields store **2**, not 0.02. Proposed typed fraction properties store 0.02. Conversion occurs once at the boundary; exporters carry the basis and representation. `ReferenceProperty.unit` must be inspected: neither `purity.value` nor `metalWeightFraction.value` is assumed to use one particular representation. A theoretical metal fraction in a pure formula is not a bottle assay.

**Concentration contract [1,3,5]:** mg/L describes solution volume, not solvent volume. ppm w/w is mg/kg; C_mg/L = ppm_w/w × ρ_kg/L. ppb w/w similarly gives µg/L after multiplying by density. The existing unit registry approximates density as 1 kg/L and discloses that assumption in some conversions; identical-unit ppm subtraction can carry no conversion note. Therefore M-02/M-03 must explicitly establish the concentration subject and density convention even when both source units are `ppm`. Do not infer a density of 1 from a null note. Retain current guards; an additional new-model eligibility check is required. Molar metal concentration converts by C_mg/L=1000 M_i c_mol/L; precursor concentration additionally needs ν_i. General new unit choices are proposed model adapter capabilities, not claims that the current registry already supports them.

## 4. M-01 — support surface loading and inverse sizing

For one chosen support mass and liquid volume boundary [1; terminology corroborated by R2/R3]:

    A_s = m_s a_s
    SL = A_s / V
    required m_s = SL_target V / a_s
    required V = m_s a_s / SL_target

Dimensions: g×m²/g=m²; m²/L; (m²/L)×L/(m²/g)=g; g×(m²/g)/(m²/L)=L. Exactly one solve direction is selected; the other quantities are independent inputs. With all three given, derive SL and show target discrepancy; never silently adjust another input. No circular simultaneous solve. Positive a_s and V are required; zero support gives A_s=SL=0 (empty-support context). Zero target SL can size zero support; it cannot size a finite volume for nonzero area, and zero area/zero target is indeterminate. Negative inputs block.

Use effective **lot** BET on the same dry/pretreated basis as mass [3,5, D1]. The current fallback is lot value `??` captured support snapshot value. Validate a present lot value before selecting; invalid zero/negative lot BET blocks rather than falling back. A catalog grade is an estimate, not characterization of that lot. State the selected source and conditions. BET gas-accessible area is a normalization basis, not proof all area is accessible to an aqueous precursor [R2].

`V` means actual bulk liquid volume at the stated stage, including known retained pore liquid as appropriate; it is not suspension volume including solid displacement, nor nominal water added. A reviewed negligible-displacement/addition convention may be used, but it must be stated [3,4, D2]. Planned E and actual T calculations are independent. Reuse `plannedSupportMassG`, `plannedSolutionVolumeMl`, `plannedSurfaceLoadingM2L`; actual values come from the particular `SynthesisTrialRecord.supportMassG/solutionVolumeMl`. Do not pull canonical Trial 1 scalar values into another trial. Existing scalar `actualSurfaceLoadingM2L` is a recorded/legacy field, not a new destination for every derived trial result. No missing scalar numerical input for the three simple directions; durable basis/solve intent needs the small metadata extension in the plan.

## 5. M-02 — target amount to reagent or stock quantity

### Direct stoichiometric routes [1]

Choose **one** authoritative target route and **one** reagent route. Each component has its own precursor identity and stock. For target elemental concentration and final solution volume:

    target metal mass g = C_target[mg/L] V[L] / 1000
    target metal mol = target metal mass g / M_i
    pure-formula metal fraction f_th = ν_i M_i / M_p
    solid mass g = target metal mol M_p / (ν_i p)

Equivalent direct elemental-assay route: `solid mass g = target metal mass g / f_assay`. It replaces the formula/purity dose correction. Require element/reagent identity and assay basis, but the direct assay route does not numerically need M_p, ν_i or M_i. Do not block that route just because unused theoretical constants are absent. If both routes exist, compare for consistency within declared source uncertainty; do not average or double-correct them. For the formula route, `0<f_th≤1`, ν positive integer, and identity/hydration/M_p consistency are required. No generic formula parser is assumed; reviewed stoichiometry is an input. Formula search normalization in `materialsEngine.ts` is not chemical validation.

For a precursor amount target: `target metal mol=ν_i c_p V`; for a pure precursor mass-concentration target: `target metal mass g=C_p V f_th/1000`. If the target is explicitly **as-supplied reagent** mg/L, weighing that reagent concentration does not additionally divide by purity; achieved elemental amount must still be calculated using its known composition. Do not reinterpret existing `plannedInitialConcPpm` as precursor molarity or whole-salt concentration.

For existing stock:

    V_stock[L] = target metal mass mg / C_stock,metal[mg/L]
    V_stock[L] = target metal mol / (ν_i c_stock,precursor[mol/L])

Stock precursor mg/L converts to metal mg/L using the appropriate pure-formula or explicitly as-supplied composition basis. A **measured elemental stock concentration already includes its actual preparation composition**; do not divide by salt purity again. Unknown stock subject blocks even if its number is finite.

Dimensional checks: mol×g/mol=g; (mg/L)×L=mg; mg/(mg/L)=L; mol/(mol/L)=L. A zero target can yield zero reagent with a defined valid route; negative targets or zero divisors block. Hydrate water contributes to M_p but not ν_i. An unspecified hydrate or incompatible bottle/snapshot identity blocks the formula route; no convenient hydrate or purity default. Manufacturer trace-metals purity, minimum purity and a lot's measured elemental assay are different claims [R5/R6; D4]. A stated lower bound alone is not an exact assay: either retain a bounded quantity or leave an exact corrected dose blocked; bounded dosing is outside the initial slice.

### Loading targets and multi-component constraints [1,3,4,5]

Convert loading targets to **retained** metal first:

    n_retained,mol = Γ_target[µmol/m²] A_s ×10^-6
    m_retained,g = m_s P_s/100                       (support basis)
    W = Σ w_target,i; m_retained,i,g = m_s w_target,i/(1-W)
                                                        (metal-plus-support basis)

The last equation requires a complete set, every w_i≥0 and W<1. A single component's total-catalyst target is insufficient when other component masses are unknown. It assumes support plus elemental metals is the mass denominator, not a precursor/oxide-containing final catalyst.

A desired retained amount does **not** uniquely determine solution feed for SEA. Only with a specified, supported retention fraction η_i (`0<η_i≤1`, matched support, pH, volume and co-adsorbates) may `n_feed=n_retained/η_i` be used [D5]. η=1 is a deliberately stated theoretical complete-retention scenario, never a default or a prediction of adsorption. Initial 10.4B should implement direct concentration routes first; loading-to-feed stays blocked unless that method branch is approved.

Planned molar component/reference targets may set `n_i=R_target,i:r n_r`; they do not supply the scale n_r or retention fractions. Multiple simultaneous target specifications are checked for agreement, not silently prioritized. Require sufficient independent inputs and expose conflicts. Shared final volume must accommodate **all** stock aliquots: ΣV_stock≤V_final; greater totals block. Volume equality may be mathematically valid but affords no other additions. Do not assume volumes are additive for a solvent recipe. The output is quantity accounting to a final solution volume, not acid/base dosing, dissolution order, overage, pH optimization, solubility approval or precipitation prediction. Existing fixed-volume and prescribed target constraints remain explicit; underdetermined systems block.

Reuse component `plannedInitialConcPpm`, `plannedSurfaceDensityUmolM2`, `plannedMetalLoadingWtPct`, `plannedPrecursorMassG`, `targetRatioWrtM1`, `precursorForm`, `stockSolutionConcPpm` and immutable precursor snapshots as **recorded inputs** with explicit interpretation. Formula/M_p, `purity`, `metalWeightFraction`, `hydrationState`, references/conditions are available, but are not all automatically validated. Missing structured ν, assay kind/lot, concentration subject, stock units and loading denominator require typed input metadata. Derived salt mass/aliquot remain projection outputs alongside recorded plans.

## 6. M-03 — liquid inventory, inferred retention and reporting

### Material balance [1]

Use the liquid inventory boundary before/after contact, not just ΔC:

    d_i[mg] = C_i V_i + Σ added dissolved metal mg
                        - C_f V_f - Σ withdrawn dissolved metal mg

Each withdrawal is its own bulk concentration at removal × removed volume, counted once. Analytical **dilution outside the vessel** changes the reported concentration basis, not the synthesis liquid inventory. Multiple instrument injections from one withdrawn vial are not multiple vessel withdrawals. An initial aliquot taken before the recorded V_i boundary is not subtracted again. Washes and replacement solutions need their own boundary accounting. Evaporation of metal-free solvent changes V_f; it is not a solute withdrawal. Uncharacterized entrainment, precipitation, wall adsorption, spills or support dissolution cannot be assumed zero [3,5, D2/D3]. Total liquid V_f includes representative retained pore liquid; filtrate volume alone may omit inventory. Well-mixed representative sampling is a required assumption. This dissolved-only withdrawal ledger assumes sampling does not remove support/retained metal; a slurry sample containing solids also removes support and its metal inventory. Without those quantities, final-catalyst mass/density/loading interpretation blocks. It cannot be repaired merely by subtracting the sampled liquid concentration.

Only for V_i=V_f=V and negligible/unneeded net source/sink terms:

    d_i = (C_i-C_f) V = ΔC V

Dimensional check: (mg/L)×L=mg. Actual V=900 mL is 0.9 L. Applying the planned 1 L to that trial is not justified by numerical parity. Equal-volume use requires an explicit method boundary; the current one-volume field does not prove equality.

The residual d_i includes all unaccounted non-liquid destinations, not necessarily the support. `inferredRetainedMetalMassMg=m_i=d_i` only when competing losses/inputs are negligible or independently accounted for and the method's recovery/blank evidence supports attribution. If quantified off-support sinks are explicitly supplied in an approved extended balance, `m_i=d_i-m_offsupport,i`; never invent corrections. Even then a label such as **inferred support uptake from solution balance** is appropriate; post-drying/reduction catalyst composition needs its own recovery/state evidence. Sources R3/R4 demonstrate SEA practice using pre/post liquid concentrations; they do not prove these assumptions for this laboratory.

### Amount, surface density and loading [1; conditional interpretation 3/4]

    n_i[µmol] = 1000 m_i[mg] / M_i[g/mol]
    Γ_i[µmol/m²] = 1000 m_i / (M_i m_s a_s)
    P_s,i = 100 m_i[mg] / (1000 m_s[g])
    D_cat[mg] = 1000 m_s + Σ m_j
    w_i = m_i / D_cat; P_cat,i = 100 w_i
    P_cat,total = 100 Σm_j / D_cat

mg/(g/mol) gives mmol; multiplying by 1000 gives µmol. Γ uses total **initial support** area, not metal area or final catalyst BET unless a different characterized basis is explicitly chosen. `SL` has units m²/L; Γ has units µmol/m². Neither is interchangeable with the other or a monolayer prediction. True surface excess requires a thermodynamic dividing-surface definition; this application proposes BET-normalized retained elemental amount.

Support-only loading is a mass ratio expressed per 100 support mass units. The metal-plus-support denominator includes **all components once**, in the same trial/sample/state, using compatible retained-mass interpretations. Missing, negative, censored or incompatible component masses block all total-basis loadings and totals; they do not block another component's apparent mass or support-normalized result if its inputs are valid. A genuine measured zero contributes zero. Support mass loss, retained ligands, counterions, oxide oxygen, water and post-treatment changes mean this idealized denominator is not automatically the actual weighed catalyst. With an independently measured final solid mass, direct `w_solid,i=m_solidmetal,i/m_catalyst` is a different externally supported route; it must not borrow solution-depletion mass without a recovery argument [D6].

### Required measurement eligibility and failure behavior

Consume `buildIntegratedTrialMeasurementRows` → `summarizeStageMeasurements` → `buildTrialComponentResultMatrix` from the **Phase 10.3.1 current context**. For both equal- and unequal-volume balances require `verifiedDeltaConcStatus==='ready'` and the validated initial/final summary context. The numerical ΔC need not be used for unequal volumes, but its analyte/stage/sample/method/basis eligibility cannot be bypassed. A blocked ΔC never becomes eligible by directly subtracting raw values or manually selecting stage means. A common parent permits different physical aliquot IDs; similar sample labels do not establish identity. Session ownership, every observation, analyte references, duplicate/missing sources, trial restrictions, method identity/reference, units and dilution stay authoritative.

The new model additionally requires elemental subject/density convention, actual inventory boundaries, nonnegative usable concentration estimates, and source qualifications. It must inspect existing source-row qualifiers/exclusions, not only summary readiness: the existing statistics can legitimately show a mean of the numerical subset while omitted LOD/LOQ rows make the **whole-inventory** estimate unsupported. Mixed valid and censored observations without an approved censoring method block M-03 point estimates. All-censored/missing stages block. Never replace ND/<LOD/<LOQ with zero, LOD/2 or LOQ/2. Limit bounds/interval estimates require a separately reviewed method and are outside the first slice. User-excluded contaminated readings remain excluded with their reasons; included flagged/pending-quality observations block a model estimate until their method/quality issue is resolved. This does not require a new approval for every ordinary valid reading or reinterpret an experiment's general review-status label as analytical invalidity. This adds model eligibility without changing existing descriptive statistics or weakening their guards [D7].

An elemental analytical inventory must not be counted twice because two precursor/component rows name the same metal. Separate precursors of one element cannot be apportioned from one elemental pre/post measurement alone. Initial scope requires one accounting component per element for the same trial/parent; duplicate assignments block combined retained totals and composition until an explicit scientifically supported partition exists. All actual trials in the initial scope use their assigned experiment support lot; a recorded lot deviation blocks support-normalized outputs unless its own characterized basis is supplied. Neither trial label similarity nor a fresh global catalog lookup supplies that relationship.

Negative d_i remains a signed apparent inventory residual with its source values; signed n_app and explicitly labelled Γ_app may be diagnostics. Inferred adsorption, positive physical loading and actual M-04 composition from that residual block. It may reflect desorption, contamination, volume error or analytical noise; do not pick an explanation automatically. This refines the older register's blanket negative-uptake block without changing current software. Exact zero is retained; small signed nonzero values remain nonzero. Missing support/BET/M_i blocks only outputs depending on them: d_i needs neither BET nor atomic mass; n_i needs M_i; Γ needs both mass and BET; loading needs the correct mass denominator.

### Uncertainty [R7; implementation initially deferred]

First-order covariance propagation is `u²(y)=J U Jᵀ`. For equal V, independent of concentrations: `u²(d)=V²[u²(C_i)+u²(C_f)-2cov(C_i,C_f)] + (C_i-C_f)²u²(V)`. Use full Jacobian/covariance if V and C correlate or for the general ledger. SD/SEM from analytical replicates alone is not complete method uncertainty. Shared calibration, stock, support mass, BET and denominator terms induce covariance, including across metals and ratios. Near zero difference or denominator, relative error is unstable; retain absolute uncertainty and do not certify significance from a positive number. If needed inputs/covariances are unknown, output uncertainty **null with reason**, not zero, invented SEM or a generic percent. Future uncertainty work needs reviewed measurement budgets; the first implementation may expose point estimates with source SD/SEM clearly separate.

## 7. M-04 — actual composition with explicit reference

For a declared actual metal set, state and stable reference component r [1]:

    R_n,i:r = n_i/n_r = (m_i/M_i)/(m_r/M_r)
    R_m,i:r = m_i/m_r
    x_i = n_i/Σn_j; y_i = m_i/Σm_j

Ratios are component/reference, labelled e.g. `Cu/Co — mol/mol`, with ordered IDs in exports; a display vector may be `Co:Cu = 1:2` only when Co is explicitly the reference and 2 is the Cu/Co molar value. Reference self-ratio=1 only when its quantity is positive and valid. Positive denominator plus zero numerator gives 0; zero/zero, missing or invalid reference yields null, never infinity or 1. Reciprocal is computed only as a distinct explicitly labelled request when its denominator is positive.

Do not mix planned ratios with actual records; `targetRatioWrtM1` remains planned. For actual results use either compatible M-03 nonnegative retained quantities or individually validated external values with source, unit, basis, sample/state and uncertainty. Do not silently fall back from a blocked derived component to an external scalar. A mixed provenance set is permitted only after each input is explicitly selected and found compatible. A recorded ratio alone does not recover absolute masses. Mass ratios may use wt% only when the exact common denominator is established; mole ratios additionally divide by M_i. Molar and mass ratios differ when atomic masses differ. Pairwise ratios need only the pair; fractions require a complete declared set with positive sum. Missing third metal blocks full composition fractions, not an otherwise compatible pair.

Same experiment/trial ID alone is insufficient: verify common parent/sample, preparation stage, support portion and analytical interpretation across components. Multi-element techniques/methods may differ across metals if the laboratory establishes compatibility; no new cross-method bypass is proposed. Independently recorded external masses currently lack structured per-result sample/basis metadata; legacy notes are not machine evidence [D8]. Unknown external context blocks automated reuse while preserving the recorded value.

Use dynamic component IDs and arrays, not three slots or current array position. IDs such as `trial-1` and `comp-m1` are only unique within an experiment; all references use the composite experiment/trial/component key. Changing component order never silently changes a persisted reference ID. Removing the reference blocks rather than choosing a replacement.

## 8. Dependencies, limitations and scientific references

| Model | Mandatory scientific inputs | Optional upstream model | Review status |
| --- | --- | --- | --- |
| M-01 | Selected support area basis; independent mass/volume/SL pair | None | **SPECIFICATION READY FOR REVIEW** for the three explicit directions; method basis still needs acceptance |
| M-02 | Independent target, volume, identified reagent/stock and composition basis | M-01 sizing; M-04-style algebra for planned ratios only | **PARTIALLY SPECIFIED — DECISIONS REQUIRED** for reagent conventions and loading-to-feed method |
| M-03 | Corrected measurement projection, actual liquid boundary and interpretation; support/M_i as needed | Neither M-01 nor M-02 required | **PARTIALLY SPECIFIED — DECISIONS REQUIRED** for physical balance and loading conventions |
| M-04 | Compatible actual component quantities plus explicit reference | M-03, or validated external quantities | **SPECIFICATION READY FOR REVIEW** for explicit ratios/fractions; external context and group display convention need acceptance |

All are proposed scientific contracts, not implementation readiness or approval. General sampling/loss ledgers, direct whole-solid analysis adapters, retention-efficiency prediction, interval estimates and full uncertainty propagation are defined boundaries for review, not committed 10.4B functionality. M-05–M-07 remain excluded.

Access date for external evidence: 2026-12-04. No source establishes this laboratory's acceptance. The equations above are independently derived from definitions and conservation; references support terminology and methodological context, rather than being falsely credited with the application's exact contracts.

| ID / actual source | Checked location and access depth | What it supports / what it does not |
| --- | --- | --- |
| R1 — quantity definitions/conservation | Explicit derivations in §§3–7, class [1] | m=C V, n=m/M, fractions, ratios, inventory closure and unit factors. These are not empirical SEA performance claims. |
| R2 — Thommes et al., *Physisorption of gases, with special reference to the evaluation of surface area and pore size distribution*, Pure Appl. Chem. 87 (2015), 1051–1069, [DOI 10.1515/pac-2014-1117](https://doi.org/10.1515/pac-2014-1117); [checked report PDF](https://www.3p-instruments.com/wp-content/uploads/2017/04/2015-IUPAC-Technical-Report.pdf) | Full-text relevant passages: p.1055 Eq.(3), §§5.1–5.2 and conclusions p.1068 | Specific area per mass, BET interpretation and limitations. Does not prove liquid accessibility, lot equivalence or metal deposition. |
| R3 — *Design of Pt/Carbon Xerogel Catalysts for PEM Fuel Cells*, Catalysts 5 (2015), 40–57, [DOI 10.3390/catal5010040](https://doi.org/10.3390/catal5010040), [publisher full text](https://www.mdpi.com/2073-4344/5/1/40) | Full-text experimental §2.4 and Fig.2: support surface loading in m²/L; pre/post ICP concentration difference; uptake reported in µmol Pt/m² | Independent SEA workflow terminology and liquid-depletion practice. Not an independent historical run of this group, nor validation of all loss assumptions; no adoption of its numerical recipe or monolayer value. |
| R4 — Patwary et al., *The Effect of Reduction Pretreatments on the Size of Supported Pt and Pd Nanoparticles Prepared by Strong Electrostatic Adsorption*, Catalysis Letters 154 (2024), 4352–4366, [DOI 10.1007/s10562-024-04640-y](https://doi.org/10.1007/s10562-024-04640-y) | Publisher full-text experimental §§2.2–2.3 checked, including ICP stock and pre/post-contact analysis | Original SEA experimental practice; not proof that dissolved disappearance always equals retained metal or final reduced catalyst composition. |
| R5 — [CIAAW Standard Atomic Weights 2024 table](https://www.ciaaw.org/atomic-weights.htm) | Authoritative table entries directly checked: Co 58.933194(3), Cu 63.546(3), Pt 195.084(9) | Identity/reference values for normal materials. Capture the chosen numeric convention; do not silently change existing rounded component snapshots or assume isotopic enrichment absent. |
| R6 — [Sigma-Aldrich copper(II) nitrate trihydrate, product 940143](https://www.sigmaaldrich.com/US/en/product/aldrich/940143) | Manufacturer full product identity/properties checked: Cu(NO3)2·3H2O, CAS 10031-43-3, molecular weight 241.60, labelled trace-metals assay basis | Formula/hydration/M_p reference example; this product page is **not** this user's bottle/lot CoA and its purity label is not accepted as p or elemental mass fraction. |
| R7 — Taylor & Kuyatt, [NIST TN 1297 Appendix A](https://www.nist.gov/pml/nist-technical-note-1297/nist-tn-1297-appendix-law-propagation-uncertainty) | Full-text Appendix A.3 Eq.(A-3), A.4–A.5 checked | First-order uncertainty propagation with covariance, and standard uncertainty of a mean. Does not supply missing experimental uncertainties. |
| R8 — [NIST SP 330 §5.4.7](https://www.nist.gov/pml/special-publication-330/sp-330-section-5) | Search-indexed section excerpt checked; direct page fetch unavailable | % means 0.01; dimensionless ratios can retain mol/mol or g/g labels. Not claimed as full-text review. Storage as a percent-number is our design convention. |
| R9 — Eurachem, [The Fitness for Purpose of Analytical Methods, third edition (2025)](https://www.eurachem.org/index.php/publications/guides/mv) | Official publication listing/announcement verified; guide full text **not** inspected | Identifies an appropriate future method-validation review resource; no particular LOD rule, tolerance or equation is attributed to unread sections. |

Gold Book direct current and legacy term pages were unavailable through the research tool. The Green Book PDF text extraction was not reliable enough for equation attribution. Neither is cited as verified definition evidence. Unspecified historical names such as “Regalbuto / Hao / Jiao” in the old register are not complete references and are not treated as checked benchmarks. Additional laboratory evidence, rather than another general formula citation, is the main missing evidence for M-03 attribution and M-02 loading-to-feed use.
