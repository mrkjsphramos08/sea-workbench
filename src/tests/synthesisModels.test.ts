import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { calculateSupportSizing as sizing, calculateVolumes as volumes, calculatePrecursorRequirement as precursor, calculateFixedBaseStock, calculateApparentMetalRemoval as removal, deriveRetainedMetalProperties as properties, calculateComposition as composition, modelValue } from '../domain/calculations/synthesisModels';
import { convertUnit } from '../domain/calculations/units';
import { buildScientificPlan, buildScientificTrialResults, defaultBalanceBasis } from '../domain/synthesis/scientificModelProjection';
import { buildIntegratedTrialMeasurementRows, buildTrialComponentResultMatrix, buildConsolidatedResearchResults, exportConsolidatedResearchResultsCsv } from '../domain/synthesis/synthesisWorksheetEngine';
import { buildSurveyScientificResults, projectSurveyDataset } from '../domain/synthesis/surveyScientificProjection';
import { surveyUptakeValue } from '../domain/synthesis/surveyResultContext';
import { withFrozenSynthesisContext } from '../domain/synthesis/synthesisCalculationContext';
import { serializeWorkspaceBackup, parseWorkspaceBackup, exportSurveyMeasurementsCsv, exportStatisticalAnalysisCsv } from '../services/import-export/backup';
import { buildDataDrivenSurveyFigureSvg } from '../domain/calculations/researchAnalytics';
import { asPercentage } from '../domain/calculations/synthesisModels';
import { extractZipEntryBytes } from '../services/import-export/zipArchive';
import { createExperimentSnapshotRecord, resolveFinalizedReportContext } from '../domain/calculations/workflowEngine';
import { analyzeSurveyDataset } from '../domain/calculations/seaMath';
import { buildResearchExportPackage } from '../services/import-export/researchPackage';
import { useWorkbenchStore } from '../store/useWorkbenchStore';

const near = (actual: number | null, expected: number) => {
  assert.notEqual(actual, null);
  if (expected === 0) assert.equal(actual, 0);
  else { assert.notEqual(actual, 0); assert.equal(Math.sign(actual!), Math.sign(expected)); assert.ok(Math.abs(actual! - expected) <= Math.abs(expected) * 1e-12, `${actual} versus ${expected}`); }
};
const blocked = (v: { value: number | null; reason: string }) => { assert.equal(v.value, null); assert.ok(v.reason); };
const s1 = (patch: Partial<Parameters<typeof sizing>[0]> = {}) => sizing({ solveFor: 'surface_loading', massG: 6, betM2G: 300, adsorptionVolumeMl: 900, targetM2L: 2000, ...patch });
const p2 = (patch: Partial<Parameters<typeof precursor>[0]> = {}) => precursor({ targetConcMgL: 63.546, offeredDensityUmolM2: null, areaM2: 1800, adsorptionVolumeMl: 1000, preparedVolumeMl: 1000, metalMolarMass: 63.546, precursorMolarMass: 241.60, metalAtoms: 1, compositionRoute: 'identity_purity', fraction: 1, identityConfirmed: true, compositionSource: 'Synthetic exact-identity assay', form: 'solid_salt', stockConcMgL: null, ...patch });
const b3 = (patch: Partial<Parameters<typeof removal>[0]> = {}) => removal({ initialMgL: 100, finalMgL: 40, adsorptionVolumeMl: 900, eligible: true, ...patch });
const r4 = (a: number | null = 50, b: number | null = 100, reference = 'A', ma: number | null = 50, mb: number | null = 100) => composition([{ id: 'A', massMg: a, molarMass: ma, context: 'same' }, { id: 'B', massMg: b, molarMass: mb, context: 'same' }], reference, 6);

import { scientificFixture } from './scientificModelFixture';

const projected = (exp: ReturnType<typeof scientificFixture>['exp']) => buildScientificTrialResults(exp, buildTrialComponentResultMatrix(exp), buildIntegratedTrialMeasurementRows(exp));

type Outcome = { id: string; status: 'passed'|'failed'|'unsupported'|'deferred'; detail: string };
const outcomes: Outcome[] = [];
function check(id: string, body: () => void) {
  test(`Reference ${id}`, () => { try { body(); outcomes.push({id,status:'passed',detail:'Applicable numerical/guard assertions executed'}); } catch(e) { outcomes.push({id,status:'failed',detail:String(e)}); throw e; } });
}
function excluded(id: string, status: 'unsupported'|'deferred', reason: string) {
  outcomes.push({id,status,detail:reason}); test(`Reference ${id}`, { skip: `${status}: ${reason}` }, () => {});
}
after(() => {
  if (process.env.SEA_REFERENCE_EVIDENCE_PATH) writeFileSync(process.env.SEA_REFERENCE_EVIDENCE_PATH, JSON.stringify({ total: outcomes.length, counts: Object.fromEntries(['passed','failed','unsupported','deferred'].map(s => [s,outcomes.filter(r=>r.status===s).length])), rows: outcomes.sort((a,b)=>a.id.localeCompare(b.id)) },null,2));
});

check('M01-01',()=>{near(s1().area.value,1800);near(s1().surfaceLoading.value,2000);});
check('M01-02',()=>near(s1({solveFor:'support_mass',targetM2L:10000,adsorptionVolumeMl:1000}).mass.value,100/3));
check('M01-03',()=>near(s1({solveFor:'adsorption_volume'}).volume.value,900));
check('M01-04',()=>{near(s1({massG:convertUnit(6000,'mg','g').value,adsorptionVolumeMl:convertUnit(900000,'µL','mL').value}).surfaceLoading.value,2000);near(convertUnit(2000,'m²/L','m²/mL').value,2);});
check('M01-05',()=>near(s1({betM2G:292}).surfaceLoading.value,1752/0.9));
check('M01-06',()=>blocked(s1({betM2G:null}).surfaceLoading));
check('M01-07',()=>{for(const a of [0,-1])blocked(s1({betM2G:a}).surfaceLoading);});
check('M01-08',()=>{near(s1({massG:0}).surfaceLoading.value,0);near(s1({solveFor:'support_mass',targetM2L:0}).mass.value,0);});
check('M01-09',()=>{for(const v of [0,null])blocked(s1({adsorptionVolumeMl:v}).surfaceLoading);blocked(s1({solveFor:'adsorption_volume',targetM2L:0}).volume);blocked(s1({solveFor:'adsorption_volume',massG:0}).volume);});
check('M01-10',()=>{near(s1({adsorptionVolumeMl:1000}).surfaceLoading.value,1800);near(s1({massG:3,adsorptionVolumeMl:450}).surfaceLoading.value,2000);near(s1({solveFor:'adsorption_volume',massG:3}).volume.value,450);});

check('M02-01',()=>near(p2().saltMassG.value,0.2416));
check('M02-02',()=>near(p2({fraction:0.98}).saltMassG.value,0.2416/0.98));
check('M02-03',()=>near(p2({targetConcMgL:convertUnit(0.063546,'g/L','mg/L').value}).saltMassG.value,0.2416));
check('M02-04',()=>near(p2({targetConcMgL:0.001*63.546*1000}).saltMassG.value,0.2416));
check('M02-05',()=>{near(p2({precursorMolarMass:187.56}).saltMassG.value,0.18756);near(p2().saltMassG.value,0.2416);});
check('M02-06',()=>near(p2({targetConcMgL:50,metalMolarMass:50,precursorMolarMass:200,metalAtoms:2}).saltMassG.value,0.1));
for(const id of ['M02-07','M02-08','M02-09'])excluded(id,'unsupported','Whole-precursor targets are general algebra lineage, outside elemental-metal target UI');
check('M02-10',()=>near(p2({targetConcMgL:100,compositionRoute:'elemental_assay',fraction:0.25,metalMolarMass:null,precursorMolarMass:null,metalAtoms:null}).saltMassG.value,0.4));
check('M02-11',()=>{for(const fraction of [null,0,1.01])blocked(p2({fraction}).saltMassG);for(const metalAtoms of [0,1.5,null])blocked(p2({metalAtoms}).saltMassG);blocked(p2({identityConfirmed:false}).saltMassG);blocked(p2({compositionSource:''}).saltMassG);});
check('M02-12',()=>{near(p2({targetConcMgL:0}).saltMassG.value,0);blocked(p2({targetConcMgL:-1}).saltMassG);});
check('M02-13',()=>near(p2({targetConcMgL:100,preparedVolumeMl:500,form:'stock_solution',stockConcMgL:1000,fraction:0.8}).stockAliquotMl.value,50));
excluded('M02-14','unsupported','Precursor-molar stock input is outside the elemental-stock branch');
check('M02-15',()=>{for(const n of [0,null])blocked(p2({form:'stock_solution',stockConcMgL:n}).stockAliquotMl);blocked(p2({preparedVolumeMl:null}).saltMassG);const f=scientificFixture();f.exp.batch.scientificPlanningBasis!.concentrationConvention='unspecified';blocked(buildScientificPlan(f.exp.batch).rows[0].saltMassG);});
check('M02-16',()=>{const f=scientificFixture();f.exp.batch.scientificPlanningBasis!.preparedVolumeMl=1000;f.c.precursorForm='stock_solution';f.c.stockSolutionConcPpm=100;f.c.plannedInitialConcPpm=60;f.exp.batch.metalComponents!.push({...structuredClone(f.c),id:'B',elementSymbol:'Cu',plannedInitialConcPpm:50});f.exp.batch.metalComponents![1].precursorSnapshot!.precursorData!.metalIdentity='Cu';for(const row of buildScientificPlan(f.exp.batch).rows)blocked(row.stockAliquotMl);f.exp.batch.metalComponents![1].plannedInitialConcPpm=40;near(buildScientificPlan(f.exp.batch).stockSumMl,1000);});
check('M02-17',()=>{const f=scientificFixture();f.exp.batch.scientificPlanningBasis!.targetMode='individual_density';const row=buildScientificPlan(f.exp.batch).rows[0];near(row.offeredMetalMg.value,90);near(row.preparedMetalMg.value,91);near(row.saltMassG.value,0.364);});
excluded('M02-18','unsupported','Retained-loading-to-feed inversion/efficiency prediction is excluded; nominal offered targets implemented separately');
excluded('M02-19','unsupported','Explicit non-dilute w/w density and overdetermined target solvers excluded; mg/L or declared dilute convention supported');

check('M03-01',()=>{const p=properties(b3(),50,6,300);near(p.apparent.value,54);near(p.amount.value,1080);near(p.density.value,0.6);near(p.supportLoading.value,0.9);near(composition([{id:'A',massMg:54,molarMass:50,context:'s'}],'A',6)[0].loading.value,900/1009);});
check('M03-02',()=>near(b3({initialMgL:convertUnit(100000,'µg/L','mg/L').value,finalMgL:convertUnit(0.04,'g/L','mg/L').value}).value,54));
check('M03-03',()=>{const f=scientificFixture();f.exp.batch.plannedSolutionVolumeMl=1000;near(projected(f.exp)[0].apparent.value,54);near(b3({adsorptionVolumeMl:500}).value,30);});
for(const id of ['M03-04','M03-05','M03-06','M03-07','M03-09'])excluded(id,'unsupported','General unequal-volume/sampling/source-sink ledger is outside initial equal-volume implementation');
check('M03-08',()=>{for(const patch of [{equalVolumeNoTransfers:false},{deviation:'Evaporation observed; volume unknown'},{deviation:'Support-containing slurry removed'}]){const f=scientificFixture();Object.assign(f.t.metalBalanceBasis!,patch);blocked(projected(f.exp)[0].apparent);}});
check('M03-10',()=>{const f=scientificFixture();f.t.metalBalanceBasis!.negligibleCompetingSinks=false;near(projected(f.exp)[0].apparent.value,54);blocked(projected(f.exp)[0].inferredMass);});
check('M03-11',()=>{const p=properties(b3({initialMgL:40,finalMgL:100}),50,6,300);near(p.apparent.value,-54);blocked(p.inferredMass);blocked(p.supportLoading);});
check('M03-12',()=>{const p=properties(b3({initialMgL:40}),50,6,300);for(const v of [p.apparent,p.inferredMass,p.amount,p.density,p.supportLoading])near(v.value,0);});
check('M03-13',()=>{const f=scientificFixture();Object.assign(f.session.sampleMeasurements[0],{reportedConc:1e-8,dilutionFactor:10,reportedValueBasis:'as_measured_diluted'});f.session.sampleMeasurements[1].reportedConc=0;const p=projected(f.exp)[0];near(p.apparent.value,9e-8);near(p.amount.value,1.8e-6);near(p.density.value,1e-9);});
check('M03-14',()=>{const f=scientificFixture();Object.assign(f.session.sampleMeasurements[0],{reportedConc:10,dilutionFactor:10,reportedValueBasis:'as_measured_diluted'});f.session.sampleMeasurements[1].dilutionFactor=10;near(projected(f.exp)[0].apparent.value,54);});
check('M03-15',()=>{for(const valueQualifier of ['below_lod','below_loq','not_detected','missing'] as const){const f=scientificFixture();f.session.sampleMeasurements[1].valueQualifier=valueQualifier;blocked(projected(f.exp)[0].apparent);blocked(projected(f.exp)[0].initialComposition.molarRatio);}});
check('M03-16',()=>{const f=scientificFixture();f.session.sampleMeasurements.push({...f.session.sampleMeasurements[1],id:'censored',valueQualifier:'below_lod',suppliedLimitValue:1});f.cr.finalMeasurementIds.push('censored');near(buildTrialComponentResultMatrix(f.exp)[0].finalSummary.mean,40);blocked(projected(f.exp)[0].apparent);});
check('M03-17',()=>{const variants: ((f:ReturnType<typeof scientificFixture>)=>void)[]=[f=>{f.session.sampleMeasurements[1].analyte='Cu';},f=>{f.session.sampleMeasurements[1].stage='Initial';},f=>{f.cr.finalMeasurementIds=['FOREIGN-F'];},f=>{f.session.sampleMeasurements.pop();},f=>{f.session.sampleMeasurements.push(structuredClone(f.session.sampleMeasurements[1]));},f=>{f.session.experimentUuid='OTHER';},f=>{f.exp.batch.metalComponents!.push({...structuredClone(f.c),id:'duplicate'});}];for(const mutate of variants){const f=scientificFixture();mutate(f);blocked(projected(f.exp)[0].apparent);}});
check('M03-18',()=>{for(const mutate of [(f:ReturnType<typeof scientificFixture>)=>{f.session.sampleMeasurements[1].linkedSurveySampleId='OTHER';},(f:ReturnType<typeof scientificFixture>)=>{f.cr.finalMeasurementIds=[];f.session.sampleMeasurements[1].linkedSurveySampleId='OTHER';}]){const f=scientificFixture();mutate(f);blocked(projected(f.exp)[0].apparent);}near(projected(scientificFixture().exp)[0].apparent.value,54);});
check('M03-19',()=>{for(const mutate of [(f:ReturnType<typeof scientificFixture>)=>{f.session.technique='Other';f.session.customTechniqueName='';},(f:ReturnType<typeof scientificFixture>)=>{f.session.sampleMeasurements[0].reportedValueBasis='unspecified';f.session.sampleMeasurements[0].dilutionFactor=10;},(f:ReturnType<typeof scientificFixture>)=>{f.session.sampleMeasurements[1].concUnit='µmol/m²';}]){const f=scientificFixture();mutate(f);blocked(projected(f.exp)[0].apparent);}});
check('M03-20',()=>{blocked(properties(b3(),50,6,null).density);near(properties(b3(),50,6,null).amount.value,1080);blocked(properties(b3(),null,6,300).amount);near(properties(b3(),null,6,300).supportLoading.value,0.9);blocked(properties(b3(),50,0,300).density);blocked(properties(b3(),50,0,300).supportLoading);blocked(b3({adsorptionVolumeMl:null}));blocked(b3({finalMgL:-1}));});
check('M03-21',()=>{const r=r4();near(r[0].loading.value,100/123);near(r[1].loading.value,200/123);for(const b of [null,-1])blocked(r4(50,b)[0].loading);near(r4(50,0)[0].loading.value,50/6050*100);});
excluded('M03-22','deferred','Full covariance uncertainty propagation is explicitly outside initial scope; source SD/SEM remain separate');
check('M03-23',()=>{const f=scientificFixture();f.session.sampleMeasurements.push({...f.session.sampleMeasurements[1],id:'excluded',reportedConc:1000,valueQualifier:'excluded_by_user',qualityStatus:'excluded_by_user'});f.cr.finalMeasurementIds.push('excluded');near(projected(f.exp)[0].apparent.value,54);f.session.sampleMeasurements[2].valueQualifier='valid_numeric';f.session.sampleMeasurements[2].qualityStatus='flagged';blocked(projected(f.exp)[0].apparent);blocked(b3({initialMgL:1e308,finalMgL:0,adsorptionVolumeMl:2000}));blocked(b3({initialMgL:1e-300,finalMgL:0,adsorptionVolumeMl:1e-97}));});

check('M04-01',()=>{near(r4()[1].molarRatio.value,1);near(r4()[1].massRatio.value,2);});
check('M04-02',()=>{near(r4(50,200)[1].molarRatio.value,2);near(r4(50,200)[1].massRatio.value,4);near(r4(50,200,'B')[0].molarRatio.value,0.5);near(r4(50,200,'B')[0].massRatio.value,0.25);});
check('M04-03',()=>{near(r4(50,200,'B')[1].molarRatio.value,1);near(r4(50,200,'B')[0].molarRatio.value,0.5);});
check('M04-04',()=>{near(r4()[0].amountFraction.value,0.5);near(r4()[1].amountFraction.value,0.5);near(r4()[0].massFraction.value,1/3);near(r4()[1].massFraction.value,2/3);near(asPercentage(r4()[0].massFraction,'% metal-only mass').value,100/3);});
check('M04-05',()=>{for(const count of [3,4]){const rows=Array.from({length:count},(_,i)=>({id:String(i),massMg:50*(i+1),molarMass:50*(i+1),context:'same'}));for(const r of composition(rows,'0',6))near(r.amountFraction.value,1/count);}});
check('M04-06',()=>{near(r4(50,0)[1].molarRatio.value,0);near(r4(50,0)[1].massRatio.value,0);near(r4(50,0)[0].molarRatio.value,1);});
check('M04-07',()=>{blocked(r4(0,100)[1].massRatio);blocked(r4(0,0)[0].massFraction);blocked(r4(0,0)[0].molarRatio);});
check('M04-08',()=>{blocked(r4(null,100)[1].molarRatio);blocked(r4(50,-1)[1].molarRatio);blocked(r4(50,100,'A',50,null)[1].molarRatio);near(r4(50,100,'A',50,null)[1].massRatio.value,2);});
check('M04-09',()=>{near(r4(1e-12,2e-12)[1].molarRatio.value,1);near(r4(1e-12,2e-12)[1].massRatio.value,2);});
check('M04-10',()=>near(r4(convertUnit(0.05,'g','mg').value,convertUnit(100000,'µg','mg').value)[1].massRatio.value,2));
check('M04-11',()=>{near(r4(100/123,200/123)[1].massRatio.value,2);near(r4(100/123,200/123)[1].molarRatio.value,1);});
check('M04-12',()=>{const rows=[{id:'A',massMg:1,molarMass:50,context:'support_basis'},{id:'B',massMg:2,molarMass:100,context:'catalyst_basis'}];blocked(composition(rows,'A',6)[1].massRatio);});
check('M04-13',()=>{const rows=[{id:'A',massMg:50,molarMass:50,context:'T1/S1'},{id:'B',massMg:100,molarMass:100,context:'T2/S2'}];blocked(composition(rows,'A',6)[1].massRatio);});
check('M04-14',()=>{const rows=[{id:'A',massMg:50,molarMass:50,context:'same'},{id:'B',massMg:100,molarMass:100,context:'same'},{id:'C',massMg:null,molarMass:150,context:'same'}];const rs=composition(rows,'A',6);near(rs[1].massRatio.value,2);blocked(rs[1].massFraction);});
excluded('M04-15','unsupported','Automatic reuse of external scalars without implemented per-result context is not enabled; records stay editable and separate');
excluded('M04-16','deferred','Covariance-aware ratio uncertainty deferred; reference deletion/duplicate identity guards tested separately');

check('REC-01',()=>{const f=scientificFixture();const before=projected(f.exp)[0];f.exp.batch.supportBatchInstance!.measuredBetSurfaceAreaM2G=292;const after=projected(f.exp)[0];near(before.density.value,0.6);near(after.density.value,45/73);near(after.apparent.value,54);near(after.composition.loading.value,900/1009);near(buildScientificPlan(f.exp.batch).rows[0].saltMassG.value,0.364);});
check('REC-02',()=>{const f=scientificFixture();const p=projected(f.exp)[0];near(p.volumes.adsorption.value,900);near(p.volumes.remaining.value,890);near(p.apparent.value,54);});
check('REC-03',()=>{const v=volumes('prepared',1000,12.5,987.5,7);near(v.adsorption.value,987.5);near(v.remaining.value,980.5);near(b3({adsorptionVolumeMl:v.adsorption.value}).value,59.25);});
check('REC-04',()=>{const p=p2({targetConcMgL:5,form:'stock_solution',stockConcMgL:1000,adsorptionVolumeMl:990});near(p.stockAliquotMl.value,5);near(p.offeredMetalMg.value,4.95);});
check('REC-05',()=>{near(calculateFixedBaseStock(1000,5,1000,true).value,1000/199);blocked(calculateFixedBaseStock(1000,5,1000,false));near(1000*5/1005,1000/201);const f=scientificFixture();Object.assign(f.exp.batch.scientificPlanningBasis!,{volumeMode:'pre_stock',preparedVolumeMl:1000,initialSampleMl:10,targetMode:'elemental_concentration',additiveVolumes:true});f.c.precursorForm='stock_solution';f.c.plannedInitialConcPpm=5;f.c.stockSolutionConcPpm=1000;const plan=buildScientificPlan(f.exp.batch);near(plan.sizing.volume.value,1000+1000/199-10);near(plan.sizing.surfaceLoading.value,1800/(plan.sizing.volume.value!/1000));near(plan.rows[0].stockAliquotMl.value,1000/199);f.c.precursorSnapshot!.precursorData!.metalIdentity='Cu';blocked(buildScientificPlan(f.exp.batch).rows[0].stockAliquotMl);});
check('REC-06',()=>{near(p2({targetConcMgL:5,metalMolarMass:50,precursorMolarMass:200}).saltMassG.value,0.02);near(p2({targetConcMgL:5,form:'stock_solution',stockConcMgL:1000}).stockAliquotMl.value,5);});
check('REC-07',()=>{const f=scientificFixture();f.exp.batch.scientificPlanningBasis!.targetMode='individual_density';const p=buildScientificPlan(f.exp.batch).rows[0];near(p.offeredMetalMg.value,90);near(p.preparedMetalMg.value,91);near(p.saltMassG.value,0.364);near(projected(f.exp)[0].inferredMass.value,54);});
check('REC-08',()=>{const f=scientificFixture();f.exp.batch.scientificPlanningBasis!.targetMode='individual_density';f.c.plannedSurfaceDensityUmolM2=0.8;f.c.recordedPrecursorMassG=0.365;near(buildScientificPlan(f.exp.batch).rows[0].saltMassG.value,0.2912);near(f.c.recordedPrecursorMassG,0.365);});
check('REC-09',()=>{const f=scientificFixture();Object.assign(f.exp.batch.scientificPlanningBasis!,{targetMode:'combined_density',combinedDensityUmolM2:1});f.exp.batch.metalComponents!.push({...structuredClone(f.c),id:'B',elementSymbol:'Cu',atomicWeightGPerMol:100,targetRatioWrtM1:2});const p=buildScientificPlan(f.exp.batch);near(p.rows[0].offeredMetalMg.value,30);near(p.rows[1].offeredMetalMg.value,120);near(p.feedComposition[1].molarRatio.value,2);near(p.feedComposition[1].massRatio.value,4);near(p.feedComposition[0].loading.value,20/41);});
check('REC-10',()=>{const f=scientificFixture();f.exp.batch.scientificPlanningBasis!.targetMode='individual_density';f.c.plannedSurfaceDensityUmolM2=0.4;f.exp.batch.metalComponents!.push({...structuredClone(f.c),id:'B',elementSymbol:'Cu',atomicWeightGPerMol:100,plannedSurfaceDensityUmolM2:0.8});const p=buildScientificPlan(f.exp.batch);near(p.rows[0].offeredMetalMg.value,36);near(p.rows[1].offeredMetalMg.value,144);});
check('REC-11',()=>{const c=r4(15,30);near(c[1].molarRatio.value,1);near(c[0].loading.value,100/403);near(c[1].loading.value,200/403);});
check('REC-12',()=>{const p=properties(removal({initialMgL:100,finalMgL:50,adsorptionVolumeMl:10,eligible:true}),50,0.1,300);near(p.density.value,1/3);near(properties(p.apparent,50,0.1,250).density.value,0.4);});
check('REC-13',()=>{const f=scientificFixture();f.t.metalBalanceBasis!.finalBeforeSampleMl=800;const p=projected(f.exp)[0];blocked(p.apparent);near(p.volumes.remaining.value,790);});
check('REC-14',()=>{const f=scientificFixture();for(const filters of [[0.45],[0.22],[0.45,0.22],null]){f.t.metalBalanceBasis!.filterSequenceUm=filters;near(projected(f.exp)[0].apparent.value,54);assert.deepEqual(f.t.metalBalanceBasis!.filterSequenceUm,filters);}f.t.initialPh=11.8;f.t.finalPh=11.5;const delta=buildTrialComponentResultMatrix(f.exp)[0].trialDeltaPh;assert.ok(Math.abs(delta!+0.3)<1e-12);});
excluded('REC-15','unsupported','Future digestion workflow/native-content correction not implemented; native attribution block verified independently below');
check('REC-16',()=>{const f=scientificFixture();const snapshot=createExperimentSnapshotRecord(f.exp,{snapshotId:'frozen-model',name:'Before refinement'});const json=JSON.stringify(snapshot);const actual=JSON.stringify([f.t.supportMassG,f.t.solutionVolumeMl,f.c.recordedPrecursorMassG,f.cr.recordedDepositionMg]);f.exp.batch.supportBatchInstance!.measuredBetSurfaceAreaM2G=292;near(projected(f.exp)[0].density.value,45/73);assert.equal(JSON.stringify(snapshot),json);assert.equal(JSON.stringify([f.t.supportMassG,f.t.solutionVolumeMl,f.c.recordedPrecursorMassG,f.cr.recordedDepositionMg]),actual);});

test('Native battery/support metal: apparent removal preserved, new-metal attribution blocked without element-specific evidence',()=>{const f=scientificFixture();f.exp.batch.supportSnapshot!.supportData!.materialFamily='Battery-Derived';let p=projected(f.exp)[0];near(p.apparent.value,54);blocked(p.inferredMass);blocked(p.composition.loading);f.t.metalBalanceBasis!.nativeMetalAssessment={Pt:{conclusion:'negligible_supported',source:'Synthetic matched leaching control'}};p=projected(f.exp)[0];near(p.inferredMass.value,54);});
test('All preactivation frozen policies suppress new models; imported live version strings cannot select historical policy',()=>{const f=scientificFixture();for(const version of ['1.0.0-rc.4','1.0.0-rc.4-phase10.3.1','unknown']){const e=withFrozenSynthesisContext(structuredClone(f.exp),version);assert.equal(projected(e).length,0);}const live=structuredClone(f.exp);live.calcEngineVersion='1.0.0-rc.4';near(projected(live)[0].apparent.value,54);});
test('New scientific JSON contracts persist; malformed assumptions and future revision rejected',()=>{const f=scientificFixture();f.workspace.experiments=[f.exp];const restored=parseWorkspaceBackup(serializeWorkspaceBackup(f.workspace));assert.equal(restored.valid,true,restored.errors.join(';'));assert.deepEqual(restored.data!.workspace.experiments[0].batch.trials![0].metalBalanceBasis,f.t.metalBalanceBasis);near(projected(restored.data!.workspace.experiments[0])[0].density.value,0.6);const raw=JSON.parse(serializeWorkspaceBackup(f.workspace));raw.workspace.experiments[0].batch.trials[0].metalBalanceBasis.equalVolumeNoTransfers='true';assert.equal(parseWorkspaceBackup(JSON.stringify(raw)).valid,false);raw.workspace.experiments[0].batch.scientificPlanningBasis.revision='future';assert.equal(parseWorkspaceBackup(JSON.stringify(raw)).valid,false);});
test('Derived consolidation, full-precision CSV, blocked nulls and ordered ratios preserve recorded values',()=>{const f=scientificFixture();f.cr.recordedDepositionMg=987;const rows=buildConsolidatedResearchResults([f.exp],[],[],[],{includeDemo:true});near(rows.find(r=>r.quantityKey==='calculated_apparent_removed_mg')!.value,54);near(rows.find(r=>r.quantityKey==='recorded_deposition_mg')!.value,987);const csv=exportConsolidatedResearchResultsCsv(rows);assert.match(csv,/Solution-Depletion/);assert.match(csv,/phase10.4b/);f.t.metalBalanceBasis!.deviation='unknown spill';assert.equal(buildConsolidatedResearchResults([f.exp],[],[],[],{includeDemo:true}).find(r=>r.quantityKey==='calculated_apparent_removed_mg')!.value,null);});
test('Reference removal and duplicate IDs do not choose a different reference',()=>{blocked(r4(50,100,'deleted')[1].molarRatio);const duplicate=composition([{id:'A',massMg:50,molarMass:50,context:'s'},{id:'A',massMg:100,molarMass:100,context:'s'}],'A',6);blocked(duplicate[0].massRatio);});
test('Sequential intent cannot establish a shared initial mixture or aggregate retained composition',()=>{
  const f=scientificFixture();f.exp.batch.scientificPlanningBasis!.synthesisMode='sequential';
  blocked(buildScientificPlan(f.exp.batch).rows[0].saltMassG);
  const r=projected(f.exp)[0];near(r.apparent.value,54);near(r.inferredMass.value,54);
  for(const value of [r.initialComposition.molarRatio,r.composition.molarRatio,r.composition.loading,r.composition.massFraction])blocked(value);
});
test('Store preserves prior BET/plan snapshot automatically and never changes actual execution',()=>{const f=scientificFixture();useWorkbenchStore.setState({...f.workspace,experiments:[f.exp],activeExperimentUuid:f.exp.uuid});const before=JSON.stringify(f.exp.batch.trials);useWorkbenchStore.getState().updateBatchConfig(f.exp.uuid,{supportBatchInstance:{...f.exp.batch.supportBatchInstance!,measuredBetSurfaceAreaM2G:292}});const exp=useWorkbenchStore.getState().experiments[0];assert.equal(JSON.stringify(exp.batch.trials),before);assert.ok(exp.snapshots!.some(s=>s.payload.batch.supportBatchInstance?.measuredBetSurfaceAreaM2G===null));});

test('Survey live source is guarded, refines matching lot BET, preserves recorded result, statistics/CSV and JSON',()=>{
  const f=scientificFixture();const ds=structuredClone(f.workspace.experiments[0].surveyDatasets[0]);
  ds.supportSnapshot=structuredClone(f.exp.batch.supportSnapshot);ds.precursorSnapshot=structuredClone(f.c.precursorSnapshot);
  ds.supportAreaBasis={experimentLot:true,lotIdentity:'LOT-SYN',measuredBetM2G:null};ds.config.uptakeResultSource='inferred';
  ds.measurements=[{...ds.measurements[0],id:'SURVEY-SYN',sampleId:'PARENT',supportMassMg:6000,solutionVolumeMl:900,recordedUptakeUmolM2:999,uptakeUnit:'mg/g',
    linkedInitialMeasurementId:'I',linkedFinalMeasurementId:'F',metalBalanceBasis:structuredClone(f.t.metalBalanceBasis),qualityStatus:'valid'}];
  f.exp.surveyDatasets=[ds];f.exp.activeSurveyDatasetId=ds.id;
  const rawBefore=JSON.stringify(ds.measurements[0]);
  const before=buildSurveyScientificResults(f.exp,ds)[0];near(before.apparent.value,54);near(before.density.value,0.6);
  f.exp.batch.supportBatchInstance!.measuredBetSurfaceAreaM2G=292;
  const view=projectSurveyDataset(f.exp,ds);const expected=45/73;
  near(surveyUptakeValue(view.measurements[0]),expected);near(view.measurements[0].recordedUptakeUmolM2,999);
  near(analyzeSurveyDataset(view.measurements).uptakeStats.value.mean,expected);
  assert.equal(analyzeSurveyDataset(view.measurements).uptakeStats.unit,'µmol/m²');
  assert.equal(view.measurements[0].uptakeUnit,'mg/g');
  assert.match(exportStatisticalAnalysisCsv(f.exp.experimentId,view,analyzeSurveyDataset(view.measurements)),/Inferred Metal Uptake/);
  assert.match(buildDataDrivenSurveyFigureSvg(f.exp,view,{...view.figureConfig,title:'Recorded Metal Uptake'}),/Inferred Metal Uptake/);
  const csv=exportSurveyMeasurementsCsv(f.exp,view.measurements,ds);assert.match(csv,/Application_Inferred_Uptake/);assert.ok(csv.includes(String(expected)));
  const packageStatsBytes=extractZipEntryBytes(buildResearchExportPackage(f.exp).zipBytes,'analytics/advanced_descriptive_statistics.csv');assert.ok(packageStatsBytes);
  const packageStats=new TextDecoder().decode(packageStatsBytes);
  assert.ok(packageStats.includes(String(expected)));assert.match(packageStats,/Inferred Solution-Depletion Uptake/);
  assert.equal(JSON.stringify(ds.measurements[0]),rawBefore);
  f.workspace.experiments=[f.exp];const restored=parseWorkspaceBackup(serializeWorkspaceBackup(f.workspace));assert.equal(restored.valid,true,restored.errors.join(';'));
  const again=restored.data!.workspace.experiments[0];near(buildSurveyScientificResults(again,again.surveyDatasets[0])[0].density.value,expected);
  f.session.sampleMeasurements[1].linkedSurveySampleId='OTHER';blocked(buildSurveyScientificResults(f.exp,ds)[0].density);
  assert.equal(surveyUptakeValue(projectSurveyDataset(f.exp,ds).measurements[0]),null);
});
test('New and hotfix finalized contexts and research packages retain captured calculation capabilities',()=>{
  const f=scientificFixture();const snapshot=createExperimentSnapshotRecord(f.exp,{snapshotId:'new-phase104b',name:'New model snapshot'});
  f.exp.snapshots=[snapshot];const report={...structuredClone(f.workspace.experiments[0].finalizedReports![0]),snapshotId:snapshot.snapshotId,reportConfig:structuredClone(f.exp.reportConfig)};
  const payload=JSON.stringify(snapshot);f.exp.batch.supportBatchInstance!.measuredBetSurfaceAreaM2G=292;
  const frozen=resolveFinalizedReportContext(f.exp,report,[f.exp]).effectiveExperiment;near(projected(frozen)[0].density.value,0.6);assert.equal(JSON.stringify(snapshot),payload);
  assert.ok(buildResearchExportPackage(f.exp).manifest.includedFiles.some(x=>x.path==='synthesis/calculated_results.csv'));
  const old=structuredClone(snapshot);old.snapshotId='old-hotfix';old.calcEngineVersion='1.0.0-rc.4-phase10.3.1';f.exp.snapshots.push(old);
  assert.equal(projected(resolveFinalizedReportContext(f.exp,{...report,snapshotId:old.snapshotId},[f.exp]).effectiveExperiment).length,0);
  assert.equal(buildResearchExportPackage(f.exp,{snapshot:old}).manifest.includedFiles.some(x=>x.path==='synthesis/calculated_results.csv'),false);
});
test('Phase 3 F-13: routine draft batch edits do not create automatic snapshots, while status promotion Draft -> In Progress does',()=>{
  const f=scientificFixture();
  f.exp.status='Draft';
  f.exp.snapshots=[];
  useWorkbenchStore.setState({...f.workspace,experiments:[f.exp],activeExperimentUuid:f.exp.uuid});
  useWorkbenchStore.getState().updateBatchConfig(f.exp.uuid,{actualSurfaceLoadingM2L:1200,actualSupportMassG:1.5});
  assert.equal(useWorkbenchStore.getState().experiments[0].snapshots?.length ?? 0,0);
  useWorkbenchStore.getState().updateExperimentMeta(f.exp.uuid,{status:'In Progress'});
  const snaps=useWorkbenchStore.getState().experiments[0].snapshots ?? [];
  assert.equal(snaps.length,1);
  assert.equal(snaps[0].payload.status,'Draft');
});

