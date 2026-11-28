/* Report models and electrical-case data. No private policy or document is bundled. */
(function(root) {
  'use strict';
  const TYPE = 'electrical';
  const TEXT_KEYS = ['occurrenceNarrative','occurrenceNarrativeMode','occurrenceNarrativeDate','inspectionNarrative','inspectionNarrativeMode','inspectionNarrativeDate','documentaryNarrative','regulatorOpinion','regulatorOpinionMode'];
  const OPINION = 'Mediante exposto e com base nas informações acima citadas, análise dos danos em vistoria e informações contidas em laudo técnico apresentado, indicamos o deferimento do processo, enquadrando-o na cobertura de DANOS ELÉTRICOS contratada na apólice vigente.';
  const DOCUMENTS = ['Apólice de Seguros','Ata de Vistoria assinada','Laudos / Orçamentos / Notas Fiscais','Formulário PF Sompo','Comprovante de endereço','Documento do Segurado','Dados Bancários','Termo de Aviso à Concessionária e Protocolo de Reclamação'];
  const DOCUMENTARY = 'Conforme laudo técnico apresentado pela empresa reparadora, os danos aos equipamentos estão relacionados à sobretensão na rede da concessionária.';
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
    return {inspectionMode:'presencial',propertyDescription:'',technicalConclusion:'',priorClaims:'not_consulted',priorClaimsReference:'',priorClaimsNotes:'',salvage:'',salvageDescription:'',recoveryOpinion:'',inspectionRequestDate:'',lastDocumentDate:'',documentsList:DOCUMENTS.join('\n'),documents:[],utility:{name:'',unit:'',protocol:'',protocolDate:'',occurrenceDate:'',description:'',response:'',declarantName:'',declarantDocument:'',attachments:[]}};
  }
  function ensure(state) {
    state.reportType=isElectrical(state)?TYPE:'contingency';
    state.modelNarratives ||= {};
    const base=defaults(),saved=state.electrical || {};
    state.electrical={...base,...saved,documents:Array.isArray(saved.documents)?saved.documents:[],utility:{...base.utility,...saved.utility,attachments:Array.isArray(saved.utility?.attachments)?saved.utility.attachments:[]}};
    state.electrical.occurrenceChoice=Object.hasOwn(OCCURRENCES,saved.occurrenceChoice)?saved.occurrenceChoice:'';
    state.electrical.recoveryIndicated=['sim','nao'].includes(saved.recoveryIndicated)?saved.recoveryIndicated:'';
    state.electrical.recoveryOpinionMode=saved.recoveryOpinionMode || (saved.recoveryOpinion?'custom':'default');
    return state;
  }
  function defaultText(kind, fields, electrical) {
    if(kind==='occurrence') {
      const name=clean(fields.claimantName),when=validDate(fields.lossDate)?longDate(fields.lossDate):'';
      return `Conforme relato prestado pelo cooperado${name?' '+name:''}${when?', no dia '+when:''}, ${OCCURRENCES[electrical?.occurrenceChoice] || ''}`;
    }
    return `Em vistoria ${electrical?.inspectionMode==='remota'?'remota':'presencial'} realizada no dia ${longDate(fields.inspectionDate) || '[data da vistoria]'}, foram levantadas as informações e os danos descritos a seguir.`;
  }
  function syncAutomatic(state) {
    if(!isElectrical(state))return;
    const f=state.fields,e=state.electrical;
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
    return {occurrenceNarrative:defaultText('occurrence',fields,electrical),occurrenceNarrativeMode:'default',occurrenceNarrativeDate:fields.lossDate || '',inspectionNarrative:defaultText('inspection',fields,electrical),inspectionNarrativeMode:'default',inspectionNarrativeDate:fields.inspectionDate || '',documentaryNarrative:DOCUMENTARY,regulatorOpinion:OPINION,regulatorOpinionMode:'default'};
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
        state.fields[kind+'Narrative']=next===TYPE?defaultText(kind,state.fields,state.electrical):root.FastTrackV06Report[kind+'Text'](state.fields[key]);
        state.fields[kind+'NarrativeDate']=state.fields[key] || '';
      }
    }
    if(next===TYPE)initializeOpinion(state);
    return true;
  }
  function initializeOpinion(state) {
    const f=state.fields;
    if(!clean(f.regulatorOpinion) && f.regulatorOpinionMode!=='custom'){f.regulatorOpinion=OPINION;f.regulatorOpinionMode='default';}
  }
  function documentList(state) {
    return String(state.electrical?.documentsList ?? DOCUMENTS.join('\n')).split(/\r?\n/).map(line=>line.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);
  }
  function normalize(state) {
    ensure(state);
    if(isElectrical(state)) {
      const d=newNarratives(state.fields,state.electrical);
      for(const key of TEXT_KEYS)if(!Object.hasOwn(state.fields,key))state.fields[key]=d[key];
      for(const kind of ['occurrence','inspection'])if(state.fields[kind+'NarrativeMode']==='default') {
        state.fields[kind+'Narrative']=defaultText(kind,state.fields,state.electrical);
        state.fields[kind+'NarrativeDate']=state.fields[kind==='occurrence'?'lossDate':'inspectionDate'] || '';
      }
      initializeOpinion(state);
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
    return [meta.type,meta.identification || doc.name,meta.issuer && 'Emitente: '+meta.issuer,meta.technician && 'Responsável técnico: '+meta.technician,meta.date && 'Data: '+date(meta.date),meta.receivedDate && 'Recebimento: '+date(meta.receivedDate),meta.version && 'Versão: '+meta.version,meta.used===false?'Versão anterior — preservada':null,(meta.equipmentIds || []).length?'Equipamentos: '+meta.equipmentIds.map(id=>equipmentLabel(state,id)).join('; '):'',meta.notes].filter(clean).join(' — ');
  }
  function attachments(state) {
    const e=state.electrical || {};
    return [...(e.documents || []),...(e.utility?.attachments || []),...(state.documents || [])].filter(d=>d.dataUrl).map(d=>documentLabel(d,state));
  }
  function termData(state) {
    const f=state.fields || {},u=state.electrical?.utility || {},override=clean(u.declarantName);
    return {name:override || clean(f.claimantName),document:override?clean(u.declarantDocument):clean(f.claimantCpf),address:clean(f.riskAddress),claim:clean(f.insurerClaim || f.hsClaim),utility:clean(u.name),unit:clean(u.unit),protocol:clean(u.protocol),protocolDate:u.protocolDate || '',occurrenceDate:u.occurrenceDate || f.lossDate || '',description:clean(u.description) || clean(f.occurrenceNarrative),city:clean(f.reportCity),issueDate:f.reportDate || '',response:clean(u.response),equipment:equipment(state).map(item=>({description:[item.quantity,item.unit,item.description].filter(clean).join(' '),damage:clean(item.electrical?.defect)}))};
  }
  function termErrors(state) {
    const t=termData(state),errors=[];
    for(const [k,label] of Object.entries({name:'Nome do declarante',document:'CPF/CNPJ do declarante',address:'Endereço da propriedade',claim:'Número do sinistro',utility:'Concessionária',unit:'Unidade consumidora',protocol:'Número do protocolo',description:'Descrição da comunicação',city:'Local de emissão'}))if(!t[k])errors.push(label);
    if(t.document && ![11,14].includes(t.document.replace(/\D/g,'').length))errors.push('CPF/CNPJ do declarante com 11 ou 14 dígitos');
    for(const [k,label] of Object.entries({protocolDate:'Data do protocolo',occurrenceDate:'Data da ocorrência comunicada',issueDate:'Data de emissão'}))if(!validDate(t[k]))errors.push(label);
    if(!t.equipment.length)errors.push('Relação dos equipamentos');
    return errors;
  }
  function termBlocks(state) {
    const t=termData(state);
    return [
      {kind:'text',title:'TERMO DE AVISO À CONCESSIONÁRIA',text:''},
      {kind:'table',rows:[['Nome do declarante',t.name],['CPF/CNPJ',t.document],['Endereço',t.address],['Aviso de sinistro',t.claim],['Concessionária / unidade consumidora',[t.utility,t.unit].filter(clean).join(' / ')],['Protocolo',t.protocol],['Data do protocolo',date(t.protocolDate)],['Data da ocorrência comunicada',date(t.occurrenceDate)]],widths:[35,65]},
      {kind:'text',title:'INFORMAÇÕES DO PROTOCOLO',text:'Prezados senhores,\nRegistro a comunicação referente à ocorrência de '+date(t.occurrenceDate)+', na propriedade acima identificada, conforme o relato a seguir:\n'+t.description},
      {kind:'table',headers:['Equipamento','Dano informado'],rows:t.equipment.map(e=>[e.description,e.damage || 'Não informado']),widths:[60,40]},
      ...(t.response?[{kind:'text',text:'Resposta recebida: '+t.response}]:[]),
      {kind:'text',text:LEGAL},
      {kind:'text',text:t.city+', '+longDate(t.issueDate)+'.\nAtenciosamente,'},
      {kind:'declarant',name:t.name,document:t.document}
    ];
  }
  const api={TYPE,TEXT_KEYS,OPINION,DOCUMENTS,documentList,DOCUMENTARY,SALVAGE,RECOVERY,RECOVERY_FORM,OCCURRENCES,LEGAL,isElectrical,ensure,normalize,defaults,newNarratives,switchType,defaultText,syncAutomatic,chooseOccurrence,equipment,equipmentDetails,priorText,salvageText,chronology,documentLabel,attachments,termData,termErrors,termBlocks,validDate,date};
  root.FastTrackElectrical=api;
  if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

