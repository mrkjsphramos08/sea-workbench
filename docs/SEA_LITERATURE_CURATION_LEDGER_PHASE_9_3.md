# SEA Workbench — Phase 9.3 Literature Curation & Evidence Quality Ledger

- **Application Version:** `1.0.0-rc.4`
- **Workspace Schema Version:** `6.0.0`
- **Calculation Engine Version:** `1.0.0-rc.4`
- **Curated Literature Seed Version:** `2026.12-phase9.3`
- **Audit & Source Verification Date:** `2026-12-02`
- **Authoritative Data Module:** `src/data/literature/curatedSeaLiterature.ts`
- **Domain Validation Module:** `src/domain/literature/literatureEngine.ts` (`auditLiteratureDatabaseIntegrity`)

---

## 1. Scientific Governance & Verification Boundaries

Phase 9.3 strictly enforces separation across four independent evidence dimensions so bibliographic verification is **never** conflated with full-text scientific data verification:

1. **Bibliographic Verification (`bibliographicStatus`)**: Live Crossref REST API and OpenAlex metadata confirmation of title, authors, journal, volume/issue/pages, year, and unique DOI (`doi_metadata_verified`).
2. **Full-Text Accessibility (`fullTextAccess`)**: Explicitly records whether the full text was directly inspected (`open_access_full_text` via Europe PMC full-text XML) versus only abstracts/bibliographic metadata (`abstract_and_secondary_metadata`) or inaccessible (`unavailable`).
3. **Extraction Method (`extractionMethod` & `isApproximate`)**: Distinguishes `direct_reported_value` (read verbatim from an inspected open-access full-text table/section) from `abstract_or_secondary_summary`, `figure_digitized_approximate`, and `qualitative_author_statement`.
4. **Scientific Observation Verification (`verificationStatus`)**: Only observations directly verified against inspected open-access full text (or user-verified institutional PDFs) may carry `source_checked`. All abstract/secondary summaries remain `needs_review`, and inaccessible tables remain `null` / `source_unavailable`.

**Critical Scope Notice:** Literature curation, bibliographic verification, and software regression tests do **not** constitute independent laboratory method validation, nor do they provide operational synthesis recipes or recommended experimental conditions.

---

## 2. Corpus Summary Metrics (Programmatically Verified)

| Metric | Value | Notes |
| --- | ---: | --- |
| Total Curated Publications | **18** | 15 audited original publications + 3 open-access Europe PMC full-text primary SEA publications |
| Bibliographically Verified (`doi_metadata_verified`) | **18** | 100% verified live against Crossref/OpenAlex; zero duplicate DOIs |
| Open-Access Full Text Directly Inspected (`open_access_full_text`) | **3** | `LIT-VAN-2025` (PMC11694623), `LIT-MAT-2025` (PMC12713788), `LIT-LIP-2026` (PMC13625535) |
| Abstract & Metadata Only (`abstract_and_secondary_metadata`) | **15** | All 15 original publications (11 closed/subscription; 4 OA-flagged without direct machine-readable full-text table retrieval) |
| Publications With Extracted Numeric/Range Observations | **9** | 6 of the original 15 + all 3 new OA papers (plus 1 explicit `null` gap marker on `LIT-PAR-1995`) |
| Study- / Lot-Specific Material Records | **14** | Never collapsed into universal oxide or carbon constants |
| Total Observations | **38** | 37 numeric or reported-range observations + 1 explicit `null` gap marker |
| Directly `source_checked` Observations | **25** | All 25 read verbatim from Europe PMC open-access full-text XML (`direct_reported_value`) |
| Approximate Figure-Digitized Observations (`figure_digitized_approximate`) | **0** | No curves were digitized from figures; **7** abstract/secondary observations are explicitly marked `isApproximate: true` |
| `needs_review` Observations | **12** | Abstract/secondary summary entries from subscription publications awaiting institutional PDF check |
| `source_unavailable` Observations | **1** | `LOBS-PAR1995-PZC-TABLE` (`reportedValue: null`) |
| Observations With Explicit Author-Reported ± Uncertainty | **6** | 3 ATR-IR Langmuir $K$ constants (`LIT-MAT-2025`) + 3 HAADF-STEM PdO particle sizes (`LIT-VAN-2025`) |
| Author-Attributed Research Findings | **19** | 15 `needs_review` (covering all 15 original papers) + 4 `source_checked` (new OA papers) |

### Observations Breakdown by Scientific Quantity (`38` Total)

| Scientific Quantity (`scientificQuantity`) | Total | `source_checked` | `needs_review` | `source_unavailable` | With ± Uncertainty |
| --- | ---: | ---: | ---: | ---: | ---: |
| `pzc` (Point of Zero Charge) | 8 | 3 | 4 | 1 (`null`) | 0 |
| `bet_surface_area` (BET Surface Area) | 4 | 4 | 0 | 0 | 0 |
| `max_metal_uptake` (Maximum Metal Uptake) | 2 | 0 | 2 | 0 | 0 |
| `metal_uptake` (Metal Uptake) | 0 | 0 | 0 | 0 | 0 |
| `particle_size` (Metal Nanoparticle Size) | 12 | 9 | 3 (ranges) | 0 | 3 |
| `final_ph` (Final Equilibrium pH) | 1 | 0 | 1 | 0 | 0 |
| `delta_ph` (pH Shift, ΔpH) | 0 | 0 | 0 | 0 | 0 |
| `metal_loading` (Metal Loading) | 6 | 6 | 0 | 0 | 0 |
| `other` (Dispersion / ATR-IR Langmuir $K$) | 5 | 3 | 2 | 0 | 3 |
| **Total** | **38** | **25** | **12** | **1** | **6** |

---

## 3. Audit of All 15 Original Publications (Phase 9.2 → Phase 9.3)

| ID | Citation | DOI | Type | OpenAlex / Publisher Access Audit | Full-Text Inspected? | Supplementary Data? | Extracted Observations (IDs) | Verification Status | Missing Evidence & Review Requirements |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `LIT-BRU-1978` | Brunelle (1978), *Pure Appl. Chem.* 50(9–10), 1211–1229 | `10.1351/pac197850091211` | Primary Experimental | Bronze OA at De Gruyter Brill; automated PDF fetch returned HTTP 202 anti-bot challenge | No (`abstract_and_secondary_metadata`) | None indexed | None (`LFND-BRU-1978-1` only) | `needs_review` | Oxide PZC & Pt/Pd uptake tables unextracted (`null`); open publisher PDF manually to extract Table values. |
| `LIT-NOH-1989` | Noh & Schwarz (1989), *J. Colloid Interface Sci.* 130(1), 157–164 | `10.1016/0021-9797(89)90086-6` | Methods / Standard | Hybrid OA on Elsevier JCIS; full abstract verified via OpenAlex; PDF tables not machine-extracted | No (`abstract_and_secondary_metadata`) | None | None (`LMAT-NOH1989-OXIDES`, `LFND-NOH-1989-1`) | `needs_review` | Individual oxide mass-titration $\text{pH}_\infty$ table values remain `null`; note Kosmulski (2023) methodological exclusion of mass titration. |
| `LIT-PAR-1995` | Park & Regalbuto (1995), *J. Colloid Interface Sci.* 175(1), 239–252 | `10.1006/jcis.1995.1452` | Primary Experimental | Closed / subscription (Elsevier JCIS) | No (`abstract_and_secondary_metadata`) | None | `LOBS-PAR1995-PZC-TABLE` (`null` gap marker) | `needs_review` | Exact per-oxide PZC and BET tables for $\text{Al}_2\text{O}_3$, $\text{TiO}_2$, and $\text{SiO}_2$ inaccessible without subscription PDF. |
| `LIT-REG-1999` | Regalbuto et al. (1999), *J. Catal.* 184(2), 335–348 | `10.1006/jcat.1999.2471` | Primary Experimental | Closed / subscription (Elsevier J. Catal.) | No (`abstract_and_secondary_metadata`) | None | `LOBS-REG1999-MAX-PT` (~1.7 µmol/m², approx.) | `needs_review` | Individual alumina BET, PZC, and CPA uptake curve values remain `null`; verify ~1.7 µmol/m² against institutional PDF. |
| `LIT-SPI-2001` | Spieker & Regalbuto (2001), *Chem. Eng. Sci.* 56(11), 3491–3504 | `10.1016/S0009-2509(01)00052-5` | Modeling Study | Closed / subscription (Elsevier CES) | No (`abstract_and_secondary_metadata`) | None | None (`LFND-SPI-2001-1` only) | `needs_review` | RPA electrostatic model parameters unextracted; predictive RPA modeling remains deferred in SEA Workbench. |
| `LIT-SCH-2004` | Schreier & Regalbuto (2004), *J. Catal.* 225(1), 190–202 | `10.1016/j.jcat.2004.03.034` | Primary Experimental | Closed / subscription (Elsevier J. Catal.) | No (`abstract_and_secondary_metadata`) | None | `LOBS-SCH2004-MAX-PT` (~0.91 µmol/m²), `LOBS-SCH2004-PHF-PEAK` (~11.9 pH) | `needs_review` | Per-silica grade BET/PZC table values and uncertainties remain `null`; verify ~0.91 µmol/m² and pH_f ~11.9 in subscription PDF. |
| `LIT-MIL-2004` | Miller, Schreier, Kropf & Regalbuto (2004), *J. Catal.* 225(1), 203–212 | `10.1016/j.jcat.2004.04.007` | Primary Experimental | Closed / subscription (Elsevier J. Catal.) | No (`abstract_and_secondary_metadata`) | None | `LOBS-MIL2004-DISP-DRY` (~1.0 fraction), `LOBS-MIL2004-DISP-CALC` (~0.07–0.40 fraction) | `needs_review` | Abstract-level dispersion values added in Phase 9.3; individual EXAFS coordination numbers, particle diameters, and loadings remain `null`. |
| `LIT-HAO-2004` | Hao et al. (2004), *J. Mol. Catal. A* 219(1), 97–107 | `10.1016/j.molcata.2004.04.026` | Primary Experimental | Closed / subscription (Elsevier) | No (`abstract_and_secondary_metadata`) | None | None (`LFND-HAO-2004-1` only) | `needs_review` | Oxidized carbon and doped oxide PZC/BET/Pt uptake tables remain `null` pending subscription PDF access. |
| `LIT-DSO-2007` | D'Souza et al. (2007), *J. Catal.* 248(2), 165–174 | `10.1016/j.jcat.2007.03.010` | Primary Experimental | Closed / subscription (Elsevier J. Catal.) | No (`abstract_and_secondary_metadata`) | None | None (`LMAT-DSO2007-SIO2-C`, `LFND-DSO-2007-1`) | `needs_review` | Co(III) hexaammine uptake, silica/carbon BET & PZC tables remain `null` pending subscription PDF access. |
| `LIT-JIA-2008A` | Jiao & Regalbuto (2008a), *J. Catal.* 260(2), 329–341 | `10.1016/j.jcat.2008.09.022` | Primary Experimental | Closed / subscription (Elsevier J. Catal.) | No (`abstract_and_secondary_metadata`) | None | `LOBS-JIA2008A-PZC` (~4.0 pH, approx.) | `needs_review` | Per-metal (Pt, Pd, Ru, Co, Ni, Cu) uptake & BET tables remain `null`; ~4.0 pH silica PZC flagged for conflict review against 3.4–3.9 pH in `LIT-LIP-2026`. |
| `LIT-JIA-2008B` | Jiao & Regalbuto (2008b), *J. Catal.* 260(2), 342–350 | `10.1016/j.jcat.2008.09.023` | Primary Experimental | Closed / subscription (Elsevier J. Catal.) | No (`abstract_and_secondary_metadata`) | None | `LOBS-JIA2008B-PZC` (~4.0 pH), `LOBS-JIA2008B-PT-PD-SIZE` (1.3–2.0 nm), `LOBS-JIA2008B-CO-SIZE` (7.3–9.2 nm) | `needs_review` | Abstract-reported Pt/Pd and Co nanoparticle size ranges added in Phase 9.3; SBA-15 BET, pore diameter, and uptake tables remain `null`. |
| `LIT-LAM-2009` | Lambert et al. (2009), *J. Catal.* 261(1), 23–33 | `10.1016/j.jcat.2008.10.014` | Primary Experimental | Closed / subscription (Elsevier J. Catal.) | No (`abstract_and_secondary_metadata`) | None | `LOBS-LAM2009-PZC-PRISTINE` (9.4 pH), `LOBS-LAM2009-PZC-OX` (2.4 pH), `LOBS-LAM2009-PT-SIZE` (1.1–1.3 nm) | `needs_review` | Carbon xerogel BET areas, Pt loadings, and measurement uncertainties remain `null` pending institutional PDF verification. |
| `LIT-MUN-2015` | Munnik, de Jongh & de Jong (2015), *Chem. Rev.* 115(14), 6687–6718 | `10.1021/cr500486u` | Review | Hybrid OA / Utrecht Univ. Repository; full-text PDF not machine-extracted | No (`abstract_and_secondary_metadata`) | None | None (`LFND-MUN-2015-1` only) | `needs_review` | Secondary review article; primary experimental studies should be cited for quantitative measurements. |
| `LIT-MEH-2017` | Mehrabadi et al. (2017), *Adv. Catal.* 61, 1–35 | `10.1016/bs.acat.2017.10.001` | Review | Closed / subscription (Elsevier Adv. Catal.) | No (`abstract_and_secondary_metadata`) | None | None (`LFND-MEH-2017-1` enriched with >1,500-article survey context) | `needs_review` | Secondary review chapter; consult cited primary papers for quantitative support or uptake data. |
| `LIT-KOS-2023` | Kosmulski (2023), *Adv. Colloid Interface Sci.* 319, 102973 | `10.1016/j.cis.2023.102973` | Reference Compilation | Hybrid OA on Elsevier ACIS; full abstract verified via OpenAlex/Europe PMC; compilation tables not extracted | No (`abstract_and_secondary_metadata`) | Compilation tables at publisher | None (`LFND-KOS-2023-1` enriched with CIP vs. mass-titration boundary) | `needs_review` | Critical compilation excluding mass titration / pH drift in favor of ≥3-ionic-strength CIP potentiometric PZC and IEP. |

*Note on Phase 9.2 Ledger Synchronization:* Phase 9.2 documentation referenced shorthand observation IDs (e.g., `LOBS-SCH-2004-UPT`) that differed from the actual identifiers in `curatedSeaLiterature.ts` (`LOBS-SCH2004-MAX-PT`). All IDs in this Phase 9.3 ledger are synchronized 1:1 with `src/data/literature/curatedSeaLiterature.ts`.

---

## 4. Phase 9.3 Selective Open-Access Primary SEA Additions (Directly `source_checked`)

To close the Phase 9.2 full-text evidence gap (where 0 of 15 records had directly inspectable full text), **3 authoritative, peer-reviewed, open-access primary SEA publications** available as official Europe PMC full-text XML were inspected verbatim on `2026-12-02`:

| ID | Citation | DOI & PMCID | License / Access | Directly Verified (`source_checked`) Material & Observation Records | Author-Reported Limitations |
| --- | --- | --- | --- | --- | --- |
| `LIT-VAN-2025` | van de Poll, Friedrich & Hensen (2025), *Catal. Sci. Technol.* 15(3), 765–773 | `10.1039/d4cy01190b` · `PMC11694623` | CC BY-NC 3.0 · `open_access_full_text` | **1 material** (`LMAT-VAN2025-SIO2-Q10`: CARiACT Q-10 $\text{SiO}_2$, BET `277 m²/g`, PZC `null`); **7 observations**: `LOBS-VAN2025-BET-SIO2` (`277 m²/g`), `LOBS-VAN2025-PD-SIO2-LOAD` (`0.51 wt%`), `LOBS-VAN2025-PD-SIO2-SIZE` (`1.5 ± 0.3 nm`), `LOBS-VAN2025-PD-NIO50-SIO2-LOAD` (`1.16 wt%`), `LOBS-VAN2025-PD-NIO50-SIO2-SIZE` (`1.5 ± 0.3 nm`), `LOBS-VAN2025-PD-ON-NIO50-LOAD` (`0.82 wt%`), `LOBS-VAN2025-PD-ON-NIO50-SIZE` (`2.6 ± 0.5 nm`) | Authors cite literature PZC ranges rather than measuring Q-10 PZC directly (`null`); Pd on 3 nm NiO domains could not be visually resolved separately from NiO in HAADF-STEM. |
| `LIT-MAT-2025` | Matsuo & Urakawa (2025), *Langmuir* 41(49), 33586–33593 | `10.1021/acs.langmuir.5c05228` · `PMC12713788` | CC BY-NC-ND 4.0 · `open_access_full_text` | **1 material** (`LMAT-MAT2025-TIO2-ST01`: anatase $\text{TiO}_2$ ST-01, BET `300 m²/g`, cited PZC `6.3 pH`); **5 observations**: `LOBS-MAT2025-BET-TIO2` (`300 m²/g`), `LOBS-MAT2025-PZC-TIO2` (`6.3 pH`), `LOBS-MAT2025-K-PH3` (`753 ± 19 M⁻¹`), `LOBS-MAT2025-K-PH4` (`1011 ± 29 M⁻¹`), `LOBS-MAT2025-K-PH5` (`940 ± 88 M⁻¹`) | ATR-IR yields relative saturation absorbance ($A_{\text{sat}}$) rather than absolute µmol/m² uptake; pH 4.0 spectra distorted at 1300–1600 cm⁻¹ during 5–13 s (12% nitrate, 17% ammonium uncertainty); ionic strength and ammonium co-adsorption alter kinetics at pH 4.0–5.0. |
| `LIT-LIP-2026` | Lipp, Paykar, Banerjee, Patra, Patwary, Dong, Bare & Regalbuto (2026), *ACS Omega* 11(34), 51433–51446 | `10.1021/acsomega.6c04892` · `PMC13625535` | CC BY-NC-ND 4.0 · `open_access_full_text` | **2 commercial lot materials** (`LMAT-LIP2026-A300-LOT1`: BET `330 m²/g`, PZC `3.9 pH`; `LMAT-LIP2026-A300-LOT2`: BET `304 m²/g`, PZC `3.4 pH`, pore volume `2.5 mL/g`); **13 observations**: Lot 1 & Lot 2 BET & PZC (`LOBS-LIP2026-BET-LOT1`, `PZC-LOT1`, `BET-LOT2`, `PZC-LOT2`), Table 4 loadings (`PT-LOAD` `4.8 wt%`, `PD-LOAD` `4.2 wt%`, `AU-LOAD` `0.8 wt%`), and Table 4 STEM $D_V$ sizes (`PT-SIZE` `1.3 nm`, `PD-SIZE` `1.7 nm`, `IR-SIZE` `1.8 nm`, `RH-SIZE` `1.6 nm`, `RU-SIZE` `1.3 nm`, `AU-SIZE` `1.9 nm`) | Table 4 reports volume-weighted STEM $D_V$ and metal loadings without ± error bars (`reportedUncertainty: null`); Rh XRD fit restricted to 24°–100° 2θ due to low-angle roughness discrepancy. |

---

## 5. Conflicting Literature Values Requiring Specialist Review

`auditLiteratureDatabaseIntegrity()` automatically flags cross-study and lot-to-lot value spreads so SEA Workbench never collapses conflicting measurements into a synthetic average or universal constant:

1. **Amorphous & Mesoporous Silica ($\text{SiO}_2$) PZC Conflict (`3.4–4.0 pH`, spread `0.6 pH`):**
   - `LOBS-LIP2026-PZC-LOT2`: **`3.4 pH`** (`source_checked`, Evonik Aerosil 300 Lot 2, Lipp et al. 2026)
   - `LOBS-LIP2026-PZC-LOT1`: **`3.9 pH`** (`source_checked`, Evonik Aerosil 300 Lot 1, Lipp et al. 2026)
   - `LOBS-JIA2008A-PZC` & `LOBS-JIA2008B-PZC`: **`~4.0 pH`** (`needs_review`, secondary summaries for amorphous $\text{SiO}_2$ and SBA-15, Jiao & Regalbuto 2008a/b), whereas older silica literature (e.g., Brunelle 1978, Kosmulski 2023) frequently reports amorphous silica PZC/IEP in the `~2.0–3.5` range depending on surface impurities, hydration state, and potentiometric CIP vs. pH-shift methodology.
   - **Action:** Researchers must measure lot-specific PZC on their actual silica batch rather than assuming a universal silica constant.
2. **Commercial Amorphous Silica ($\text{SiO}_2$) BET Surface Area Spread (`277–330 m²/g`, spread `53 m²/g`):**
   - `LOBS-VAN2025-BET-SIO2`: **`277 m²/g`** (`source_checked`, Fuji Silysia CARiACT Q-10)
   - `LOBS-LIP2026-BET-LOT2`: **`304 m²/g`** (`source_checked`, Evonik Aerosil 300 Lot 2)
   - `LOBS-LIP2026-BET-LOT1`: **`330 m²/g`** (`source_checked`, Evonik Aerosil 300 Lot 1)
   - **Action:** Even two commercial lots of the exact same trade grade (`Evonik Aerosil 300`) differ by `26 m²/g` (`~8%`), directly affecting surface-area-normalized uptake ($\mu\text{mol/m}^2$).
3. **Carbon Support PZC Spread (`2.4–9.4 pH`, spread `7.0 pH`):**
   - `LOBS-LAM2009-PZC-OX`: **`2.4 pH`** (`needs_review`, oxidized carbon xerogel) vs. `LOBS-LAM2009-PZC-PRISTINE`: **`9.4 pH`** (`needs_review`, pristine carbon xerogel).
   - **Action:** Surface oxidation chemistry completely reverses the charge regime of carbon supports; pristine and oxidized carbons must always remain separate material records.
4. **PZC Measurement Method Divergence (Mass Titration / pH-Shift vs. Multi-Ionic-Strength CIP):**
   - `LIT-NOH-1989` (mass titration) and `LIT-PAR-1995` / `LIT-LIP-2026` (high-surface-loading pH shift) determine apparent PZC values widely used in SEA synthesis, whereas `LIT-KOS-2023` strictly excludes mass titration and pH-drift methods in favor of $\ge 3$ ionic-strength CIP potentiometric titrations and electrokinetic IEPs. SEA Workbench preserves `measurementMethod` explicitly on every record and comparison row.

---

## 6. Remaining Missing or Inaccessible Scientific Evidence

- **Surface-area-normalized metal uptake curves ($\mu\text{mol/m}^2$ vs. $\text{pH}_f$):** The classic SEA volcano-curve papers (`LIT-REG-1999`, `LIT-SCH-2004`, `LIT-HAO-2004`, `LIT-DSO-2007`, `LIT-JIA-2008A`, `LIT-JIA-2008B`) remain behind Elsevier paywalls. Their two curated `max_metal_uptake` entries (`0.91` and `1.7 µmol/m²`) remain marked `needs_review` and `isApproximate: true`, and full uptake-vs-pH point tables remain unextracted (`null`) until researchers with institutional PDF access enter and source-check them via the Literature editor or validated JSON import.
- **Per-oxide PZC and BET tables in `LIT-BRU-1978`, `LIT-NOH-1989`, `LIT-PAR-1995`, `LIT-HAO-2004`, `LIT-DSO-2007`, and `LIT-KOS-2023`:** Intentionally preserved as `null` rather than estimated.
- **Reported uncertainties on BET, PZC, and several STEM/loading entries:** Only 6 of 38 observations have explicit author-reported $\pm$ uncertainties in the inspected sources; the remaining 32 preserve `reportedUncertainty: null` and display `Not reported in source` rather than fabricating error bars.
