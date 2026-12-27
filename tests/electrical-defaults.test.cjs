const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../fast_track/v06/electrical-0639.js');

const fresh=fields=>E.normalize({reportType:'electrical',fields:{...fields}});
const clone=s=>JSON.parse(JSON.stringify(s));

test('a causa depende de indicação no laudo e aceita as seis sugestões',()=>{
  const state=E.normalize({reportType:'electrical',fields:{},contract:{cause:'vento'},electrical:{occurrenceChoice:'voltage'}});
  assert.equal(state.fields.documentaryNarrative,E.DOCUMENTARY);
  assert.doesNotMatch(state.fields.documentaryNarrative,/concessionária|sobretensão|\[/i);
  assert.equal(E.CAUSES.length,6);
  for(const cause of E.CAUSES){
    E.setTechnicalCause(state,cause.toUpperCase()+'.');
    assert.equal(state.fields.documentaryNarrative,'Conforme os laudos técnicos apresentados, os danos foram gerados por '+cause+' da concessionária.');
    assert.equal(E.normalize(clone(state)).fields.documentaryNarrativeMode,'default');
  }
  E.setTechnicalCause(state,'');
  assert.equal(state.fields.documentaryNarrative,E.DOCUMENTARY);
  assert.equal(state.contract.cause,'vento');
});

test('causa livre não atribui automaticamente falha interna à distribuidora',()=>{
  const s=fresh();
  for(const text of ['curto-circuito interno no motor','falha de isolação no quadro da propriedade']){
    E.setTechnicalCause(s,text);
    assert.equal(s.fields.documentaryNarrative,'Conforme os laudos técnicos apresentados, os danos foram gerados por '+text+'.');
  }
  for(const suffix of [' da concessionária',' da concessionária da concessionária.']){
    E.setTechnicalCause(s,'pico de tensão na rede elétrica'+suffix);
    assert.match(s.fields.documentaryNarrative,/rede elétrica da concessionária\.$/);
  }
  E.setTechnicalCause(s,'[CAUSA DO SINISTRO]');
  assert.equal(s.fields.documentaryNarrative,E.DOCUMENTARY);
  const draft='Conforme os laudos técnicos apresentados, os danos foram gerados por [CAUSA DO SINISTRO] da concessionária.';
  s.fields.documentaryNarrative=draft;
  assert.equal(E.documentaryForReport(s),E.DOCUMENTARY);
  assert.equal(s.fields.documentaryNarrative,draft);
});

test('um parecer automático favorável não é aplicado a decisões incompatíveis',()=>{
  const old='Mediante exposto e com base nas informações acima citadas, análise dos danos em vistoria e informações contidas em laudo técnico apresentado, indicamos o deferimento do processo, enquadrando-o na cobertura de DANOS ELÉTRICOS contratada na apólice vigente.';
  for(const coverageDecision of ['sem_amparo','indeferido','sem_cobertura','parcial','pendente']){
    const s=fresh({coverageDecision});
    assert.equal(s.fields.regulatorOpinion,'');
    assert.equal(E.newNarratives({coverageDecision},{}).regulatorOpinion,'');
    for(const prior of [old,E.OPINION]){
      const reopened=fresh({coverageDecision,regulatorOpinion:prior,regulatorOpinionMode:'default'});
      assert.equal(reopened.fields.regulatorOpinion,'');
      assert.equal(E.opinionText({coverageDecision,regulatorOpinion:prior}),'');
    }
    assert.equal(fresh({coverageDecision,regulatorOpinion:'Análise individual.'}).fields.regulatorOpinion,'Análise individual.');
  }
  const active=fresh();
  active.fields.coverageName='Sem cobertura';
  E.syncAutomatic(active);
  assert.equal(active.fields.regulatorOpinion,'');
  active.fields.coverageName='Danos Elétricos';
  E.syncAutomatic(active);
  assert.equal(active.fields.regulatorOpinion,E.OPINION);
  assert.equal(fresh({coverageDecision:'amparado'}).fields.regulatorOpinion,E.OPINION);
  assert.equal(fresh({regulatorOpinion:old}).fields.regulatorOpinion,old);
});

test('texto anterior sem modo e alterações intencionais ficam intactos até restauração expressa',()=>{
  const s=fresh({documentaryNarrative:'Transcrição anterior.',regulatorOpinion:'Conclusão personalizada.'});
  E.setTechnicalCause(s,E.CAUSES[0]);
  assert.equal(s.fields.documentaryNarrative,'Transcrição anterior.');
  E.switchType(s,'contingency',{documentaryNarrative:'Contingência'});
  E.setTechnicalCause(s,'Outra causa');
  assert.equal(s.fields.documentaryNarrative,'Contingência');
  E.switchType(s,'electrical',{});
  assert.equal(s.fields.documentaryNarrative,'Transcrição anterior.');
  assert.equal(s.electrical.technicalCause,E.CAUSES[0]);
  E.setTechnicalCause(s,E.CAUSES[1],{restore:true});
  assert.equal(s.fields.documentaryNarrative,E.documentaryText(s.electrical));
  assert.equal(s.fields.regulatorOpinion,'Conclusão personalizada.');
});

test('campos vazios só recebem o padrão quando não há sinal de edição manual',()=>{
  for(const mode of [undefined,'custom']){
    const s=E.normalize({reportType:'electrical',fields:{documentaryNarrative:'',documentaryNarrativeMode:mode,regulatorOpinion:'',regulatorOpinionMode:mode},electrical:{documentsList:'',documentsListMode:mode}});
    assert.equal(s.fields.documentaryNarrative,mode?'':E.DOCUMENTARY);
    assert.equal(s.fields.regulatorOpinion,mode?'':E.OPINION);
    assert.deepEqual(E.documentList(s),mode?[]:E.DOCUMENTS);
  }
});
