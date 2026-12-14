const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'),path = require('node:path'),vm = require('node:vm');
const window = {};
const ctx = vm.createContext({window,Date,console});
for (const file of ['direct-report.js','inspection-0639.js','report-refinements-0639.js','electrical-0639.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../fast_track/v06',file),'utf8'),ctx);
}
const I=window.FastTrackInspection,E=window.FastTrackElectrical,R=window.FastTrackV06Report;
const fields={inspectionDate:'2026-12-14',lossDate:'2026-12-08'};
for(const type of ['contingency','electrical'])for(const mode of ['remota','presencial']){
  test(type+' / '+mode+' uses the inspection date and the finding for its model',()=>{
    const f={...fields,inspectionMode:mode};
    const text=type==='electrical'?E.defaultText('inspection',f,E.defaults()):R.effectiveInspectionText({fields:f});
    const method=mode==='remota'?'mediante análise dos registros fotográficos e das informações disponibilizadas pelo cooperado':'acompanhados do cooperado';
    const finding=type==='electrical'?'foram identificados danos nos equipamentos elétricos relacionados a seguir.':'foram evidenciados danos característicos da ação de tempos severos, com passagem de ventos intensos.';
    assert.equal(text,'Em vistoria '+mode+' realizada no dia 14 de dezembro de 2026, '+method+', '+finding);
  });
}
test('new inspections start remote, while legacy cases retain their mode',()=>{
  assert.match(R.inspectionText(''),/vistoria remota realizada no dia \[data da vistoria\]/);
  assert.equal(E.defaults().inspectionMode,'remota');
  assert.equal(I.savedMode({fields:{}}),'presencial');
  assert.equal(I.savedMode({fields:{inspectionNarrative:'Em vistoria presencial realizada no dia 10/10/2025'},electrical:{inspectionMode:'remota'}}),'presencial');
  assert.equal(I.savedMode({fields:{inspectionNarrative:'Em vistoria remota realizada no dia 10/10/2025'}}),'remota');
  for(const mode of ['remota','presencial'])assert.equal(I.savedMode({reportType:'electrical',electrical:{inspectionMode:mode}}),mode);
});
test('only the identifiable inspection and the original method clause change',()=>{
  const own='A vistoria agendada para 08/12/2026 foi adiada.\n';
  const ending='\nO cooperado indicou danos em 08/12/2026. Revisão manual.';
  const f={...fields,inspectionMode:'presencial',inspectionNarrativeMode:'custom',inspectionNarrative:own+R.inspectionText('2026-12-08')+ending};
  f.inspectionNarrative=I.changeMode(f.inspectionNarrative,'presencial');
  window.FastTrackReportRefinements.syncInspection(f);
  assert.equal(f.inspectionNarrative,own+R.inspectionText('2026-12-14','presencial')+ending);
  assert.equal(I.changeMode('Em vistoria presencial, por solicitação do produtor, conferimos três itens.','remota'),'Em vistoria remota, por solicitação do produtor, conferimos três itens.');
  assert.equal(I.changeMode('Texto inteiramente manual.','presencial'),'Texto inteiramente manual.');
});
test('a missing inspection date never uses the date of loss',()=>{
  const text=E.defaultText('inspection',{lossDate:'2026-08-03'},E.defaults());
  assert.match(text,/\[data da vistoria\]/);
  assert.doesNotMatch(text,/agosto|2026/);
});
