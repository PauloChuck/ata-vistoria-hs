/* Report models and electrical-case data. No private policy or document is bundled. */
(function(root) {
  'use strict';
  const TYPE = 'electrical';
  const inspection = root.FastTrackInspection || require('./inspection-0639.js');
  const TEXT_KEYS = ['occurrenceNarrative','occurrenceNarrativeMode','occurrenceNarrativeDate','inspectionNarrative','inspectionNarrativeMode','inspectionNarrativeDate','documentaryNarrative','documentaryNarrativeMode','regulatorOpinion','regulatorOpinionMode'];
  const PREVIOUS_OPINION = 'Mediante exposto e com base nas informações acima citadas, análise dos danos em vistoria e informações contidas em laudo técnico apresentado, indicamos o deferimento do processo, enquadrando-o na cobertura de DANOS ELÉTRICOS contratada na apólice vigente.';
  const CAUSES = [
    'sobretensão na rede elétrica',
    'oscilação de tensão na rede elétrica',
    'pico de tensão na rede elétrica',
    'instabilidade na rede de distribuição de energia elétrica',
    'surto de tensão na rede elétrica',
    'interrupção abrupta no fornecimento de energia elétrica'
  ];
  const DOCUMENTARY = 'A causa dos danos ainda não foi informada.';
  const OPINION = 'Mediante exposto, o evento está caracterizado pela cobertura de Danos Elétricos. Evento amparado pela apólice vigente.';
  const DOCUMENTS = ['Apólice de Seguros','Ata de Vistoria do Sinistro','Laudos e Orçamentos','Comprovante de endereço','Documento do Segurado','Dados Bancários','Termo de Aviso à Concessionária e Protocolo de Reclamação'];
  const SALVAGE = 'Os remanescentes do sinistro não possuem valor comercial de revenda e/ou possibilidade de reutilização.';
  const RECOVERY = 'Indicamos a verificação da possibilidade de ressarcimento contra a concessionária de energia elétrica.';
  const RECOVERY_FORM = 'Anexamos formulário com a numeração do protocolo registrado pelo segurado.';
  const OCCURRENCES = {
    lightning:'a região onde está localizada a propriedade rural foi atingida por chuva e descargas atmosféricas, com instabilidade no fornecimento de energia elétrica pela concessionária e danos aos equipamentos elétricos.',
    voltage:'foram observadas variações de tensão na rede de distribuição de energia elétrica da concessionária que atende à propriedade, com instabilidade no fornecimento e danos aos componentes elétricos.'
  };
  const LEGAL = 'Este termo registra a comunicação e os dados da ocorrência. A eventual solicitação de ressarcimento será analisada conforme a regulamentação aplicável ao caso, incluindo a Resolução Normativa ANEEL nº 1.000/2021 e o Módulo 9 do PRODIST, aprovado pela Resolução Normativa ANEEL nº 956/2021, quando aplicáveis. O registro não atesta o cumprimento de todos os requisitos nem conclui sobre a responsabilidade da distribuidora.';
  const clean = value => String(value ?? '').trim();
  const clone = value => JSON.parse(JSON.stringify(value));
  const isElectrical = state => state?.reportType === TYPE;
  const validDate = iso => { if(!/^\d{4}-\d{2}-\d{2}$/.test(iso || ''))return false; const d=new Date(iso+'T12:00:00Z');return !isNaN(d) && d.toISOString().slice(0,10)===iso; };
  const date = iso => validDate(iso) ? iso.split('-').reverse().join('/') : '';
  const longDate = iso => root.FastTrackV06Report?.longDate?.(iso) || date(iso);
  function defaults() {
    return {inspectionMode:'remota',propertyDescription:root.FastTrackIssuance?.propertyText || '',technicalCause:'',technicalConclusion:'',priorClaims:'not_consulted',priorClaimsReference:'',priorClaimsNotes:'',salvage:'',salvageDescription:'',recoveryOpinion:'',inspectionRequestDate:'',lastDocumentDate:'',documentsList:DOCUMENTS.join('\n'),documentsListMode:'default',documents:[],utility:{name:'',unit:'',protocol:'',protocolDate:'',occurrenceDate:'',description:'',response:'',declarantName:'',declarantDocument:'',attachments:[]}};
  }
  function ensure(state) {
    state.reportType=isElectrical(state)?TYPE:'contingency';
    state.modelNarratives ||= {};
    const base=defaults(),saved=state.electrical || {};
    state.electrical={...base,...saved,documents:Array.isArray(saved.documents)?saved.documents:[],utility:{...base.utility,...saved.utility,attachments:Array.isArray(saved.utility?.attachments)?saved.utility.attachments:[]}};
    if(saved.documentsListMode==='custom' && saved.documentsList==null)state.electrical.documentsList='';
    if(isElectrical(state))initializeDocuments(state.electrical);
    if(!saved.propertyDescription && !saved.propertyEdited)state.electrical.propertyDescription=base.propertyDescription;
    state.electrical.occurrenceChoice=Object.hasOwn(OCCURRENCES,saved.occurrenceChoice)?saved.occurrenceChoice:'';
    state.electrical.recoveryIndicated=['sim','nao'].includes(saved.recoveryIndicated)?saved.recoveryIndicated:'';
    state.electrical.recoveryOpinionMode=saved.recoveryOpinionMode || (saved.recoveryOpinion?'custom':'default');
    return state;
  }
  // Only a cause entered in the documentary section is a transcription of the report.
  const causeMarker=/\[\s*causa do sinistro\s*\]/i;
  function documentaryForReport(state) {
    const value=state.fields.documentaryNarrative || '';
    // Keep imported drafts intact, but never print an unfinished template.
    return causeMarker.test(value)?documentaryText(state.electrical):value;
  }
  function documentaryText(electrical) {
    const raw=clean(electrical?.technicalCause).replace(/\s+/g,' ').replace(/[.,;:!? ]+$/,'');
    if(!raw || causeMarker.test(raw))return DOCUMENTARY;
    const suggestion=CAUSES.find(c=>c===raw.toLocaleLowerCase('pt-BR'));
    const cause=suggestion || raw.replace(/(?:\s+da concessionária){2,}$/i,' da concessionária');
    const suffix=suggestion?' da concessionária':'';
    return 'Conforme os laudos técnicos apresentados, os danos foram gerados por '+cause+suffix+'.';
  }
  function setTechnicalCause(state,value,{restore=false}={}) {
    if(!isElectrical(state))return;
    const f=state.fields;
    state.electrical.technicalCause=value;
    if(restore || f.documentaryNarrativeMode!=='custom'){
      f.documentaryNarrative=documentaryText(state.electrical);
      f.documentaryNarrativeMode='default';
    }
  }
  function allowsStandardOpinion(fields) {
    const decision=clean(fields.coverageDecision).toLowerCase();
    if(decision && !['amparado','deferido','coberto'].includes(decision))return false;
    return !/^(?:sem (?:cobertura|amparo)|indeferid[oa]|negad[oa]|não (?:coberto|amparado))\b/i.test(clean(fields.coverageName));
  }
  function opinionText(fields) {
    const text=fields.regulatorOpinion ?? '';
    if(fields.regulatorOpinionMode==='custom' || allowsStandardOpinion(fields))return text;
    return [OPINION,PREVIOUS_OPINION].includes(clean(text))?'':text;
  }
  function initializeTexts(state) {
    const f=state.fields;
    const generated=documentaryText(state.electrical);
    if(f.documentaryNarrativeMode!=='custom'){
      if(!clean(f.documentaryNarrative))f.documentaryNarrative=generated;
      // Earlier backups do not distinguish a typed text from the old default.
      f.documentaryNarrativeMode=f.documentaryNarrative===generated?'default':'custom';
    }
    syncOpinion(f);
  }
  function syncOpinion(f) {
    if(f.regulatorOpinionMode!=='custom'){
      f.regulatorOpinion=opinionText(f);
      if(!clean(f.regulatorOpinion) && allowsStandardOpinion(f)){
        f.regulatorOpinion=OPINION;
        f.regulatorOpinionMode='default';
      }
    }
  }
  function initializeDocuments(electrical){
    if(!clean(electrical.documentsList) && electrical.documentsListMode!=='custom')electrical.documentsList=DOCUMENTS.join('\n');
  }
  function defaultText(kind, fields, electrical) {
    if(kind==='occurrence') {
      const name=clean(fields.claimantName),when=validDate(fields.lossDate)?longDate(fields.lossDate):'';
      return `Conforme relato prestado pelo cooperado${name?' '+name:''}${when?', no dia '+when:''}, ${OCCURRENCES[electrical?.occurrenceChoice] || ''}`;
    }
    return inspection.template(longDate(fields.inspectionDate),fields.inspectionMode || electrical?.inspectionMode,true);
  }
  function syncAutomatic(state) {
    if(!isElectrical(state))return;
    const f=state.fields,e=state.electrical;
    syncOpinion(f);
    if(f.occurrenceNarrativeMode==='default') {
      f.occurrenceNarrative=defaultText('occurrence',f,e);
      f.occurrenceNarrativeDate=f.lossDate || '';
    }
    if(e.recoveryOpinionMode==='default')e.recoveryOpinion=e.recoveryIndicated==='sim'?RECOVERY+(termErrors(state).length?'':'\n\n'+RECOVERY_FORM):'';
  }
  function chooseOccurrence(state,choice,{replace=false}={}) {
    ensure(state);
    if(!['',...Object.keys(OCCURRENCES)].includes(choice))return false;
    if(state.fields.occurrenceNarrativeMode==='custom' && !replace)return false;
    state.electrical.occurrenceChoice=choice;
    state.fields.occurrenceNarrativeMode='default';syncAutomatic(state);return true;
  }
  function newNarratives(fields,electrical) {
    return {occurrenceNarrative:defaultText('occurrence',fields,electrical),occurrenceNarrativeMode:'default',occurrenceNarrativeDate:fields.lossDate || '',inspectionNarrative:defaultText('inspection',fields,electrical),inspectionNarrativeMode:'default',inspectionNarrativeDate:fields.inspectionDate || '',documentaryNarrative:documentaryText(electrical),documentaryNarrativeMode:'default',regulatorOpinion:allowsStandardOpinion(fields)?OPINION:'',regulatorOpinionMode:'default'};
  }
  function switchType(state,type,contingencyDefaults) {
    ensure(state); const next=type===TYPE?TYPE:'contingency';
    if(next===state.reportType)return false;
    state.modelNarratives[state.reportType]=Object.fromEntries(TEXT_KEYS.map(k=>[k,state.fields[k] ?? '']));
    const target=state.modelNarratives[next] || (next===TYPE ? newNarratives(state.fields,state.electrical) : contingencyDefaults);
    Object.assign(state.fields,Object.fromEntries(TEXT_KEYS.map(k=>[k,clone(target[k] ?? '')])));state.reportType=next;
    for(const kind of ['occurrence','inspection']) {
      if(state.fields[kind+'NarrativeMode']==='default') {
        const key=kind==='occurrence'?'lossDate':'inspectionDate';
        state.fields[kind+'Narrative']=next===TYPE?defaultText(kind,state.fields,state.electrical):root.FastTrackV06Report[kind+'Text'](state.fields[key],kind==='inspection'?state.fields.inspectionMode:undefined);
        state.fields[kind+'NarrativeDate']=state.fields[key] || '';
      }
    }
    if(next===TYPE){initializeDocuments(state.electrical);initializeTexts(state);}
    return true;
  }
  const documentNumber=/^\s*(?:\d+[.)]\s*|\d+\s+[-–—]\s+)/;
  const hasDocumentNumber=line=>documentNumber.test(line);
  function documentList(state) {
    return String(state.electrical?.documentsList ?? DOCUMENTS.join('\n')).split(/\r?\n/).map(line=>line.replace(documentNumber, '').trim()).filter(Boolean);
  }
  function normalize(state) {
    ensure(state);
    if(isElectrical(state)) {
      const d=newNarratives(state.fields,state.electrical);
      for(const key of TEXT_KEYS)if(!Object.hasOwn(state.fields,key))state.fields[key]=state.fields[key+'Mode']==='custom'?'':d[key];
      for(const kind of ['occurrence','inspection'])if(state.fields[kind+'NarrativeMode']==='default') {
        state.fields[kind+'Narrative']=defaultText(kind,state.fields,state.electrical);
        state.fields[kind+'NarrativeDate']=state.fields[kind==='occurrence'?'lossDate':'inspectionDate'] || '';
      }
      initializeTexts(state);
      syncAutomatic(state);
    }
    return state;
  }
  function equipment(state) {return (state.damages || []).filter(item=>!item.electrical?.equipmentId);}
  function equipmentLabel(state,id) {return clean(state.damages?.find(item=>item.id===id)?.description) || 'Equipamento removido';}
  function equipmentDetails(item,state) {
    const e=item.electrical || {};
    const entries=[['Tipo',e.type],['Marca/modelo',[e.brand,e.model].filter(Boolean).join(' / ')],['Potência',[e.power,e.powerUnit].filter(Boolean).join(' ')],['Série',e.serial],['Aquisição/instalação',e.year],['Instalação',e.installation],['Dano constatado',e.defect],['Situação',e.status],['Possibilidade de reparo',e.repair],['Garantia documentada',e.warranty],['Componentes danificados',e.components]];
    if(e.equipmentId)entries.unshift(['Equipamento relacionado',equipmentLabel(state,e.equipmentId)]);
    return entries.filter(([,v])=>clean(v)).map(([k,v])=>k+': '+v).join('\n');
  }
  function priorText(e) {return ({not_consulted:'Não consultado.',not_found:'Não localizado na fonte consultada.',found:'Sinistro anterior localizado.'}[e.priorClaims] || 'Não consultado.')+[e.priorClaimsReference,e.priorClaimsNotes].filter(clean).map(v=>'\n'+v).join('');}
  function salvageText(e) {return e.salvage==='nao'?SALVAGE:e.salvage==='sim'?('Existem salvados.'+(clean(e.salvageDescription)?'\n'+e.salvageDescription:'')):'Informação não fornecida.';}
  function chronology(state) {
    const f=state.fields,e=state.electrical || {};
    return [['Data da ocorrência',f.lossDate],['Data do aviso',f.noticeDate],['Data da solicitação da vistoria',e.inspectionRequestDate],['Data do agendamento',f.scheduleDate],['Data da vistoria',f.inspectionDate],['Data do recebimento do último documento',e.lastDocumentDate],['Data da emissão do relatório',f.reportDate]].map(([k,v])=>[k,date(v) || 'Não informado']);
  }
  function documentLabel(doc,state) {
    const meta=doc.metadata || {};
    const source=state.electrical?.documents?.find(item=>item.id===meta.sourceId);
    return [meta.type,meta.identification || doc.name,source && 'Documento: '+(source.metadata?.identification || source.name),meta.issuer && 'Emitente: '+meta.issuer,meta.technician && 'Responsável técnico: '+meta.technician,meta.date && 'Data: '+date(meta.date),meta.receivedDate && 'Recebimento: '+date(meta.receivedDate),meta.version && 'Versão: '+meta.version,meta.used===false?'Versão anterior — preservada':null,(meta.equipmentIds || []).length?'Equipamentos: '+meta.equipmentIds.map(id=>equipmentLabel(state,id)).join('; '):'',meta.notes].filter(clean).join(' — ');
  }
  function attachments(state) {
    const e=state.electrical || {};
    return [...(e.documents || []),...(e.utility?.attachments || []),...(state.documents || [])].filter(d=>d.dataUrl).map(d=>documentLabel(d,state));
  }
  // Term choices are keyed by damage id and are independent of settlement data.
  function termOptions(state) {
    const u=state.electrical?.utility || {};
    return u.term || {};
  }
  function termIdentity(state) {
    const f=state.fields || {};
    return [clean(f.claimantName).normalize('NFC').replace(/\s+/g,' ').toLocaleUpperCase('pt-BR'),clean(f.claimantCpf).replace(/\D/g,'')].join('|');
  }
  function prepareTerm(state) {
    ensure(state);
    const u=state.electrical.utility,identity=termIdentity(state);
    u.term ||= {version:1,selectedIds:null,itemEdits:{},signatureMode:'current'};
    const t=u.term;
    // Keep old text in backups, but never apply another person's overrides/signature.
    if(t.person && t.person!==identity) {
      t.previousIdentity={person:t.person,declarantName:u.declarantName,declarantDocument:u.declarantDocument};
      u.declarantName='';u.declarantDocument='';t.signatureMode='manual';
    }
    t.person=identity;t.itemEdits ||= {};
    if(!Array.isArray(t.selectedIds))t.selectedIds=defaultTermIds(state);
    t.selectedIds=[...new Set(t.selectedIds.map(String))];
    return t;
  }
  function defaultTermIds(state) {
    return equipment(state).filter(item=>['type','brand','model','serial','power','defect'].some(k=>clean(item.electrical?.[k]))).map(item=>String(item.id));
  }
  function termItems(state) {
    const t=termOptions(state),ids=Array.isArray(t.selectedIds)?t.selectedIds:defaultTermIds(state);
    return (state.damages || []).map(item=>{
      const edit=t.itemEdits?.[item.id] || {},e=item.electrical || {};
      return {id:String(item.id),selected:ids.includes(String(item.id)),quantity:[item.quantity,item.unit].filter(v=>clean(v)).join(' '),
        original:clean(item.description),brandModel:[e.brand,e.model].filter(clean).join(' / '),linkedTo:e.equipmentId || '',
        description:Object.hasOwn(edit,'description')?clean(edit.description):[item.description,[e.brand,e.model].filter(clean).join(' / ')].filter(clean).join(' — '),
        damage:Object.hasOwn(edit,'damage')?clean(edit.damage):clean(e.defect)};
    });
  }
  function termNarrative(state) {
    const u=state.electrical?.utility || {},f=state.fields || {};
    if(u.communicationMode==='custom')return String(u.communicationText ?? '');
    const when=date(u.occurrenceDate || f.lossDate),story=clean(u.description) || clean(f.occurrenceNarrative);
    return ['Prezados senhores,','Comunico a ocorrência'+(when?' de '+when:'')+' no local acima identificado e os danos relacionados a seguir.',story].filter(Boolean).join('\n');
  }
  function termData(state) {
    const f=state.fields || {},u=state.electrical?.utility || {},options=termOptions(state);
    const samePerson=!options.person || options.person===termIdentity(state),override=samePerson?clean(u.declarantName):'';
    const name=override || clean(f.claimantName),document=samePerson?(override?clean(u.declarantDocument):clean(u.declarantDocument)||clean(f.claimantCpf)):clean(f.claimantCpf);
    const personMatches=name.normalize('NFC').replace(/\s+/g,' ').toLocaleUpperCase('pt-BR')===clean(f.claimantName).normalize('NFC').replace(/\s+/g,' ').toLocaleUpperCase('pt-BR') && document.replace(/\D/g,'')===clean(f.claimantCpf).replace(/\D/g,'');
    const signature=options.signatureMode!=='manual' && samePerson && personMatches?root.FastTrackSignatures?.get?.(state,'claimant'):null;
    return {name,document,address:clean(f.riskAddress),claim:clean(f.insurerClaim),utility:clean(u.name),unit:clean(u.unit),protocol:clean(u.protocol),protocolDate:u.protocolDate || '',occurrenceDate:u.occurrenceDate || f.lossDate || '',description:termNarrative(state),city:clean(f.reportCity),issueDate:f.reportDate || '',response:clean(u.response),notes:clean(u.notes),signature:signature || null,equipment:termItems(state).filter(item=>item.selected)};
  }
  function termErrors(state) {
    const t=termData(state),errors=[];
    for(const [k,label] of Object.entries({name:'Nome do declarante',document:'CPF/CNPJ do declarante',address:'Endereço da propriedade',claim:'Número do sinistro da seguradora',utility:'Concessionária',protocol:'Número do protocolo',description:'Texto da comunicação',city:'Local de emissão'}))if(!t[k])errors.push(label);
    if(t.document && ![11,14].includes(t.document.replace(/\D/g,'').length))errors.push('CPF/CNPJ do declarante com 11 ou 14 dígitos');
    for(const [k,label] of Object.entries({protocolDate:'Data do protocolo',occurrenceDate:'Data da ocorrência comunicada',issueDate:'Data de emissão'}))if(!validDate(t[k]))errors.push(label);
    if(!t.equipment.length)errors.push('Seleção dos itens do termo');
    t.equipment.forEach((item,i)=>{if(!item.description)errors.push('Descrição do item '+(i+1));if(!item.damage)errors.push('Dano ocasionado no item '+(i+1));});
    return errors;
  }
  function termFilename(state) {
    const t=termData(state),safe=v=>clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'_').replace(/^_+|_+$/g,'');
    return ['Termo_Aviso_Concessionaria',safe(t.claim)||'Sinistro_nao_informado',safe(t.name)||'Declarante_nao_informado'].join('_');
  }
  function termBrand(state) {
    const sompo=/\bSOMPO\b/i.test(clean(state.fields?.insurer));
    return sompo?{name:'SOMPO Seguros',logo:'v06/term-sompo.png?rev=0639.14',website:'www.sompo.com.br'}:{name:'Horizon Servitas',logo:root.FastTrackV06Report?.ASSETS.logo,website:'www.horizonservitas.com'};
  }
  function termBlocks(state) {
    const t=termData(state),shown=v=>clean(v)||'Não informado';
    return [
      {kind:'text',title:'TERMO DE AVISO À CONCESSIONÁRIA',text:''},
      {kind:'table',rows:[['Nome do segurado/cooperado declarante',shown(t.name)],['CPF/CNPJ',shown(t.document)],['Endereço',shown(t.address)],['Aviso de sinistro nº',shown(t.claim)],['Concessionária',shown(t.utility)],['Protocolo nº',shown(t.protocol)],['Data do protocolo',shown(date(t.protocolDate))],...(t.unit?[['Unidade consumidora',t.unit]]:[]),['Data da ocorrência',shown(date(t.occurrenceDate))]],widths:[37,63],termIdentification:true},
      {kind:'text',title:'INFORMAÇÕES DO PROTOCOLO',text:t.description},
      {kind:'table',headers:['Qtd. / un.','Equipamento / item','Dano ocasionado'],rows:t.equipment.map(e=>[shown(e.quantity),shown(e.description),shown(e.damage)]),widths:[15,47,38],termItems:true},
      ...(t.notes?[{kind:'text',text:'Observações: '+t.notes}]:[]),
      ...(t.response?[{kind:'text',text:'Resposta informada: '+t.response}]:[]),
      {kind:'text',text:LEGAL},
      {kind:'declarant',closing:[t.city,longDate(t.issueDate)].filter(Boolean).join(', ')+(t.city||t.issueDate?'.':'')+'\nAtenciosamente,',name:shown(t.name),document:shown(t.document),signature:t.signature}
    ];
  }
  const api={TYPE,TEXT_KEYS,CAUSES,documentaryText,documentaryForReport,setTechnicalCause,opinionText,OPINION,DOCUMENTS,hasDocumentNumber,documentList,DOCUMENTARY,SALVAGE,RECOVERY,RECOVERY_FORM,OCCURRENCES,LEGAL,isElectrical,ensure,normalize,defaults,newNarratives,switchType,defaultText,syncAutomatic,chooseOccurrence,equipment,equipmentLabel,equipmentDetails,priorText,salvageText,chronology,documentLabel,attachments,termOptions,termIdentity,prepareTerm,defaultTermIds,termItems,termNarrative,termData,termErrors,termFilename,termBrand,termBlocks,validDate,date};
  root.FastTrackElectrical=api;
  if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

