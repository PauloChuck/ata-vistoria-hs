(() => {
  'use strict';
  const E=window.FastTrackElectrical,R=window.FastTrackV06Report,esc=R.esc;
  let api,printingTerm=false,pdfLibrary;
  const state=()=>api.getState(),el=id=>document.getElementById(id);
  const field=(key,label,{type='text',options,area=false,scope=''}={})=>{
    const id='de-'+scope.replaceAll('.','-')+key,attr=scope==='utility.'?'data-de-utility':'data-de-field';
    const control=options?`<select id="${id}" ${attr}="${key}">${options.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select>`:area?`<textarea id="${id}" ${attr}="${key}" rows="3"></textarea>`:`<input id="${id}" type="${type}" ${attr}="${key}">`;
    return `<div><label class="field" for="${id}">${label}</label>${control}</div>`;
  };
  const options=(...labels)=>[['','Não informado'],...labels.map(x=>[x,x])];
  function mount() {
    const first=document.querySelector('[data-step="1"] .inline-actions');
    first.insertAdjacentHTML('afterend','<label class="field" for="reportType">Tipo de relatório</label><select id="reportType"><option value="contingency">Contingência</option><option value="electrical">Danos Elétricos</option></select>');
    el('occurrenceNarrativeEditor').insertAdjacentHTML('beforebegin',`<div data-electrical-only>${field('propertyDescription','Descrição da propriedade / local',{area:true})}</div>`);
    el('occurrenceNarrative').insertAdjacentHTML('beforebegin','<div data-electrical-only class="electrical-occurrence-cards" role="group" aria-label="Relato da ocorrência"><button type="button" data-occurrence-choice="lightning" aria-pressed="false">Descarga atmosférica</button><button type="button" data-occurrence-choice="voltage" aria-pressed="false">Oscilação na rede</button></div>');
    const inspection=el('inspectionNarrative').closest('.narrative-editor');
    inspection.insertAdjacentHTML('beforebegin',`<div data-electrical-only>${field('inspectionMode','Modalidade de vistoria',{options:[['presencial','Presencial'],['remota','Remota']]})}</div>`);
    const evidence=el('causeEvidenceList').closest('.opinion-evidence-panel');
    // The narrative remains in its existing editor. Contingency attachments keep their original interface.
    for(const node of [...evidence.children].filter(n=>n.tagName==='H4'||n.classList.contains('helper')||n.id==='causeEvidenceInput'||n.id==='causeEvidenceList'||n.tagName==='BUTTON'))node.setAttribute('data-contingency-only','');
    evidence.insertAdjacentHTML('beforeend',`<div data-electrical-only><p class="helper">Texto padrão editável; não representa leitura automática dos laudos.</p>${field('technicalConclusion','Conclusão apresentada pela assistência técnica',{area:true})}<h4>Documentos técnicos e evidências</h4><p class="helper">Guarde os originais e selecione as páginas que entrarão no relatório. Anexos não acrescentam itens ou valores à apuração.</p><label class="btn secondary file-button">Anexar laudo, orçamento, nota ou evidência<input id="electricalDocumentInput" type="file" multiple></label><div id="electricalDocumentMessage" role="status"></div><div id="electricalDocumentList"></div></div>`);
    document.querySelector('[data-step="5"] h3').insertAdjacentHTML('beforebegin',`<div data-electrical-only><h3>Sinistros anteriores</h3>${field('priorClaims','Consulta de sinistros anteriores',{options:[['not_consulted','Não consultado'],['not_found','Não localizado na fonte consultada'],['found','Localizado']]})}<details><summary>Referência e observações</summary>${field('priorClaimsReference','Fonte / referência consultada')}${field('priorClaimsNotes','Observações',{area:true})}</details><h3>Salvados</h3>${field('salvage','Existem salvados?',{options:[['','Selecione'],['sim','Sim'],['nao','Não']]})}<div id="electricalSalvageDescription">${field('salvageDescription','Descrição dos salvados',{area:true})}</div><h3>Ressarcimento</h3>${field('recoveryIndicated','Indicar verificação de ressarcimento?',{options:[['','Selecione'],['sim','Sim'],['nao','Não']]})}${field('recoveryOpinion','Manifestação do regulador sobre eventual encaminhamento à seguradora',{area:true})}</div>`);
    el('regulatorOpinion').insertAdjacentHTML('afterend','<div data-electrical-only><h3>Documentos anexos ao processo</h3>'+field('documentsList','Lista de documentos do tópico 12',{area:true})+'<p class="helper">Um documento por linha. Ajuste a lista conforme o processo, incluindo documentos encaminhados fora do aplicativo.</p></div>');
    el('de-documentsList').rows=8;
    el('de-recoveryOpinion').insertAdjacentHTML('afterend','<p class="helper" id="electricalRecoveryHint">A menção ao formulário é incluída no texto automático quando os dados do termo estão completos. O texto pode ser ajustado livremente.</p>');
    el('chronologyWarning').insertAdjacentHTML('beforebegin',`<div data-electrical-only class="grid2">${field('inspectionRequestDate','Data da solicitação da vistoria',{type:'date'})}${field('lastDocumentDate','Data do recebimento do último documento',{type:'date'})}</div>`);
    el('reportPreview').insertAdjacentHTML('beforebegin',`<div data-electrical-only class="electrical-term"><details id="electricalTermPanel"><summary>Gerar termo de aviso à concessionária</summary><p class="helper">Documento separado. Confira os dados do chamado na emissão; eles não bloqueiam as etapas anteriores. O termo deixa espaço para a assinatura do declarante.</p><div class="grid2">${field('name','Nome da concessionária',{scope:'utility.'})}${field('unit','Unidade consumidora',{scope:'utility.'})}${field('protocol','Número do protocolo',{scope:'utility.'})}${field('protocolDate','Data de abertura do protocolo',{type:'date',scope:'utility.'})}${field('occurrenceDate','Data da ocorrência comunicada (usa a data do sinistro se vazia)',{type:'date',scope:'utility.'})}</div>${field('description','Descrição da comunicação (usa o relato da ocorrência se vazia)',{area:true,scope:'utility.'})}${field('response','Resposta recebida, quando disponível',{area:true,scope:'utility.'})}<details><summary>Declarante diferente do cooperado</summary><p class="helper">Se outra pessoa prestou a comunicação, informe seu nome e seu CPF/CNPJ. Deixe ambos vazios para utilizar o cooperado deste atendimento.</p>${field('declarantName','Nome do declarante',{scope:'utility.'})}${field('declarantDocument','CPF/CNPJ do declarante',{scope:'utility.'})}</details><label class="btn secondary file-button">Anexar protocolo ou resposta<input id="electricalProtocolInput" type="file" multiple></label><div id="electricalProtocolList"></div><div id="electricalTermMessage" role="status"></div><div class="actions"><button type="button" class="btn secondary" data-de-action="preview-term">Conferir termo</button><button type="button" class="btn primary" data-de-action="word-term">Gerar termo Word</button><button type="button" class="btn ok" data-de-action="pdf-term">Gerar termo PDF</button></div></details><div id="electricalTermPreview" class="report-preview" hidden></div></div>`);
    document.querySelector('[data-step="4"] .helper').textContent='Até seis fotografias por página, em duas colunas, conforme o espaço disponível. Cada fotografia deve possuir legenda.';
  }
  function render() {
    const s=E.ensure(state()),active=E.isElectrical(s);
    el('reportType').value=s.reportType;
    renderChoices();
    document.querySelectorAll('[data-electrical-only]').forEach(n=>n.hidden=!active);
    document.querySelectorAll('[data-contingency-only]').forEach(n=>n.hidden=active);
    for(const attr of ['data-de-field','data-de-utility'])document.querySelectorAll('['+attr+']').forEach(n=>{const data=attr==='data-de-utility'?s.electrical.utility:s.electrical;if(document.activeElement!==n)n.value=data[n.getAttribute(attr)] ?? '';});
    el('electricalSalvageDescription').hidden=s.electrical.salvage!=='sim';
    el('electricalTermPreview').hidden=true;
    renderDocuments();renderProtocols();
  }
  function renderChoices() {
    document.querySelectorAll('[data-occurrence-choice]').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.occurrenceChoice===state().electrical.occurrenceChoice)));
  }
  const selectOptions=(values,current)=>values.map(([v,t])=>`<option value="${esc(v)}"${v===current?' selected':''}>${esc(t)}</option>`).join('');
  function equipmentCard(item) {
    if(!E.isElectrical(state()))return '';
    const e=item.electrical || {},items=E.equipment(state()).filter(x=>x.id!==item.id),fields=[['type','Tipo de equipamento'],['brand','Marca'],['model','Modelo'],['power','Potência'],['powerUnit','Unidade da potência'],['serial','Número de série'],['year','Ano de aquisição / instalação'],['installation','Instalação da propriedade'],['defect','Defeito ou dano constatado'],['repair','Possibilidade de reparo'],['warranty','Garantia, quando documentada'],['components','Preservação dos componentes danificados']];
    return `<details class="electrical-equipment"><summary>Detalhes técnicos e vínculo com equipamento (opcionais)</summary><label class="field">Despesa relacionada a um equipamento</label><select data-equipment="equipmentId">${selectOptions([['','Este item é o próprio equipamento'],...items.map(x=>[x.id,x.description || 'Item sem descrição']),...(e.equipmentId&&!items.some(x=>x.id===e.equipmentId)?[[e.equipmentId,'Equipamento removido — escolha outro']]:[])],e.equipmentId || '')}</select><div class="grid2">${fields.map(([k,t])=>`<div><label class="field">${t}</label><input data-equipment="${k}" value="${esc(e[k] || '')}"></div>`).join('')}<div><label class="field">Situação</label><select data-equipment="status">${selectOptions(options('Aguardando avaliação','Em reparo','Reparado','Substituído'),e.status || '')}</select></div></div></details>`;
  }
  function documentCard(doc,index) {
    const m=doc.metadata || {},equipment=E.equipment(state());
    const input=(k,label,type='text')=>`<div><label class="field">${label}</label><input data-de-doc="${k}" type="${type}" value="${esc(m[k] || '')}"></div>`;
    return `<div class="dynamic-card electrical-document" data-document-id="${esc(doc.id)}"><div class="dynamic-head"><strong>${index+1}. ${esc(doc.name)}</strong><div class="small-actions"><button class="small-btn" data-de-action="download-document">Baixar original</button><button class="small-btn" data-de-action="version-document">Anexar nova versão</button><button class="small-btn danger" data-de-action="remove-document">Remover</button></div></div><div class="grid2">${input('type','Tipo do documento')}${input('identification','Identificação')}${input('issuer','Empresa emitente')}${input('technician','Responsável técnico')}${input('date','Data do documento','date')}${input('receivedDate','Data de recebimento','date')}${input('version','Identificação da versão')}</div><label class="signature-checkbox"><input type="checkbox" data-de-doc="used"${m.used!==false?' checked':''}>Utilizar esta versão no corpo do relatório</label><details><summary>Equipamentos relacionados e observações</summary><div class="electrical-links">${equipment.map(x=>`<label class="signature-checkbox"><input type="checkbox" data-de-link="${esc(x.id)}"${(m.equipmentIds || []).includes(x.id)?' checked':''}>${esc(x.description || 'Equipamento sem descrição')}</label>`).join('') || '<p>Nenhum equipamento cadastrado.</p>'}</div><label class="field">Observações / resumo técnico</label><textarea rows="3" data-de-doc="notes">${esc(m.notes || '')}</textarea></details><div class="actions"><button class="small-btn" data-de-action="prepare-pages">Selecionar páginas / imagem para o relatório</button></div><div class="electrical-pages">${(doc.pageCount?Array.from({length:doc.pageCount},(_,i)=>i+1):[]).map(n=>{const p=(doc.pages || []).find(p=>p.number===n);return `<label class="signature-checkbox"><input type="checkbox" data-de-page="${n}"${p?.selected?' checked':''}>Página ${n}</label>${p?.dataUrl?`<details><summary>Prévia da página ${n}</summary><img src="${esc(p.dataUrl)}" alt="Página ${n}" class="electrical-page-preview"></details>`:''}`;}).join('')}</div></div>`;
  }
  function renderDocuments(){el('electricalDocumentList').innerHTML=(state().electrical?.documents || []).map(documentCard).join('');}
  function renderProtocols(){el('electricalProtocolList').innerHTML=(state().electrical?.utility?.attachments || []).map(d=>`<div class="electrical-protocol-file" data-document-id="${esc(d.id)}"><span>${esc(d.name)}</span><button class="small-btn" data-de-action="download-protocol">Baixar original</button><button class="small-btn danger" data-de-action="remove-protocol">Remover</button></div>`).join('');}
  function message(text,id='electricalDocumentMessage'){el(id).textContent=text;el(id).className='notice info';}
  async function dataUrl(file) {return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});}
  async function addFiles(files,{protocol=false,versionOf=null}={}) {
    const current=state(),target=protocol?current.electrical.utility.attachments:current.electrical.documents;
    for(const file of files) {
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))).map(b=>b.toString(16).padStart(2,'0')).join('');
      const all=[...current.electrical.documents,...current.electrical.utility.attachments];
      if(all.some(d=>d.hash===hash)){message('Arquivo idêntico já anexado: '+file.name,protocol?'electricalTermMessage':undefined);continue;}
      const original=await dataUrl(file);
      if(state()!==current)return;
      const id=crypto.randomUUID(),previous=versionOf && target.find(d=>d.id===versionOf);
      const doc={id,name:file.name,mime:file.type || 'application/octet-stream',dataUrl:original,hash,pages:[],metadata:{used:true,equipmentIds:[],...(previous?{...previous.metadata,equipmentIds:[...(previous.metadata?.equipmentIds || [])],version:''}:{})},versionGroup:previous?.versionGroup || previous?.id || id,previousVersionId:previous?.id || ''};
      if(previous){previous.metadata ||= {};previous.metadata.used=false;}
      target.push(doc);
    }
    api.changed();renderDocuments();renderProtocols();
  }
  async function pdf(doc) {
    pdfLibrary ||= import('https://cdn.jsdelivr.net/npm/pdfjs-dist@5.6.205/build/pdf.min.mjs');
    const lib=await pdfLibrary;lib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@5.6.205/build/pdf.worker.min.mjs';
    const bytes=Uint8Array.from(atob(doc.dataUrl.split(',')[1]),c=>c.charCodeAt(0));
    return lib.getDocument({data:bytes,isEvalSupported:false,useSystemFonts:true}).promise;
  }
  async function preparePages(doc) {
    if(doc.mime==='application/pdf'||/\.pdf$/i.test(doc.name)) {const handle=await pdf(doc);try{doc.pageCount=handle.numPages;}finally{await handle.destroy();}}
    else if(doc.mime.startsWith('image/'))doc.pageCount=1;
    else throw Error('Para inserir páginas no corpo, anexe um PDF ou uma imagem. O arquivo original já está preservado no backup.');
    api.changed();renderDocuments();
  }
  async function selectPage(doc,number,selected) {
    doc.pages ||= [];let page=doc.pages.find(p=>p.number===number);
    if(!selected){if(page)page.selected=false;api.changed();return;}
    if(!page) {
      let image;
      if(doc.mime.startsWith('image/'))image=doc.dataUrl;
      else {
        const handle=await pdf(doc);
        try {const source=await handle.getPage(number),natural=source.getViewport({scale:1}),viewport=source.getViewport({scale:Math.min(2.5,2000/natural.width)}),canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);await source.render({canvasContext:canvas.getContext('2d'),viewport}).promise;image=canvas.toDataURL('image/jpeg',.94);}
        finally{await handle.destroy();}
      }
      page={number,dataUrl:image,selected:true};doc.pages.push(page);
    }
    page.selected=true;api.changed();renderDocuments();
  }
  async function pickFile(){return new Promise(resolve=>{const input=document.createElement('input');input.type='file';input.onchange=()=>resolve([...input.files]);input.oncancel=()=>resolve([]);input.click();});}
  function download(doc){const a=document.createElement('a');a.href=doc.dataUrl;a.download=doc.name;a.click();}
  async function term(action) {
    api.sync();const errors=E.termErrors(state());
    if(errors.length){message('Para gerar o termo, preencha: '+errors.join('; ')+'.','electricalTermMessage');el('electricalTermPanel').open=true;return;}
    message('Termo preparado com os dados deste atendimento. Confira antes de encaminhar.','electricalTermMessage');
    if(action==='word-term')return window.FastTrackElectricalReport.exportTermWord(state());
    const html=window.FastTrackElectricalReport.termHTML(state());
    if(action==='preview-term'){el('electricalTermPreview').innerHTML=html;el('electricalTermPreview').hidden=false;return;}
    printingTerm=true;el('printHost').innerHTML=html;window.print();
  }
  function init(hooks) {
    api=hooks;mount();
    document.querySelectorAll('[data-occurrence-choice]').forEach(button=>button.addEventListener('click',()=>{
      api.sync();
      const s=state(),choice=s.electrical.occurrenceChoice===button.dataset.occurrenceChoice?'':button.dataset.occurrenceChoice;
      const replace=s.fields.occurrenceNarrativeMode!=='custom' || window.confirm('Substituir o relato editado pelo texto desta opção?');
      if(replace && E.chooseOccurrence(s,choice,{replace:true})){el('occurrenceNarrative').value=s.fields.occurrenceNarrative;api.refreshNarrative();renderChoices();api.changed();}
    }));
    el('regulatorOpinion').addEventListener('input',()=>{if(E.isElectrical(state()))state().fields.regulatorOpinionMode='custom';});
    el('reportType').addEventListener('change',()=>api.switchType(el('reportType').value));
    el('electricalDocumentInput').addEventListener('change',async event=>{try{await addFiles([...event.target.files]);}catch(e){message(e.message);}finally{event.target.value='';}});
    el('electricalProtocolInput').addEventListener('change',async event=>{try{await addFiles([...event.target.files],{protocol:true});}catch(e){message(e.message,'electricalTermMessage');}finally{event.target.value='';}});
    document.addEventListener('input',event=>{
      const n=event.target,s=state();
      if(n.matches('[data-de-field],[data-de-utility]')) {
        const utility=n.hasAttribute('data-de-utility'),key=n.getAttribute(utility?'data-de-utility':'data-de-field'),recoveryBefore=s.electrical.recoveryOpinion;
        (utility?s.electrical.utility:s.electrical)[key]=n.value;
        if(key==='recoveryOpinion')s.electrical.recoveryOpinionMode='custom';
        E.syncAutomatic(s);
        if(key!=='recoveryOpinion')el('de-recoveryOpinion').value=s.electrical.recoveryOpinion;
        if(key==='inspectionMode' && s.fields.inspectionNarrativeMode==='default') {s.fields.inspectionNarrative=E.defaultText('inspection',s.fields,s.electrical);el('inspectionNarrative').value=s.fields.inspectionNarrative;}
        el('electricalSalvageDescription').hidden=s.electrical.salvage!=='sim';el('electricalTermPreview').hidden=true;api.changed({reportChanged:!utility || recoveryBefore!==s.electrical.recoveryOpinion});
      }
      if(n.matches('[data-equipment]')){const item=s.damages.find(d=>d.id===n.closest('.damage-card').dataset.id);item.electrical ||= {};item.electrical[n.dataset.equipment]=n.value;api.changed();}
      const card=n.closest('.electrical-document'),doc=card && s.electrical.documents.find(d=>d.id===card.dataset.documentId);
      if(doc && n.matches('[data-de-doc]')){doc.metadata ||= {};doc.metadata[n.dataset.deDoc]=n.type==='checkbox'?n.checked:n.value;api.changed();}
      if(doc && n.matches('[data-de-link]')){doc.metadata.equipmentIds=[...card.querySelectorAll('[data-de-link]:checked')].map(n=>n.dataset.deLink);api.changed();}
    });
    document.addEventListener('change',async event=>{
      const n=event.target;if(!n.matches('[data-de-page]'))return;
      const doc=state().electrical.documents.find(d=>d.id===n.closest('.electrical-document').dataset.documentId);
      try{n.disabled=true;await selectPage(doc,Number(n.dataset.dePage),n.checked);}catch(e){n.checked=false;message('Não foi possível preparar a página: '+e.message);}finally{n.disabled=false;}
    });
    document.addEventListener('click',async event=>{
      const b=event.target.closest('[data-de-action]');if(!b)return;
      const action=b.dataset.deAction,current=state(),card=b.closest('[data-document-id]'),id=card?.dataset.documentId,doc=current.electrical.documents.find(d=>d.id===id);
      try{
        b.disabled=true;
        if(action.endsWith('-term'))await term(action);
        else if(action==='download-document')download(doc);
        else if(action==='prepare-pages')await preparePages(doc);
        else if(action==='version-document')await addFiles(await pickFile(),{versionOf:id});
        else if(action==='remove-document'){current.electrical.documents=current.electrical.documents.filter(d=>d.id!==id);api.changed();renderDocuments();}
        else if(action==='download-protocol')download(current.electrical.utility.attachments.find(d=>d.id===id));
        else if(action==='remove-protocol'){current.electrical.utility.attachments=current.electrical.utility.attachments.filter(d=>d.id!==id);api.changed();renderProtocols();}
      }catch(e){message(e.message,action.endsWith('-term')?'electricalTermMessage':undefined);}finally{b.disabled=false;}
    });
    window.addEventListener('afterprint',()=>{printingTerm=false;});
  }
  window.FastTrackElectricalUI={init,render,equipmentCard,refreshEquipmentLinks:renderDocuments,get printingTerm(){return printingTerm;},resetPrint:()=>{printingTerm=false;}};
})();

