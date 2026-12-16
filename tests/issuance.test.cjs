const test=require('node:test');
const assert=require('node:assert/strict');
const {outline,filename,wordLists,filterBlocks,evidence,minutesState}=require('../fast_track/v06/issuance-0639.js');
const electrical=require('../fast_track/v06/electrical-0639.js');

test('Tópicos têm chaves permanentes e a escolha de um modelo não afeta o outro',()=>{
  const s={reportType:'electrical',hiddenSections:{electrical:['prior'],contingency:['coverage','inspection']}};
  const e=outline(s);
  assert.equal(e.title('8. SALVADOS'),'7. SALVADOS');
  assert.equal(e.title('12. DOCUMENTOS ANEXOS'),'11. DOCUMENTOS ANEXOS');
  assert.equal(e.title('4.1 LEVANTAMENTOS EM VISTORIA'),'4.1 LEVANTAMENTOS EM VISTORIA');
  s.reportType='contingency';
  const c=outline(s);
  assert.equal(c.title('4.2 LEVANTAMENTOS DOCUMENTAIS'),'3.1 LEVANTAMENTOS DOCUMENTAIS');
  assert.equal(c.html('<div class="doc-section">5. PARECER — CONTINUAÇÃO</div><p>5. Texto livre</p>'),
    '<div class="doc-section">4. PARECER — CONTINUAÇÃO</div><p>5. Texto livre</p>');
  assert.equal(c.has('coverage'),false);
  assert.equal(c.has('inspection'),false);
  assert.equal(c.has('evidence'),true);
});

test('Ocultar o tópico pai preserva anexos, dados e preferências dos subtópicos',()=>{
  const s={reportType:'electrical',hiddenSections:{electrical:['investigation','inspection']}};
  const list=[{title:'4. APURAÇÕES'},{title:'4.1 VISTORIA'},{kind:'photos'},{title:'4.2 DOCUMENTOS'},{kind:'image'},{title:'5. PARECER'}];
  assert.deepEqual(filterBlocks(s,list),list.slice(5));
  s.hiddenSections.electrical.shift();
  assert.deepEqual(filterBlocks(s,list),[list[0],...list.slice(3)]);
  assert.equal(outline(s).title('4.2 DOCUMENTOS'),'4.1 DOCUMENTOS');
  s.hiddenSections.electrical=[];
  assert.deepEqual(filterBlocks(s,list),list);
});

test('Ata independente inclui somente seis seções e o subtópico de vistoria',()=>{
  for(const reportType of ['electrical','contingency']){
    const layout=outline({reportType,hiddenSections:{[reportType]:['investigation','local','other','closing']}},true);
    assert.deepEqual(layout.entries.filter(x=>x.number).map(x=>[x.id,x.number]),[
      ['local','1'],['occurrence','2'],['investigation','3'],['inspection','3.1'],['other','4'],['dates','5'],['closing','6']]);
  }
});

test('Ata exclui assinatura pendente sem apagar a imagem ou alterar a assinatura padrão',()=>{
  const s={signatures:{claimant:'test1',regulator:'test2'},signatureDetails:{claimant:{needsReview:true}}};
  assert.deepEqual(minutesState(s).signatures,{claimant:null,regulator:'test2'});
  assert.equal(s.signatures.claimant,'test1');
});

test('Nomes de arquivos preservam acentos, priorizam HS e removem caracteres inválidos',()=>{
  const f={claimantName:'  Integrado   Fictício * / ',hsClaim:' sS123 ',insurerClaim:'90001'};
  assert.equal(filename(f),'S123 - INTEGRADO FICTÍCIO');
  assert.equal(filename({...f,hsClaim:'123'}),'S123 - INTEGRADO FICTÍCIO');
  assert.equal(filename({...f,hsClaim:''}),'90001 - INTEGRADO FICTÍCIO');
  assert.equal(filename({claimantName:f.claimantName}),'INTEGRADO FICTÍCIO');
  assert.equal(filename(f,true),'ATA DE VISTORIA - INTEGRADO FICTÍCIO');
  assert.equal(filename({claimantName:'Pessoa 00000000000',insurerClaim:'00000000000',claimantCpf:'00000000000'}),'PESSOA');
});

test('Listas do Word usam dois níveis de títulos e uma referência independente para os anexos',()=>{
  const lists=wordLists({LevelFormat:{DECIMAL:'decimal'},AlignmentType:{LEFT:'left'}});
  assert.deepEqual(lists.config[0].levels.map(l=>l.text),['%1.','%1.%2.']);
  for(const level of [0,1]){
    assert.deepEqual(lists.styles[level].paragraph.numbering,lists.heading(level).numbering);
    assert.equal(lists.styles[level].id,lists.heading(level).style);
    assert.notEqual(lists.annex.reference,lists.heading(level).numbering.reference);
  }
  assert.deepEqual(electrical.documentList({electrical:{documentsList:'1. Apólice\n 4) Ata\n\n9 – Laudos'}}),['Apólice','Ata','Laudos']);
});

test('Documento relacionado identificado por chave acompanha a reordenação e a troca de legenda',()=>{
  const source={id:'a',name:'Laudo.pdf'},image={id:'b',sourceId:'a',caption:'Trecho'};
  assert.equal(evidence([image,source])[0].caption,'Trecho — Laudo.pdf');
  source.caption='Parecer técnico';
  assert.equal(evidence([source,image])[1].caption,'Trecho — Parecer técnico');
  assert.equal(evidence([image])[0].caption,'Trecho');
  assert.equal(image.caption,'Trecho');
});
