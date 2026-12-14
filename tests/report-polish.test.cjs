const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const E=require('../fast_track/v06/electrical-0639.js'),B=require('../fast_track/v06/billing-0639.js');
const ctx=vm.createContext({window:{},Date,console});
for(const f of ['direct-report.js','inspection-0639.js','report-refinements-0639.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../fast_track/v06',f),'utf8'),ctx);
const R=ctx.window.FastTrackReportRefinements;
global.FastTrackV06Report=ctx.window.FastTrackV06Report;
const clone=x=>JSON.parse(JSON.stringify(x));
const state=()=>E.normalize({reportType:'electrical',fields:{claimantName:'Pessoa Sintética',lossDate:'2026-08-03',inspectionDate:'2026-08-10'},damages:[{description:'Motor'}],contract:{coverageIds:['selected']},signatures:{claimant:'synthetic'}});
test('occurrence starts without cause, uses claimant and loss date in words, and has no placeholders',()=>{
 const s=state();assert.equal(s.electrical.occurrenceChoice,'');assert.equal(s.fields.occurrenceNarrative,'Conforme relato prestado pelo cooperado Pessoa Sintética, no dia 03 de agosto de 2026, ');
 s.fields.claimantName='';s.fields.lossDate='';E.syncAutomatic(s);assert.equal(s.fields.occurrenceNarrative,'Conforme relato prestado pelo cooperado, ');assert.doesNotMatch(s.fields.occurrenceNarrative,/\[|undefined|null/);
});
test('occurrence choices synchronize identity without changing coverage, financial data or conclusions',()=>{
 const s=state(),before=clone(s);E.chooseOccurrence(s,'lightning');assert.match(s.fields.occurrenceNarrative,/chuva e descargas atmosféricas/);
 E.chooseOccurrence(s,'voltage');assert.match(s.fields.occurrenceNarrative,/variações de tensão/);assert.doesNotMatch(s.fields.occurrenceNarrative,/descargas atmosféricas/);
 s.fields.claimantName='Outra Pessoa';s.fields.lossDate='2026-09-07';E.syncAutomatic(s);assert.match(s.fields.occurrenceNarrative,/Outra Pessoa, no dia 07 de setembro de 2026/);
 for(const k of ['contract','damages','signatures'])assert.deepEqual(s[k],before[k]);assert.equal(s.fields.regulatorOpinion,before.fields.regulatorOpinion);
});
test('manual or blank narrative survives date/name changes, rejected replacement and backup',()=>{
 for(const value of ['Relato escrito pelo regulador.','']){
  const s=state();E.chooseOccurrence(s,'lightning');s.fields.occurrenceNarrative=value;s.fields.occurrenceNarrativeMode='custom';s.fields.claimantName='Nova Pessoa';s.fields.lossDate='2027-01-01';
  assert.equal(E.chooseOccurrence(s,'voltage'),false);E.normalize(s);assert.equal(s.fields.occurrenceNarrative,value);assert.equal(E.normalize(clone(s)).fields.occurrenceNarrative,value);
  assert(E.chooseOccurrence(s,'voltage',{replace:true}));assert.match(s.fields.occurrenceNarrative,/Nova Pessoa.*variações de tensão/);
 }
});
test('recovery requires positive choice; prepared term governs the automatic attachment sentence',()=>{
 const s=state();E.syncAutomatic(s);assert.equal(s.electrical.recoveryOpinion,'');s.electrical.recoveryIndicated='sim';E.syncAutomatic(s);assert.equal(s.electrical.recoveryOpinion,E.RECOVERY);
 Object.assign(s.fields,{claimantCpf:'529.982.247-25',riskAddress:'Local de Teste',insurerClaim:'TEST',reportCity:'Cidade Teste',reportDate:'2026-11-28'});
 s.damages[0].id='motor';s.damages[0].electrical={type:'Motor',defect:'Falha informada'};Object.assign(s.electrical.utility,{name:'Distribuidora Teste',unit:'UC1',protocol:'PROTO1',protocolDate:'2026-08-05'});E.syncAutomatic(s);assert.equal(s.electrical.recoveryOpinion,E.RECOVERY+'\n\n'+E.RECOVERY_FORM);
 s.electrical.recoveryIndicated='nao';E.syncAutomatic(s);assert.equal(s.electrical.recoveryOpinion,'');
});
test('legacy recovery opinion and manual blank survive selection changes and restoration',()=>{
 const s=state();s.electrical.recoveryOpinion='Manifestação própria';delete s.electrical.recoveryOpinionMode;E.ensure(s);s.electrical.recoveryIndicated='sim';E.syncAutomatic(s);assert.equal(s.electrical.recoveryOpinion,'Manifestação própria');
 s.electrical.recoveryOpinion='';s.electrical.recoveryIndicated='nao';assert.equal(E.normalize(clone(s)).electrical.recoveryOpinion,'');
});
test('other insurance declaration is editable, explicit and removed on automatic yes/blank',()=>{
 const f={otherInsurance:''};R.syncOtherInsurance(f);assert.equal(f.otherInsuranceStatement,'');assert.doesNotMatch(R.otherInsuranceText(f),/não possuir/);
 f.otherInsurance='nao';R.syncOtherInsurance(f);assert.equal(f.otherInsuranceStatement,R.NO_OTHER_INSURANCE);
 f.otherInsurance='sim';f.otherInsuranceDetails='Seguradora informada';R.syncOtherInsurance(f);assert.equal(f.otherInsuranceStatement,'');assert.match(R.otherInsuranceText(f),/Seguradora informada/);assert.doesNotMatch(R.otherInsuranceText(f),/não possuir/);
 f.otherInsurance='';R.syncOtherInsurance(f);assert.equal(f.otherInsuranceStatement,'');
 for(const value of ['Declaração editada.','']){f.otherInsuranceStatement=value;f.otherInsuranceStatementMode='custom';f.otherInsurance='nao';R.syncOtherInsurance(f);assert.equal(R.otherInsuranceText(clone(f)),value);}
});
test('indemnity projection copies final amounts including zero and pending, without independent calculation',()=>{
 for(const c of [{totalAssessed:12430,deductible:3000,net:9430},{totalAssessed:40000,deductible:6000,net:34000},{totalAssessed:2500,deductible:3000,net:0},{totalAssessed:null,deductible:null,net:null}]){
  const s={fields:{insurerClaim:'S-1',hsClaim:'HS-1',claimantName:'Pessoa Teste'},damages:[{quantity:99,assessedTotal:999999}]};
  assert.deepEqual(B.indemnityData(s,c),{claim:'S-1',claimant:'Pessoa Teste',assessed:c.totalAssessed,deductible:c.deductible,net:c.net});
 }
});
test('manual insurance statement does not hide the existing affirmative details',()=>{
 const f={otherInsurance:'sim',otherInsuranceStatement:'Declaração própria.',otherInsuranceStatementMode:'custom',otherInsuranceDetails:'Apólice de teste'};
 assert.equal(R.otherInsuranceText(f),'Declaração própria.\nDetalhamento dos outros seguros: Apólice de teste');
 f.otherInsuranceStatement='';assert.equal(R.otherInsuranceText(f),'Detalhamento dos outros seguros: Apólice de teste');
});
