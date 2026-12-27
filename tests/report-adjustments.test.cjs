const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../fast_track/v06/electrical-0639.js');
const clone=s=>JSON.parse(JSON.stringify(s));
const state=()=>({reportType:'electrical',fields:{claimantName:'Pessoa Sintética',lossDate:'2026-08-03'},damages:[{id:'motor',quantity:12,claimedTotal:13750,assessedTotal:12430}],contract:{coverageIds:['chosen']},signatures:{claimant:'synthetic'},cooperatorSelection:{composition:{distinct:true}}});
test('opinion initializes only electrical drafts and legacy blank fields without changing financial or contract data',()=>{
 const s=state(),before=clone(s);s.fields.regulatorOpinion='';E.normalize(s);
 assert.equal(s.fields.regulatorOpinion,'Mediante exposto, o evento está caracterizado pela cobertura de Danos Elétricos. Evento amparado pela apólice vigente.');
 for(const k of ['damages','contract','signatures','cooperatorSelection'])assert.deepEqual(s[k],before[k]);
 const c=state();c.reportType='contingency';c.fields.regulatorOpinion='Parecer da contingência';E.normalize(c);assert.equal(c.fields.regulatorOpinion,'Parecer da contingência');
});
test('existing opinions and deliberately empty edits survive normalize, backup and model switches',()=>{
 for(const value of ['Parecer manual sem deferimento.','']){
  const s=state();s.fields.regulatorOpinion=value;s.fields.regulatorOpinionMode='custom';E.normalize(s);E.syncAutomatic(s);assert.equal(s.fields.regulatorOpinion,value);
  const saved=E.normalize(clone(s));E.switchType(saved,'contingency',{regulatorOpinion:'Contingência'});E.switchType(saved,'electrical',{});assert.equal(saved.fields.regulatorOpinion,value);
 }
 const legacy=state();legacy.fields.regulatorOpinion='Parecer anterior';E.normalize(legacy);assert.equal(legacy.fields.regulatorOpinion,'Parecer anterior');
});
test('document list defaults to seven editable entries without asserting reception or requiring uploads',()=>{
 const s=state();E.normalize(s);
 assert.deepEqual(E.documentList(s),[
  'Apólice de Seguros','Ata de Vistoria do Sinistro','Laudos e Orçamentos','Comprovante de endereço',
  'Documento do Segurado','Dados Bancários','Termo de Aviso à Concessionária e Protocolo de Reclamação'
 ]);
 assert.deepEqual(E.documentList(s),E.DOCUMENTS);assert.deepEqual(s.electrical.documents,[]);assert.deepEqual(s.electrical.utility.attachments,[]);
 const before=clone(s);s.electrical.documentsList='1. Documento externo\n\n2) Informação ajustada\nAnexo adicional';E.normalize(s);assert.deepEqual(E.documentList(s),['Documento externo','Informação ajustada','Anexo adicional']);
 for(const k of ['damages','contract','signatures'])assert.deepEqual(s[k],before[k]);
 assert.equal(E.normalize(clone(s)).electrical.documentsList,s.electrical.documentsList);
 s.electrical.documentsList='';s.electrical.documentsListMode='custom';assert.deepEqual(E.documentList(E.normalize(clone(s))),[]);
});
test('legacy eight-document lists and custom edits survive reopening and switching models without mode flags',()=>{
 const prior=['Apólice de Seguros','Ata de Vistoria assinada','Laudos / Orçamentos / Notas Fiscais','Formulário PF Sompo','Comprovante de endereço','Documento do Segurado','Dados Bancários','Termo de Aviso à Concessionária e Protocolo de Reclamação'];
 for(const list of [prior,prior.map((item,i)=>i===3?'Declaração complementar de teste':item)]){
  const original=list.join('\n'),s=state();s.electrical={documentsList:original};
  const reopened=E.normalize(clone(s));
  E.switchType(reopened,'contingency',{});E.switchType(reopened,'electrical',{});
  assert.equal(reopened.electrical.documentsList,original);
  assert.deepEqual(E.documentList(reopened),list);
 }
});
