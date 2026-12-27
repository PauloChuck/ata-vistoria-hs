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
    el('occurrenceNarrativeEditor').insertAdjacentHTML('beforebegin',`<div>${field('propertyDescription','Descrição da propriedade / local',{area:true})}</div>`);
    el('occurrenceNarrative').insertAdjacentHTML('beforebegin','<div data-electrical-only class="electrical-occurrence-cards" role="group" aria-label="Relato da ocorrência"><button type="button" data-occurrence-choice="lightning" aria-pressed="false">Descarga atmosférica</button><button type="button" data-occurrence-choice="voltage" aria-pressed="false">Oscilação na rede</button></div>');
    el('documentaryNarrative').previousElementSibling.insertAdjacentHTML('beforebegin',`
      <div data-electrical-only class="electrical-cause">
        <label class="field" for="de-technicalCause">Causa do sinistro conforme laudo técnico</label>
        <input id="de-technicalCause" type="text" list="technicalCauses" autocomplete="off" placeholder="Selecione ou digite a causa indicada no laudo" aria-describedby="causeHelp">
        <datalist id="technicalCauses"></datalist>
        <p id="causeHelp" class="helper">As sugestões indicam a rede da concessionária. Para outra origem, transcreva a causa completa.</p>
        <div id="documentaryCustom" hidden>
          <button id="restoreDocumentary" type="button" class="small-btn">Restaurar texto automático</button>
          <span class="helper">A edição manual está preservada.</span>
        </div>
      </div>`);
    const evidence=el('causeEvidenceList').closest('.opinion-evidence-panel');
    // The narrative remains in its existing editor. Contingency attachments keep their original interface.
    for(const node of [...evidence.children].filter(n=>n.tagName==='H4'||n.classList.contains('helper')||n.id==='causeEvidenceInput'||n.id==='causeEvidenceList'||n.tagName==='BUTTON'))node.setAttribute('data-contingency-only','');
    evidence.insertAdjacentHTML('beforeend',`<div data-electrical-only>${field('technicalConclusion','Conclusão apresentada pela assistência técnica',{area:true})}<h4>Documentos técnicos e evidências</h4><p class="helper">Guarde os originais e selecione as páginas que entrarão no relatório. Anexos não acrescentam itens ou valores à apuração.</p><label class="btn secondary file-button">Anexar laudo, orçamento, nota ou evidência<input id="electricalDocumentInput" type="file" multiple></label><div id="electricalDocumentMessage" role="status"></div><div id="electricalDocumentList"></div></div>`);
    document.querySelector('[data-step="5"] h3').insertAdjacentHTML('beforebegin',`<div data-electrical-only><h3>Sinistros anteriores</h3>${field('priorClaims','Consulta de sinistros anteriores',{options:[['not_consulted','Não consultado'],['not_found','Não localizado na fonte consultada'],['found','Localizado']]})}<details><summary>Referência e observações</summary>${field('priorClaimsReference','Fonte / referência consultada')}${field('priorClaimsNotes','Observações',{area:true})}</details><h3>Salvados</h3>${field('salvage','Existem salvados?',{options:[['','Selecione'],['sim','Sim'],['nao','Não']]})}<div id="electricalSalvageDescription">${field('salvageDescription','Descrição dos salvados',{area:true})}</div><h3>Ressarcimento</h3>${field('recoveryIndicated','Indicar verificação de ressarcimento?',{options:[['','Selecione'],['sim','Sim'],['nao','Não']]})}${field('recoveryOpinion','Manifestação do regulador sobre eventual encaminhamento à seguradora',{area:true})}</div>`);
    el('regulatorOpinion').insertAdjacentHTML('afterend','<div data-electrical-only><h3>Documentos anexos ao processo</h3>'+field('documentsList','Documentos anexos',{area:true})+'<p class="helper">Um documento por linha. Ajuste a lista conforme o processo, incluindo documentos encaminhados fora do aplicativo.</p></div>');
    const documents=el('de-documentsList');
    documents.rows=8;
    const editor=document.createElement('div');
    editor.className='electrical-list-editor';
    documents.before(editor);
    editor.append(documents);
    editor.insertAdjacentHTML('beforeend','<div id="documentNumbers" aria-hidden="true"></div>');
    documents.addEventListener('scroll',()=>{el('documentNumbers').scrollTop=documents.scrollTop;});
    el('de-recoveryOpinion').insertAdjacentHTML('afterend','<p class="helper" id="electricalRecoveryHint">A menção ao formulário é incluída no texto automático quando os dados do termo estão completos. O texto pode ser ajustado livremente.</p>');
    el('chronologyWarning').insertAdjacentHTML('beforebegin',`<div data-electrical-only class="grid2">${field('inspectionRequestDate','Data da solicitação da vistoria',{type:'date'})}${field('lastDocumentDate','Data do recebimento do último documento',{type:'date'})}</div>`);
    el('billingExportButton').insertAdjacentHTML('afterend','<button type="button" class="btn secondary" data-electrical-only data-de-action="open-term">Termo à concessionária</button>');
    const termPanel=[
      '<div data-electrical-only class="electrical-term"><details id="electricalTermPanel"><summary>Termo de Aviso à Concessionária</summary>',
      '<p class="helper">Documento separado e opcional. Os dados e a seleção abaixo são exclusivos do termo. Nenhum documento é enviado à concessionária.</p>',
      '<h4>Cooperado e sinistro</h4><div id="electricalTermIdentity"></div>',
      '<details><summary>Correção da identificação no termo</summary><p class="helper">A assinatura cadastrada só será utilizada se nome e CPF/CNPJ corresponderem ao cooperado do atendimento.</p>',
      field('declarantName','Nome do declarante (opcional)',{scope:'utility.'}),field('declarantDocument','CPF/CNPJ do declarante (opcional)',{scope:'utility.'}),'</details>',
      '<h4>Concessionária e protocolo</h4><div class="grid2">',
      field('name','Nome da concessionária',{scope:'utility.'}),field('unit','Unidade consumidora (opcional)',{scope:'utility.'}),
      field('protocol','Número do protocolo',{scope:'utility.'}),field('protocolDate','Data do protocolo',{type:'date',scope:'utility.'}),
      field('occurrenceDate','Data da ocorrência comunicada',{type:'date',scope:'utility.'}),'</div>',
      field('notes','Observações sobre a comunicação (opcional)',{area:true,scope:'utility.'}),
      field('response','Resposta recebida, quando disponível',{area:true,scope:'utility.'}),
      '<label class="btn secondary file-button">Anexar comprovante do protocolo (opcional)<input id="electricalProtocolInput" type="file" accept="image/*,application/pdf,.pdf" multiple></label><div id="electricalProtocolList"></div>',
      '<h4>Itens que constarão no termo</h4><p class="helper">Confira os bens envolvidos. Despesas vinculadas e itens sem identificação técnica começam desmarcados. A seleção não altera danos nem valores da apuração.</p>',
      '<div class="inline-actions"><button type="button" class="small-btn" data-de-action="select-all-term">Selecionar todos</button><button type="button" class="small-btn" data-de-action="clear-items-term">Limpar seleção</button><span id="electricalTermCount" role="status"></span></div><div id="electricalTermItems"></div>',
      '<h4>Texto da comunicação</h4>',field('communicationText','Comunicação ao destinatário',{area:true,scope:'utility.'}),
      '<button type="button" class="small-btn" data-de-action="restore-text-term">Usar texto do atendimento</button>',
      '<h4>Assinatura do cooperado</h4><label class="signature-checkbox"><input type="checkbox" id="electricalTermManual">Deixar espaço para assinatura manual</label>',
      '<div id="electricalTermSignature" class="term-signature-preview"></div><div class="inline-actions"><button type="button" class="small-btn" data-de-action="attach-signature-term">Anexar assinatura</button><button type="button" class="small-btn" data-action="sign-claimant">Assinar na tela</button></div>',
      '<div id="electricalTermPending" class="notice info" role="status"></div><div id="electricalTermMessage" role="status"></div>',
      '<div class="actions"><button type="button" class="btn secondary" data-de-action="preview-term">Visualizar termo</button><button type="button" class="btn primary" data-de-action="word-term">Baixar termo em Word</button><button type="button" class="btn ok" data-de-action="pdf-term">Baixar termo em PDF</button></div>',
      '<div id="electricalTermPreview" class="report-preview" hidden></div></details></div>'
    ].join('');
    el('reportPreview').insertAdjacentHTML('beforebegin',termPanel);
    document.querySelector('[data-step="4"] .helper').textContent='Até seis fotografias por página, em duas colunas, conforme o espaço disponível. Cada fotografia deve possuir legenda.';
  }
  // Reorder explicit prefixes only after a user edit. Leave old backups untouched on load.
  function renumberEditedList(editor){
    let offset=0,number=0;
    for(const line of editor.value.split('\n')){
      if(line.trim())number++;
      let length=line.length;
      if(E.hasDocumentNumber(line)){
        const [,indent,prefix]=line.match(/^(\s*)(\d+)/);
        if(prefix!==String(number)){
          const start=offset+indent.length;
          editor.setRangeText(String(number),start,start+prefix.length,'preserve');
          length+=String(number).length-prefix.length;
        }
      }
      offset+=length+1;
    }
  }
  function renderNumbers(){
    const editor=el('de-documentsList'),gutter=el('documentNumbers');
    let number=0;
    // Mirror wrapping without changing the textarea value, cursor or backup.
    const rows=editor.value.split('\n').map(line=>{
      const row=document.createElement('div');
      row.textContent=line || ' ';
      if(line.trim()){
        number++;
        if(!E.hasDocumentNumber(line))row.dataset.number=number+'.';
      }
      return row;
    });
    gutter.replaceChildren(...rows);
    gutter.scrollTop=editor.scrollTop;
  }
  function renderCause(){
    const s=state();
    el('de-technicalCause').value=s.electrical.technicalCause || '';
    el('documentaryCustom').hidden=s.fields.documentaryNarrativeMode!=='custom';
    // An existing general cause can be selected explicitly, never treated as a finding by itself.
    const previous=String(s.contract?.cause || '').trim();
    const choices=[...E.CAUSES];
    if(previous && !choices.some(v=>v.toLowerCase()===previous.toLowerCase()))choices.unshift(previous);
    el('technicalCauses').replaceChildren(...choices.map(c=>new Option('',c)));
  }
  function render() {
    const s=E.ensure(state()),active=E.isElectrical(s);
    el('reportType').value=s.reportType;
    const bankTemplate=el('bankFieldsTemplate');
    if(active)el('bankFields')?.remove();
    else if(!el('bankFields'))bankTemplate.after(bankTemplate.content.cloneNode(true));
    renderChoices();
    document.querySelectorAll('[data-electrical-only]').forEach(n=>n.hidden=!active);
    document.querySelectorAll('[data-contingency-only]').forEach(n=>n.hidden=active);
    for(const attr of ['data-de-field','data-de-utility'])document.querySelectorAll('['+attr+']').forEach(n=>{const data=attr==='data-de-utility'?s.electrical.utility:s.electrical;if(document.activeElement!==n)n.value=data[n.getAttribute(attr)] ?? '';});
    if(active){renderCause();renderNumbers();}
    el('electricalSalvageDescription').hidden=s.electrical.salvage!=='sim';
    el('electricalTermPreview').hidden=true;
    renderDocuments();renderProtocols();renderTermPanel();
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
    const image=doc.mime?.startsWith('image/');
    const related=state().electrical.documents.filter(other=>other.id!==doc.id);
    const tools=`<button class="small-btn" data-de-action="up-document">Subir</button><button class="small-btn" data-de-action="down-document">Descer</button>
      ${image?'<button class="small-btn" data-de-action="replace-image">Substituir imagem</button>':''}`;
    const preview=image?`<img class="electrical-page-preview" alt="Imagem documental" src="${esc(doc.dataUrl)}">
      <label class="field">Laudo ou documento relacionado</label><select data-de-doc="sourceId"><option value="">Sem associação</option>${related.map(d=>`<option value="${esc(d.id)}"${m.sourceId===d.id?' selected':''}>${esc(d.metadata?.identification || d.name)}</option>`).join('')}</select>`:'';
    return `<div class="dynamic-card electrical-document" data-document-id="${esc(doc.id)}"><div class="dynamic-head"><strong>${index+1}. ${esc(doc.name)}</strong><div class="small-actions">${tools}<button class="small-btn" data-de-action="download-document">Baixar original</button><button class="small-btn" data-de-action="version-document">Anexar nova versão</button><button class="small-btn danger" data-de-action="remove-document">Remover</button></div></div>${preview}<div class="grid2">${input('type','Tipo do documento')}${input('identification','Identificação')}${input('issuer','Empresa emitente')}${input('technician','Responsável técnico')}${input('date','Data do documento','date')}${input('receivedDate','Data de recebimento','date')}${input('version','Identificação da versão')}</div><label class="signature-checkbox"><input type="checkbox" data-de-doc="used"${m.used!==false?' checked':''}>Utilizar esta versão no corpo do relatório</label><details><summary>Equipamentos relacionados e observações</summary><div class="electrical-links">${equipment.map(x=>`<label class="signature-checkbox"><input type="checkbox" data-de-link="${esc(x.id)}"${(m.equipmentIds || []).includes(x.id)?' checked':''}>${esc(x.description || 'Equipamento sem descrição')}</label>`).join('') || '<p>Nenhum equipamento cadastrado.</p>'}</div><label class="field">Observações / resumo técnico</label><textarea rows="3" data-de-doc="notes">${esc(m.notes || '')}</textarea></details><div class="actions"><button class="small-btn" data-de-action="prepare-pages">Selecionar páginas / imagem para o relatório</button></div><div class="electrical-pages">${(doc.pageCount?Array.from({length:doc.pageCount},(_,i)=>i+1):[]).map(n=>{const p=(doc.pages || []).find(p=>p.number===n);return `<label class="signature-checkbox"><input type="checkbox" data-de-page="${n}"${p?.selected?' checked':''}>Página ${n}</label>${p?.dataUrl?`<details><summary>Prévia da página ${n}</summary><img src="${esc(p.dataUrl)}" alt="Página ${n}" class="electrical-page-preview"></details>`:''}`;}).join('')}</div></div>`;
  }
  function renderDocuments(){el('electricalDocumentList').innerHTML=(state().electrical?.documents || []).map(documentCard).join('');}
  function renderProtocols(){el('electricalProtocolList').innerHTML=(state().electrical?.utility?.attachments || []).map(d=>`<div class="electrical-protocol-file" data-document-id="${esc(d.id)}"><span>${esc(d.name)}</span><button class="small-btn" data-de-action="download-protocol">Baixar original</button><button class="small-btn danger" data-de-action="remove-protocol">Remover</button></div>`).join('');}
  function message(text,id='electricalDocumentMessage'){el(id).textContent=text;el(id).className='notice info';}
  async function dataUrl(file) {return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});}
  async function addFiles(files,{protocol=false,versionOf=null,capture=false,replace=null}={}) {
    const current=state(),target=protocol?current.electrical.utility.attachments:current.electrical.documents;
    for(const file of files) {
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))).map(b=>b.toString(16).padStart(2,'0')).join('');
      const all=[...current.electrical.documents,...current.electrical.utility.attachments];
      if(all.some(d=>d!==replace && d.hash===hash)){message('Arquivo idêntico já anexado: '+file.name,protocol?'electricalTermMessage':undefined);continue;}
      const original=await dataUrl(file);
      if(state()!==current)return;
      const id=crypto.randomUUID(),previous=versionOf && target.find(d=>d.id===versionOf);
      const doc={id,name:file.name,mime:file.type || 'application/octet-stream',dataUrl:original,hash,pages:[],metadata:{used:true,equipmentIds:[],...(previous?{...previous.metadata,equipmentIds:[...(previous.metadata?.equipmentIds || [])],version:''}:{})},versionGroup:previous?.versionGroup || previous?.id || id,previousVersionId:previous?.id || ''};
      if((capture || replace) && file.type.startsWith('image/')){
        const image=new Image();
        image.src=original;
        await image.decode();
        if(state()!==current)return;
        const selected=replace?.pages?.[0]?.selected ?? true;
        doc.pageCount=1;
        doc.pages=[{number:1,selected,dataUrl:original,width:image.naturalWidth,height:image.naturalHeight}];
        if(replace){
          if(!target.includes(replace))return;
          Object.assign(replace,{name:doc.name,mime:doc.mime,dataUrl:original,hash,pageCount:1,pages:doc.pages});
          continue;
        }
      }
      if(previous){previous.metadata ||= {};previous.metadata.used=false;}
      target.push(doc);
    }
    api.changed({reportChanged:!protocol});renderDocuments();renderProtocols();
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
  function renderTermPending() {
    const errors=E.termErrors(state());
    el('electricalTermPending').textContent=errors.length?'A conferir neste termo: '+errors.join('; ')+'. Você pode preparar o documento com os campos ainda não informados.':'Dados do termo preenchidos. Confira a prévia antes de encaminhar.';
  }
  function renderTermSignature() {
    if(!el('electricalTermSignature'))return;
    const t=E.termData(state()),manual=E.termOptions(state()).signatureMode==='manual';
    el('electricalTermManual').checked=manual;
    el('electricalTermSignature').innerHTML=t.signature?'<img src="'+esc(t.signature)+'" alt="Assinatura do cooperado deste atendimento">':'<span>'+ (manual?'O termo terá espaço para assinatura manual.':'Sem assinatura compatível com o declarante. Anexe, assine na tela ou deixe o espaço manual.')+'</span>';
    el('electricalTermPreview').hidden=true;
  }
  function renderTermItems() {
    const items=E.termItems(state());
    el('electricalTermCount').textContent=items.filter(i=>i.selected).length+' de '+items.length+' itens selecionados';
    el('electricalTermItems').innerHTML=items.map(i=>'<div class="term-item" data-term-item-id="'+esc(i.id)+'"><label class="signature-checkbox"><input type="checkbox" data-term-select="'+esc(i.id)+'"'+(i.selected?' checked':'')+'><strong>'+esc([i.quantity,i.original].filter(Boolean).join(' — '))+'</strong></label><p class="helper">'+esc([i.brandModel,i.linkedTo?'Despesa vinculada a: '+E.equipmentLabel(state(),i.linkedTo):'',i.damage?'Dano: '+i.damage:'Dano não informado'].filter(Boolean).join(' · '))+'</p><div class="grid2"'+(i.selected?'':' hidden')+'><label class="field">Descrição para o termo<textarea rows="2" data-term-item="description">'+esc(i.description)+'</textarea></label><label class="field">Dano ocasionado<textarea rows="2" data-term-item="damage">'+esc(i.damage)+'</textarea></label></div></div>').join('') || '<p>Nenhum item de dano cadastrado.</p>';
  }
  function renderTermPanel() {
    const s=state(),t=E.termData(s),u=s.electrical.utility;
    el('electricalTermIdentity').innerHTML='<dl class="term-identity">'+[['Cooperado / declarante',t.name],['CPF/CNPJ',t.document],['Local do sinistro',t.address],['Sinistro da seguradora',t.claim],['Data da ocorrência',E.date(t.occurrenceDate)]].map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v || 'Não informado')+'</dd></div>').join('')+'</dl>';
    for(const key of ['occurrenceDate','communicationText']){const n=el('de-utility-'+key);if(document.activeElement!==n)n.value=key==='occurrenceDate'?t.occurrenceDate:E.termNarrative(s);}
    renderTermItems();renderTermSignature();renderTermPending();
  }
  async function term(action) {
    api.sync();E.prepareTerm(state());
    if(action==='open-term'){renderTermPanel();el('electricalTermPanel').open=true;el('electricalTermPanel').scrollIntoView({block:'start',behavior:'smooth'});return;}
    if(action==='select-all-term'||action==='clear-items-term'){state().electrical.utility.term.selectedIds=action==='select-all-term'?(state().damages || []).map(i=>String(i.id)):[];api.changed({reportChanged:false});renderTermItems();renderTermPending();el('electricalTermPreview').hidden=true;return;}
    if(action==='restore-text-term'){const u=state().electrical.utility;if(u.communicationMode==='custom' && !window.confirm('Substituir o texto editado pelo relato atual do atendimento?'))return;u.communicationMode='auto';u.communicationText='';api.changed({reportChanged:false});renderTermPanel();return;}
    if(action==='attach-signature-term'){document.querySelector('[data-signature-file="claimant"]').click();return;}
    renderTermPending();
    message('Termo preparado com os dados atuais. Revise antes de encaminhar.','electricalTermMessage');
    // Snapshot once after synchronizing the panel, so asynchronous downloads stay coherent.
    const current=JSON.parse(JSON.stringify(state()));
    if(action==='word-term')return window.FastTrackElectricalReport.exportTermWord(current);
    if(action==='pdf-term')return window.FastTrackElectricalReport.exportTermPdf(current);
    if(action==='preview-term'){el('electricalTermPreview').innerHTML=window.FastTrackElectricalReport.termHTML(current);el('electricalTermPreview').hidden=false;}
  }
  function init(hooks) {
    api=hooks;mount();
    document.querySelectorAll('[data-occurrence-choice]').forEach(button=>button.addEventListener('click',()=>{
      api.sync();
      const s=state(),choice=s.electrical.occurrenceChoice===button.dataset.occurrenceChoice?'':button.dataset.occurrenceChoice;
      const replace=s.fields.occurrenceNarrativeMode!=='custom' || window.confirm('Substituir o relato editado pelo texto desta opção?');
      if(replace && E.chooseOccurrence(s,choice,{replace:true})){el('occurrenceNarrative').value=s.fields.occurrenceNarrative;api.refreshNarrative();renderChoices();api.changed();}
    }));
    const updateCause=restore=>{
      const s=state();
      if(!E.isElectrical(s))return;
      E.setTechnicalCause(s,el('de-technicalCause').value,{restore});
      el('documentaryNarrative').value=s.fields.documentaryNarrative;
      el('documentaryCustom').hidden=s.fields.documentaryNarrativeMode!=='custom';
      api.changed();
    };
    el('de-technicalCause').addEventListener('input',()=>updateCause(false));
    el('restoreDocumentary').addEventListener('click',()=>updateCause(true));
    el('documentaryNarrative').addEventListener('input',()=>{
      if(!E.isElectrical(state()))return;
      state().fields.documentaryNarrativeMode='custom';
      el('documentaryCustom').hidden=false;
    });
    el('regulatorOpinion').addEventListener('input',()=>{if(E.isElectrical(state()))state().fields.regulatorOpinionMode='custom';});
    el('reportType').addEventListener('change',()=>api.switchType(el('reportType').value));
    el('electricalDocumentInput').addEventListener('change',async event=>{try{await addFiles([...event.target.files]);}catch(e){message(e.message);}finally{event.target.value='';}});
    el('electricalProtocolInput').addEventListener('change',async event=>{try{await addFiles([...event.target.files],{protocol:true});}catch(e){message(e.message,'electricalTermMessage');}finally{event.target.value='';}});
    document.addEventListener('input',event=>{
      const n=event.target,s=state();
      if(n.matches('[data-de-field],[data-de-utility]')) {
        const utility=n.hasAttribute('data-de-utility'),key=n.getAttribute(utility?'data-de-utility':'data-de-field'),recoveryBefore=s.electrical.recoveryOpinion;
        if(key==='documentsList' && !event.isComposing)renumberEditedList(n);
        (utility?s.electrical.utility:s.electrical)[key]=n.value;
        if(utility){if(key==='communicationText')s.electrical.utility.communicationMode='custom';el('electricalTermPreview').hidden=true;renderTermPending();if(['declarantName','declarantDocument'].includes(key))renderTermSignature();api.changed({reportChanged:false});return;}
        if(key==='documentsList'){s.electrical.documentsListMode='custom';renderNumbers();}
        if(key==='propertyDescription')s.electrical.propertyEdited=true;
        if(key==='recoveryOpinion')s.electrical.recoveryOpinionMode='custom';
        E.syncAutomatic(s);
        if(key!=='recoveryOpinion')el('de-recoveryOpinion').value=s.electrical.recoveryOpinion;
        el('electricalSalvageDescription').hidden=s.electrical.salvage!=='sim';el('electricalTermPreview').hidden=true;api.changed({reportChanged:!utility || recoveryBefore!==s.electrical.recoveryOpinion});
      }
      if(n.matches('[data-term-select],[data-term-item],#electricalTermManual')){
        const t=E.prepareTerm(s);
        if(n.matches('[data-term-select]')){t.selectedIds=[...el('electricalTermItems').querySelectorAll('[data-term-select]:checked')].map(e=>e.dataset.termSelect);renderTermItems();}
        else if(n.matches('[data-term-item]')){const id=n.closest('[data-term-item-id]').dataset.termItemId;t.itemEdits[id] ||= {};t.itemEdits[id][n.dataset.termItem]=n.value;}
        else {t.signatureMode=n.checked?'manual':'current';renderTermSignature();}
        el('electricalTermPreview').hidden=true;renderTermPending();api.changed({reportChanged:false});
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
        else if(action==='replace-image'){
          const [file]=await pickFile();
          if(file && state()===current){
            if(!/^image\/(png|jpeg|webp)$/i.test(file.type))throw Error('Selecione uma imagem PNG, JPG ou WebP.');
            await addFiles([file],{replace:doc});
          }
        }
        else if(action==='up-document'||action==='down-document'){
          const items=current.electrical.documents,from=items.indexOf(doc),to=from+(action==='up-document'?-1:1);
          if(from>=0 && items[to]){[items[from],items[to]]=[items[to],items[from]];api.changed();renderDocuments();}
        }
        else if(action==='prepare-pages')await preparePages(doc);
        else if(action==='version-document')await addFiles(await pickFile(),{versionOf:id});
        else if(action==='remove-document'){current.electrical.documents=current.electrical.documents.filter(d=>d.id!==id);api.changed();renderDocuments();}
        else if(action==='download-protocol')download(current.electrical.utility.attachments.find(d=>d.id===id));
        else if(action==='remove-protocol'){current.electrical.utility.attachments=current.electrical.utility.attachments.filter(d=>d.id!==id);api.changed({reportChanged:false});renderProtocols();}
      }catch(e){message(e.message,action.endsWith('-term')?'electricalTermMessage':undefined);}finally{b.disabled=false;}
    });
    window.addEventListener('afterprint',()=>{printingTerm=false;});
  }
  window.FastTrackElectricalUI={addCaptures:files=>addFiles(files,{capture:true}),init,render,equipmentCard,refreshEquipmentLinks:renderDocuments,renderTermPanel,renderTermSignature,get printingTerm(){return printingTerm;},resetPrint:()=>{printingTerm=false;}};
})();

