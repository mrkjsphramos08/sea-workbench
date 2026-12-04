# SEA model validation reference cases

Date: 2026-12-04 (Asia/Manila). Proposed reference set 0.1. **68 hand-derived synthetic cases; none is a completed model validation run or a historical experiment.** M-01–M-04 remain disabled. This document defines expected values before future implementation. Equations, symbols and evidence classes are in [the scientific specification](SEA_SCIENTIFIC_MODEL_SPECIFICATION_PHASE_10_4.md).

## 1. Independent oracle, common fixtures and tolerances

Expected values below come from dimensional algebra, exact decimal/rational arithmetic and stated mass inventories, not Excel caches or a proposed model implementation. A one-off Python `decimal` calculation at 42-digit precision checked the nonterminating decimal expansions (purity correction, weight fractions, loading inversion and square-root uncertainty); it imported no application code. This checks the transcription of hand derivations, not the performance of any model. A second qualified reviewer must independently check and freeze these expectations before they become acceptance fixtures. Do not replace a disputed oracle with output from the implementation under test.

Every row specifies a domain/assumption profile and an expected numerical or blocking outcome. Profiles supply all unchanged inputs, units and identity context; “same” means precisely that fixture with the stated replacements. All inputs have `synthetic_demo` provenance and experiment `E-SYN`; no actual research data is modified.

- **S1 (M-01):** dry support mass 6 g, selected lot BET 300 m²/g, final liquid volume 900 mL = 0.9 L. Support and liquid bases explicitly accepted; negligible displacement. Planning context unless actual trial T is explicitly named.
- **P2 (M-02):** direct elemental metal concentration 63.546 mg/L in final 1 L, Cu M=63.546 g/mol, Cu(NO3)2·3H2O M_p=241.60 g/mol, ν_Cu=1, exact synthetic identity purity p=1. Formula identity is supported by specification R6; the bottle, p and target values are synthetic. No adsorption efficiency is implied by a solution concentration target. All other precursor examples are algebra fixtures with locked stated constants, not verified bottle chemistry.
- **B3 (M-03):** actual T1 support 6 g, BET 300 m²/g, C_i=100 mg metal/L, C_f=40 mg metal/L, V_i=V_f=0.9 L, synthetic metal M=50 g/mol. Both stages have one included valid reading, `already_dilution_corrected`, DF=1, same identified ICP-OES method/reference, owning session and analyte, distinct stage aliquots explicitly linked to parent S1, same trial component. Source IDs are I1/F1 in session SES1 owned by E-SYN; analyte/component is synthetic A, method reference METHOD1, stage aliquots S1-I/S1-F, parent S1. Full liquid boundary, no sampling within it, additions, evaporation or other sinks. For retained outputs, this synthetic method explicitly assumes all residual is retained on support. No real element is assigned M=50.
- **R4 (M-04):** actual compatible T1/S1 retained masses A=50 mg, B=100 mg, M_A=50 g/mol, M_B=100 g/mol, same preparation/state, reference component A. Thus n_A=n_B=1000 µmol. Independent source IDs `A-mass` and `B-mass` have explicit compatible units/bases; positive finite denominators. The optional support mass for common catalyst percentages is 6 g.
- **G (guard domains):** no new model may bypass the corrected projection. Each source mutation in a guard case is applied to B3; unrelated inputs remain valid. Classification must follow the failed association/method/basis check; no source fallback.

Tolerance keys apply **to each numerical output** in the corresponding row:

| Key | Acceptance rule | Domain |
| --- | --- | --- |
| N | `abs(actual-expected) ≤ 1e-12 × abs(expected)` for finite nonzero expected values; preserve the expected sign and require actual ≠0. Exact zero expectations require actual=0. Use the shown exact rational expression as oracle, not a shortened displayed decimal. | Deterministic binary64 arithmetic on specified exact fixture constants, ordinary range. This is not experimental accuracy. |
| U | N on converted values, exact quantity subject/basis/units and assumption disclosure; unit aliases give equivalent outputs. | Explicit supported model adapter conversion; no undocumented density conversion. |
| B | All affected numeric outputs null with the stated blocking class/reason, no NaN/Infinity/zero substitute, no comparison point; unaffected outputs/records preserved. | Missing, invalid, unsupported or scientifically ineligible branch. No numeric tolerance. |
| Q | Exact provenance/qualifier/count/context/reference identities; N only for explicitly allowed numerical outputs. | Qualification, partial-output and persistence behavior. |
| F | Relative error ≤1e-10 for first-order uncertainty examples using the stated covariance matrix; unknown uncertainty remains null. | Design-only uncertainty fixtures; execute only if that separately approved feature is in scope. |

Near-zero tests intentionally do not use a blanket absolute tolerance such as 1e-6, which would let zero pass. For extreme cancellation/overflow cases, verify the stated range block separately. Changes to approved input constants (e.g. rounded atomic weights) require a new oracle version rather than relaxed tolerances.

## 2. M-01 inventory — 10 cases

| ID | Inputs, units and domain/assumptions | Expected output / independent derivation | Tol. |
| --- | --- | --- | --- |
| M01-01 | S1 forward | A=6×300=1800 m²; SL=1800/0.9=2000 m²/L | N |
| M01-02 | S1 except SL_target=10000 m²/L, V=1 L; solve support | m_s=10000×1/300=100/3 g | N |
| M01-03 | S1, SL_target=2000 m²/L; solve volume | V=6×300/2000=0.9 L=900 mL | N |
| M01-04 | S1 entered as 6000 mg, 900000 µL; target display m²/mL | Same A; SL=2 m²/mL=2000 m²/L, by powers of ten | U |
| M01-05 | S1 except lot BET=292 m²/g; catalog snapshot=300 m²/g | A=1752 m²; SL=1752/0.9=1946 2/3 m²/L; source is lot | N,Q |
| M01-06 | S1 except selected lot BET=null and snapshot BET=null | Missing BET blocks SL and inverse sizing; no invented 300 | B |
| M01-07 | S1 except selected lot BET=0 (then separately -1 m²/g); snapshot still 300 | Invalid selected BET blocks; no fallback despite positive catalog value | B |
| M01-08 | S1 with m_s=0 g; separately SL_target=0 to solve m_s | A=SL=0 forward, empty-support context; inverse mass=0 with a=300, V=0.9 | N,Q |
| M01-09 | S1 volume=0 L (then null); separately inverse V with A=1800, SL_target=0 | Invalid/missing volume forward; no finite inverse volume. A=0/SL_target=0 would be indeterminate | B |
| M01-10 | Plan 6 g/1 L, actual T2 3 g/450 mL, a=300; independently solve both | Plan SL=1800; T2 SL=2000 m²/L. Actual T2 never uses plan or T1. Forward actual then inverse returns 450 mL | N,Q |

## 3. M-02 inventory — 19 cases

| ID | Inputs, units and domain/assumptions | Expected output / independent derivation | Tol. |
| --- | --- | --- | --- |
| M02-01 | P2 solid, direct concentration target | Metal=63.546 mg=0.001 mol; salt=0.001×241.60=0.24160 g | N |
| M02-02 | P2 with exact synthetic p=0.98 identity mass fraction | Salt=0.24160/0.98=0.246530612244897959… g; back-substitution salt×p×63.546/241.60=0.063546 g Cu | N |
| M02-03 | P2 concentration entered 0.063546 g/L, volume 1000 mL | Same 0.24160 g; 241.60 mg display; independent unit cancellation | U |
| M02-04 | P2 target Cu=1 mmol/L; adapter has explicit metal molarity basis | n_Cu=0.001 mol, salt=0.24160 g; elemental c and precursor c happen to coincide only because ν=1 | U |
| M02-05 | Synthetic anhydrous Cu(NO3)2 M_p=187.56 g/mol, ν=1, p=1, other P2 values; compare M02-01 hydrate | 0.18756 g versus 0.24160 g; difference 0.05404 g for the locked constants. No unknown hydrate inference | N |
| M02-06 | Synthetic formula A2X, M_p=200 g/mol, M_A=50 g/mol, ν_A=2, p=1; target A=50 mg/L in 1 L | 0.001 mol metal /2=0.0005 mol formula; salt=0.100 g. A ν=1 mistake doubles the answer | N |
| M02-07 | Same A2X; target **precursor** c_p=1 mmol/L, V=1 L | Formula=1 mmol, A=2 mmol=100 mg; salt=0.200 g. Precursor/element subject is material | N |
| M02-08 | A2X pure-precursor target C_p=200 mg/L, V=1 L, p=0.8 | Pure precursor=0.2 g, weighed reagent=0.25 g; metal=100 mg via f_th=0.5 | N |
| M02-09 | A2X **as-supplied reagent** target 200 mg/L, V=1 L, p=0.8 | Weigh 0.2 g; metal=0.2×0.8×0.5=0.08 g. Do not divide the as-supplied target by p | N |
| M02-10 | Target metal=100 mg; direct elemental assay f=0.25 g/g; M_p/M_i/ν unknown; unrelated purity=0.9 | Reagent=0.1/0.25=0.4 g; direct assay route ignores unrelated purity and unused formula constants | N,Q |
| M02-11 | P2 p=null (then 0); separately hydrate unknown or ν=0/noninteger; then “99.9% trace metals basis” with no identity assay | Formula route blocks missing/invalid identity/composition. No p=1, ν=1 or hydration defaults. A minimum assay alone also cannot establish exact p | B |
| M02-12 | P2 target=0 mg/L; separately negative target -1 | Zero gives 0 g for defined valid route; negative blocks | N,B |
| M02-13 | Target metal=50 mg in final 0.5 L; measured stock C_metal=1000 mg/L; salt p metadata=0.8 | V_stock=50/1000=0.05 L=50 mL; no extra purity correction | N |
| M02-14 | A2X stock 0.01 mol precursor/L, ν=2; target A=0.001 mol | Stock=0.001/(2×0.01)=0.05 L; independent mol inventory | N |
| M02-15 | Same amount as M02-13; stock value 1000 with unknown subject or unit, then 0 mg/L or missing final volume | Unknown-basis/invalid/missing input blocks. A finite number alone is insufficient | B |
| M02-16 | Two stocks each 100 mg metal/L, targets A=60 mg and B=50 mg, final V=1 L; then B=40 mg | First sum=0.6+0.5=1.1 L blocks joint preparation. Second sum=1 L fits mathematically, zero volume margin explicitly reported; no solvent recipe | N,B,Q |
| M02-17 | Support 6 g, a=300, target Γ=1 µmol/m², M=50; then η=0.5, exact synthetic applicable method | Retained=1800 µmol=90 mg; feed=3600 µmol=180 mg at η=0.5. With η unknown, retained target remains 90 mg but feed/dose blocks | N,B |
| M02-18 | Support 6 g, single retained total-basis target P_cat=1%; complete metal set and η=1 theoretical scenario; compare support-basis target 1% | Total basis retained=6×0.01/0.99=0.060606060606… g; support basis=0.060 g. For two targets w_A=.01,w_B=.02: masses=6/97 and 12/97 g. W≥1 or unknown other metals blocks total-basis inversion | N,B |
| M02-19 | ppm w/w target=100, ρ=1.1 kg/L, V=1 L; separately missing density convention; then direct A=1 mmol and B/A target=2 with M_B=100 | With density target=110 mg. Missing density/approved dilute convention blocks new model. Separate ratio example B=2 mmol=200 mg; without A scale both amounts block. Conflicting simultaneous targets block rather than choose one | U,B,N |

## 4. M-03 inventory — 23 cases

| ID | Inputs, units and domain/assumptions | Expected output / independent derivation | Tol. |
| --- | --- | --- | --- |
| M03-01 | B3 | Initial=90 mg; final=36 mg; d=m=54 mg; n=1080 µmol; A=1800 m²; Γ=0.6 µmol/m²; P_s=0.9%; w_cat=54/6054; P_cat=900/1009%=0.891972249752…% | N |
| M03-02 | B3 initial=100000 µg/L, final=0.04 g/L; actual 900 mL | Identical inventories and outputs to M03-01, after explicit mg/L conversions | U |
| M03-03 | B3 actual volume 0.9 L, unrelated plan=1 L and T2 volume=0.5 L | T1=54 mg; a separate coherent T2 with identical C has 30 mg. Plan would give 60 mg and is not used | N,Q |
| M03-04 | B3 except V_f=0.8 L; general balance approved, no withdrawals | d=100×0.9-40×0.8=58 mg. ΔC×0.9=54 is not this inventory | N |
| M03-05 | B3: initial boundary before 10 mL withdrawal at 100 mg/L, final V=0.89 L, no other changes | d=90-40×0.89-100×0.01=53.4 mg; analytical injections of same vial do not add withdrawals | N,Q |
| M03-06 | Boundary begins after initial withdrawal: C_i=100 mg/L, V_i=0.89 L, final C_f=40, V_f=0.89 L, withdrawn vial outside boundary | d=89-35.6=53.4 mg, no second subtraction; same physical accounting as M03-05 | N |
| M03-07 | Initial 100 mg/L×0.9 L, pure-solvent evaporation to 0.8 L, final=112.5 mg/L | d=90-90=0 mg; inferred retained=0 if assumptions otherwise hold. Equal-volume formula would mislead | N |
| M03-08 | B3 but known sampling/evaporation occurred, quantities unknown; then no stated equal-volume boundary; then a 10 mL slurry sample removes unknown support/retained metal | Unknown liquid boundary blocks balance despite ready ΔC. Slurry-solid loss blocks final-catalyst interpretation even if liquid residual is known; no guessed support or retained-metal loss | B |
| M03-09 | Initial inventory 90 mg; added solution contributes 10 mg; final 40 mg/L×1 L; withdrawal=5 mg; all explicitly within ledger | d=90+10-40-5=55 mg. Optional extended ledger scope, not initial 10.4B | N |
| M03-10 | B3 liquid measurements valid but evidence of unquantified wall loss/precipitation | Apparent residual d=54 mg retained; inferred support mass, retained Γ and loading null. No “confirmed deposition” | N,B,Q |
| M03-11 | B3 but C_i=40, C_f=100 mg/L | Signed apparent d=-54 mg, n_app=-1080 µmol, Γ_app=-0.6 if requested; retained mass/loading and M-04 physical composition block; no clamp | N,B |
| M03-12 | B3 C_i=C_f=40 mg/L, valid zero residual | d=n=Γ=P_s=P_cat=0 with all denominators positive; missing uncertainty remains null | N,Q |
| M03-13 | B3 C_i=1e-8 mg/L measured with DF10/as_measured_diluted, C_f=0; actual V=0.9 L | Effective C_i=1e-7; d=9e-8 mg; n=1.8e-6 µmol; Γ=1e-9 µmol/m². Preserve nonzero in output/CSV and display scientific notation | N,Q |
| M03-14 | B3 raw diluted C_i=10 mg/L, DF10; final already-corrected=40 mg/L with recorded DF10 | C_i=100, C_f=40 (not 400); d=54 mg. Dilution is applied exactly once by authoritative projection | N,Q |
| M03-15 | G: final stage only <LOD, <LOQ or ND (separate variants), then missing final | Qualified-only/missing blocks; no zero or half-limit. Supplied limits and original tokens preserved | B,Q |
| M03-16 | G: two final observations 40 valid and <LOD=1 mg/L; statistics show numerical subset mean40 | Stage numerical summary may remain as current software defines, but whole-inventory point estimate blocks for unresolved censoring; qualifier/exclusion counts retained | B,Q |
| M03-17 | G: F1 analyte=B; F1 stage=Initial; final link=FOREIGN-F; F1 deleted/duplicated; SES1 owner=E-OTHER (separate variants). Then two component rows claim the same A inventory | Invalid association → null affected M-03; stable links/source metadata remain inspectable. Duplicate elemental inventory blocks combined totals/composition, not two copies of 54 mg. Never “repair” by reading raw means | B,Q |
| M03-18 | G: different parent samples; one linked row plus unrelated unlinked row; missing anchored final (separate variants) | Distinct-sample/anchor block. Separate aliquot labels with explicit same parent are valid and restore M03-01 values | B,N,Q |
| M03-19 | G: initial ICP-OES, final Flame AAS; missing method; different method references; unspecified DF10; mixed mg/L and µmol/m² (separate variants) | Existing method/basis/unit guards propagate to M-03. Individual valid stage means remain visible when only cross-stage pairing fails | B,Q |
| M03-20 | B3 missing BET, then missing M_i, then m_s=0, actual V=null, or negative included concentration (separate variants) | Missing BET: d=54,n=1080,loadings available, Γ blocked. Missing M_i: d/loadings available,n/Γ blocked. Zero support: d/n available, Γ/loading blocked. Missing V or negative physical concentration: balance blocked | B,N |
| M03-21 | Retained actual A=50 mg,B=100 mg on support6g, all compatible; then B=null, B=-1 or qualified | Complete: common denominator=6150 mg; P_A=100/123%=0.813008130081…%, P_B=200/123%, total=100/41%. Missing/invalid B blocks total-basis outputs; A/support=5/6% remains. B=0 yields valid denominator6050 mg | N,B |
| M03-22 | B3 equal V exact; u(C_i)=1,u(C_f)=2 mg/L, cov=0, u(V)=0; separately uncertainties unknown or covariance unspecified | u(d)=0.9√5=2.01246117974981… mg. Unknown uncertainty stays null, never use SD or SEM as full budget. Covariance assumptions must be stated | F,Q |
| M03-23 | B3 with explicit user-excluded contaminated final reading1000 mg/L alongside valid final40; then include it flagged. Range variants: C_i=1e308 mg/L,C_f=0,V=2 L; C_i=1e-300 mg/L,C_f=0,V=1e-100 L | Excluded row with rationale retains M03-01 and exclusion provenance; unresolved included flag blocks model point estimate. Range fixtures expect overflow/underflow blocks rather than Infinity or false zero. Their mathematical products are 2e308 and 1e-400 mg | N,B,Q |

## 5. M-04 inventory — 16 cases

| ID | Inputs, units and domain/assumptions | Expected output / independent derivation | Tol. |
| --- | --- | --- | --- |
| M04-01 | R4, reference A | n_A=n_B=1000 µmol; R_n,B:A=1 mol/mol; R_m,B:A=2 g/g. Amount and mass ratios differ | N |
| M04-02 | R4 B=200 mg | n_B=2000 µmol; B/A molar=2, mass=4; reciprocal A/B molar=0.5, mass=0.25 only when requested and labelled | N,Q |
| M04-03 | R4 B=200 mg; change explicit reference to B | B/B=1, A/B=0.5 mol/mol. Component reorder alone never changes reference A or its B/A=2 | N,Q |
| M04-04 | R4 | Metal-only x_A=x_B=0.5; y_A=1/3,y_B=2/3. These are not catalyst mass fractions | N |
| M04-05 | R4 plus C=150 mg,M_C=150 g/mol, complete set; then add D=200 mg,M_D=200 | Three equal amounts: x_i=1/3 and y_A=1/6,y_B=1/3,y_C=1/2. Four equal amounts: x_i=1/4. No three-slot limit | N |
| M04-06 | R4 B=0 mg and A>0 | B/A molar=mass=0; x_B=y_B=0; A/A=1. Zero numerator is valid | N |
| M04-07 | R4 A=0, B>0; then both zero | B/A and A/A blocked; both-zero fractions blocked; never Infinity, NaN, 0/0=0 or 1 | B |
| M04-08 | R4 A=null; separately B negative, censored or invalid; then missing M_B | Pair blocks on missing/invalid actual input. Missing M_B blocks molar ratio only; positive known masses still give mass ratio2 | B,N |
| M04-09 | R4 A=1e-12 mg,B=2e-12 mg, M_A=50,M_B=100 | Both amounts=2e-11 µmol, molar B/A=1, mass=2; no epsilon-zero cutoff | N |
| M04-10 | R4 masses entered A=0.05 g,B=100000 µg, explicit element mass units | Converted 50/100 mg; same ratios/fractions as M04-01/04 | U |
| M04-11 | R4 using common-denominator loading numbers P_A=100/123%,P_B=200/123%, denominator6150mg independently known | P_B/P_A=2 mass ratio; molar ratio=(P_B/100)/(P_A/50)=1. Converting fractions/percent numbers consistently leaves ratio unchanged | N |
| M04-12 | A loading=1% per support, B=2% per final catalyst; or unknown sample/state/common denominator | Block ratio from percentages: equal-looking units do not establish equal denominators. Absolute compatible masses could still be selected independently | B |
| M04-13 | Valid A in T1/S1, valid B in T2/S2; then same trial but different parent, treatment state or support portion | Cross-component context block; individually valid quantities remain visible | B,Q |
| M04-14 | R4 plus named C with unknown mass | A/B pair still valid, full-set fractions blocked; no renormalization hiding C. A deliberately separate A+B subset must be explicitly named | N,B,Q |
| M04-15 | R4 A derived, B external100 mg with full compatible source/sample/state/basis; then B metadata absent or derived A blocked; then planned B/A=9 | Explicitly selected compatible sources give molar1,mass2 and retain both lineages. Missing metadata/blocked A blocks; planned9 never fills actual ratio | N,B,Q |
| M04-16 | R4 B=200mg, independent u(n_A)=10,u(n_B)=40 µmol, cov0; separately reference deleted or duplicated composite identity | Molar ratio2; u(R)=2√[(40/2000)^2+(10/1000)^2]=0.0447213595499958… . Reference loss/ambiguity blocks; never choose a new first component | F,B,Q |

Table rows intentionally group a few named invalid-input variants; future tests must instantiate each variant. The inventory count is **68 reference rows (10+19+23+16)**, not a claim of 68 executed tests or exhaustive coverage. P2's direct concentration path, B3's inventory path and R4's ratios are independent fixtures: future forward/reverse tests must use a deliberately shared physical scenario rather than falsely treating these different fixtures as one historical run.

## 6. Additional verification properties and regression obligations

Use these as design checks in addition to the frozen numerical oracles, never as their replacements:

- M-01 inverse round trips with independently supplied target values; scaling m_s and V equally leaves SL unchanged. Doubling only V halves SL.
- M-02 reconstitute elemental amount from the independent weighed mass or aliquot. Doubling ν halves solid requirement for a fixed metal mol target; hydration changes M_p but not metal count. Independent stock contributions sum to the declared metal inventory. No loading-to-feed path without η.
- M-03 closes the declared liquid inventory including each sampled vial once. Equal-volume special case agrees with the general ledger when every correction is zero. Changing BET changes Γ but not removed mass or loading. Changing M_i changes n/Γ but not mass loading. No assumption is inferred from passing this identity.
- M-04 scaling all masses leaves ratios/fractions unchanged, permutation preserves component IDs, complete fractions sum to one within arithmetic tolerance; reciprocal identity only where both denominators are valid. Ratio uncertainty uses covariance rather than treating common support denominators as independent.
- Retain all current Phase 10.3.1 D01–D07 and related integrity tests. Check new eligibility from raw qualifiers, ppm interpretation and actual volume without bypassing the corrected pipeline. A blocked new model leaves existing recorded results and valid descriptive summaries untouched.
- Add downstream checks for compact worksheet/keyboard interaction, blocked nulls/reasons in Analytics/Reports/CSV, full numeric tokens, scientific notation for tiny nonzero results, source navigation, JSON relationship preservation and frozen report immutability. Test 1,2,4+ components and noncanonical/reordered/archived trials.

## 7. Historical validation and the register's proposed sample sizes

No authenticated historical validation data or researcher approval was supplied. Existing synthetic journeys and the workbook's cached values are not historical validation. Obtain a de-identified immutable package per independent preparation: experiment/trial/sample and component identities, reagent bottle/lot formula/hydrate/CoA and assay meaning, stock basis and concentrations, support lot/conditioning/BET, planned and actual mass/volumes, all liquid additions/withdrawals/loss boundaries, raw analytical exports, calibration/method IDs, qualifiers/limits/dilutions/exclusions, independently calculated results and exact bases, post-treatment state, uncertainty/recovery/blank evidence, and reviewer/correction records. Preserve source files and record discrepancies; do not silently amend the old run to fit the model.

| Existing register proposal | Assessment and recommended criterion (pending supervisor acceptance) |
| --- | --- |
| M-01 ≥5 historical/published preparations over silica/alumina/carbon, <0.01% agreement | Keep five as an initial coverage target, not statistical proof. Include both inverse directions, lot/catalog differences and actual/planned volumes. Formula arithmetic should meet N; historical reconstructed values use original input precision/uncertainty. A blanket 0.01% cannot certify BET or measured-volume accuracy. Restrict the claimed material domain if a family lacks evidence. |
| M-02 ≥6 mono-/bimetal recipes spanning salts, hydrates and stocks | Keep six as a pilot minimum **plus mandatory branch coverage**, not six arbitrary recipes. Include direct elemental assay versus identity purity, ν≠1, different hydrates, metal versus precursor concentration, multiple stocks and feasible final volume. Algebra fixtures can cover a rare branch numerically, but method usability for that branch remains unvalidated without real evidence. |
| M-03 ≥10 historical ICP runs plus named literature benchmarks | Keep ten independent preparations as an initial method pilot, not ten analytical replicates. Cover mono-/multi-metal, actual volume deviations, low/zero/negative differences and censoring. Require blanks/recovery or independent solid analysis for an uptake/deposition interpretation. Generalized unequal-volume/loss branches need dedicated source records; otherwise leave them blocked. Replace incomplete literature names with identifiable sources and inspect sufficient original data before assigning benchmark values. |
| M-04 ≥4 bi-/trimetal runs | Keep four as pilot coverage, include unequal atomic masses, reciprocal labels, external provenance, >3-component synthetic structure and zero/reference changes. Validate reference orientation independently, not merely numerical reciprocal agreement. |
| Comparative protocol B1 ≥10 historical runs overall | May reuse the same independently documented run across models where scientifically relevant; do not sum overlapping run counts into a larger sample size. Branch coverage and B2 method suitability remain separate requirements. |

Predeclare study domain, inclusions/exclusions, frozen inputs/oracle revision, missing-data treatment and who independently reviews each result. Require **100%** of applicable deterministic/reference and integrity expectations to pass, no unexplained factor-of-100/1000 errors, reference reversals, cross-trial leakage or silent invalid results. No “95% pass” allowance for a scientific integrity defect.

For historical numerical reproducibility, recompute using the same declared constants and sufficient original input precision; assign per-case arithmetic tolerances before execution. For agreement with an independent experimental measurement, predeclare a scientifically useful maximum absolute/relative discrepancy using the validated method's uncertainty, recovery and decision needs. If independent comparable expanded uncertainties U_app and U_ref exist at the same coverage and their covariance is negligible, a candidate consistency check is `abs(app-ref) ≤ sqrt(U_app²+U_ref²)`; it is not by itself proof of fitness for purpose, and correlated sources require covariance treatment. Do not adopt this as an automatic pass rule without analytical review. Near zero use absolute uncertainty/limits, not relative percent error. No generic 0.01%, 1% or 5% analytical tolerance is justified by the available evidence.

Keep B1 numerical verification, B2 physical-method approval and Gate C observed researcher acceptance distinct. Record every discrepancy and its disposition. A repaired workbook convention may correctly disagree with Excel and still pass the independently approved oracle; an unresolved convention cannot be called a spreadsheet defect or a passed validation.
