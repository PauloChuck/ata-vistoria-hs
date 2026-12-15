const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {source,old,policy,html}=require('./nine-bases-fixture.cjs');
const fixture=require('./policies-fixture.cjs');
function api(){
  class DOMParser {parseFromString(h){return {querySelectorAll:()=>[...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>({textContent:m[1]}))};}}
  const ctx=vm.createContext({window:{},document:{getElementById:()=>null},DOMParser,crypto,TextEncoder,Blob},{codeGeneration:{strings:false,wasm:false}});
  for(const name of ['property','cooperators','risk-card','policies'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../fast_track/v06/'+name+'-0639.js'),'utf8'),ctx);
  const {FastTrackCooperators:C,FastTrackProperty:P,FastTrackRiskCard:R,FastTrackPolicies:L}=ctx.window;
  return {C,P,R,L,select:C._test.localSelection,rows:k=>C._test.adaptBase(k,source()[k],'demo').records};
}
test('six and nine source imports, unknown keys, alternate names and index migration',async()=>{
  const {C}=api();
  const a=await C.buildBase(html(old())),b=await C.buildBase(html({...source(),future:{}}),{name:'dados (7).html'});
  assert.equal(a.recognizedBases.length,6);
  assert.equal(b.recognizedBases.length,9);
  assert.equal(b.unknownBases[0],'future');
  assert.equal(b.fileName,'dados (7).html');
  for(const k of a.recognizedBases)assert.equal(a.counts[k],b.counts[k]);
  const previous={...b,importerVersion:'0.6.3.9',records:b.records.filter(r=>a.recognizedBases.includes(r.baseKey))};
  const next=await C._test.compatibleBase(previous);
  assert.equal(next.sha256,b.sha256);
  assert.equal(next.records.length,b.records.length);
  assert.equal(next.importerVersion,C.importerVersion);
  const retained=await C._test.compatibleBase({...previous,sourceHtml:''});
  assert.equal(retained.needsHtml,true);
  assert.equal(retained.records.length,previous.records.length);
  assert((await C._test.compatibleBase({...previous,sourceHtml:'<script>const DATA={}</script>'})).needsHtml);
  await assert.rejects(C.buildBase('<script>const DATA={avivar:runCode()}</script>'));
});
test('Somave keeps silo, annual production, lost profits and risk values distinct',()=>{
  const {rows,select,P,R}=api(),r=rows('somave')[0],s=select(r);
  assert.equal(r.capacity,'4000');assert.equal(r.area,'800');assert.equal(r.areaUnit,'m²');
  assert.match(r.installationCode,/Núcleo 5.*Galpão 1/);
  assert.match(r.localIdentification,/Fazenda 5.*Via de teste 5/);
  assert.equal(r.extraFields.find(x=>x.key==='lucrosCessantes').value,'123');
  assert.equal(r.extraFields.find(x=>x.key==='qtdAvesAnual').value,'35000');
  const t=P.totals(s.composition);
  assert.equal(t.fields.vrAnimals.amount,2000);assert.equal(t.fields.vrBuildings.amount,10000);
  const card=R.html({cooperatorSelection:s});
  assert.match(card,/VR ANIMAIS/);assert.match(card,/VR BENFEITORIAS/);
  assert.doesNotMatch(card,/LATITUDE|LUCROS|35.000/);
});
test('Somave resolves a positional row by column keys and never takes annual production as capacity',()=>{
  const {C}=api();
  const data={A:{nome:'Pessoa fictícia',colunas:['qtdAvesAnual','vrAves','galpao','vrAviarios'].map(key=>({key})),registros:[[12400,0,3,40000]]}};
  const r=C._test.adaptBase('somave',data,'test').records[0];
  assert.equal(r.vrAnimals,'0');assert.equal(r.vrBuildings,'40000');assert.equal(r.capacity,'');
  assert.equal(r.installationCode,'Galpão 3');
});
test('Avivar discards headers and grand totals structurally, preserving endorsements and valid partial rows',()=>{
  const {C,select,P}=api(),d=source().avivar;
  d.E={nome:'Total geral',inicial:[{area:300,vrAnimais:500}]};
  d.F={nome:'Cadastro válido',inicial:[{galpao:3,area:555,vrAnimais:77}],endossos:[{municipio:'Local X',valorAves:9,codigo:215}]};
  const {counts,records}=C._test.adaptBase('avivar',d,'demo');
  assert.equal(counts.cadastrosBrutos,6);assert.equal(counts.cadastros,3);
  assert.equal(counts.cabecalhosIgnorados,1);assert.equal(counts.totalizadoresIgnorados,2);
  assert.equal(records.length,6);assert(records.every(r=>r.recordType==='detail'));
  const [a,b,c,e]=records;
  assert.equal(a.personId,'80123');assert.equal(a.municipality,b.municipality);assert.equal(a.vrBuildings,'1025000.25');
  assert.equal(b.vrBuildings,'115000');assert.equal(b.vrAnimals,'24000');assert.equal(b.extraFields.find(x=>x.key==='valorAves').value,'4');
  assert.equal(records.at(-1).vrAnimals,'');
  assert.equal(c.vrAnimals,'');assert.equal(c.vrBuildings,'');assert.equal(P.totals(select(c).composition).count,0);
  assert.equal(e.personId,'999');assert.equal(e.reference,'Planilha de teste 03');
  const comp=select(a).composition;
  P.add(comp,[b]);
  assert.throws(()=>P.assign(comp,[b.id],{kind:'new',label:'Duplicada',applicable:true}),/versão/);
  P.assign(comp,[b.id],{kind:'unit',unitId:comp.units[0].id});
  assert.equal(P.totals(comp).fields.vrBuildings.amount,1025000.25);
});
test('Lar Suínos references remain searchable but never become units',()=>{
  const {rows,select,R}=api(),all=rows('larSuinos'),r=all[0];
  assert.equal(r.installationCode,'Granja 4 / Barracão 1');
  assert.equal(r.vrBuildings,'15000');
  for(const f of ['vrAnimals','latitude','longitude','capacity'])assert.equal(r[f],'');
  assert.equal(all.filter(a=>a.recordType==='reference').length,3);
  assert(all.filter(a=>a.recordType==='reference').every(a=>!a.installations.length && !a.vrBuildings && a.reference));
  const card=R.html({cooperatorSelection:select(r)});
  assert.match(card,/2018/);assert.match(card,/VR DA ESTRUTURA/);assert.doesNotMatch(card,/LATITUDE|CAPACIDADE|VR ANIMAIS/);
});
test('automatic association requires matching group, source, activity and validity',()=>{
  const {rows,select,L}=api();
  for(const [key,activity,group] of [['jagua','Aves de Corte','Jaguafrangos'],['somave','Aves de Corte','Somave'],['avivar','Aves de Corte','Avivar'],['larSuinos','Suínos','Lar']]){
    const s=fixture.state();s.cooperatorSelection=select(rows(key)[0]);
    const apply=d=>L.associateLocal(s,L.saveVersion(L.emptyRegistry(),d).registry);
    const right=policy(key,activity,group);
    s.fields.lossDate='';s.fields.lossTime='';
    assert.equal(apply(policy('lar','Aves de Corte','Lar')).status,'missing');
    assert.equal(apply(policy(key,activity,'Outra empresa')).status,'missing');
    assert.equal(apply(policy(key,'Incompatível',group)).status,'missing');
    assert.equal(apply(right).status,'applied');
    assert.equal(s.fields.policyNumber,'TEST-'+key);
    s.fields.lossDate='2001-01-01';assert.equal(apply(right).status,'missing');
    assert.equal(s.fields.insured,'');assert.equal(s.fields.broker,'');assert.equal(s.contract,null);
  }
});

test('one explicit source supplies both VRs without inferring a property total or an installation',()=>{
  const {C,select,P,R}=api();
  const row={municipio:'Município de teste',maximoAves:200,valorBenfeitoria:5234,valorAves:182};
  const input={A:{nome:'Integrado de teste',inicial:[row],endossos:[{...row,valorAves:400}]}};
  const [a,b]=C._test.adaptBase('jagua',input,'demo').records;
  const s=select(a),c=s.composition;
  assert.equal(s.confirmed.localIdentification,row.municipio);
  assert.equal(s.confirmed.vrAnimals,'182');
  assert.equal(s.confirmed.vrBuildings,'5234');
  assert.equal(s.confirmed.capacity,'200');
  assert.equal(P.totals(c).scope,'VR do registro selecionado');
  assert.equal(c.units.length,0);
  const card=R.html({cooperatorSelection:s});
  assert.match(card,/VR BENFEITORIAS/);assert.match(card,/VR ANIMAIS/);
  assert.match(card,/182,00/);assert.doesNotMatch(card,/400,00/);
  P.add(c,[b]);P.sync(s);
  assert.equal(P.totals(s.composition).fields.vrAnimals.amount,null);
  assert.equal(s.confirmed.vrBuildings,'');assert.equal(s.confirmed.vrAnimals,'');
  const unitId=P.assign(s.composition,[a.id],{kind:'new',label:'Instalação A',applicable:true});
  P.assign(s.composition,[b.id],{kind:'unit',unitId});P.sync(s);
  assert.equal(P.totals(s.composition).count,1);
  assert.equal(s.confirmed.vrAnimals,'182');
});
test('unknown VRs, zero and whole-property values stay distinct on selection',()=>{
  const {select,rows}=api();
  const r=rows('jagua')[0];
  const s=select({...r,vrAnimals:'0',vrBuildings:''});
  assert.equal(s.confirmed.vrAnimals,'0');assert.equal(s.confirmed.vrBuildings,'');
  const total=select({...r,raw:{...r.raw,totalPropriedade:true}});
  assert.equal(total.confirmed.vrAnimals,'');assert.equal(total.confirmed.vrBuildings,'');
});
