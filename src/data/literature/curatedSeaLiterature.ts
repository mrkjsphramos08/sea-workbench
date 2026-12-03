import {
  LiteratureDatabaseState,
  LiteratureMaterialRecord,
  LiteratureObservation,
  LiteraturePublication,
  LiteratureResearchFinding,
} from '../../domain/models/types';

export const CURATED_LITERATURE_SEED_VERSION = '2026.12-phase9.3';

const ACCESS_DATE = '2026-12-02';

/**
 * Curated Strong Electrostatic Adsorption (SEA) and support PZC literature corpus
 * (Phase 9.3: Literature Enrichment & Scientific Evidence Quality).
 *
 * Scientific honesty & evidence-quality boundaries:
 * 1. Every publication below has live Crossref/OpenAlex-verified bibliographic metadata
 *    and a unique authoritative DOI confirmed on 2026-12-02 (`bibliographicStatus: 'doi_metadata_verified'`).
 * 2. Bibliographic verification is strictly separated from full-text access and scientific
 *    observation verification:
 *    - The 15 historical/foundational SEA & PZC publications (1978–2023) could NOT have their
 *      full-text PDFs directly opened in this curation environment (11 subscription/closed,
 *      4 publisher/repository OA flagged in OpenAlex with bot-challenged or abstract-only
 *      machine retrieval). All 15 remain explicitly labeled
 *      `fullTextAccess: 'abstract_and_secondary_metadata'` and `verificationStatus: 'needs_review'`
 *      (NEVER `source_checked`). Unretrieved table values remain strictly `null`.
 *    - The 3 peer-reviewed open-access primary SEA publications added in Phase 9.3
 *      (`LIT-LIP-2026` / PMC13625535, `LIT-MAT-2025` / PMC12713788, `LIT-VAN-2025` / PMC11694623)
 *      were directly inspected verbatim via official Europe PMC open-access full-text XML.
 *      Their extracted BET, PZC, ICP-OES loading, STEM particle size, and ATR-IR Langmuir
 *      equilibrium values (with author-reported ± uncertainties where published) are labeled
 *      `fullTextAccess: 'open_access_full_text'`, `extractionMethod: 'direct_reported_value'`,
 *      and `verificationStatus: 'source_checked'`.
 * 3. Study-specific material records are never collapsed into universal support constants
 *    (e.g., Evonik Aerosil 300 lot 1 vs. lot 2 in Lipp et al. 2026 exhibit BET 330 vs. 304 m²/g
 *    and PZC 3.9 vs. 3.4 pH; CARiACT Q-10 in van de Poll et al. 2025 exhibits BET 277 m²/g).
 * 4. Operational synthesis recipes, dosing protocols, and automated experimental condition
 *    recommendations are strictly excluded.
 */
const CURATED_PUBLICATIONS: LiteraturePublication[] = [
  {
    id: 'LIT-BRU-1978',
    citationKey: 'Brunelle1978',
    title:
      'Preparation of catalysts by metallic complex adsorption on mineral oxides',
    authors: ['J. P. Brunelle'],
    year: 1978,
    journal: 'Pure and Applied Chemistry',
    volume: '50',
    issue: '9–10',
    pages: '1211–1229',
    doi: '10.1351/pac197850091211',
    authoritativeUrl: 'https://doi.org/10.1351/pac197850091211',
    publicationType: 'primary_experimental',
    topicTags: [
      'foundational-sea',
      'electrostatic-adsorption',
      'mineral-oxides',
      'pzc',
      'pt-complexes',
    ],
    fullTextAccess: 'abstract_and_secondary_metadata',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'needs_review',
    researchRelevance:
      'Foundational framework establishing electrostatic adsorption of cationic and anionic metallic complexes onto mineral oxide supports as a function of solution pH relative to support PZC.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Crossref/OpenAlex metadata verified (flagged bronze OA at De Gruyter Brill, but automated PDF download returned an anti-bot HTML challenge). Full-text tables not directly inspected; verify exact oxide PZC and adsorption data in the published article.',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-NOH-1989',
    citationKey: 'Noh1989',
    title: 'Estimation of the point of zero charge of simple oxides by mass titration',
    authors: ['J. S. Noh', 'J. A. Schwarz'],
    year: 1989,
    journal: 'Journal of Colloid and Interface Science',
    volume: '130',
    issue: '1',
    pages: '157–164',
    doi: '10.1016/0021-9797(89)90086-6',
    authoritativeUrl: 'https://doi.org/10.1016/0021-9797(89)90086-6',
    publicationType: 'methods_standard',
    topicTags: [
      'pzc',
      'mass-titration',
      'surface-charge',
      'alumina',
      'silica',
      'titania',
    ],
    fullTextAccess: 'abstract_and_secondary_metadata',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'needs_review',
    researchRelevance:
      'Introduces the mass titration (MT) method for estimating oxide point of zero charge from the asymptotic limiting pH (pH_inf) of high-solid oxide suspensions.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Crossref metadata and full abstract verified via OpenAlex (flagged hybrid OA at Elsevier JCIS, but full-text PDF tables were not machine-retrievable). Exact table PZC values for individual commercial oxides remain unextracted (`null`) pending direct PDF review; note Kosmulski (2023) classifies mass titration as an apparent PZC method sensitive to soluble impurities.',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-PAR-1995',
    citationKey: 'Park1995',
    title:
      'A Simple, Accurate Determination of Oxide PZC and the Strong Buffering Effect of Oxide Surfaces at Incipient Wetness',
    authors: ['J. Park', 'J. R. Regalbuto'],
    year: 1995,
    journal: 'Journal of Colloid and Interface Science',
    volume: '175',
    issue: '1',
    pages: '239–252',
    doi: '10.1006/jcis.1995.1452',
    authoritativeUrl: 'https://doi.org/10.1006/jcis.1995.1452',
    publicationType: 'primary_experimental',
    topicTags: [
      'pzc',
      'ph-shift',
      'buffering-effect',
      'alumina',
      'silica',
      'titania',
      'surface-charge',
    ],
    fullTextAccess: 'abstract_and_secondary_metadata',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'needs_review',
    researchRelevance:
      'Establishes the equilibrium pH-shift determination of oxide PZC and quantifies strong oxide surface pH buffering at high surface loading / incipient wetness.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Subscription-gated Elsevier JCIS article (closed access in OpenAlex); full-text PDF not opened. Exact per-oxide PZC and BET table entries remain unextracted (`null`) until verified from institutional PDF.',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-REG-1999',
    citationKey: 'Regalbuto1999',
    title:
      'An Experimental Verification of the Physical Nature of Pt Adsorption onto Alumina',
    authors: [
      'J. R. Regalbuto',
      'A. Navada',
      'S. Shadid',
      'M. L. Bricker',
      'Q. Chen',
    ],
    year: 1999,
    journal: 'Journal of Catalysis',
    volume: '184',
    issue: '2',
    pages: '335–348',
    doi: '10.1006/jcat.1999.2471',
    authoritativeUrl: 'https://doi.org/10.1006/jcat.1999.2471',
    publicationType: 'primary_experimental',
    topicTags: [
      'foundational-sea',
      'pt-adsorption',
      'alumina',
      'chloroplatinic-acid',
      'uptake-survey',
    ],
    fullTextAccess: 'abstract_and_secondary_metadata',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'needs_review',
    researchRelevance:
      'Demonstrates physical electrostatic nature of hexachloroplatinate adsorption on multiple aluminas with surface-area-normalized uptake scaling across BET areas.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Subscription-gated Elsevier Journal of Catalysis article (closed access). Commonly cross-cited maximum Pt uptake (~1.7 µmol/m²) is labeled approximate and `needs_review` pending institutional PDF table/figure verification.',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-SPI-2001',
    citationKey: 'Spieker2001',
    title: 'A fundamental model of platinum impregnation onto alumina',
    authors: ['W. A. Spieker', 'J. R. Regalbuto'],
    year: 2001,
    journal: 'Chemical Engineering Science',
    volume: '56',
    issue: '11',
    pages: '3491–3504',
    doi: '10.1016/S0009-2509(01)00052-5',
    authoritativeUrl: 'https://doi.org/10.1016/S0009-2509(01)00052-5',
    publicationType: 'modeling_study',
    topicTags: [
      'rpa-model',
      'alumina',
      'pt-adsorption',
      'electrostatic-modeling',
      'surface-charge',
    ],
    fullTextAccess: 'abstract_and_secondary_metadata',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'needs_review',
    researchRelevance:
      'Develops the Revised Physical Adsorption (RPA) model for Pt uptake onto alumina. Reference-only in SEA Workbench; predictive RPA calculations remain deferred.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Subscription-gated Elsevier CES article (closed access); model parameters not extracted. Predictive RPA calculations remain strictly deferred under SEA Workbench governance.',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-SCH-2004',
    citationKey: 'Schreier2004',
    title:
      'A fundamental study of Pt tetraammine impregnation of silica: 1. The electrostatic nature of platinum adsorption',
    authors: ['M. Schreier', 'J. R. Regalbuto'],
    year: 2004,
    journal: 'Journal of Catalysis',
    volume: '225',
    issue: '1',
    pages: '190–202',
    doi: '10.1016/j.jcat.2004.03.034',
    authoritativeUrl: 'https://doi.org/10.1016/j.jcat.2004.03.034',
    publicationType: 'primary_experimental',
    topicTags: [
      'foundational-sea',
      'pt-tetraammine',
      'silica',
      'uptake-survey',
      'volcano-curve',
    ],
    fullTextAccess: 'abstract_and_secondary_metadata',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'needs_review',
    researchRelevance:
      'Landmark Pt(NH3)4^2+ adsorption study on multiple amorphous silicas showing volcanic uptake vs. final pH and surface-area-normalized saturation behavior.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Subscription-gated Elsevier Journal of Catalysis article (closed access). Reported max uptake (~0.91 µmol/m² near pH_f 11.9) was retrieved from secondary/abstract summaries and requires institutional PDF verification; per-silica BET/PZC table entries remain `null`.',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-MIL-2004',
    citationKey: 'Miller2004',
    title:
      'A fundamental study of platinum tetraammine impregnation of silica: 2. The effect of method of preparation, loading, and calcination temperature on (reduced) particle size',
    authors: ['J. T. Miller', 'M. Schreier', 'A. J. Kropf', 'J. R. Regalbuto'],
    year: 2004,
    journal: 'Journal of Catalysis',
    volume: '225',
    issue: '1',
    pages: '203–212',
    doi: '10.1016/j.jcat.2004.04.007',
    authoritativeUrl: 'https://doi.org/10.1016/j.jcat.2004.04.007',
    publicationType: 'primary_experimental',
    topicTags: [
      'pt-tetraammine',
      'silica',
      'catalyst-characterization',
      'particle-size',
      'dispersion',
      'exafs',
    ],
    fullTextAccess: 'abstract_and_secondary_metadata',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'needs_review',
    researchRelevance:
      'Companion EXAFS/XANES and chemisorption characterization study linking SEA preparation of Pt/SiO2 to reduced nanoparticle dispersion and thermal sintering behavior.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Subscription-gated Elsevier Journal of Catalysis article (closed access). Abstract-reported fractional Pt dispersion summaries (~1.0, ~0.4, ~0.07 across pretreatment regimes) are marked `needs_review`; individual EXAFS coordination numbers, particle diameters, and loading tables remain `null` pending PDF verification.',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-HAO-2004',
    citationKey: 'Hao2004',
    title:
      'The control of platinum impregnation by PZC alteration of oxides and carbon',
    authors: [
      'X. Hao',
      'L. Quach',
      'J. Korah',
      'W. A. Spieker',
      'J. R. Regalbuto',
    ],
    year: 2004,
    journal: 'Journal of Molecular Catalysis A: Chemical',
    volume: '219',
    issue: '1',
    pages: '97–107',
    doi: '10.1016/j.molcata.2004.04.026',
    authoritativeUrl: 'https://doi.org/10.1016/j.molcata.2004.04.026',
    publicationType: 'primary_experimental',
    topicTags: [
      'pzc-alteration',
      'carbon-oxidation',
      'alumina',
      'silica',
      'pt-adsorption',
      'comparative-supports',
    ],
    fullTextAccess: 'abstract_and_secondary_metadata',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'needs_review',
    researchRelevance:
      'Compares PZC modification strategies across doped oxides and oxidized carbon supports for electrostatic control of anionic vs. cationic Pt precursor uptake.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Subscription-gated Elsevier article (closed access); quantitative PZC and BET tables for oxidized carbons and doped oxides remain `null` until verified against institutional PDF.',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-DSO-2007',
    citationKey: 'DSouza2007',
    title:
      'Preparation of silica- and carbon-supported cobalt by electrostatic adsorption of Co(III) hexaammines',
    authors: [
      "L. D'Souza",
      'L. Jiao',
      'J. R. Regalbuto',
      'J. T. Miller',
      'A. J. Kropf',
    ],
    year: 2007,
    journal: 'Journal of Catalysis',
    volume: '248',
    issue: '2',
    pages: '165–174',
    doi: '10.1016/j.jcat.2007.03.010',
    authoritativeUrl: 'https://doi.org/10.1016/j.jcat.2007.03.010',
    publicationType: 'primary_experimental',
    topicTags: [
      'cobalt',
      'silica',
      'carbon',
      'cationic-complex',
      'uptake-survey',
      'comparative-supports',
    ],
    fullTextAccess: 'abstract_and_secondary_metadata',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'needs_review',
    researchRelevance:
      'Extends SEA beyond noble metals to base-metal cobalt(III) hexaammine adsorption across silica and oxidized carbon supports with XAS characterization.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Subscription-gated Elsevier Journal of Catalysis article (closed access); numerical cobalt uptake, PZC, and BET table entries remain `null` pending full-text review.',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-JIA-2008A',
    citationKey: 'Jiao2008a',
    title:
      'The synthesis of highly dispersed noble and base metals on silica via strong electrostatic adsorption: I. Amorphous silica',
    authors: ['L. Jiao', 'J. R. Regalbuto'],
    year: 2008,
    journal: 'Journal of Catalysis',
    volume: '260',
    issue: '2',
    pages: '329–341',
    doi: '10.1016/j.jcat.2008.09.022',
    authoritativeUrl: 'https://doi.org/10.1016/j.jcat.2008.09.022',
    publicationType: 'primary_experimental',
    topicTags: [
      'foundational-sea',
      'amorphous-silica',
      'noble-metals',
      'base-metals',
      'uptake-survey',
      'catalyst-characterization',
    ],
    fullTextAccess: 'abstract_and_secondary_metadata',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'needs_review',
    researchRelevance:
      'Systematic SEA survey of Pt, Pd, Ru, Co, Ni, and Cu cationic complexes on amorphous silica with surface-area-normalized uptake and dispersion characterization.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Subscription-gated Elsevier article (closed access). Individual per-metal maximum uptake table values remain `null`; approximate silica PZC (~4.0 pH) conflicts with lower literature silica PZCs (e.g., 3.4–3.9 pH for Evonik Aerosil 300 in Lipp et al. 2026 and ~2–3 in older summaries) and requires direct PDF table verification.',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-JIA-2008B',
    citationKey: 'Jiao2008b',
    title:
      'The synthesis of highly dispersed noble and base metals on silica via strong electrostatic adsorption: II. Mesoporous silica SBA-15',
    authors: ['L. Jiao', 'J. R. Regalbuto'],
    year: 2008,
    journal: 'Journal of Catalysis',
    volume: '260',
    issue: '2',
    pages: '342–350',
    doi: '10.1016/j.jcat.2008.09.023',
    authoritativeUrl: 'https://doi.org/10.1016/j.jcat.2008.09.023',
    publicationType: 'primary_experimental',
    topicTags: [
      'mesoporous-silica',
      'sba-15',
      'noble-metals',
      'base-metals',
      'uptake-survey',
      'particle-size',
      'comparative-supports',
    ],
    fullTextAccess: 'abstract_and_secondary_metadata',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'needs_review',
    researchRelevance:
      'Compares SEA metal uptake and nanoparticle dispersion on ordered mesoporous SBA-15 silica against amorphous silica, reporting rapid equilibration and sub-2 nm noble-metal particles vs. larger sintered Co particles.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Subscription-gated Elsevier article (closed access). Abstract-reported Pt/Pd (1.3–2.0 nm) and Co (7.3–9.2 nm) particle size ranges and approximate SBA-15 PZC (~4.0 pH) require direct PDF confirmation; BET surface area, pore diameter, and per-metal uptake table entries remain `null`.',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-LAM-2009',
    citationKey: 'Lambert2009',
    title:
      'Synthesis of very highly dispersed platinum catalysts supported on carbon xerogels by the strong electrostatic adsorption method',
    authors: [
      'S. Lambert',
      'N. Job',
      "L. D'Souza",
      'M. F. R. Pereira',
      'R. Pirard',
      'B. Heinrichs',
      'J. L. Figueiredo',
      'J.-P. Pirard',
      'J. R. Regalbuto',
    ],
    year: 2009,
    journal: 'Journal of Catalysis',
    volume: '261',
    issue: '1',
    pages: '23–33',
    doi: '10.1016/j.jcat.2008.10.014',
    authoritativeUrl: 'https://doi.org/10.1016/j.jcat.2008.10.014',
    publicationType: 'primary_experimental',
    topicTags: [
      'carbon-xerogel',
      'pzc-alteration',
      'pt-adsorption',
      'catalyst-characterization',
      'particle-size',
    ],
    fullTextAccess: 'abstract_and_secondary_metadata',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'needs_review',
    researchRelevance:
      'Demonstrates complementary anionic (H2PtCl6) vs. cationic ([Pt(NH3)4]Cl2) SEA on pristine (high-PZC) vs. oxidized (low-PZC) carbon xerogels yielding 1.1–1.3 nm Pt nanoparticles.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Subscription-gated Elsevier article (closed access); PZC values (9.4 pristine, 2.4 oxidized) and Pt particle size range (1.1–1.3 nm) come from retrieved abstract/secondary summaries and are marked `needs_review`; BET surface areas and Pt loadings remain `null`.',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-MUN-2015',
    citationKey: 'Munnik2015',
    title: 'Recent Developments in the Synthesis of Supported Catalysts',
    authors: ['P. Munnik', 'P. E. de Jongh', 'K. P. de Jong'],
    year: 2015,
    journal: 'Chemical Reviews',
    volume: '115',
    issue: '14',
    pages: '6687–6718',
    doi: '10.1021/cr500486u',
    authoritativeUrl: 'https://doi.org/10.1021/cr500486u',
    publicationType: 'review',
    topicTags: [
      'review',
      'catalyst-synthesis',
      'strong-electrostatic-adsorption',
      'comparative-methods',
    ],
    fullTextAccess: 'abstract_and_secondary_metadata',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'needs_review',
    researchRelevance:
      'Authoritative Chemical Reviews synthesis situating Strong Electrostatic Adsorption relative to incipient wetness impregnation, ion exchange, and deposition-precipitation.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Review article (not primary experimental evidence). Flagged hybrid OA / Utrecht University Repository in OpenAlex, but full-text PDF was not machine-extracted; use for background orientation and primary citation discovery.',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-MEH-2017',
    citationKey: 'Mehrabadi2017',
    title: 'A Review of Preparation Methods for Supported Metal Catalysts',
    authors: [
      'B. A. T. Mehrabadi',
      'S. Eskandari',
      'U. Khan',
      'R. D. White',
      'J. R. Regalbuto',
    ],
    year: 2017,
    journal: 'Advances in Catalysis',
    volume: '61',
    issue: '',
    pages: '1–35',
    doi: '10.1016/bs.acat.2017.10.001',
    authoritativeUrl: 'https://doi.org/10.1016/bs.acat.2017.10.001',
    publicationType: 'review',
    topicTags: [
      'review',
      'strong-electrostatic-adsorption',
      'cedi',
      'pzc',
      'catalyst-synthesis',
    ],
    fullTextAccess: 'abstract_and_secondary_metadata',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'needs_review',
    researchRelevance:
      'Comprehensive synthesis review surveying >1,500 articles on supported catalyst preparation, detailing SEA fundamentals, support PZC surveys, and Charge Enhanced Dry Impregnation (CEDI).',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Subscription-gated review chapter (closed access; not primary experimental data). Consult underlying primary studies for material-specific quantitative comparisons.',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-KOS-2023',
    citationKey: 'Kosmulski2023',
    title:
      'The pH dependent surface charging and points of zero charge. X. Update',
    authors: ['M. Kosmulski'],
    year: 2023,
    journal: 'Advances in Colloid and Interface Science',
    volume: '319',
    issue: '',
    pages: '102973',
    doi: '10.1016/j.cis.2023.102973',
    authoritativeUrl: 'https://doi.org/10.1016/j.cis.2023.102973',
    publicationType: 'reference_compilation',
    topicTags: ['pzc', 'iep', 'surface-charge', 'reference-compilation', 'oxides'],
    fullTextAccess: 'abstract_and_secondary_metadata',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'needs_review',
    researchRelevance:
      'Standard critical compilation of literature PZC and IEP measurements across oxides and mineral surfaces, strictly separating multi-ionic-strength CIP potentiometric PZCs from shortcut mass-titration / pH-drift apparent PZCs.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Reference compilation (not a primary SEA study). Full abstract verified via OpenAlex/Europe PMC (flagged hybrid OA at Elsevier ACIS, but compilation tables were not machine-extracted); consult primary experimental sources for lot-specific PZC verification.',
    isCuratedSeed: true,
  },

  // ==========================================================================
  // Phase 9.3 Selective Expansion — Directly Inspected Open-Access Full-Text
  // Primary SEA Publications (Europe PMC Full-Text XML Verified 2026-12-02)
  // ==========================================================================

  {
    id: 'LIT-VAN-2025',
    citationKey: 'vandePoll2025',
    title:
      'Reduction behavior of PdO–NiO/SiO2: how Pd location affects cinnamaldehyde hydrogenation',
    authors: [
      'R. C. J. van de Poll',
      'H. Friedrich',
      'E. J. M. Hensen',
    ],
    year: 2025,
    journal: 'Catalysis Science & Technology',
    volume: '15',
    issue: '3',
    pages: '765–773',
    doi: '10.1039/d4cy01190b',
    authoritativeUrl: 'https://doi.org/10.1039/d4cy01190b',
    publicationType: 'primary_experimental',
    topicTags: [
      'strong-electrostatic-adsorption',
      'selective-deposition',
      'palladium',
      'nickel-oxide',
      'silica',
      'particle-size',
      'open-access',
    ],
    fullTextAccess: 'open_access_full_text',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'source_checked',
    researchRelevance:
      'Demonstrates PZC-controlled selective SEA deposition of Pd onto either NiO or SiO2 in NiO/SiO2 catalysts, providing directly verified BET surface area, ICP-OES loadings, and HAADF-STEM particle sizes with ± standard deviations.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Open-access full text (CC BY-NC 3.0; Europe PMC PMC11694623) directly inspected verbatim. Authors cite literature PZC ranges for SiO2 and NiO rather than reporting newly titrated PZC values for their CARiACT Q-10 silica lot (`reportedPzc: null`).',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-MAT-2025',
    citationKey: 'Matsuo2025',
    title:
      'Uncovering Molecular and Kinetic Insights into the Art of Catalyst Synthesis by Strong Electrostatic Adsorption Using In Situ ATR-IR Spectroscopy',
    authors: ['S. Matsuo', 'A. Urakawa'],
    year: 2025,
    journal: 'Langmuir',
    volume: '41',
    issue: '49',
    pages: '33586–33593',
    doi: '10.1021/acs.langmuir.5c05228',
    authoritativeUrl: 'https://doi.org/10.1021/acs.langmuir.5c05228',
    publicationType: 'primary_experimental',
    topicTags: [
      'strong-electrostatic-adsorption',
      'in-situ-atr-ir',
      'titania',
      'anatase',
      'rhenium',
      'perrhenate',
      'kinetics',
      'open-access',
    ],
    fullTextAccess: 'open_access_full_text',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'source_checked',
    researchRelevance:
      'Direct in situ ATR-IR molecular and kinetic investigation of anionic perrhenate (ReO4-) SEA on anatase TiO2 (ST-01) below its PZC, reporting Langmuir equilibrium constants with explicit ± uncertainties and ionic-strength/co-adsorption effects.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Open-access full text (CC BY-NC-ND 4.0; Europe PMC PMC12713788) directly inspected verbatim. Surface coverages are quantified as relative ATR-IR saturation absorbances rather than absolute µmol/m² metal uptakes; PZC = 6.3 for ST-01 TiO2 is author-cited rather than newly measured.',
    isCuratedSeed: true,
  },
  {
    id: 'LIT-LIP-2026',
    citationKey: 'Lipp2026',
    title:
      'The Extensive Ambient Oxidation of Supported, Ultrasmall Noble Metal Nanoparticles Characterized with Benchtop X-ray Diffraction',
    authors: [
      'J. Lipp',
      'I. Paykar',
      'R. Banerjee',
      'N. Patra',
      'M. D. F. Patwary',
      'A. Dong',
      'S. R. Bare',
      'J. R. Regalbuto',
    ],
    year: 2026,
    journal: 'ACS Omega',
    volume: '11',
    issue: '34',
    pages: '51433–51446',
    doi: '10.1021/acsomega.6c04892',
    authoritativeUrl: 'https://doi.org/10.1021/acsomega.6c04892',
    publicationType: 'primary_experimental',
    topicTags: [
      'strong-electrostatic-adsorption',
      'amorphous-silica',
      'aerosil-300',
      'pzc',
      'bet',
      'noble-metals',
      'particle-size',
      'stem-xrd',
      'open-access',
    ],
    fullTextAccess: 'open_access_full_text',
    bibliographicStatus: 'doi_metadata_verified',
    verificationStatus: 'source_checked',
    researchRelevance:
      'Directly verifiable Regalbuto-group open-access SEA study characterizing six noble metals (Pt, Pd, Ir, Rh, Ru, Au) on Evonik Aerosil 300 silica, documenting lot-to-lot BET and PZC variation (330 vs. 304 m²/g; PZC 3.9 vs. 3.4) and ultrasmall 1.3–1.9 nm STEM nanoparticle sizes.',
    sourceAccessDate: ACCESS_DATE,
    accessLimitations:
      'Open-access full text (CC BY-NC-ND 4.0; Europe PMC PMC13625535) directly inspected verbatim. Table 4 reports volume-weighted STEM nanoparticle sizes (D_V) and wt% metal loadings without ± standard error bars in the main table (`reportedUncertainty: null`).',
    isCuratedSeed: true,
  },
];

/**
 * Study-specific Literature Material Records.
 * Materials from different publications AND different lots within the same publication
 * remain strictly distinguishable (never collapsed into universal oxide constants).
 */
const CURATED_MATERIALS: LiteratureMaterialRecord[] = [
  {
    id: 'LMAT-SCH2004-SIO2',
    publicationId: 'LIT-SCH-2004',
    reportedMaterialIdentity:
      'Amorphous silicas (fumed Aerosil/Cab-O-Sil & precipitated Davisil series)',
    materialCategory: 'support',
    chemicalComposition: 'SiO2',
    reportedBetSurfaceArea: null,
    reportedBetUnit: 'm²/g',
    reportedPzc: null,
    reportedPzcMethod: 'pH-shift / surface charging (verify exact table in PDF)',
    otherCharacterization:
      'Multiple amorphous silica grades compared across surface areas; exact per-grade BET & PZC values require subscription PDF Table verification.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract & secondary summary (verify Table 1 in PDF)',
      pageOrRange: 'pp. 190–202',
    },
    measurementContext:
      'Aqueous [Pt(NH3)4]2+ uptake surveys across final pH on multiple amorphous silica grades',
    extractionMethod: 'abstract_or_secondary_summary',
    verificationStatus: 'source_unavailable',
    notes:
      'Per-grade BET surface areas and exact PZC values left `null` because subscription PDF tables were not directly opened.',
    isCuratedSeed: true,
  },
  {
    id: 'LMAT-MIL2004-PT-SIO2',
    publicationId: 'LIT-MIL-2004',
    reportedMaterialIdentity:
      'Pt/SiO2 catalysts prepared via [Pt(NH3)4]2+ SEA (Miller et al. 2004)',
    materialCategory: 'catalyst',
    chemicalComposition: 'Pt/SiO2',
    reportedBetSurfaceArea: null,
    reportedBetUnit: 'm²/g',
    reportedPzc: null,
    reportedPzcMethod: 'See companion Part 1 study (Schreier & Regalbuto 2004)',
    otherCharacterization:
      'Characterized by EXAFS, XANES, and H2/CO chemisorption across drying, calcination, and reduction regimes.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract (verify EXAFS/chemisorption tables in PDF)',
      pageOrRange: 'pp. 203–212',
    },
    measurementContext:
      'Reduced Pt/SiO2 catalysts evaluated for dispersion vs. thermal pretreatment',
    extractionMethod: 'abstract_or_secondary_summary',
    verificationStatus: 'needs_review',
    notes:
      'Per-sample Pt loadings and EXAFS particle diameters left `null` pending subscription PDF verification.',
    isCuratedSeed: true,
  },
  {
    id: 'LMAT-REG1999-AL2O3',
    publicationId: 'LIT-REG-1999',
    reportedMaterialIdentity: 'Alumina supports (multiple commercial phases/grades)',
    materialCategory: 'support',
    chemicalComposition: 'Al2O3',
    reportedBetSurfaceArea: null,
    reportedBetUnit: 'm²/g',
    reportedPzc: null,
    reportedPzcMethod: 'Equilibrium pH-shift / RPA characterization',
    otherCharacterization:
      'Multiple alumina origins, phases, and surface areas compared under hexachloroplatinic acid adsorption.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract & secondary summary (verify Table 1 in PDF)',
      pageOrRange: 'pp. 335–348',
    },
    measurementContext:
      'Room-temperature aqueous hexachloroplatinic acid (CPA) adsorption onto alumina',
    extractionMethod: 'abstract_or_secondary_summary',
    verificationStatus: 'source_unavailable',
    notes:
      'Exact per-alumina BET and PZC values preserved as `null` pending full-text PDF inspection.',
    isCuratedSeed: true,
  },
  {
    id: 'LMAT-DSO2007-SIO2-C',
    publicationId: 'LIT-DSO-2007',
    reportedMaterialIdentity:
      'Silica and oxidized carbon supports for Co(III) hexaammine SEA (D’Souza et al. 2007)',
    materialCategory: 'support',
    chemicalComposition: 'SiO2 / C',
    reportedBetSurfaceArea: null,
    reportedBetUnit: 'm²/g',
    reportedPzc: null,
    reportedPzcMethod: 'Equilibrium pH-shift (verify exact table in PDF)',
    otherCharacterization:
      'Comparative oxide vs. carbon supports evaluated for cationic Co(NH3)6^3+ SEA and XAS reducibility.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract (verify support characterization table in PDF)',
      pageOrRange: 'pp. 165–174',
    },
    measurementContext:
      'Aqueous Co(III) hexaammine SEA on silica and carbon supports',
    extractionMethod: 'qualitative_author_statement',
    verificationStatus: 'source_unavailable',
    notes:
      'Exact BET areas, PZCs, and Co uptakes remain `null` until institutional PDF tables are inspected.',
    isCuratedSeed: true,
  },
  {
    id: 'LMAT-JIA2008A-SIO2',
    publicationId: 'LIT-JIA-2008A',
    reportedMaterialIdentity: 'Amorphous silica support (Jiao & Regalbuto 2008a)',
    materialCategory: 'support',
    chemicalComposition: 'SiO2',
    reportedBetSurfaceArea: null,
    reportedBetUnit: 'm²/g',
    reportedPzc: 4.0,
    reportedPzcMethod: 'pH-shift experiment (approximate ~4 in secondary summary)',
    otherCharacterization:
      'Tested with cationic ammine complexes of Pt, Pd, Ru, Co, Ni, and Cu.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract / summary citation (verify Experimental table in PDF)',
      pageOrRange: 'pp. 329–341',
    },
    measurementContext:
      'Aqueous pH-shift PZC characterization prior to cationic metal complex SEA',
    extractionMethod: 'abstract_or_secondary_summary',
    verificationStatus: 'needs_review',
    notes:
      'Approximate PZC (~4.0) retrieved from secondary summary and conflicts with 3.4–3.9 pH directly measured on Evonik Aerosil 300 lots in Lipp et al. (2026); BET surface area left `null` pending full-text PDF verification.',
    isCuratedSeed: true,
  },
  {
    id: 'LMAT-JIA2008B-SBA15',
    publicationId: 'LIT-JIA-2008B',
    reportedMaterialIdentity: 'Mesoporous silica SBA-15 (Jiao & Regalbuto 2008b)',
    materialCategory: 'support',
    chemicalComposition: 'SiO2 (mesoporous SBA-15)',
    reportedBetSurfaceArea: null,
    reportedBetUnit: 'm²/g',
    reportedPzc: 4.0,
    reportedPzcMethod: 'pH-shift experiment (approximate ~4 in secondary summary)',
    otherCharacterization:
      'Ordered mesoporous silica evaluated for noble (Pt, Pd) and base (Co) metal SEA.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract / summary citation (verify Experimental section in PDF)',
      pageOrRange: 'pp. 342–350',
    },
    measurementContext:
      'Aqueous pH-shift PZC characterization of mesoporous SBA-15 silica',
    extractionMethod: 'abstract_or_secondary_summary',
    verificationStatus: 'needs_review',
    notes:
      'Approximate PZC (~4.0) requires confirmation against subscription PDF; BET surface area and pore diameter preserved as `null`.',
    isCuratedSeed: true,
  },
  {
    id: 'LMAT-LAM2009-CX-PRISTINE',
    publicationId: 'LIT-LAM-2009',
    reportedMaterialIdentity: 'Pristine carbon xerogel (CX, untreated)',
    materialCategory: 'support',
    chemicalComposition: 'C (carbon xerogel)',
    reportedBetSurfaceArea: null,
    reportedBetUnit: 'm²/g',
    reportedPzc: 9.4,
    reportedPzcMethod: 'PZC determination (verify exact method in PDF)',
    otherCharacterization:
      'Tailored porous carbon xerogel characterized by N2 physisorption at 77 K; basic surface suitable for anionic H2PtCl6 SEA at low pH.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract & secondary summary (verify Table 1 in PDF)',
      pageOrRange: 'pp. 23–33',
    },
    measurementContext:
      'Untreated carbon xerogel support prior to anionic H2PtCl6 SEA',
    extractionMethod: 'abstract_or_secondary_summary',
    verificationStatus: 'needs_review',
    notes:
      'PZC = 9.4 reported in abstract/secondary summary; BET surface area and pore volume left `null` pending subscription PDF table verification.',
    isCuratedSeed: true,
  },
  {
    id: 'LMAT-LAM2009-CX-OX',
    publicationId: 'LIT-LAM-2009',
    reportedMaterialIdentity: 'Oxidized carbon xerogel (acidic surface groups)',
    materialCategory: 'support',
    chemicalComposition: 'C–O (oxidized carbon xerogel)',
    reportedBetSurfaceArea: null,
    reportedBetUnit: 'm²/g',
    reportedPzc: 2.4,
    reportedPzcMethod: 'PZC determination (verify exact method in PDF)',
    otherCharacterization:
      'Chemically oxidized carbon xerogel with acidic oxygen functional groups enabling cationic [Pt(NH3)4]Cl2 SEA at high pH.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract & secondary summary (verify Table 1 in PDF)',
      pageOrRange: 'pp. 23–33',
    },
    measurementContext:
      'Chemically oxidized carbon xerogel prior to cationic [Pt(NH3)4]Cl2 SEA',
    extractionMethod: 'abstract_or_secondary_summary',
    verificationStatus: 'needs_review',
    notes:
      'PZC = 2.4 reported in abstract/secondary summary; exact oxidation treatment and BET area left unextracted pending PDF review.',
    isCuratedSeed: true,
  },
  {
    id: 'LMAT-PAR1995-OXIDES',
    publicationId: 'LIT-PAR-1995',
    reportedMaterialIdentity:
      'Reference catalyst support oxides (Al2O3, TiO2, SiO2 series)',
    materialCategory: 'reference_oxide',
    chemicalComposition: 'Al2O3 / TiO2 / SiO2',
    reportedBetSurfaceArea: null,
    reportedBetUnit: 'm²/g',
    reportedPzc: null,
    reportedPzcMethod: 'Equilibrium high-solid pH-shift titration',
    otherCharacterization:
      'Demonstrates buffering behavior across high surface loading to incipient wetness; exact oxide-by-oxide values require PDF table access.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract (verify oxide characterization table in PDF)',
      pageOrRange: 'pp. 239–252',
    },
    measurementContext:
      'High-solid aqueous oxide slurries and incipient wetness buffering measurements',
    extractionMethod: 'qualitative_author_statement',
    verificationStatus: 'source_unavailable',
    notes:
      'Individual oxide PZC values are NOT merged into a single universal oxide number; exact table rows require full-text PDF extraction.',
    isCuratedSeed: true,
  },
  {
    id: 'LMAT-NOH1989-OXIDES',
    publicationId: 'LIT-NOH-1989',
    reportedMaterialIdentity:
      'Simple oxides evaluated by mass titration (Al2O3, SiO2, TiO2)',
    materialCategory: 'reference_oxide',
    chemicalComposition: 'Al2O3 / SiO2 / TiO2',
    reportedBetSurfaceArea: null,
    reportedBetUnit: 'm²/g',
    reportedPzc: null,
    reportedPzcMethod: 'Mass titration (asymptotic pH_inf)',
    otherCharacterization:
      'Asymptotic suspension pH vs. solid weight fraction used to estimate PZC = 0.5*(pK1 + pK2).',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract (verify Table of pH_inf values in PDF)',
      pageOrRange: 'pp. 157–164',
    },
    measurementContext:
      'Pure-water oxide mass titration at increasing solid/liquid mass ratios',
    extractionMethod: 'qualitative_author_statement',
    verificationStatus: 'source_unavailable',
    notes:
      'Exact mass-titration PZC table entries remain `null` until extracted from the full-text PDF.',
    isCuratedSeed: true,
  },

  // Phase 9.3 Directly Source-Checked Open-Access Materials
  {
    id: 'LMAT-VAN2025-SIO2-Q10',
    publicationId: 'LIT-VAN-2025',
    reportedMaterialIdentity:
      'Amorphous SiO2 (Fuji Silysia CARiACT Q-10; van de Poll et al. 2025)',
    materialCategory: 'support',
    chemicalComposition: 'SiO2',
    reportedBetSurfaceArea: 277,
    reportedBetUnit: 'm²/g',
    reportedPzc: null,
    reportedPzcMethod:
      'Not experimentally re-measured in study (authors cite literature silica PZC vs. NiO PZC 8–10)',
    otherCharacterization:
      'Commercial Fuji Silysia CARiACT Q-10 amorphous silica used for NiO/SiO2 IWI followed by PZC-selective Pd SEA.',
    sourceLocation: {
      locationType: 'section',
      locator: 'Materials and methods — Catalyst synthesis (PMC11694623)',
      pageOrRange: 'pp. 765–773',
    },
    measurementContext:
      'As-received commercial silica support prior to NiO IWI and selective Pd SEA',
    extractionMethod: 'direct_reported_value',
    verificationStatus: 'source_checked',
    notes:
      'BET = 277 m²/g directly verified verbatim from Europe PMC open-access full text; PZC intentionally left `null` because authors cited literature values rather than measuring Q-10 PZC directly.',
    isCuratedSeed: true,
  },
  {
    id: 'LMAT-MAT2025-TIO2-ST01',
    publicationId: 'LIT-MAT-2025',
    reportedMaterialIdentity:
      'Anatase TiO2 powder (Ishihara Sangyo ST-01; Matsuo & Urakawa 2025)',
    materialCategory: 'support',
    chemicalComposition: 'TiO2 (anatase)',
    reportedBetSurfaceArea: 300,
    reportedBetUnit: 'm²/g',
    reportedPzc: 6.3,
    reportedPzcMethod: 'Literature-cited PZC for Ishihara Sangyo ST-01 anatase TiO2',
    otherCharacterization:
      'Commercial Ishihara Sangyo ST-01 anatase TiO2 with reported primary particle size 7 nm and specific surface area 300 m²/g.',
    sourceLocation: {
      locationType: 'section',
      locator: 'Experimental Section & Results and Discussion (PMC12713788)',
      pageOrRange: 'pp. 33586–33593',
    },
    measurementContext:
      'Thin-film TiO2 coating on ATR-IR internal reflection element contacted with aqueous NH4ReO4 / HNO3 solutions at pH 3.0–5.0',
    extractionMethod: 'direct_reported_value',
    verificationStatus: 'source_checked',
    notes:
      'BET = 300 m²/g and literature-cited PZC = 6.3 directly verified verbatim from Europe PMC open-access full text.',
    isCuratedSeed: true,
  },
  {
    id: 'LMAT-LIP2026-A300-LOT1',
    publicationId: 'LIT-LIP-2026',
    reportedMaterialIdentity:
      'Evonik Aerosil 300 amorphous SiO2 — Lot 1 (Pt/Pd/Ir/Rh/Ru SEA; Lipp et al. 2026)',
    materialCategory: 'support',
    chemicalComposition: 'SiO2',
    reportedBetSurfaceArea: 330,
    reportedBetUnit: 'm²/g',
    reportedPzc: 3.9,
    reportedPzcMethod:
      'High-surface-loading thick-slurry initial vs. final equilibrium pH shift',
    otherCharacterization:
      'BET surface area measured by N2 adsorption–desorption isotherms on Micromeritics ASAP 2020. Distinct lot from Lot 2 (BET 304 m²/g, PZC 3.4) in the same study.',
    sourceLocation: {
      locationType: 'section',
      locator:
        'Experimental Section — Synthesis of Pt, Pd, Ir, Rh, and Ru Nanoparticles on Silica Support (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    measurementContext:
      'Batch cationic SEA support characterization on Evonik Aerosil 300 Lot 1',
    extractionMethod: 'direct_reported_value',
    verificationStatus: 'source_checked',
    notes:
      'Directly verified verbatim from Europe PMC open-access full text. Demonstrates measurable lot-to-lot BET and PZC variation compared to Aerosil 300 Lot 2.',
    isCuratedSeed: true,
  },
  {
    id: 'LMAT-LIP2026-A300-LOT2',
    publicationId: 'LIT-LIP-2026',
    reportedMaterialIdentity:
      'Evonik Aerosil 300 amorphous SiO2 — Lot 2 (Au SEA; Lipp et al. 2026)',
    materialCategory: 'support',
    chemicalComposition: 'SiO2',
    reportedBetSurfaceArea: 304,
    reportedBetUnit: 'm²/g',
    reportedPzc: 3.4,
    reportedPzcMethod:
      'High-surface-loading thick-slurry initial vs. final equilibrium pH shift',
    otherCharacterization:
      'Water-accessible pore volume = 2.5 mL/g. Commercial Evonik Aerosil 300 lot showing lower BET (304 vs. 330 m²/g) and lower PZC (3.4 vs. 3.9) than Lot 1 in the same paper.',
    sourceLocation: {
      locationType: 'section',
      locator:
        'Experimental Section — Synthesis of Au Nanoparticles on Silica Support (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    measurementContext:
      'Batch cationic Au(en)2^3+ SEA support characterization on Evonik Aerosil 300 Lot 2 (surface loading 1000 m²/L)',
    extractionMethod: 'direct_reported_value',
    verificationStatus: 'source_checked',
    notes:
      'Directly verified verbatim from Europe PMC open-access full text. Proves commercial silica supports of identical trade name require lot-specific PZC and BET measurement.',
    isCuratedSeed: true,
  },
];

/**
 * Value-level source-traced Literature Scientific Observations.
 * Strictly preserves `null` for unextracted numbers, distinguishes `source_checked`
 * open-access full-text extractions from `needs_review` abstract/secondary summaries,
 * and preserves author-reported uncertainties without fabricating missing error bars.
 */
const CURATED_OBSERVATIONS: LiteratureObservation[] = [
  // --- Existing 15 Publications (Abstract/Secondary Verified or Explicit Gap Markers) ---
  {
    id: 'LOBS-SCH2004-MAX-PT',
    publicationId: 'LIT-SCH-2004',
    materialRecordId: 'LMAT-SCH2004-SIO2',
    materialLabel: 'Amorphous SiO2 (Schreier & Regalbuto 2004)',
    metalIdentity: 'Pt',
    scientificQuantity: 'max_metal_uptake',
    quantityLabel: 'Maximum Pt Uptake (Surface-Area Normalized)',
    reportedValue: 0.91,
    reportedValueRange: null,
    originalUnit: 'µmol/m²',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod:
      'Batch aqueous SEA uptake survey using [Pt(NH3)4]2+ on amorphous silicas',
    measurementContext:
      'Observed near final equilibrium pH ≈ 11.9; surface-area-normalized monolayer saturation limit for hydrated [Pt(NH3)4]2+ on amorphous silica.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract / cross-cited summary (verify Figure/Text in PDF)',
      pageOrRange: 'pp. 190–202',
    },
    extractionMethod: 'abstract_or_secondary_summary',
    isApproximate: true,
    verificationStatus: 'needs_review',
    researcherNotes:
      'Retrieved from scholarly summary of Schreier & Regalbuto (2004); verify exact decimal value, surface loading, and pH_f in the published PDF before citing quantitatively.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-SCH2004-PHF-PEAK',
    publicationId: 'LIT-SCH-2004',
    materialRecordId: 'LMAT-SCH2004-SIO2',
    materialLabel: 'Amorphous SiO2 (Schreier & Regalbuto 2004)',
    metalIdentity: 'Pt',
    scientificQuantity: 'final_ph',
    quantityLabel: 'Final Equilibrium pH at Reported Maximum Pt Uptake',
    reportedValue: 11.9,
    reportedValueRange: null,
    originalUnit: 'pH',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'Equilibrium pH measurement during [Pt(NH3)4]2+ uptake survey',
    measurementContext:
      'Reported final equilibrium pH corresponding to the volcanic uptake peak for [Pt(NH3)4]2+ on amorphous silica (study-specific observation, NOT a universal prescription).',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract / secondary summary (verify uptake curve figure in PDF)',
      pageOrRange: 'pp. 190–202',
    },
    extractionMethod: 'abstract_or_secondary_summary',
    isApproximate: true,
    verificationStatus: 'needs_review',
    researcherNotes:
      'Study-specific historical observation from Schreier & Regalbuto (2004); verify directly against the original figure/text.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-MIL2004-DISP-DRY',
    publicationId: 'LIT-MIL-2004',
    materialRecordId: 'LMAT-MIL2004-PT-SIO2',
    materialLabel: 'Pt/SiO2 via SEA, dried & reduced without calcination (Miller et al. 2004)',
    metalIdentity: 'Pt',
    scientificQuantity: 'other',
    quantityLabel: 'Fractional Pt Dispersion (H/Pt)',
    reportedValue: 1.0,
    reportedValueRange: null,
    originalUnit: 'fraction',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'EXAFS, XANES, and chemisorption characterization',
    measurementContext:
      'Abstract-reported dispersion (~1.0) for SEA-prepared Pt/SiO2 after low-temperature drying and direct reduction (non-operational characterization summary).',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract (verify EXAFS/chemisorption table in PDF)',
      pageOrRange: 'pp. 203–212',
    },
    extractionMethod: 'abstract_or_secondary_summary',
    isApproximate: true,
    verificationStatus: 'needs_review',
    researcherNotes:
      'Non-operational characterization observation from abstract; verify exact chemisorption H/Pt ratio and Pt loading in subscription PDF.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-MIL2004-DISP-CALC',
    publicationId: 'LIT-MIL-2004',
    materialRecordId: 'LMAT-MIL2004-PT-SIO2',
    materialLabel: 'Pt/SiO2 via SEA, calcined prior to reduction (Miller et al. 2004)',
    metalIdentity: 'Pt',
    scientificQuantity: 'other',
    quantityLabel: 'Fractional Pt Dispersion After Air Calcination (H/Pt)',
    reportedValue: null,
    reportedValueRange: '0.07–0.40',
    originalUnit: 'fraction',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'EXAFS, XANES, and chemisorption characterization',
    measurementContext:
      'Abstract-reported dispersion drop (~0.4 after moderate calcination; ~0.07 after high-temperature >525 °C calcination) illustrating sintering sensitivity.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract (verify calcination-series table in PDF)',
      pageOrRange: 'pp. 203–212',
    },
    extractionMethod: 'abstract_or_secondary_summary',
    isApproximate: true,
    verificationStatus: 'needs_review',
    researcherNotes:
      'Preserved as reported range (`reportedValue: null`) pending direct verification of exact per-temperature EXAFS/chemisorption rows in subscription PDF.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-REG1999-MAX-PT',
    publicationId: 'LIT-REG-1999',
    materialRecordId: 'LMAT-REG1999-AL2O3',
    materialLabel: 'Alumina supports (Regalbuto et al. 1999)',
    metalIdentity: 'Pt',
    scientificQuantity: 'max_metal_uptake',
    quantityLabel: 'Maximum Pt Uptake (Surface-Area Normalized)',
    reportedValue: 1.7,
    reportedValueRange: null,
    originalUnit: 'µmol/m²',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod:
      'Room-temperature aqueous hexachloroplatinic acid (CPA) adsorption onto aluminas',
    measurementContext:
      'Commonly cited monolayer electrostatic adsorption capacity of anionic chloroplatinate onto protonated alumina surfaces across phases/BET areas.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Secondary summary / citation (verify Figure/Table in PDF)',
      pageOrRange: 'pp. 335–348',
    },
    extractionMethod: 'abstract_or_secondary_summary',
    isApproximate: true,
    verificationStatus: 'needs_review',
    researcherNotes:
      'Frequently cited value (~1.7 µmol/m²) associated with Regalbuto et al. (1999); verify exact table/figure value and conditions in the subscription PDF.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-JIA2008A-PZC',
    publicationId: 'LIT-JIA-2008A',
    materialRecordId: 'LMAT-JIA2008A-SIO2',
    materialLabel: 'Amorphous SiO2 (Jiao & Regalbuto 2008a)',
    metalIdentity: 'Support-only',
    scientificQuantity: 'pzc',
    quantityLabel: 'Point of Zero Charge (PZC)',
    reportedValue: 4.0,
    reportedValueRange: null,
    originalUnit: 'pH',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'Equilibrium pH-shift experiment',
    measurementContext:
      'Amorphous silica support surface-charge characterization prior to noble and base metal SEA.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Secondary summary (verify Experimental/Results in PDF)',
      pageOrRange: 'pp. 329–341',
    },
    extractionMethod: 'abstract_or_secondary_summary',
    isApproximate: true,
    verificationStatus: 'needs_review',
    researcherNotes:
      'CONFLICT NOTICE: Secondary summary cites PZC ≈ 4.0, whereas direct full-text measurements on Evonik Aerosil 300 in Lipp et al. (2026) give 3.4 and 3.9 and older silica literature cites ~2–3. Verify exact silica grade and PZC in subscription PDF.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-JIA2008B-PZC',
    publicationId: 'LIT-JIA-2008B',
    materialRecordId: 'LMAT-JIA2008B-SBA15',
    materialLabel: 'Mesoporous SiO2 SBA-15 (Jiao & Regalbuto 2008b)',
    metalIdentity: 'Support-only',
    scientificQuantity: 'pzc',
    quantityLabel: 'Point of Zero Charge (PZC)',
    reportedValue: 4.0,
    reportedValueRange: null,
    originalUnit: 'pH',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'Equilibrium pH-shift experiment',
    measurementContext:
      'Ordered mesoporous SBA-15 silica support PZC characterization.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Secondary summary (verify Experimental/Results in PDF)',
      pageOrRange: 'pp. 342–350',
    },
    extractionMethod: 'abstract_or_secondary_summary',
    isApproximate: true,
    verificationStatus: 'needs_review',
    researcherNotes:
      'Approximate reported PZC (~4.0) from secondary summary; verify exact SBA-15 PZC and synthesis/calcination history in subscription PDF.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-JIA2008B-PT-PD-SIZE',
    publicationId: 'LIT-JIA-2008B',
    materialRecordId: 'LMAT-JIA2008B-SBA15',
    materialLabel: 'Pt and Pd / SBA-15 catalysts (~10 wt% loading; Jiao & Regalbuto 2008b)',
    metalIdentity: 'Pt / Pd',
    scientificQuantity: 'particle_size',
    quantityLabel: 'Reduced Pt & Pd Nanoparticle Size Range on SBA-15',
    reportedValue: null,
    reportedValueRange: '1.3–2.0',
    originalUnit: 'nm',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'TEM / XRD nanoparticle size characterization (verify exact metric in PDF)',
    measurementContext:
      'Abstract-reported nanoparticle size range for SEA-prepared Pt and Pd catalysts (~10 wt% loading) on mesoporous SBA-15 silica.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract (verify per-metal TEM/XRD table in PDF)',
      pageOrRange: 'pp. 342–350',
    },
    extractionMethod: 'abstract_or_secondary_summary',
    isApproximate: false,
    verificationStatus: 'needs_review',
    researcherNotes:
      'Preserved as reported range `1.3–2.0 nm` (`reportedValue: null` to avoid inventing a synthetic midpoint); separate Pt vs. Pd table rows require subscription PDF verification.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-JIA2008B-CO-SIZE',
    publicationId: 'LIT-JIA-2008B',
    materialRecordId: 'LMAT-JIA2008B-SBA15',
    materialLabel: 'Co / SBA-15 catalysts (Jiao & Regalbuto 2008b)',
    metalIdentity: 'Co',
    scientificQuantity: 'particle_size',
    quantityLabel: 'Reduced Co Nanoparticle Size Range on SBA-15',
    reportedValue: null,
    reportedValueRange: '7.3–9.2',
    originalUnit: 'nm',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'TEM / XRD nanoparticle size characterization (verify exact metric in PDF)',
    measurementContext:
      'Abstract-reported larger Co nanoparticle sizes on SBA-15 attributed to sintering at the higher reduction temperature required for cobalt compared to Pt/Pd.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract (verify Co characterization table in PDF)',
      pageOrRange: 'pp. 342–350',
    },
    extractionMethod: 'abstract_or_secondary_summary',
    isApproximate: false,
    verificationStatus: 'needs_review',
    researcherNotes:
      'Preserved as reported range `7.3–9.2 nm` (`reportedValue: null`); verify individual Co loading and reduction temperature entries in subscription PDF.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-LAM2009-PZC-PRISTINE',
    publicationId: 'LIT-LAM-2009',
    materialRecordId: 'LMAT-LAM2009-CX-PRISTINE',
    materialLabel: 'Pristine carbon xerogel (Lambert et al. 2009)',
    metalIdentity: 'Support-only',
    scientificQuantity: 'pzc',
    quantityLabel: 'Point of Zero Charge (PZC)',
    reportedValue: 9.4,
    reportedValueRange: null,
    originalUnit: 'pH',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'Support PZC characterization (verify method in PDF)',
    measurementContext:
      'Untreated basic carbon xerogel support used for anionic H2PtCl6 adsorption at low pH.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract / summary (verify Table 1 in PDF)',
      pageOrRange: 'pp. 23–33',
    },
    extractionMethod: 'abstract_or_secondary_summary',
    isApproximate: false,
    verificationStatus: 'needs_review',
    researcherNotes:
      'PZC = 9.4 retrieved from summary of Lambert et al. (2009); check Table 1 in full text for uncertainty and exact method.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-LAM2009-PZC-OX',
    publicationId: 'LIT-LAM-2009',
    materialRecordId: 'LMAT-LAM2009-CX-OX',
    materialLabel: 'Oxidized carbon xerogel (Lambert et al. 2009)',
    metalIdentity: 'Support-only',
    scientificQuantity: 'pzc',
    quantityLabel: 'Point of Zero Charge (PZC)',
    reportedValue: 2.4,
    reportedValueRange: null,
    originalUnit: 'pH',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'Support PZC characterization (verify method in PDF)',
    measurementContext:
      'Chemically oxidized carbon xerogel with acidic surface oxygen functional groups used for cationic [Pt(NH3)4]Cl2 SEA.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract / summary (verify Table 1 in PDF)',
      pageOrRange: 'pp. 23–33',
    },
    extractionMethod: 'abstract_or_secondary_summary',
    isApproximate: false,
    verificationStatus: 'needs_review',
    researcherNotes:
      'PZC = 2.4 retrieved from summary of Lambert et al. (2009); contrasts sharply with pristine carbon xerogel (PZC 9.4), demonstrating why carbon PZC is never a universal constant.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-LAM2009-PT-SIZE',
    publicationId: 'LIT-LAM-2009',
    materialRecordId: 'LMAT-LAM2009-CX-PRISTINE',
    materialLabel: 'Pt / carbon xerogel catalysts (Lambert et al. 2009)',
    metalIdentity: 'Pt',
    scientificQuantity: 'particle_size',
    quantityLabel: 'Reduced Pt Nanoparticle Size',
    reportedValue: null,
    reportedValueRange: '1.1–1.3',
    originalUnit: 'nm',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'TEM and CO chemisorption',
    measurementContext:
      'Reduced Pt catalysts prepared via SEA on pristine and oxidized carbon xerogels; range preserved without inventing a midpoint.',
    sourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract / summary (verify TEM/CO table in PDF)',
      pageOrRange: 'pp. 23–33',
    },
    extractionMethod: 'abstract_or_secondary_summary',
    isApproximate: false,
    verificationStatus: 'needs_review',
    researcherNotes:
      'Preserved as reported range `1.1–1.3 nm` (`reportedValue: null` to avoid inventing a synthetic single average).',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-PAR1995-PZC-TABLE',
    publicationId: 'LIT-PAR-1995',
    materialRecordId: 'LMAT-PAR1995-OXIDES',
    materialLabel: 'Al2O3, TiO2, SiO2 supports (Park & Regalbuto 1995)',
    metalIdentity: 'Support-only',
    scientificQuantity: 'pzc',
    quantityLabel: 'Oxide PZC Table Values (Pending Full-Text Extraction)',
    reportedValue: null,
    reportedValueRange: null,
    originalUnit: 'pH',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'High-solid equilibrium pH-shift titration',
    measurementContext:
      'Exact per-oxide numerical PZC values were not accessible without subscription PDF; missing values intentionally preserved as `null`.',
    sourceLocation: {
      locationType: 'table',
      locator: 'Oxide PZC characterization table (PDF inaccessible)',
      pageOrRange: 'pp. 239–252',
    },
    extractionMethod: 'qualitative_author_statement',
    isApproximate: false,
    verificationStatus: 'source_unavailable',
    researcherNotes:
      'Placeholder-free gap marker: enter exact table values and set status to Source checked once you open the institutional PDF.',
    isCuratedSeed: true,
  },

  // ==========================================================================
  // Phase 9.3 Directly Source-Checked Observations (Open-Access Europe PMC XML)
  // ==========================================================================

  // --- LIT-LIP-2026 (Lipp et al. & Regalbuto 2026, ACS Omega, PMC13625535) ---
  {
    id: 'LOBS-LIP2026-BET-LOT1',
    publicationId: 'LIT-LIP-2026',
    materialRecordId: 'LMAT-LIP2026-A300-LOT1',
    materialLabel: 'Evonik Aerosil 300 SiO2 — Lot 1 (Lipp et al. 2026)',
    metalIdentity: 'Support-only',
    scientificQuantity: 'bet_surface_area',
    quantityLabel: 'BET Surface Area',
    reportedValue: 330,
    reportedValueRange: null,
    originalUnit: 'm²/g',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod:
      'N2 adsorption–desorption isotherms (Micromeritics ASAP 2020)',
    measurementContext:
      'Commercial Evonik Aerosil 300 silica lot used for Pt, Pd, Ir, Rh, and Ru SEA synthesis.',
    sourceLocation: {
      locationType: 'section',
      locator:
        'Experimental Section — Synthesis of Pt, Pd, Ir, Rh, and Ru Nanoparticles on Silica Support (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Europe PMC XML. Compare with Lot 2 of the same Evonik Aerosil 300 grade (304 m²/g) in the same paper.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-LIP2026-PZC-LOT1',
    publicationId: 'LIT-LIP-2026',
    materialRecordId: 'LMAT-LIP2026-A300-LOT1',
    materialLabel: 'Evonik Aerosil 300 SiO2 — Lot 1 (Lipp et al. 2026)',
    metalIdentity: 'Support-only',
    scientificQuantity: 'pzc',
    quantityLabel: 'Point of Zero Charge (PZC)',
    reportedValue: 3.9,
    reportedValueRange: null,
    originalUnit: 'pH',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod:
      'Initial vs. final equilibrium pH shift of high-surface-loading thick slurries',
    measurementContext:
      'Evonik Aerosil 300 silica Lot 1 used to guide cationic noble-metal precursor selection for SEA.',
    sourceLocation: {
      locationType: 'section',
      locator:
        'Experimental Section — Synthesis of Pt, Pd, Ir, Rh, and Ru Nanoparticles on Silica Support (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Europe PMC XML. Differs by 0.5 pH units from Evonik Aerosil 300 Lot 2 (PZC = 3.4) reported in the same publication.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-LIP2026-BET-LOT2',
    publicationId: 'LIT-LIP-2026',
    materialRecordId: 'LMAT-LIP2026-A300-LOT2',
    materialLabel: 'Evonik Aerosil 300 SiO2 — Lot 2 (Lipp et al. 2026)',
    metalIdentity: 'Support-only',
    scientificQuantity: 'bet_surface_area',
    quantityLabel: 'BET Surface Area',
    reportedValue: 304,
    reportedValueRange: null,
    originalUnit: 'm²/g',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'N2 physisorption BET surface area characterization',
    measurementContext:
      'Evonik Aerosil 300 silica Lot 2 (water-accessible pore volume 2.5 mL/g) used for cationic Au(en)2^3+ SEA.',
    sourceLocation: {
      locationType: 'section',
      locator:
        'Experimental Section — Synthesis of Au Nanoparticles on Silica Support (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Europe PMC XML (304 m²/g vs. 330 m²/g for Lot 1).',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-LIP2026-PZC-LOT2',
    publicationId: 'LIT-LIP-2026',
    materialRecordId: 'LMAT-LIP2026-A300-LOT2',
    materialLabel: 'Evonik Aerosil 300 SiO2 — Lot 2 (Lipp et al. 2026)',
    metalIdentity: 'Support-only',
    scientificQuantity: 'pzc',
    quantityLabel: 'Point of Zero Charge (PZC)',
    reportedValue: 3.4,
    reportedValueRange: null,
    originalUnit: 'pH',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'Equilibrium pH-shift PZC determination',
    measurementContext:
      'Evonik Aerosil 300 silica Lot 2 characterized prior to cationic Au(en)2^3+ SEA.',
    sourceLocation: {
      locationType: 'section',
      locator:
        'Experimental Section — Synthesis of Au Nanoparticles on Silica Support (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Europe PMC XML. Demonstrates 0.5 pH unit lot-to-lot PZC variability within the same commercial silica grade.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-LIP2026-PT-LOAD',
    publicationId: 'LIT-LIP-2026',
    materialRecordId: 'LMAT-LIP2026-A300-LOT1',
    materialLabel: '4.8 wt% Pt / Aerosil 300 SiO2 (Lipp et al. 2026)',
    metalIdentity: 'Pt',
    scientificQuantity: 'metal_loading',
    quantityLabel: 'Pt Metal Loading',
    reportedValue: 4.8,
    reportedValueRange: null,
    originalUnit: 'wt%',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'SEA catalyst metal loading reported in Table 2 & Table 4',
    measurementContext:
      'Cationic SEA-prepared Pt/SiO2 on Evonik Aerosil 300 Lot 1 (BET 330 m²/g, PZC 3.9).',
    sourceLocation: {
      locationType: 'table',
      locator: 'Table 2 & Table 4 — STEM and XRD Results (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Table 4 in Europe PMC XML; no loading uncertainty reported in table.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-LIP2026-PT-SIZE',
    publicationId: 'LIT-LIP-2026',
    materialRecordId: 'LMAT-LIP2026-A300-LOT1',
    materialLabel: '4.8 wt% Pt / Aerosil 300 SiO2 (Lipp et al. 2026)',
    metalIdentity: 'Pt',
    scientificQuantity: 'particle_size',
    quantityLabel: 'Volume-Weighted Pt Nanoparticle Size (STEM D_V)',
    reportedValue: 1.3,
    reportedValueRange: null,
    originalUnit: 'nm',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'STEM volume-weighted mean diameter (D_V)',
    measurementContext:
      '4.8 wt% Pt/SiO2 prepared via SEA; ambient-air XRD fit shows 80 wt% PtO2 (0.7 nm) and 20 wt% metallic Pt core (0.8 nm).',
    sourceLocation: {
      locationType: 'table',
      locator: 'Table 4 — STEM and XRD Results (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Table 4 in Europe PMC XML.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-LIP2026-PD-LOAD',
    publicationId: 'LIT-LIP-2026',
    materialRecordId: 'LMAT-LIP2026-A300-LOT1',
    materialLabel: '4.2 wt% Pd / Aerosil 300 SiO2 (Lipp et al. 2026)',
    metalIdentity: 'Pd',
    scientificQuantity: 'metal_loading',
    quantityLabel: 'Pd Metal Loading',
    reportedValue: 4.2,
    reportedValueRange: null,
    originalUnit: 'wt%',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'SEA catalyst metal loading reported in Table 2 & Table 4',
    measurementContext:
      'Cationic SEA-prepared Pd/SiO2 on Evonik Aerosil 300 Lot 1 (BET 330 m²/g, PZC 3.9).',
    sourceLocation: {
      locationType: 'table',
      locator: 'Table 2 & Table 4 — STEM and XRD Results (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Table 4 in Europe PMC XML.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-LIP2026-PD-SIZE',
    publicationId: 'LIT-LIP-2026',
    materialRecordId: 'LMAT-LIP2026-A300-LOT1',
    materialLabel: '4.2 wt% Pd / Aerosil 300 SiO2 (Lipp et al. 2026)',
    metalIdentity: 'Pd',
    scientificQuantity: 'particle_size',
    quantityLabel: 'Volume-Weighted Pd Nanoparticle Size (STEM D_V)',
    reportedValue: 1.7,
    reportedValueRange: null,
    originalUnit: 'nm',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'STEM volume-weighted mean diameter (D_V)',
    measurementContext:
      '4.2 wt% Pd/SiO2 prepared via SEA; ambient-air XRD fit shows 60 wt% PdO2 (0.7 nm) and 40 wt% metallic Pd (0.9 nm).',
    sourceLocation: {
      locationType: 'table',
      locator: 'Table 4 — STEM and XRD Results (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Table 4 in Europe PMC XML.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-LIP2026-IR-SIZE',
    publicationId: 'LIT-LIP-2026',
    materialRecordId: 'LMAT-LIP2026-A300-LOT1',
    materialLabel: '4.1 wt% Ir / Aerosil 300 SiO2 (Lipp et al. 2026)',
    metalIdentity: 'Ir',
    scientificQuantity: 'particle_size',
    quantityLabel: 'Volume-Weighted Ir Nanoparticle Size (STEM D_V)',
    reportedValue: 1.8,
    reportedValueRange: null,
    originalUnit: 'nm',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'STEM volume-weighted mean diameter (D_V)',
    measurementContext:
      '4.1 wt% Ir/SiO2 prepared via SEA; ambient-air XRD fit shows 50 wt% IrO2 (0.7 nm) and 50 wt% metallic Ir (1.0 nm).',
    sourceLocation: {
      locationType: 'table',
      locator: 'Table 4 — STEM and XRD Results (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Table 4 in Europe PMC XML.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-LIP2026-RH-SIZE',
    publicationId: 'LIT-LIP-2026',
    materialRecordId: 'LMAT-LIP2026-A300-LOT1',
    materialLabel: '4.3 wt% Rh / Aerosil 300 SiO2 (Lipp et al. 2026)',
    metalIdentity: 'Rh',
    scientificQuantity: 'particle_size',
    quantityLabel: 'Volume-Weighted Rh Nanoparticle Size (STEM D_V)',
    reportedValue: 1.6,
    reportedValueRange: null,
    originalUnit: 'nm',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'STEM volume-weighted mean diameter (D_V)',
    measurementContext:
      '4.3 wt% Rh/SiO2 prepared via SEA; ambient-air XRD fit shows 70 wt% RhO2 (0.7 nm) and 30 wt% metallic Rh (0.7 nm).',
    sourceLocation: {
      locationType: 'table',
      locator: 'Table 4 — STEM and XRD Results (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Table 4 in Europe PMC XML (XRD fit minimum angle restricted to 24° 2θ due to low-angle roughness discrepancy).',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-LIP2026-RU-SIZE',
    publicationId: 'LIT-LIP-2026',
    materialRecordId: 'LMAT-LIP2026-A300-LOT1',
    materialLabel: '5.4 wt% Ru / Aerosil 300 SiO2 (Lipp et al. 2026)',
    metalIdentity: 'Ru',
    scientificQuantity: 'particle_size',
    quantityLabel: 'Volume-Weighted Ru Nanoparticle Size (STEM D_V)',
    reportedValue: 1.3,
    reportedValueRange: null,
    originalUnit: 'nm',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'STEM volume-weighted mean diameter (D_V)',
    measurementContext:
      '5.4 wt% Ru/SiO2 prepared via SEA; ambient-air XRD fit shows complete oxidation (70 wt% RuO2, 30 wt% RuO4; no metallic Ru detected).',
    sourceLocation: {
      locationType: 'table',
      locator: 'Table 4 — STEM and XRD Results (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Table 4 in Europe PMC XML.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-LIP2026-AU-LOAD',
    publicationId: 'LIT-LIP-2026',
    materialRecordId: 'LMAT-LIP2026-A300-LOT2',
    materialLabel: '0.8 wt% Au / Aerosil 300 SiO2 (Lipp et al. 2026)',
    metalIdentity: 'Au',
    scientificQuantity: 'metal_loading',
    quantityLabel: 'Au Metal Loading',
    reportedValue: 0.8,
    reportedValueRange: null,
    originalUnit: 'wt%',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'SEA catalyst metal loading reported in Table 4',
    measurementContext:
      'Cationic Au(en)2^3+ SEA on Evonik Aerosil 300 Lot 2 (BET 304 m²/g, PZC 3.4, surface loading 1000 m²/L).',
    sourceLocation: {
      locationType: 'table',
      locator: 'Table 4 — STEM and XRD Results (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Table 4 in Europe PMC XML.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-LIP2026-AU-SIZE',
    publicationId: 'LIT-LIP-2026',
    materialRecordId: 'LMAT-LIP2026-A300-LOT2',
    materialLabel: '0.8 wt% Au / Aerosil 300 SiO2 (Lipp et al. 2026)',
    metalIdentity: 'Au',
    scientificQuantity: 'particle_size',
    quantityLabel: 'Volume-Weighted Au Nanoparticle Size (STEM D_V)',
    reportedValue: 1.9,
    reportedValueRange: null,
    originalUnit: 'nm',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'STEM volume-weighted mean diameter (D_V)',
    measurementContext:
      '0.8 wt% Au/SiO2 prepared via SEA; XRD confirms purely metallic Au (95 wt% 0.8 nm with −3.3% lattice contraction; 5 wt% 8.5 nm) without ambient oxidation.',
    sourceLocation: {
      locationType: 'table',
      locator: 'Table 4 — STEM and XRD Results (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Table 4 in Europe PMC XML.',
    isCuratedSeed: true,
  },

  // --- LIT-MAT-2025 (Matsuo & Urakawa 2025, Langmuir, PMC12713788) ---
  {
    id: 'LOBS-MAT2025-BET-TIO2',
    publicationId: 'LIT-MAT-2025',
    materialRecordId: 'LMAT-MAT2025-TIO2-ST01',
    materialLabel: 'Anatase TiO2 (Ishihara Sangyo ST-01; Matsuo & Urakawa 2025)',
    metalIdentity: 'Support-only',
    scientificQuantity: 'bet_surface_area',
    quantityLabel: 'Specific Surface Area (Supplier Specification Cited by Authors)',
    reportedValue: 300,
    reportedValueRange: null,
    originalUnit: 'm²/g',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod:
      'Supplier-reported commercial specification cited by authors in Experimental Section (not newly measured by N2 physisorption in study)',
    measurementContext:
      'Commercial anatase TiO2 powder (Ishihara Sangyo ST-01, 7 nm primary particle size) used for in situ ATR-IR SEA studies.',
    sourceLocation: {
      locationType: 'section',
      locator: 'Experimental Section (PMC12713788)',
      pageOrRange: 'pp. 33586–33593',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Europe PMC XML (Experimental Section). Labeled explicitly as an author-cited commercial supplier specification rather than a primary experimental BET measurement performed in this study.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-MAT2025-PZC-TIO2',
    publicationId: 'LIT-MAT-2025',
    materialRecordId: 'LMAT-MAT2025-TIO2-ST01',
    materialLabel: 'Anatase TiO2 (Ishihara Sangyo ST-01; Matsuo & Urakawa 2025)',
    metalIdentity: 'Support-only',
    scientificQuantity: 'pzc',
    quantityLabel: 'Point of Zero Charge (Author-Cited Literature Value for ST-01)',
    reportedValue: 6.3,
    reportedValueRange: null,
    originalUnit: 'pH',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod:
      'Author-cited literature reference PZC for commercial Ishihara Sangyo ST-01 anatase TiO2 (not a primary experimental PZC titration performed in study)',
    measurementContext:
      'Author-cited reference PZC (6.3) used in Matsuo & Urakawa (2025) to interpret enhanced anionic perrhenate (ReO4-) adsorption at pH 3.0–5.0 below PZC.',
    sourceLocation: {
      locationType: 'section',
      locator: 'Results and Discussion (PMC12713788)',
      pageOrRange: 'pp. 33586–33593',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Europe PMC XML. Classified explicitly as an author-cited reference value reported in the primary article text rather than a primary experimental PZC titration conducted by Matsuo & Urakawa (2025).',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-MAT2025-K-PH3',
    publicationId: 'LIT-MAT-2025',
    materialRecordId: 'LMAT-MAT2025-TIO2-ST01',
    materialLabel: 'ReO4- on Anatase TiO2 ST-01 at pH 3.0 (Matsuo & Urakawa 2025)',
    metalIdentity: 'Re',
    scientificQuantity: 'other',
    quantityLabel: 'Langmuir Equilibrium Adsorption Constant (K, ATR-IR 918 cm⁻¹)',
    reportedValue: 753,
    reportedValueRange: null,
    originalUnit: 'M⁻¹',
    reportedUncertainty: 19,
    uncertaintyUnit: 'M⁻¹',
    measurementMethod:
      'In situ ATR-IR steady-state Langmuir isotherm fit (918 cm⁻¹ ReO4- band)',
    measurementContext:
      'Aqueous NH4ReO4 in HNO3 at pH 3.0 (20 mL/min flow); consistent with kinetic ratio k_a/k_d = 704 ± 81 M⁻¹ and saturation absorbance A_sat = 0.0129 ± 0.0002.',
    sourceLocation: {
      locationType: 'section',
      locator: 'Results and Discussion — Kinetic & Isotherm Analysis (PMC12713788)',
      pageOrRange: 'pp. 33586–33593',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Europe PMC XML with explicit author-reported ± uncertainty (753 ± 19 M⁻¹).',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-MAT2025-K-PH4',
    publicationId: 'LIT-MAT-2025',
    materialRecordId: 'LMAT-MAT2025-TIO2-ST01',
    materialLabel: 'ReO4- on Anatase TiO2 ST-01 at pH 4.0 (Matsuo & Urakawa 2025)',
    metalIdentity: 'Re',
    scientificQuantity: 'other',
    quantityLabel: 'Langmuir Equilibrium Adsorption Constant (K, ATR-IR 918 cm⁻¹)',
    reportedValue: 1011,
    reportedValueRange: null,
    originalUnit: 'M⁻¹',
    reportedUncertainty: 29,
    uncertaintyUnit: 'M⁻¹',
    measurementMethod:
      'In situ ATR-IR steady-state Langmuir isotherm fit (918 cm⁻¹ ReO4- band)',
    measurementContext:
      'Aqueous NH4ReO4 in HNO3 at pH 4.0 (A_sat = 0.0059 ± 0.0001); steady-state K diverges from linear kinetic k_a/k_d = −56 ± 70 M⁻¹ due to ionic-strength sensitivity.',
    sourceLocation: {
      locationType: 'section',
      locator: 'Results and Discussion — Kinetic & Isotherm Analysis (PMC12713788)',
      pageOrRange: 'pp. 33586–33593',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Europe PMC XML with explicit author-reported ± uncertainty (1011 ± 29 M⁻¹). Authors note spectral distortion at 1300–1600 cm⁻¹ during initial 5–13 s at pH 4.0.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-MAT2025-K-PH5',
    publicationId: 'LIT-MAT-2025',
    materialRecordId: 'LMAT-MAT2025-TIO2-ST01',
    materialLabel: 'ReO4- on Anatase TiO2 ST-01 at pH 5.0 (Matsuo & Urakawa 2025)',
    metalIdentity: 'Re',
    scientificQuantity: 'other',
    quantityLabel: 'Langmuir Equilibrium Adsorption Constant (K, ATR-IR 918 cm⁻¹)',
    reportedValue: 940,
    reportedValueRange: null,
    originalUnit: 'M⁻¹',
    reportedUncertainty: 88,
    uncertaintyUnit: 'M⁻¹',
    measurementMethod:
      'In situ ATR-IR steady-state Langmuir isotherm fit (918 cm⁻¹ ReO4- band)',
    measurementContext:
      'Aqueous NH4ReO4 in HNO3 at pH 5.0 (A_sat = 0.0024 ± 0.0001, ~5.4× lower relative saturation absorbance than pH 3.0; k_a/k_d = 299 ± 283 M⁻¹).',
    sourceLocation: {
      locationType: 'section',
      locator: 'Results and Discussion — Kinetic & Isotherm Analysis (PMC12713788)',
      pageOrRange: 'pp. 33586–33593',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Europe PMC XML with explicit author-reported ± uncertainty (940 ± 88 M⁻¹).',
    isCuratedSeed: true,
  },

  // --- LIT-VAN-2025 (van de Poll, Friedrich & Hensen 2025, Catal. Sci. Technol., PMC11694623) ---
  {
    id: 'LOBS-VAN2025-BET-SIO2',
    publicationId: 'LIT-VAN-2025',
    materialRecordId: 'LMAT-VAN2025-SIO2-Q10',
    materialLabel: 'Amorphous SiO2 (Fuji Silysia CARiACT Q-10; van de Poll et al. 2025)',
    metalIdentity: 'Support-only',
    scientificQuantity: 'bet_surface_area',
    quantityLabel: 'BET Surface Area',
    reportedValue: 277,
    reportedValueRange: null,
    originalUnit: 'm²/g',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'BET surface area reported in Materials and Methods',
    measurementContext:
      'Commercial Fuji Silysia CARiACT Q-10 amorphous silica support prior to NiO IWI and selective Pd SEA.',
    sourceLocation: {
      locationType: 'section',
      locator: 'Materials and methods — Catalyst synthesis (PMC11694623)',
      pageOrRange: 'pp. 765–773',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Europe PMC XML (277 m²/g).',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-VAN2025-PD-SIO2-LOAD',
    publicationId: 'LIT-VAN-2025',
    materialRecordId: 'LMAT-VAN2025-SIO2-Q10',
    materialLabel: 'Pd@SiO2-SEA(9) on CARiACT Q-10 (van de Poll et al. 2025)',
    metalIdentity: 'Pd',
    scientificQuantity: 'metal_loading',
    quantityLabel: 'ICP-OES Pd Metal Loading (SEA on Bare SiO2 at pH 9)',
    reportedValue: 0.51,
    reportedValueRange: null,
    originalUnit: 'wt%',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'ICP-OES elemental analysis',
    measurementContext:
      'Cationic Pd SEA onto bare CARiACT Q-10 SiO2 at pH 9; control experiment Pd@SiO2-SEA(5) at pH 5 yielded Pd below ICP-OES detection limit.',
    sourceLocation: {
      locationType: 'table',
      locator: 'Table 1 — Elemental composition and particle size (PMC11694623)',
      pageOrRange: 'pp. 765–773',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Table 1 in Europe PMC XML.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-VAN2025-PD-SIO2-SIZE',
    publicationId: 'LIT-VAN-2025',
    materialRecordId: 'LMAT-VAN2025-SIO2-Q10',
    materialLabel: 'Pd@SiO2-SEA(9) on CARiACT Q-10 (van de Poll et al. 2025)',
    metalIdentity: 'Pd',
    scientificQuantity: 'particle_size',
    quantityLabel: 'PdO Nanoparticle Size (HAADF-STEM)',
    reportedValue: 1.5,
    reportedValueRange: null,
    originalUnit: 'nm',
    reportedUncertainty: 0.3,
    uncertaintyUnit: 'nm',
    measurementMethod: 'HAADF-STEM particle size distribution',
    measurementContext:
      'Pd@SiO2-SEA(9) (0.51 wt% Pd) after 100 °C reduction; particle size distribution in Fig. S2.',
    sourceLocation: {
      locationType: 'table',
      locator: 'Table 1 — Elemental composition and particle size (PMC11694623)',
      pageOrRange: 'pp. 765–773',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Table 1 in Europe PMC XML with explicit ± standard deviation (1.5 ± 0.3 nm).',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-VAN2025-PD-NIO50-SIO2-LOAD',
    publicationId: 'LIT-VAN-2025',
    materialRecordId: 'LMAT-VAN2025-SIO2-Q10',
    materialLabel: 'NiO(50)–Pd@SiO2 on CARiACT Q-10 (van de Poll et al. 2025)',
    metalIdentity: 'Pd',
    scientificQuantity: 'metal_loading',
    quantityLabel: 'ICP-OES Pd Metal Loading (Selective SEA on SiO2)',
    reportedValue: 1.16,
    reportedValueRange: null,
    originalUnit: 'wt%',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'ICP-OES elemental analysis',
    measurementContext:
      'Bimetallic NiO(50)–Pd@SiO2 (17.6 wt% Ni) with Pd selectively deposited onto SiO2 phase via SEA.',
    sourceLocation: {
      locationType: 'table',
      locator: 'Table 1 — Elemental composition and particle size (PMC11694623)',
      pageOrRange: 'pp. 765–773',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Table 1 in Europe PMC XML.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-VAN2025-PD-NIO50-SIO2-SIZE',
    publicationId: 'LIT-VAN-2025',
    materialRecordId: 'LMAT-VAN2025-SIO2-Q10',
    materialLabel: 'NiO(50)–Pd@SiO2 on CARiACT Q-10 (van de Poll et al. 2025)',
    metalIdentity: 'Pd',
    scientificQuantity: 'particle_size',
    quantityLabel: 'PdO Nanoparticle Size on SiO2 Phase (HAADF-STEM)',
    reportedValue: 1.5,
    reportedValueRange: null,
    originalUnit: 'nm',
    reportedUncertainty: 0.3,
    uncertaintyUnit: 'nm',
    measurementMethod: 'HAADF-STEM particle size distribution',
    measurementContext:
      'NiO(50)–Pd@SiO2 (1.16 wt% Pd, 17.6 wt% Ni) after 100 °C reduction (1.7 ± 0.3 nm after 600 °C reduction).',
    sourceLocation: {
      locationType: 'table',
      locator: 'Table 1 — Elemental composition and particle size (PMC11694623)',
      pageOrRange: 'pp. 765–773',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Table 1 in Europe PMC XML with explicit ± standard deviation (1.5 ± 0.3 nm).',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-VAN2025-PD-ON-NIO50-LOAD',
    publicationId: 'LIT-VAN-2025',
    materialRecordId: 'LMAT-VAN2025-SIO2-Q10',
    materialLabel: 'Pd@NiO(50)–SiO2 on CARiACT Q-10 (van de Poll et al. 2025)',
    metalIdentity: 'Pd',
    scientificQuantity: 'metal_loading',
    quantityLabel: 'ICP-OES Pd Metal Loading (Selective SEA on NiO)',
    reportedValue: 0.82,
    reportedValueRange: null,
    originalUnit: 'wt%',
    reportedUncertainty: null,
    uncertaintyUnit: null,
    measurementMethod: 'ICP-OES elemental analysis',
    measurementContext:
      'Bimetallic Pd@NiO(50)–SiO2 (17.0 wt% Ni) with Pd selectively deposited onto NiO domains via PZC-controlled SEA.',
    sourceLocation: {
      locationType: 'table',
      locator: 'Table 1 — Elemental composition and particle size (PMC11694623)',
      pageOrRange: 'pp. 765–773',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Table 1 in Europe PMC XML.',
    isCuratedSeed: true,
  },
  {
    id: 'LOBS-VAN2025-PD-ON-NIO50-SIZE',
    publicationId: 'LIT-VAN-2025',
    materialRecordId: 'LMAT-VAN2025-SIO2-Q10',
    materialLabel: 'Pd@NiO(50)–SiO2 on CARiACT Q-10 (van de Poll et al. 2025)',
    metalIdentity: 'Pd',
    scientificQuantity: 'particle_size',
    quantityLabel: 'PdO Nanoparticle Size on NiO Phase (HAADF-STEM)',
    reportedValue: 2.6,
    reportedValueRange: null,
    originalUnit: 'nm',
    reportedUncertainty: 0.5,
    uncertaintyUnit: 'nm',
    measurementMethod: 'HAADF-STEM particle size distribution',
    measurementContext:
      'Pd@NiO(50)–SiO2 (0.82 wt% Pd, 17.0 wt% Ni) after 100 °C reduction showing Pd placed directly on NiO particles.',
    sourceLocation: {
      locationType: 'table',
      locator: 'Table 1 — Elemental composition and particle size (PMC11694623)',
      pageOrRange: 'pp. 765–773',
    },
    extractionMethod: 'direct_reported_value',
    isApproximate: false,
    verificationStatus: 'source_checked',
    researcherNotes:
      'Directly verified verbatim from Table 1 in Europe PMC XML with explicit ± standard deviation (2.6 ± 0.5 nm).',
    isCuratedSeed: true,
  },
];

/**
 * Concise paraphrased research findings attributed strictly to original authors.
 * Never reproduces copyrighted full text or figures, and excludes operational recipes.
 */
const CURATED_FINDINGS: LiteratureResearchFinding[] = [
  {
    id: 'LFND-BRU-1978-1',
    publicationId: 'LIT-BRU-1978',
    paraphrasedFinding:
      'Electrostatic adsorption of ionic metal coordination complexes onto mineral oxides is governed by the sign of the oxide surface charge relative to its point of zero charge: anionic complexes adsorb below PZC and cationic complexes adsorb above PZC.',
    researchTopic: 'Electrostatic Adsorption Mechanism',
    supportingSourceLocation: {
      locationType: 'abstract',
      locator: 'Article overview (verify sections in full text)',
      pageOrRange: 'pp. 1211–1229',
    },
    authorStatedLimitations:
      'Full text not directly opened; verify specific precursor hydrolysis and dissolution boundaries in the published article.',
    evidenceType: 'primary_experimental',
    verificationStatus: 'needs_review',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-NOH-1989-1',
    publicationId: 'LIT-NOH-1989',
    paraphrasedFinding:
      'Suspending increasing mass fractions of an amphoteric oxide in pure water drives suspension pH toward a limiting value (pH_inf) that estimates the point of zero charge as 0.5*(pK1 + pK2) without multi-ionic-strength potentiometric titration.',
    researchTopic: 'PZC Measurement Methodology',
    supportingSourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract verified via OpenAlex (verify oxide tables in PDF)',
      pageOrRange: 'pp. 157–164',
    },
    authorStatedLimitations:
      'Applicable to simple, relatively insoluble oxides free of soluble acidic/basic impurities; Kosmulski (2023) excludes mass titration from strict CIP PZC compilations.',
    evidenceType: 'methodological',
    verificationStatus: 'needs_review',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-PAR-1995-1',
    publicationId: 'LIT-PAR-1995',
    paraphrasedFinding:
      'Oxide surfaces strongly buffer bulk solution pH at high surface loading and incipient wetness due to surface hydroxyl protonation/deprotonation, making final equilibrium pH (rather than initial pH) essential for PZC and adsorption analysis.',
    researchTopic: 'Surface Buffering & PZC Determination',
    supportingSourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract & title summary',
      pageOrRange: 'pp. 239–252',
    },
    authorStatedLimitations:
      'Full-text quantitative oxide tables not opened; check specific support buffering capacities in institutional PDF.',
    evidenceType: 'primary_experimental',
    verificationStatus: 'needs_review',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-REG-1999-1',
    publicationId: 'LIT-REG-1999',
    paraphrasedFinding:
      'Hexachloroplatinate uptake onto alumina under ambient aqueous impregnation is governed predominantly by physical electrostatic attraction rather than coordinative ligand exchange or alumina dissolution, and normalizes consistently by BET surface area across multiple alumina grades.',
    researchTopic: 'Pt Adsorption on Alumina',
    supportingSourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract & secondary summary',
      pageOrRange: 'pp. 335–348',
    },
    authorStatedLimitations:
      'Specific to room-temperature aqueous CPA/alumina systems; verify ionic-strength and low-pH dissolution limits in full text.',
    evidenceType: 'primary_experimental',
    verificationStatus: 'needs_review',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-SPI-2001-1',
    publicationId: 'LIT-SPI-2001',
    paraphrasedFinding:
      'The Revised Physical Adsorption (RPA) electrostatic double-layer model quantitatively links oxide PZC, surface charging, ionic strength, and steric hydration sheath size to equilibrium Pt complex uptake on alumina.',
    researchTopic: 'Electrostatic Adsorption Modeling (RPA)',
    supportingSourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract & title summary (verify equations/parameters in PDF)',
      pageOrRange: 'pp. 3491–3504',
    },
    authorStatedLimitations:
      'Modeling parameters require verification from full text; predictive RPA modeling remains intentionally deferred in SEA Workbench.',
    evidenceType: 'modeling_or_mechanistic',
    verificationStatus: 'needs_review',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-SCH-2004-1',
    publicationId: 'LIT-SCH-2004',
    paraphrasedFinding:
      'Platinum tetraammine ([Pt(NH3)4]2+) uptake on amorphous silica follows a volcano-shaped curve against final equilibrium pH, peaking near ~0.91 µmol/m² around pH_f ≈ 11.9 before declining at extreme pH due to high ionic strength screening.',
    researchTopic: 'Pt Uptake on Silica',
    supportingSourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract & cross-cited summaries',
      pageOrRange: 'pp. 190–202',
    },
    authorStatedLimitations:
      'High-pH silica dissolution and ionic-strength effects constrain upper pH ranges; exact table values require PDF verification.',
    evidenceType: 'primary_experimental',
    verificationStatus: 'needs_review',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-MIL-2004-1',
    publicationId: 'LIT-MIL-2004',
    paraphrasedFinding:
      'EXAFS/XANES and chemisorption characterization of SEA-prepared Pt/SiO2 shows near-atomic dispersion (~1.0) after mild drying and direct reduction, whereas air calcination progressively sinters Pt particles (dispersion dropping to ~0.4 at moderate temperatures and ~0.07 above 525 °C).',
    researchTopic: 'Thermal Pretreatment & Pt Dispersion',
    supportingSourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract (verify EXAFS/chemisorption tables in PDF)',
      pageOrRange: 'pp. 203–212',
    },
    authorStatedLimitations:
      'Abstract-level characterization summary only; exact per-sample loadings, particle sizes, and coordination numbers require subscription PDF verification.',
    evidenceType: 'primary_experimental',
    verificationStatus: 'needs_review',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-HAO-2004-1',
    publicationId: 'LIT-HAO-2004',
    paraphrasedFinding:
      'Oxidative surface treatment of carbon supports effectively shifts carbon PZC across a wide range to control anionic vs. cationic Pt adsorption, whereas bulk ion-doping of oxide supports did not yield systematic PZC control.',
    researchTopic: 'Support PZC Modification',
    supportingSourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract & secondary summary',
      pageOrRange: 'pp. 97–107',
    },
    authorStatedLimitations:
      'Full text not opened; consult article for exact oxidation treatments and porosity impacts.',
    evidenceType: 'primary_experimental',
    verificationStatus: 'needs_review',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-DSO-2007-1',
    publicationId: 'LIT-DSO-2007',
    paraphrasedFinding:
      'Electrostatic adsorption of cationic Co(III) hexaammine extends SEA from noble metals to base-metal cobalt on low-PZC silica and oxidized carbon supports, with support identity strongly influencing cobalt reducibility.',
    researchTopic: 'Base-Metal Cobalt SEA',
    supportingSourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract (verify Co uptake and XAS tables in PDF)',
      pageOrRange: 'pp. 165–174',
    },
    authorStatedLimitations:
      'Subscription PDF not opened; exact Co uptake limits, cobalt silicate formation behavior, and particle sizes require full-text review.',
    evidenceType: 'primary_experimental',
    verificationStatus: 'needs_review',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-JIA-2008A-1',
    publicationId: 'LIT-JIA-2008A',
    paraphrasedFinding:
      'Strong electrostatic adsorption of cationic ammine complexes on amorphous silica produces surface-area-normalized metal uptake and highly uniform, well-dispersed nanoparticles upon reduction across both noble (Pt, Pd, Ru) and base (Co, Ni, Cu) metals.',
    researchTopic: 'Multi-Metal SEA on Amorphous Silica',
    supportingSourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract & summary',
      pageOrRange: 'pp. 329–341',
    },
    authorStatedLimitations:
      'Metal-specific reduction temperatures and sintering resistance vary substantially between noble and base metals; verify per-metal results and exact silica PZC in PDF.',
    evidenceType: 'primary_experimental',
    verificationStatus: 'needs_review',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-JIA-2008B-1',
    publicationId: 'LIT-JIA-2008B',
    paraphrasedFinding:
      'On mesoporous SBA-15 silica, SEA achieves rapid equilibration (~5 min) and produces 1.3–2.0 nm Pt and Pd nanoparticles at ~10 wt% loading, whereas Co forms larger 7.3–9.2 nm nanoparticles due to sintering at higher reduction temperatures.',
    researchTopic: 'Mesoporous SBA-15 SEA & Sintering',
    supportingSourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract (verify per-metal SBA-15 tables in PDF)',
      pageOrRange: 'pp. 342–350',
    },
    authorStatedLimitations:
      'Abstract-level summary; exact SBA-15 BET area, pore diameter, and individual metal uptake entries remain unextracted pending PDF review.',
    evidenceType: 'primary_experimental',
    verificationStatus: 'needs_review',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-LAM-2009-1',
    publicationId: 'LIT-LAM-2009',
    paraphrasedFinding:
      'Tailoring carbon xerogel PZC via oxidation (from 9.4 pristine down to 2.4 oxidized) enables complementary SEA of anionic H2PtCl6 (low pH) or cationic [Pt(NH3)4]Cl2 (high pH), yielding accessible 1.1–1.3 nm Pt nanoparticles verified by TEM and CO chemisorption.',
    researchTopic: 'Carbon Xerogel SEA & Dispersion',
    supportingSourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract & secondary summary',
      pageOrRange: 'pp. 23–33',
    },
    authorStatedLimitations:
      'Full-text table values for BET surface area, Pt loading, and catalytic turnover frequencies remain unextracted pending PDF review.',
    evidenceType: 'primary_experimental',
    verificationStatus: 'needs_review',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-MUN-2015-1',
    publicationId: 'LIT-MUN-2015',
    paraphrasedFinding:
      'Review synthesis distinguishing Strong Electrostatic Adsorption from conventional incipient wetness impregnation and deposition-precipitation based on monolayer Coulombic precursor-support interactions.',
    researchTopic: 'Supported Catalyst Synthesis Review',
    supportingSourceLocation: {
      locationType: 'section',
      locator: 'Review article (background context only)',
      pageOrRange: 'pp. 6687–6718',
    },
    authorStatedLimitations:
      'Secondary review; cite underlying primary experimental studies for quantitative support properties or metal uptake values.',
    evidenceType: 'review_synthesis',
    verificationStatus: 'needs_review',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-MEH-2017-1',
    publicationId: 'LIT-MEH-2017',
    paraphrasedFinding:
      'Comprehensive survey of >1,500 supported catalyst synthesis articles highlighting that SEA and Charge Enhanced Dry Impregnation (CEDI) consistently yield ultrasmall (<1.5 nm) Pt nanoparticles across SiO2, Al2O3, TiO2, and carbon supports.',
    researchTopic: 'SEA & CEDI Review',
    supportingSourceLocation: {
      locationType: 'abstract',
      locator: 'Abstract & review chapter overview (background context only)',
      pageOrRange: 'pp. 1–35',
    },
    authorStatedLimitations:
      'Review chapter (not primary experimental data); verify primary experimental sources before quantitative comparisons.',
    evidenceType: 'review_synthesis',
    verificationStatus: 'needs_review',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-KOS-2023-1',
    publicationId: 'LIT-KOS-2023',
    paraphrasedFinding:
      'Critical PZC/IEP compilation strictly excluding shortcut apparent-PZC techniques (such as mass titration and pH drift) in favor of multi-ionic-strength (≥3 concentrations) common intersection point (CIP) potentiometric titrations in inert Group 1 electrolytes and electrokinetic IEPs.',
    researchTopic: 'PZC Measurement Standards & Variability',
    supportingSourceLocation: {
      locationType: 'abstract',
      locator: 'Full abstract verified via OpenAlex/Europe PMC',
      pageOrRange: 'Article 102973',
    },
    authorStatedLimitations:
      'Reference compilation only; demonstrates that apparent PZC values from mass titration or pH-shift methods may differ systematically from multi-ionic-strength CIP PZCs.',
    evidenceType: 'review_synthesis',
    verificationStatus: 'needs_review',
    isCuratedSeed: true,
  },

  // --- Phase 9.3 Directly Source-Checked Open-Access Findings ---
  {
    id: 'LFND-VAN-2025-1',
    publicationId: 'LIT-VAN-2025',
    paraphrasedFinding:
      'Exploiting the PZC difference between SiO2 and NiO enables selective SEA deposition of Pd onto either NiO domains (2.6 ± 0.5 nm PdO) or the SiO2 support (1.5 ± 0.3 nm PdO), while bare SiO2 shows no detectable Pd adsorption at pH 5 where electrostatic attraction is absent.',
    researchTopic: 'PZC-Controlled Selective SEA Placement',
    supportingSourceLocation: {
      locationType: 'table',
      locator: 'Results & Table 1 (PMC11694623)',
      pageOrRange: 'pp. 765–773',
    },
    authorStatedLimitations:
      'Support PZC values were cited from prior literature rather than newly titrated on the CARiACT Q-10 silica lot; Pd dispersion on small 3 nm NiO particles could not be separated visually from NiO in HAADF-STEM.',
    evidenceType: 'primary_experimental',
    verificationStatus: 'source_checked',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-MAT-2025-1',
    publicationId: 'LIT-MAT-2025',
    paraphrasedFinding:
      'In situ ATR-IR spectroscopy confirms reversible electrostatic adsorption of perrhenate (ReO4-) onto anatase TiO2 ST-01 below its PZC (6.3), with relative saturation coverage increasing >5× from pH 5.0 (A_sat = 0.0024 ± 0.0001) to pH 3.0 (A_sat = 0.0129 ± 0.0002) and Langmuir equilibrium K = 753 ± 19 M⁻¹ agreeing with k_a/k_d = 704 ± 81 M⁻¹ at pH 3.0.',
    researchTopic: 'In Situ ATR-IR SEA Kinetics & Mechanism',
    supportingSourceLocation: {
      locationType: 'section',
      locator: 'Results and Discussion (PMC12713788)',
      pageOrRange: 'pp. 33586–33593',
    },
    authorStatedLimitations:
      'Spectral distortion between 1300–1600 cm⁻¹ during the first 5–13 s at pH 4.0 caused 12% nitrate and 17% ammonium equilibrium absorbance uncertainty; ionic strength and ammonium co-adsorption cause deviations from simple Langmuir kinetics at pH 4.0–5.0.',
    evidenceType: 'primary_experimental',
    verificationStatus: 'source_checked',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-LIP-2026-1',
    publicationId: 'LIT-LIP-2026',
    paraphrasedFinding:
      'SEA-prepared ultrasmall noble metal nanoparticles (1.3–1.8 nm STEM D_V) of Pt, Pd, Ir, Rh, and Ru on Evonik Aerosil 300 silica undergo extensive ambient-air oxidation (50–100 wt% oxide phases by benchtop XRD), whereas 1.9 nm SEA Au/SiO2 remains purely metallic with −3.3% lattice contraction.',
    researchTopic: 'SEA Ultrasmall Nanoparticle Characterization',
    supportingSourceLocation: {
      locationType: 'table',
      locator: 'Table 4 & Results (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    authorStatedLimitations:
      'XRD fitting range for Rh/SiO2 was limited to 24°–100° 2θ (vs. 20°–100° for other metals) due to low-angle surface roughness discrepancies between sample and reference support.',
    evidenceType: 'primary_experimental',
    verificationStatus: 'source_checked',
    isCuratedSeed: true,
  },
  {
    id: 'LFND-LIP-2026-2',
    publicationId: 'LIT-LIP-2026',
    paraphrasedFinding:
      'Two separate commercial lots of Evonik Aerosil 300 amorphous silica characterized within the same Regalbuto-group study exhibited distinct BET surface areas (330 vs. 304 m²/g) and PZC values (3.9 vs. 3.4 pH), underscoring that commercial catalyst supports cannot be assigned a single universal PZC or BET constant.',
    researchTopic: 'Lot-to-Lot Support PZC & BET Variability',
    supportingSourceLocation: {
      locationType: 'section',
      locator: 'Experimental Section — Silica Support Characterizations (PMC13625535)',
      pageOrRange: 'pp. 51433–51446',
    },
    authorStatedLimitations:
      'Uncertainties on the single-lot BET and thick-slurry pH-shift PZC measurements were not explicitly stated in the Experimental Section text.',
    evidenceType: 'primary_experimental',
    verificationStatus: 'source_checked',
    isCuratedSeed: true,
  },
];

export function createInitialCuratedLiteratureDatabase(): LiteratureDatabaseState {
  return {
    curatedSeedVersion: CURATED_LITERATURE_SEED_VERSION,
    publications: CURATED_PUBLICATIONS.map((p) => ({
      ...p,
      authors: [...p.authors],
      topicTags: [...p.topicTags],
      revisionHistory: p.revisionHistory ? [...p.revisionHistory] : [],
    })),
    materials: CURATED_MATERIALS.map((m) => ({
      ...m,
      sourceLocation: { ...m.sourceLocation },
      revisionHistory: m.revisionHistory ? [...m.revisionHistory] : [],
    })),
    observations: CURATED_OBSERVATIONS.map((o) => ({
      ...o,
      sourceLocation: { ...o.sourceLocation },
      revisionHistory: o.revisionHistory ? [...o.revisionHistory] : [],
    })),
    findings: CURATED_FINDINGS.map((f) => ({
      ...f,
      supportingSourceLocation: { ...f.supportingSourceLocation },
    })),
    lastUpdatedAt: ACCESS_DATE,
  };
}
