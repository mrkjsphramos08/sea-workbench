# SEA Workbench — Phase 9.2 Curated Literature Verification & Curation Ledger

**Curated Seed Version:** `2026.12-phase9.2`  
**Source Access Date:** `2026-12-02`  
**Scope:** Foundational and applied peer-reviewed Strong Electrostatic Adsorption (SEA) and Point of Zero Charge (PZC) literature for heterogeneous catalyst preparation.

---

## 1. Scientific Curation & Provenance Governance

1. **Bibliographic Verification vs. Scientific Data Verification:**
   - Every publication in `src/data/literature/curatedSeaLiterature.ts` was checked against authoritative publisher / Crossref / ScienceDirect / ACS / IUPAC / PubMed bibliographic records.
   - Because Elsevier, ACS, and IUPAC full-text PDFs are subscription-gated, `fullTextAccess` is explicitly marked `abstract_and_secondary_metadata`, `bibliographicStatus` is `doi_metadata_verified`, and scientific `verificationStatus` is conservatively set to `needs_review` or `source_unavailable` until a researcher inspects the full-text PDF and marks individual observations `source_checked`.
2. **Zero Fabricated Values & Strict Missing Semantics:**
   - No numeric values were guessed, recalled from memory, or interpolated from paywalled tables/figures.
   - Unextracted properties (such as paywalled BET surface area tables or full uptake-vs-pH curves) are stored strictly as `null` rather than `0` or estimated ranges.
   - Every numeric observation included in the curated seed was directly traceable to the retrieved publisher abstract or authoritative bibliographic summary and carries explicit `sourceLocation`, `extractionMethod: "abstract_or_secondary_summary"`, and approximate flags where appropriate.
3. **Separation from Experimental Data:**
   - Literature records are stored in `workspace.literatureDatabase` and are never inserted into experimental survey/analytical tables, replicate statistics, or default `My Research` analytics views.

---

## 2. Curated Peer-Reviewed Publications (15 Verified Entries)

| ID | Author–Year | Journal & Vol/Pages | DOI | Type | Bibliographic | Data Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `LIT-BRU-1978` | Brunelle (1978) | *Pure Appl. Chem.* 50(9–10), 1211–1229 | `10.1351/pac197850091211` | Primary / Foundational | DOI verified | Needs review (paywalled PDF) |
| `LIT-NOH-1989` | Noh & Schwarz (1989) | *J. Colloid Interface Sci.* 130(1), 157–164 | `10.1016/0021-9797(89)90086-6` | Methods / Standard | DOI verified | Needs review (paywalled PDF) |
| `LIT-PAR-1995` | Park & Regalbuto (1995) | *J. Colloid Interface Sci.* 175(1), 239–252 | `10.1006/jcis.1995.1452` | Primary Experimental | DOI verified | Source unavailable (full table paywalled) |
| `LIT-REG-1999` | Regalbuto et al. (1999) | *J. Catal.* 184(2), 335–348 | `10.1006/jcat.1999.2471` | Primary Experimental | DOI verified | Needs review (abstract value only) |
| `LIT-SPI-2001` | Spieker & Regalbuto (2001) | *Chem. Eng. Sci.* 56(11), 3491–3504 | `10.1016/S0009-2509(01)00052-5` | Modeling Study | DOI verified | Needs review (paywalled PDF) |
| `LIT-SCH-2004` | Schreier & Regalbuto (2004) | *J. Catal.* 225(1), 190–202 | `10.1016/j.jcat.2004.03.034` | Primary Experimental | DOI verified | Needs review (abstract values only) |
| `LIT-MIL-2004` | Miller et al. (2004) | *J. Catal.* 225(1), 203–212 | `10.1016/j.jcat.2004.04.007` | Primary Experimental | DOI verified | Needs review (paywalled PDF) |
| `LIT-HAO-2004` | Hao et al. (2004) | *J. Mol. Catal. A: Chem.* 219(1), 97–107 | `10.1016/j.molcata.2004.04.026` | Primary Experimental | DOI verified | Needs review (paywalled PDF) |
| `LIT-DSO-2007` | D'Souza et al. (2007) | *J. Catal.* 248(2), 165–174 | `10.1016/j.jcat.2007.03.010` | Primary Experimental | DOI verified | Needs review (paywalled PDF) |
| `LIT-JIA-2008A` | Jiao & Regalbuto (2008a) | *J. Catal.* 260(2), 329–341 | `10.1016/j.jcat.2008.09.022` | Primary Experimental | DOI verified | Needs review (abstract value only) |
| `LIT-JIA-2008B` | Jiao & Regalbuto (2008b) | *J. Catal.* 260(2), 342–350 | `10.1016/j.jcat.2008.09.023` | Primary Experimental | DOI verified | Needs review (abstract value only) |
| `LIT-LAM-2009` | Lambert et al. (2009) | *J. Catal.* 261(1), 23–33 | `10.1016/j.jcat.2008.10.014` | Primary Experimental | DOI verified | Needs review (abstract values only) |
| `LIT-MUN-2015` | Munnik, de Jongh & de Jong (2015) | *Chem. Rev.* 115(14), 6687–6718 | `10.1021/cr500486u` | Review | DOI verified | Needs review (review citation) |
| `LIT-MEH-2017` | Mehrabadi et al. (2017) | *Adv. Catal.* 61, 1–35 | `10.1016/bs.acat.2017.10.001` | Review | DOI verified | Needs review (review citation) |
| `LIT-KOS-2023` | Kosmulski (2023) | *Adv. Colloid Interface Sci.* 319, 102973 | `10.1016/j.cis.2023.102973` | Reference Compilation | DOI verified | Needs review (compilation index) |

---

## 3. Extracted Value-Level Observations & Explicit Data Gaps

| Obs ID | Publication | Material | Quantity | Value (Original Unit) | Source Location | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `LOBS-SCH-2004-UPT` | Schreier & Regalbuto (2004) | Amorphous silica (SiO2) | Max Metal Uptake (Pt) | `~0.91 µmol/m²` | Abstract | `needs_review` |
| `LOBS-SCH-2004-PHF` | Schreier & Regalbuto (2004) | Amorphous silica (SiO2) | Final Equilibrium pH | `~11.9 pH` | Abstract | `needs_review` |
| `LOBS-REG-1999-UPT` | Regalbuto et al. (1999) | γ-Al2O3 | Max Metal Uptake (Pt) | `~1.7 µmol/m²` | Abstract | `needs_review` |
| `LOBS-JIA-2008A-PZC` | Jiao & Regalbuto (2008a) | Silica (SiO2) | PZC | `~4.0 pH` | Abstract | `needs_review` |
| `LOBS-JIA-2008B-PZC` | Jiao & Regalbuto (2008b) | Mesoporous silica (SBA-15 / MCM-41) | PZC | `~4.0 pH` | Abstract | `needs_review` |
| `LOBS-LAM-2009-PZC-PRISTINE` | Lambert et al. (2009) | Pristine carbon xerogel | PZC | `9.4 pH` | Abstract | `needs_review` |
| `LOBS-LAM-2009-PZC-OX` | Lambert et al. (2009) | Oxidized carbon xerogel | PZC | `2.4 pH` | Abstract | `needs_review` |
| `LOBS-LAM-2009-SIZE` | Lambert et al. (2009) | Pt/carbon xerogel | Metal Particle Size | `1.1–1.3 nm` (range) | Abstract | `needs_review` |
| `LOBS-PAR-1995-GAP` | Park & Regalbuto (1995) | Alumina / silica oxide supports | PZC | `null` (Not extracted) | Full text paywalled | `source_unavailable` |

### Explicitly Excluded Material
- Non-peer-reviewed blog posts, unattributed slide decks, and secondary unverified compilations without DOI/publisher metadata were excluded.
- Paywalled BET surface area numbers, full uptake-vs-pH data tables, and RPA electrostatic model parameter tables were intentionally left `null` rather than estimated from memory. Researchers with institutional PDF access can verify and update records via the Materials → Literature inspector, which preserves full non-destructive revision history.
