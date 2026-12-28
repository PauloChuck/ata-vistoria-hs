(() => {
  'use strict';

  const REPORT = () => window.FastTrackV06Report;
  const ELECTRICAL = () => window.FastTrackElectrical;
  const electricalUI = () => window.FastTrackElectricalUI;
  const COOPERATORS = () => window.FastTrackCooperators;
  const DB_NAME = 'HSFastTrackV06Direct';
  const STORE = 'state';
  const KEY = 'current';
  const VERSION = '0.6.3.9';
  const POLICIES = () => window.FastTrackPolicyUI;
  const POLICY_KEY = 'policies-v1';
  const storageKey = key => key===KEY ? 'hsFastTrackV06Direct' : key===PROFILE_KEY ? 'hsFastTrackRegulatorProfileV1' : key===BILLING_KEY ? 'hsFastTrackBillingModelV1' : 'hsFastTrackPoliciesV1';
  const BILLING_KEY = 'billing-model-v1';
  const SIGNATURES = () => window.FastTrackSignatures;
  const PROFILE_KEY = 'regulator-profile-v1';
  const DOCUMENTARY_DEFAULT = 'O temporal que atingiu a região foi amplamente divulgado na imprensa devido aos danos provocados. Anexamos matéria jornalística ao processo para ilustrar os registros existentes.';
  const REGULATOR_OPINION_DEFAULT = window.FastTrackReportRefinements.opinion;
  const $ = (id) => document.getElementById(id);
  const qsa = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const uid = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const simpleFields = [
    'insurerClaim','hsClaim','insurer','insured','claimantName','claimantCpf','riskAddress',
    'policyNumber','productName','broker','lossDate','lossTime','coverageName','inspectionDate','companyGroup','affiliatedCooperative','insuredCnpj',
    'occurrenceNarrative','inspectionNarrative','assessmentSummary','mapFit','mapPosX','mapPosY','documentaryNarrative','regulatorOpinion','otherInsurance',
    'otherInsuranceDetails','otherInsuranceStatement','bankName','bankAgency','bankAccount','noticeDate','scheduleDate',
    'reportCity','reportDate','regulatorName','regulatorCpf'
  ];
  const bankFields = ['bankName','bankAgency','bankAccount'];
  const requiredBasic = [
    'insurer','insured','claimantName','claimantCpf','riskAddress','policyNumber',
    'broker','lossDate','coverageName','inspectionDate','occurrenceNarrative','inspectionNarrative','documentaryNarrative','regulatorOpinion','otherInsurance',
    ...bankFields,'noticeDate','scheduleDate','reportCity','reportDate',
    'regulatorName','regulatorCpf'
  ];

  const narrativeConfigs = {
    occurrence:{text:'occurrenceNarrative',mode:'occurrenceNarrativeMode',baseline:'occurrenceNarrativeDate',official:'lossDate',textarea:'occurrenceNarrative',linkedDate:'occurrenceLossDate',warning:'occurrenceNarrativeWarning',updateButton:'updateOccurrenceDateButton',generator:'occurrenceText',datePattern:/(No dia\s+)(\d{1,2}\s+de\s+[A-Za-zÀ-ÿ]+\s+de\s+\d{4})/i},
    inspection:{text:'inspectionNarrative',mode:'inspectionNarrativeMode',baseline:'inspectionNarrativeDate',official:'inspectionDate',textarea:'inspectionNarrative',linkedDate:null,warning:'inspectionNarrativeWarning',updateButton:'updateInspectionDateButton',generator:'inspectionText',datePattern:/(realizada no dia\s+)(\d{1,2}\s+de\s+[A-Za-zÀ-ÿ]+\s+de\s+\d{4})/i}
  };

  let state = createDefaultState();
  let saveTimer = null;
  let pendingEdit = null;
  let currentStep = 1;
  let directReview = false;
  let mapRequest = 0;
  let activeSignatureRole = null;
  let activeSignatureIdentity = null;
  let signatureDirty = false;
  let drawing = false;
  let lastPoint = null;
  let dbPromise = null;

  function createDefaultState() {
    const today = new Date().toISOString().slice(0,10);
    return {
      reportType:'contingency',
      electrical:ELECTRICAL().defaults(),
      modelNarratives:{},
      version:VERSION,
      caseUid:uid('case'),
      signatureDetails:{regulator:null,claimant:null},
      updatedAt:new Date().toISOString(),
      finalizedAt:null,
      fields:{
        insurerClaim:'',hsClaim:'',insurer:'',insured:'',companyGroup:'',affiliatedCooperative:'',insuredCnpj:'',lossTime:'',
        claimantName:'',claimantCpf:'',riskAddress:'',policyNumber:'',productName:'',
        broker:'ALPER CONSULTORIA E CORRETORA DE SEGUROS S/A',lossDate:'',
        coverageName:'',inspectionDate:'',inspectionMode:'remota',assessmentSummary:'',
        occurrenceNarrative:REPORT().occurrenceText(''),occurrenceNarrativeMode:'default',occurrenceNarrativeDate:'',
        inspectionNarrative:REPORT().inspectionText(''),inspectionNarrativeMode:'default',inspectionNarrativeDate:'',
        mapFit:'contain',mapPosX:'50',mapPosY:'50',noDocuments:false,
        documentaryNarrative:DOCUMENTARY_DEFAULT,
        regulatorOpinion:REGULATOR_OPINION_DEFAULT,
        otherInsurance:'',otherInsuranceDetails:'',bankName:'',bankAgency:'',bankAccount:'',
        noticeDate:'',scheduleDate:'',reportCity:'Blumenau (SC)',reportDate:today,
        regulatorName:'',regulatorCpf:''
      },
      map:null,
      cooperatorSelection:null,
      contract:null,
      policyInsuredKey:'',
      contractHistory:[],
      damages:[],
      photos:[],
      documents:[],
      causeEvidence:[],
      signatures:{regulator:null,claimant:null}
    };
  }

  const hasOwn = (object,key) => Object.prototype.hasOwnProperty.call(object || {},key);

  function autoResizeTextarea(element) {
    if (!element) return;
    element.style.height = 'auto';
    if (element.clientHeight) element.style.height = Math.max(132,element.scrollHeight + element.offsetHeight - element.clientHeight) + 'px';
  }

  function narrativeConfig(kind) {
    return narrativeConfigs[kind];
  }

  function narrativeHasOfficialDate(kind, value = null) {
    const config = narrativeConfig(kind);
    const official = state.fields[config.official];
    if (!REPORT().isValidIsoDate(official)) return false;
    const source = String(value == null ? state.fields[config.text] : value);
    const long = REPORT().longDate(official);
    if (long && source.toLocaleLowerCase('pt-BR').includes(long.toLocaleLowerCase('pt-BR'))) return true;
    const match = source.match(config.datePattern);
    return Boolean(match && match[2] && match[2].toLocaleLowerCase('pt-BR') === long.toLocaleLowerCase('pt-BR'));
  }

  function narrativeNeedsDateReview(kind) {
    const config = narrativeConfig(kind);
    const fields = state.fields;
    if (fields[config.mode] !== 'custom') return false;
    if (narrativeHasOfficialDate(kind)) return false;
    return String(fields[config.baseline] || '') !== String(fields[config.official] || '');
  }

  function syncNarrativeDefault(kind, force = false) {
    const config = narrativeConfig(kind);
    const fields = state.fields;
    if (!force && fields[config.mode] === 'custom') return;
    fields[config.mode] = 'default';
    fields[config.text] = ELECTRICAL().isElectrical(state) ? ELECTRICAL().defaultText(kind,fields,state.electrical) : REPORT()[config.generator](fields[config.official],kind==='inspection'?fields.inspectionMode:undefined);
    fields[config.baseline] = fields[config.official] || '';
  }

  function renderNarrativeControl(kind, forceValue = false) {
    const config = narrativeConfig(kind);
    const fields = state.fields;
    const textarea = $(config.textarea);
    if (textarea && (forceValue || document.activeElement !== textarea) && textarea.value !== String(fields[config.text] ?? '')) {
      textarea.value = String(fields[config.text] ?? '');
    }
    autoResizeTextarea(textarea);
    if (config.linkedDate) {
      const linked = $(config.linkedDate);
      if (linked && document.activeElement !== linked && linked.value !== String(fields[config.official] || '')) linked.value = fields[config.official] || '';
    }
    const needsReview = narrativeNeedsDateReview(kind);
    const warning = $(config.warning);
    if (warning) {
      warning.textContent = needsReview
        ? 'A data oficial foi alterada após a personalização do texto. Confira a data mencionada na narrativa ou use “Atualizar data no texto”.'
        : '';
      warning.classList.toggle('hidden',!needsReview);
    }
    const updateButton = $(config.updateButton);
    if (updateButton) {
      const canInsert = kind==='inspection' && fields[config.mode]==='custom' &&
        String(fields[config.text] || '').trim() && !window.FastTrackReportRefinements.hasInspectionDate(fields[config.text]);
      if (kind==='inspection') updateButton.textContent=canInsert?'Inserir modalidade e data':'Atualizar data no texto';
      updateButton.classList.toggle('hidden',(!needsReview && !canInsert) || !REPORT().isValidIsoDate(fields[config.official]));
      if (canInsert && needsReview) warning.textContent='Confira o texto personalizado. Você pode inserir a modalidade e a data antes do seu relato.';
    }
  }

  function renderNarrativeControls(forceValue = false) {
    renderNarrativeControl('occurrence',forceValue);
    renderNarrativeControl('inspection',forceValue);
  }

  function handleOfficialDateChange(kind) {
    const config = narrativeConfig(kind);
    if (state.fields[config.mode] !== 'custom') syncNarrativeDefault(kind,true);
    else if (kind === 'inspection') window.FastTrackReportRefinements.syncInspection(state.fields);
    renderNarrativeControl(kind,true);
  }

  function restoreNarrative(kind) {
    syncNarrativeDefault(kind,true);
    invalidateSignatures();
    renderNarrativeControl(kind,true);
    scheduleSave();
  }

  function updateNarrativeDate(kind) {
    const config = narrativeConfig(kind);
    const fields = state.fields;
    const official = fields[config.official];
    if (!REPORT().isValidIsoDate(official)) {
      alert('Informe uma data oficial válida antes de atualizar a narrativa.');
      return;
    }
    const current = String(fields[config.text] ?? '');
    const replacement = REPORT().longDate(official);
    let updated = current;
    const previous = REPORT().longDate(fields[config.baseline]);
    if (kind === 'inspection') {
      updated = window.FastTrackReportRefinements.hasInspectionDate(current)
        ? window.FastTrackReportRefinements.inspectionText(fields)
        : 'Vistoria ' + fields.inspectionMode + ' realizada no dia ' + replacement + '.\n' + current;
      if (updated === current) {
        alert('Não foi possível identificar com segurança a data mencionada no texto. Faça a correção manualmente.');
        return;
      }
    } else if (previous && current.toLocaleLowerCase('pt-BR').includes(previous.toLocaleLowerCase('pt-BR'))) {
      const index = current.toLocaleLowerCase('pt-BR').indexOf(previous.toLocaleLowerCase('pt-BR'));
      updated = current.slice(0,index) + replacement + current.slice(index + previous.length);
    } else {
      const match = current.match(config.datePattern);
      if (match) updated = current.replace(config.datePattern,`$1${replacement}`);
      else {
        alert('Não foi possível identificar com segurança a data mencionada no texto. Faça a correção manualmente.');
        return;
      }
    }
    fields[config.text] = updated;
    fields[config.mode] = 'custom';
    fields[config.baseline] = official;
    invalidateSignatures();
    renderNarrativeControl(kind,true);
    scheduleSave();
  }

  function normalizeNarrativeFields(fields,incoming,kind) {
    const config = narrativeConfig(kind);
    if (!hasOwn(incoming,config.text)) {
      fields[config.mode] = 'default';
      fields[config.text] = REPORT()[config.generator](fields[config.official],kind==='inspection'?fields.inspectionMode:undefined);
      fields[config.baseline] = fields[config.official] || '';
      return;
    }
    fields[config.text] = String(incoming[config.text] ?? '');
    fields[config.mode] = hasOwn(incoming,config.mode) && ['default','custom'].includes(incoming[config.mode]) ? incoming[config.mode] : 'custom';
    fields[config.baseline] = hasOwn(incoming,config.baseline) ? String(incoming[config.baseline] || '') : String(fields[config.official] || '');
    if (fields[config.mode] === 'default') {
      fields[config.text] = REPORT()[config.generator](fields[config.official],kind==='inspection'?fields.inspectionMode:undefined);
      fields[config.baseline] = fields[config.official] || '';
    }
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve,reject) => {
      const request = indexedDB.open(DB_NAME,1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return dbPromise;
  }

  async function dbGet(key=KEY) {
    try {
      const db = await openDb();
      return await new Promise((resolve,reject) => {
        const tx = db.transaction(STORE,'readonly');
        const req = tx.objectStore(STORE).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      try { return JSON.parse(localStorage.getItem(storageKey(key)) || 'null'); } catch { return null; }
    }
  }

  async function dbSet(data,key=KEY) {
    try {
      const db = await openDb();
      await new Promise((resolve,reject) => {
        const tx = db.transaction(STORE,'readwrite');
        tx.objectStore(STORE).put(data,key);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      localStorage.setItem(storageKey(key), JSON.stringify(data));
    }
  }

  async function dbClear() {
    try {
      const db = await openDb();
      await new Promise((resolve,reject) => {
        const tx = db.transaction(STORE,'readwrite');
        tx.objectStore(STORE).delete(KEY);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    } catch {}
    localStorage.removeItem('hsFastTrackV06Direct');
  }

  function status(message, kind = '') {
    const el = $('saveStatus');
    el.textContent = message || '';
    el.className = kind || '';
    if (message) setTimeout(() => { if (el.textContent === message) el.textContent = ''; }, 5000);
  }

  function cloneForSave() {
    return JSON.parse(JSON.stringify({...state,updatedAt:new Date().toISOString()}));
  }

  async function saveState(manual = false) {
    clearTimeout(saveTimer);
    const edit = pendingEdit;
    syncFieldsFromDom();
    state.updatedAt = new Date().toISOString();
    await dbSet(cloneForSave());
    if (manual && edit === pendingEdit) pendingEdit = null;
    if (manual) status('Rascunho salvo neste navegador.');
  }

  function scheduleSave(edited = true) {
    // A importação substitui também o único rascunho automático do navegador.
    if (edited) pendingEdit = Symbol();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveState(false), 450);
  }

  function invalidateSignatures(reason = 'Os dados foram alterados. Confira as assinaturas antes de concluir a versão assinada.') {
    const hadSignature=state.signatures.regulator || state.signatures.claimant || state.finalizedAt;
    SIGNATURES().invalidate(state);
    renderSignatures();
    if (hadSignature) {
      const box=$('signatureWarning');box.textContent=reason;box.classList.remove('hidden');
    }
  }

  function syncFieldsFromDom() {
    simpleFields.forEach((id) => {
      const el = $(id);
      if (!el) return;
      state.fields[id] = el.type === 'checkbox' ? el.checked : el.value;
    });
    ELECTRICAL().syncAutomatic(state);
    window.FastTrackReportRefinements.syncOtherInsurance(state.fields);
    if(ELECTRICAL().isElectrical(state) && document.activeElement!==$('regulatorOpinion'))$('regulatorOpinion').value=state.fields.regulatorOpinion ?? '';
    for(const id of ['occurrenceNarrative','otherInsuranceStatement'])if($(id) && document.activeElement!==$(id))$(id).value=state.fields[id] ?? '';
    if($('de-recoveryOpinion') && document.activeElement!==$('de-recoveryOpinion'))$('de-recoveryOpinion').value=state.electrical.recoveryOpinion;
  }

  function applyStateToDom() {
    $('mapMessage').textContent = '';
    ELECTRICAL().ensure(state);
    ELECTRICAL().syncAutomatic(state);
    window.FastTrackReportRefinements.syncOtherInsurance(state.fields);
    electricalUI().render();
    $('de-inspectionMode').value=state.fields.inspectionMode;
    simpleFields.forEach((id) => {
      const el = $(id);
      if (!el) return;
      const value = state.fields?.[id];
      if (el.type === 'checkbox') el.checked = Boolean(value);
      else if (value != null) el.value = value;
    });
    if (POLICIES()?.reconcile?.()) {
      simpleFields.forEach(id=>{if ($(id) && state.fields[id]!=null) $(id).value=state.fields[id];});
    }
    POLICIES()?.render?.();
    renderMap();
    renderDamages();
    renderPhotos();
    renderCauseEvidence();
    renderSignatures();
    updateDerived();
    renderNarrativeControls(true);
    autoResizeTextarea($('assessmentSummary'));
    COOPERATORS()?.render?.();
  }

  function resolveCaseId() {
    const f = state.fields;
    return String(f.insurerClaim || f.hsClaim || f.claimantName || 'Processo não identificado').trim();
  }

  function updateCaseIdentity() {
    syncFieldsFromDom();
    const value = resolveCaseId();
    $('resolvedCaseId').textContent = value;
    $('caseBadge').textContent = value;
    $('claimantSignatureName').textContent = state.fields.claimantName || 'Cooperado não informado';
    $('claimantSignatureCpf').textContent = state.fields.claimantCpf ? `CPF: ${state.fields.claimantCpf}` : 'CPF não informado';
  }

  function updateDerived() {
    updateCaseIdentity();
    if (POLICIES()?.reconcile?.()) {
      invalidateSignatures();
      simpleFields.forEach(id=>{if ($(id) && state.fields[id]!=null) $(id).value=state.fields[id];});
      renderDamages();
    }
    POLICIES()?.render?.();
    const f = state.fields;
    renderNarrativeControls(false);

    const lossWarn = $('lossDateWarning');
    if (f.lossDate && !REPORT().isValidIsoDate(f.lossDate)) {
      lossWarn.textContent = 'Informe uma data de sinistro válida.';
      lossWarn.classList.remove('hidden');
    } else lossWarn.classList.add('hidden');

    $('otherInsuranceDetailsWrap').classList.toggle('hidden', f.otherInsurance !== 'sim');
    $('otherInsuranceStatementWrap').classList.toggle('hidden',f.otherInsurance!=='nao' && !f.otherInsuranceStatement && f.otherInsuranceStatementMode!=='custom');
    renderChronologyWarning();
    renderFinancialSummary();
  }

  function go(step) {
    const screen = document.querySelector(`.screen[data-step="${step}"]`);
    if (!screen) return;
    syncFieldsFromDom();
    if (step === 3) renderDamages();
    if (step === 4) electricalUI().refreshEquipmentLinks();
    if (step === 7) { renderReview(); electricalUI().renderTermPanel?.(); }
    qsa('.screen').forEach((section) => section.classList.toggle('active', section === screen));
    if (step === 1 || currentStep === 1) directReview = currentStep === 1 && step === 7;
    currentStep = step;
    if (step === 3) {
      autoResizeTextarea($('assessmentSummary'));
      autoResizeTextarea($('inspectionNarrative'));
    }
    qsa('#progress span').forEach((bar,index) => bar.classList.toggle('on',directReview ? index === step-1 : index < step));
    $('progress').setAttribute('aria-valuenow',step);
    $('progress').setAttribute('aria-valuetext',`Etapa ${step} de 7`);
    window.scrollTo({top:0,behavior:'instant'});
    scheduleSave(false);
  }

  function newDamage(item = {}) {
    return {
      electrical:item.electrical && typeof item.electrical==='object' ? {...item.electrical} : {},
      id:item.id || uid('damage'),
      description:item.description || item.desc || '',
      quantity:item.quantity ?? item.qty ?? '',
      unit:item.unit || '',
      age:item.age ?? '',
      ageUnit:item.ageUnit || (String(item.age || '').toLowerCase().includes('mes') ? 'meses' : 'anos'),
      claimedTotal:item.claimedTotal ?? '',
      assessedTotal:item.assessedTotal ?? '',
      coverageId:item.coverageId || '',insuredUnit:item.insuredUnit || '',assetClass:item.assetClass || '',sublimitId:item.sublimitId || ''
    };
  }

  function damageCard(item,index) {
    return `<div class="dynamic-card damage-card" data-id="${REPORT().attr(item.id)}">
      <div class="dynamic-head">
        <strong>Item ${index + 1}</strong>
        <div class="small-actions">
          <button type="button" class="small-btn" data-action="move-damage-up" ${index === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="small-btn" data-action="move-damage-down" ${index === state.damages.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" class="small-btn danger" data-action="remove-damage">Remover</button>
        </div>
      </div>
      <label class="field required">Nome ou descrição do material, item ou serviço</label>
      <input data-damage="description" value="${REPORT().esc(item.description)}">
      <div class="grid3">
        <div><label class="field required">Quantidade</label><input data-damage="quantity" inputmode="decimal" value="${REPORT().esc(item.quantity)}"></div>
        <div><label class="field required">Unidade de medida</label><input data-damage="unit" value="${REPORT().esc(item.unit)}" placeholder="un., m², m, conjunto"></div>
        <div><label class="field required">Idade</label><div class="grid2 compact"><input data-damage="age" inputmode="decimal" value="${REPORT().esc(item.age)}"><select data-damage="ageUnit"><option value="meses"${item.ageUnit === 'meses' ? ' selected' : ''}>meses</option><option value="anos"${item.ageUnit === 'anos' ? ' selected' : ''}>anos</option></select></div></div>
      </div>
      <div class="grid2">
        <div><label class="field required">Valor reclamado total (R$)</label><input data-damage="claimedTotal" type="number" min="0" step="0.01" value="${REPORT().esc(item.claimedTotal)}"></div>
        <div><label class="field">Valor apurado (R$)</label><div class="inline-field"><input data-damage="assessedTotal" type="number" min="0" step="0.01" value="${REPORT().esc(item.assessedTotal)}"><button type="button" class="small-btn" data-action="accept-claimed">Acatar valor reclamado</button></div></div>
      </div>
      ${electricalUI().equipmentCard(item)}
    </div>`;
  }

  function renderDamages() {
    const list = $('damageList');
    if (!state.damages.length) {
      list.innerHTML = '<div class="notice info">Nenhum item cadastrado. Adicione o primeiro dano apurado em vistoria.</div>';
    } else {
      list.innerHTML = state.damages.map(damageCard).join('');
    }
    renderFinancialSummary();
  }

  function syncDamageCard(card) {
    const item = state.damages.find((entry) => entry.id === card.dataset.id);
    if (!item) return;
    qsa('[data-damage]',card).forEach((input) => { item[input.dataset.damage] = input.value; });
  }

  function renderFinancialSummary() {
    const calc = REPORT().calculate(state);
    $('financialSummary').innerHTML = `
      <div class="financial-card"><span>Total de Prejuízos Reclamados</span><strong>${window.FastTrackSettlement.money(calc.totalClaimed)}</strong></div>
      <div class="financial-card"><span>Total de Prejuízos Apurados</span><strong>${window.FastTrackSettlement.money(calc.totalAssessed)}</strong></div>
      <div class="financial-card"><span>Franquia contratual</span><strong>${window.FastTrackPolicies.money(calc.deductible)}</strong></div>
      <div class="financial-card highlight"><span>Prejuízo Indenizável</span><strong>${window.FastTrackPolicies.money(calc.net)}</strong></div>`;
    $('damageCalculationPending').innerHTML=calc.pending.map(p=>`<p>${REPORT().esc(p)}</p>`).join('');
    $('damageCalculationPending').classList.toggle('hidden', !calc.pending.length);
  }

  async function fileToDataUrl(file) {
    return await new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function compressImage(file, maxWidth = 1800, maxHeight = 1500, quality = .88) {
    const source = await fileToDataUrl(file);
    const image = await new Promise((resolve,reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = source;
    });
    let {width,height} = image;
    const ratio = Math.min(1,maxWidth/width,maxHeight/height);
    width = Math.max(1,Math.round(width*ratio));
    height = Math.max(1,Math.round(height*ratio));
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0,0,width,height);
    ctx.drawImage(image,0,0,width,height);
    return canvas.toDataURL('image/jpeg',quality);
  }

  const noClipboardImage = 'Nenhuma imagem encontrada na área de transferência. Faça uma captura de tela e tente novamente.';
  const isImage = type => /^image\//i.test(type);

  // A single paste can expose the same image as both a File and a DataTransferItem.
  function transferImage(transfer) {
    const file = Array.from(transfer?.files || []).find(f => isImage(f.type));
    if (file) return file;
    for (const item of transfer?.items || []) {
      if (!isImage(item.type)) continue;
      const image = item.getAsFile?.();
      if (image) return image;
    }
    return null;
  }

  async function clipboardImage() {
    for (const item of await navigator.clipboard.read()) {
      const type = item.types.find(isImage);
      if (type) return item.getType(type);
    }
    return null;
  }

  async function importMap({file, fromClipboard}) {
    const request = ++mapRequest, owner = state;
    const current = () => request === mapRequest && owner === state;
    const message = $('mapMessage');
    message.textContent = '';
    if (fromClipboard) {
      try {
        file = await clipboardImage();
      } catch (error) {
        if (current()) message.textContent = error?.name === 'NotFoundError'
          ? noClipboardImage : 'Pressione Ctrl + V para colar a imagem capturada.';
        return;
      }
      if (!current()) return;
    }
    if (!file || !isImage(file.type)) {
      message.textContent = fromClipboard ? noClipboardImage : 'Selecione ou solte um arquivo de imagem.';
      return;
    }
    let dataUrl;
    try {
      dataUrl = await compressImage(file,2000,1500,.94);
      if (!dataUrl.startsWith('data:image/')) throw Error('Imagem inválida');
    } catch {
      if (current()) message.textContent = 'Não foi possível abrir a imagem. Tente outra captura ou selecione um arquivo de imagem.';
      return;
    }
    // An older read must not replace a newer image, undo removal or affect a restored case.
    if (!current() || state.map?.dataUrl === dataUrl) return;
    invalidateSignatures();
    state.map = {dataUrl,name:file.name || 'localizacao.jpg',fit:state.fields.mapFit || 'contain',posX:state.fields.mapPosX || '50',posY:state.fields.mapPosY || '50'};
    renderMap();
    scheduleSave();
    if (currentStep === 7) renderReview();
  }

  function renderMap() {
    const editor = $('mapEditor');
    if (!state.map?.dataUrl) {
      editor.classList.add('hidden');
      $('mapPreview').removeAttribute('src');
      return;
    }
    editor.classList.remove('hidden');
    const img = $('mapPreview');
    img.src = state.map.dataUrl;
    img.style.objectFit = state.fields.mapFit || 'contain';
    img.style.objectPosition = `${state.fields.mapPosX || 50}% ${state.fields.mapPosY || 50}%`;
  }

  async function addPhotos(files) {
    const owner = state;
    const firstNewIndex = state.photos.length;
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      const dataUrl = await compressImage(file,1800,1400,.88);
      if (state !== owner) return;
      state.photos.push({id:uid('photo'),name:file.name,caption:'',dataUrl});
    }
    invalidateSignatures();
    renderPhotos();
    requestAnimationFrame(() => {
      if (state !== owner) return;
      const card = qsa('.photo-card',$('photoGallery'))[firstNewIndex];
      if (card) card.scrollIntoView({behavior:'smooth',block:'center'});
    });
    scheduleSave();
  }

  function photoCard(photo,index) {
    return `<div class="photo-card" data-id="${REPORT().attr(photo.id)}">
      <div class="dynamic-head"><strong>Figura ${index + 1}</strong><div class="small-actions">
        <button type="button" class="small-btn" data-action="move-photo-up" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" class="small-btn" data-action="move-photo-down" ${index === state.photos.length - 1 ? 'disabled' : ''}>↓</button>
        <button type="button" class="small-btn" data-action="replace-photo">Substituir</button>
        <button type="button" class="small-btn danger" data-action="remove-photo">Remover</button>
      </div></div>
      <img src="${REPORT().attr(photo.dataUrl)}" alt="">
      <label class="field required">Legenda</label>
      <textarea data-photo-caption rows="2">${REPORT().esc(photo.caption || '')}</textarea>
    </div>`;
  }

  function renderPhotos() {
    $('photoGallery').innerHTML = state.photos.length
      ? state.photos.map(photoCard).join('')
      : '<div class="notice info">Nenhuma fotografia adicionada.</div>';
  }

  async function addDocuments(files) {
    for (const file of files) {
      const dataUrl = await fileToDataUrl(file);
      state.documents.push({id:uid('doc'),name:file.name,type:file.name,description:'',mime:file.type || 'application/octet-stream',dataUrl});
    }
    state.fields.noDocuments = false;
    $('noDocuments').checked = false;
    invalidateSignatures();
    renderDocuments();
    scheduleSave();
  }

  function documentCard(doc,index) {
    return `<div class="document-card" data-id="${doc.id}">
      <div class="dynamic-head"><div><strong>Documento ${index + 1}</strong><div class="document-name">${REPORT().esc(doc.name)}</div></div><div class="small-actions">
        <button type="button" class="small-btn" data-action="view-document">Visualizar</button>
        <button type="button" class="small-btn" data-action="replace-document">Substituir</button>
        <button type="button" class="small-btn danger" data-action="remove-document">Remover</button>
      </div></div>
      <div class="document-meta">
        <div><label class="field">Nome ou tipo</label><input data-document="type" value="${REPORT().esc(doc.type || '')}"></div>
        <div><label class="field">Descrição</label><input data-document="description" value="${REPORT().esc(doc.description || '')}"></div>
      </div>
    </div>`;
  }

  function renderDocuments() {
    $('documentList').innerHTML = state.documents.length
      ? state.documents.map(documentCard).join('')
      : '<div class="notice info">Nenhum documento anexado.</div>';
    const intro = $('documentCollectionIntro');
    if (intro) intro.classList.toggle('hidden',!state.documents.length || Boolean(state.fields.noDocuments));
  }

  function syncDocumentCard(card) {
    const doc = state.documents.find((entry) => entry.id === card.dataset.id);
    if (!doc) return;
    qsa('[data-document]',card).forEach((input) => { doc[input.dataset.document] = input.value; });
  }

  function isImageEvidence(item) {
    const mime = String(item?.mime || '').toLowerCase();
    const name = String(item?.name || '').toLowerCase();
    return mime.startsWith('image/') || /\.(jpe?g|png)$/i.test(name);
  }

  function normalizeEvidence(item = {}) {
    return {
      id:item.id || uid('evidence'),
      name:String(item.name || 'arquivo'),
      sourceId:String(item.sourceId || ''),
      mime:String(item.mime || 'application/octet-stream'),
      dataUrl:String(item.dataUrl || ''),
      caption:String(item.caption ?? item.description ?? item.label ?? '')
    };
  }

  async function addCauseEvidence(files) {
    const owner=state;
    const items=await Promise.all(files.map(async file=>normalizeEvidence({name:file.name,mime:file.type || 'application/octet-stream',dataUrl:await fileToDataUrl(file)})));
    if(owner!==state)return;
    state.causeEvidence.push(...items);
    invalidateSignatures();
    renderCauseEvidence();
    requestAnimationFrame(() => {
      const cards = qsa('.cause-evidence-card',$('causeEvidenceList'));
      const card = cards[cards.length - 1];
      if (card) card.scrollIntoView({behavior:'smooth',block:'center'});
    });
    scheduleSave();
  }

  function causeEvidenceCard(item,index) {
    const image = isImageEvidence(item);
    const extension = (item.name.split('.').pop() || 'ARQ').toUpperCase();
    const preview = image
      ? `<img class="cause-evidence-thumb" src="${REPORT().attr(item.dataUrl)}" alt="">`
      : `<div class="cause-evidence-file"><span>${REPORT().esc(extension)}</span><strong>${REPORT().esc(item.name)}</strong><small>${REPORT().esc(item.mime || 'arquivo')}</small></div>`;
    const related=state.causeEvidence.filter(d=>d!==item);
    return `<div class="cause-evidence-card" data-id="${REPORT().attr(item.id)}">
      <div class="dynamic-head"><div><strong>Evidência ${index + 1}</strong><div class="document-name">${REPORT().esc(item.name)}</div></div><div class="small-actions">
        <button type="button" class="small-btn" data-action="view-evidence">Visualizar</button>
        <button type="button" class="small-btn" data-action="move-evidence-up">Subir</button>
        <button type="button" class="small-btn" data-action="move-evidence-down">Descer</button>
        <button type="button" class="small-btn" data-action="replace-evidence">Substituir</button>
        <button type="button" class="small-btn danger" data-action="remove-evidence">Remover</button>
      </div></div>
      ${preview}
      ${image?`<label class="field">Laudo ou documento relacionado</label><select data-evidence-source><option value="">Sem associação</option>${related.map(d=>`<option value="${REPORT().attr(d.id)}"${item.sourceId===d.id?' selected':''}>${REPORT().esc(d.caption || d.name)}</option>`).join('')}</select>`:''}
      <label class="field">Legenda ou breve identificação</label>
      <textarea data-evidence-caption rows="2">${REPORT().esc(item.caption || '')}</textarea>
    </div>`;
  }

  function renderCauseEvidence() {
    const list = $('causeEvidenceList');
    if (!list) return;
    list.innerHTML = state.causeEvidence.length
      ? state.causeEvidence.map(causeEvidenceCard).join('')
      : '<div class="notice info">Nenhuma imagem ou arquivo anexado à seção 4.2.</div>';
  }

  async function replaceCauseEvidence(id) {
    const file = await pickFile('*/*');
    if (!file) return;
    const item = state.causeEvidence.find((entry) => entry.id === id);
    if (!item) return;
    const dataUrl=await fileToDataUrl(file);
    if(!state.causeEvidence.includes(item))return;
    item.name = file.name;
    item.mime = file.type || 'application/octet-stream';
    item.dataUrl = dataUrl;
    invalidateSignatures();
    renderCauseEvidence();
    scheduleSave();
  }

  function syncCauseEvidenceCard(card) {
    const item = state.causeEvidence.find((entry) => entry.id === card.dataset.id);
    if (!item) return;
    const input = card.querySelector('[data-evidence-caption]');
    if (input) item.caption = input.value;
    item.sourceId=card.querySelector('[data-evidence-source]')?.value || '';
  }

  function renderSignatures() {
    for (const role of ['regulator','claimant']) {
      const preview = $(`${role}SignaturePreview`);
      const dataUrl = SIGNATURES().get(state,role);
      const placeholder=role==='claimant'?'Clique aqui e pressione Ctrl + V para colar a assinatura':'Sem assinatura registrada';
      preview.innerHTML = dataUrl ? `<img src="${REPORT().attr(dataUrl)}" alt="Assinatura ${role==='regulator'?'do regulador':'do cooperado/segurado'}">` : '<span>'+placeholder+'</span>';
    }
    SIGNATURES().render();
    electricalUI().renderTermSignature?.();
    if(!['regulator','claimant'].some(role=>state.signatureDetails?.[role]?.needsReview))$('signatureWarning').classList.add('hidden');
  }

  function openSignature(role) {
    if (!SIGNATURES().identity(state,role).name) { alert('Informe o nome da pessoa antes de assinar.'); return; }
    activeSignatureRole = role;
    activeSignatureIdentity={caseUid:state.caseUid,person:SIGNATURES().personKey(SIGNATURES().identity(state,role))};
    signatureDirty = false;
    const modal = $('signatureModal');
    $('signatureModalTitle').textContent = role === 'regulator' ? 'Assinatura do regulador' : 'Assinatura do cooperado';
    modal.classList.remove('hidden');
    const canvas = $('signatureCanvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.strokeStyle = '#111'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // Drawing starts on a blank canvas; cancel preserves the active image.
  }

  function closeSignature() {
    $('signatureModal').classList.add('hidden');
    activeSignatureRole = null;
    drawing = false;
    lastPoint = null;
  }

  function canvasPoint(event) {
    const canvas = $('signatureCanvas');
    const rect = canvas.getBoundingClientRect();
    const clientX = event.clientX ?? event.touches?.[0]?.clientX;
    const clientY = event.clientY ?? event.touches?.[0]?.clientY;
    return {x:(clientX-rect.left)*(canvas.width/rect.width),y:(clientY-rect.top)*(canvas.height/rect.height)};
  }

  function clearSignatureCanvas() {
    const canvas = $('signatureCanvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    signatureDirty = false;
  }

  function confirmSignature() {
    if (!activeSignatureRole) return;
    if (!signatureDirty) {
      alert('A área de assinatura está em branco.');
      return;
    }
    if (activeSignatureIdentity.caseUid!==state.caseUid || activeSignatureIdentity.person!==SIGNATURES().personKey(SIGNATURES().identity(state,activeSignatureRole))) { alert('O atendimento ou a pessoa mudou. Reabra a assinatura.'); closeSignature(); return; }
    SIGNATURES().set(state,activeSignatureRole,{dataUrl:$('signatureCanvas').toDataURL('image/png'),width:900,height:320},{type:'drawn'});
    state.finalizedAt = null;
    renderSignatures();
    closeSignature();
    scheduleSave();
  }

  function handleCooperatorSelectionChanged(selection,{autofill = false,metadataOnly = false,replaceSelection = false} = {}) {
    if (replaceSelection && !metadataOnly) syncFieldsFromDom();
    const contractGroup=state.contract ? {companyGroup:state.fields.companyGroup,affiliatedCooperative:state.fields.affiliatedCooperative} : null;
    COOPERATORS().applySelection(state,selection,{autofill,replaceSelection});
    const associated=replaceSelection && !metadataOnly && selection ? POLICIES()?.associateLocal?.() : null;
    if (associated?.status==='kept' && contractGroup) Object.assign(state.fields,contractGroup);
    // Update every affected input before updateDerived reads the visible form back into state.
    if (autofill) for (const id of ['claimantName','claimantCpf','riskAddress','companyGroup','affiliatedCooperative']) if ($(id)) $(id).value=state.fields[id] || '';
    if (associated) for (const id of ['insured','insuredCnpj','companyGroup','affiliatedCooperative','insurer','policyNumber','productName','broker','coverageName']) if ($(id)) $(id).value=state.fields[id] || '';
    if (!metadataOnly) invalidateSignatures();
    updateDerived(); scheduleSave();
  }

  function renderChronologyWarning() {
    const f = state.fields;
    const ids = ['lossDate','noticeDate','scheduleDate','inspectionDate'];
    let warning = '';
    const invalid = ids.find((id) => f[id] && !REPORT().isValidIsoDate(f[id]));
    if (invalid) {
      warning = 'Há uma data inválida na cronologia. Verifique ocorrência, aviso, agendamento e vistoria.';
    } else if (ids.every((id) => f[id])) {
      const nums = ids.map((id) => new Date(`${f[id]}T00:00:00`).getTime());
      if (!(nums[0] <= nums[1] && nums[1] <= nums[2] && nums[2] <= nums[3])) {
        warning = 'As datas da cronologia não estão em ordem. Verifique ocorrência, aviso, agendamento e vistoria.';
      }
    }
    const box = $('chronologyWarning');
    box.textContent = warning;
    box.classList.toggle('hidden',!warning);
  }

  function validationErrors({signed = false} = {}) {
    syncFieldsFromDom();
    const f = state.fields;
    const errors = [];
    const coverError=window.FastTrackPresentation.claimError(state);if(coverError)errors.push(coverError);
    if (!f.insurerClaim && !f.hsClaim) errors.push('Informe o número da seguradora ou o número Horizon Servitas.');
    requiredBasic.forEach((id) => {
      if (ELECTRICAL().isElectrical(state) && bankFields.includes(id)) return;
      if (!String(f[id] ?? '').trim()) {
        const label = document.querySelector(`label[for="${id}"]`)?.textContent?.replace(' *','') || id;
        errors.push(`Preencha: ${label}.`);
      }
    });
    for (const id of ['lossDate','noticeDate','scheduleDate','inspectionDate','reportDate']) { if (f[id] && !REPORT().isValidIsoDate(f[id])) { const dateLabel=document.querySelector('label[for=\"'+id+'\"]')?.textContent || id; errors.push(`Informe uma data válida em: ${dateLabel}.`); } }
    if (!state.map?.dataUrl) errors.push('Inclua a captura do Google Maps.');
    if (!state.damages.length) errors.push('Cadastre ao menos um item de dano.');
    state.damages.forEach((item,index) => {
      const n=index+1;
      if (!String(item.description).trim()) errors.push(`Item ${n}: informe a descrição.`);
      if (!String(item.quantity).trim()) errors.push(`Item ${n}: informe a quantidade.`);
      if (!String(item.unit).trim()) errors.push(`Item ${n}: informe a unidade.`);
      if (!ELECTRICAL().isElectrical(state) && !String(item.age).trim()) errors.push(`Item ${n}: informe a idade.`);
    });
    errors.push(...REPORT().calculate(state).pending);
    if (!state.photos.length) errors.push('Inclua ao menos uma fotografia de vistoria.');
    state.photos.forEach((photo,index) => { if (!String(photo.caption).trim()) errors.push(`Figura ${index+1}: informe a legenda.`); });
    if (f.otherInsurance === 'sim' && !String(f.otherInsuranceDetails).trim()) errors.push('Informe os dados dos outros seguros.');
    const order = [f.lossDate,f.noticeDate,f.scheduleDate,f.inspectionDate];
    if (order.every(Boolean)) {
      const nums=order.map(v=>new Date(`${v}T00:00:00`).getTime());
      if (!(nums[0] <= nums[1] && nums[1] <= nums[2] && nums[2] <= nums[3])) errors.push('Corrija a ordem cronológica das datas.');
    }
    const cooperatorValidation = COOPERATORS()?.validateSelection?.(state.cooperatorSelection);
    if (cooperatorValidation?.errors?.length) errors.push(...cooperatorValidation.errors);
    if (signed) {
      if (!state.signatures.regulator) errors.push('Registre a assinatura do regulador.');
      if (!state.signatures.claimant) errors.push('Registre a assinatura do cooperado.');
      for (const role of ['regulator','claimant']) if (state.signatures[role] && state.signatureDetails?.[role]?.needsReview) errors.push(`Confira e confirme a assinatura ${role==='regulator'?'do regulador':'do cooperado/segurado'} para os dados atuais.`);
    }
    return [...new Set(errors)];
  }

  function setupCaptureFields() {
    function bind(zone,button,message,signature) {
      const active=()=>zone.closest('.screen')?.classList.contains('active');
      const submit=async input=>{
        const owner=state,type=state.reportType,person=SIGNATURES().personKey(SIGNATURES().identity(state,'claimant'));
        message.textContent='';
        try {
          const files=input || [await clipboardImage()];
          if(!active() || state!==owner || type!==state.reportType)return;
          const images=files.filter(file=>file && /^image\/(png|jpeg|webp)$/i.test(file.type));
          if(!images.length){message.textContent='Selecione uma imagem ou cole uma captura com Ctrl + V.';return;}
          if(signature){
            if(person!==SIGNATURES().personKey(SIGNATURES().identity(state,'claimant')))return;
            const image=images[0];
            if(images.length!==1 || image.type==='image/webp'){message.textContent='Cole uma única assinatura PNG ou JPG.';return;}
            const file=new File([image],'assinatura.'+(image.type==='image/png'?'png':'jpg'),{type:image.type});
            await SIGNATURES().uploadClaimant(file);
          }else {
            const captures=images.map((image,i)=>image.name?image:new File([image],'Captura '+(i+1)+'.'+image.type.slice(6),{type:image.type}));
            if(ELECTRICAL().isElectrical(owner))await electricalUI().addCaptures(captures);
            else await addCauseEvidence(captures);
          }
        }catch(error){message.textContent=input?error.message:'Clique no campo e pressione Ctrl + V para colar.';}
      };
      zone.addEventListener('paste',event=>{
        if(!active() || event.defaultPrevented || event.target.closest('input,textarea,[contenteditable]'))return;
        const transfer=event.clipboardData;
        const files=Array.from(transfer?.files || []).filter(file=>isImage(file.type));
        if(!files.length)for(const item of transfer?.items || [])if(isImage(item.type))files.push(item.getAsFile());
        if(!files.length)return;
        event.preventDefault();submit(files);
      });
      button.addEventListener('click',()=>{zone.focus();submit();});
      if(signature)return;
      zone.addEventListener('dragover',event=>event.preventDefault());
      zone.addEventListener('drop',event=>{event.preventDefault();zone.focus();submit([...event.dataTransfer.files]);});
      $('selectCapture').addEventListener('click',()=>$('captureFiles').click());
      $('captureFiles').addEventListener('change',event=>{submit([...event.target.files]);event.target.value='';});
    }
    bind($('captureZone'),$('pasteCapture'),$('captureMessage'),false);
    bind($('claimantSignaturePreview'),$('pasteSignature'),$('pasteSignatureMessage'),true);
  }

  function renderReview() {
    renderSections();
    $('minutesNotice').hidden=!['regulator','claimant'].some(role=>state.signatureDetails?.[role]?.needsReview);
    syncFieldsFromDom();
    const errors = validationErrors({signed:false});
    $('reviewAlerts').innerHTML = errors.length
      ? `<div class="notice warn"><strong>Pendências para conclusão:</strong><ul>${errors.map((e)=>`<li>${REPORT().esc(e)}</li>`).join('')}</ul></div>`
      : '<div class="notice ok"><strong>Conferência concluída:</strong> os campos estruturais estão preenchidos.</div>';
    const calc = REPORT().calculate(state);
    $('reviewSummary').innerHTML = `
      <div class="summary-tile"><span>Processo</span><strong>${REPORT().esc(resolveCaseId())}</strong></div>
      <div class="summary-tile"><span>Itens de dano</span><strong>${state.damages.length}</strong></div>
      <div class="summary-tile"><span>Fotografias</span><strong>${state.photos.length}</strong></div>
      <div class="summary-tile"><span>Anexos documentais</span><strong>${ELECTRICAL().isElectrical(state)?state.electrical.documents.length:state.causeEvidence.length}</strong></div>
      <div class="summary-tile"><span>Local consultado</span><strong>${state.cooperatorSelection ? 'Sim' : 'Não'}</strong></div>
      <div class="summary-tile"><span>Total de Prejuízos Reclamados</span><strong>${window.FastTrackSettlement.money(calc.totalClaimed)}</strong></div>
      <div class="summary-tile"><span>Total de Prejuízos Apurados</span><strong>${window.FastTrackSettlement.money(calc.totalAssessed)}</strong></div>
      <div class="summary-tile"><span>Franquia contratual</span><strong>${window.FastTrackPolicies.money(calc.deductible)}</strong></div>
      <div class="summary-tile"><span>Prejuízo Indenizável</span><strong>${window.FastTrackPolicies.money(calc.net)}</strong></div>`;
    $('damageCalculationPending').innerHTML=calc.pending.map(p=>`<p>${REPORT().esc(p)}</p>`).join('');
    $('damageCalculationPending').classList.toggle('hidden', !calc.pending.length);
    $('reportPreview').innerHTML = REPORT().buildHTML(state,{draft:!state.finalizedAt});
    window.FastTrackBillingUI?.render();
  }

  function finalizeSigned() {
    const errors = validationErrors({signed:true});
    if (errors.length) {
      alert(`Não foi possível concluir a versão assinada:\n\n• ${errors.join('\n• ')}`);
      renderReview();
      return;
    }
    state.finalizedAt = new Date().toISOString();
    saveState(true);
    renderReview();
    status('Versão assinada concluída.','ok');
  }

  const issuance=window.FastTrackIssuance;
  function renderSections(){
    const {entries}=issuance.outline(state);
    $('reportSections').innerHTML=entries.map(({id,label,checked,disabled,number,parent})=>
      `<label class="signature-checkbox${parent?' subsection-option':''}"><input type="checkbox" data-section="${id}"${checked?' checked':''}${disabled?' disabled':''}>${number?number+'. ':''}${label}</label>`
    ).join('');
  }
  $('reportSections').addEventListener('change',event=>{
    const key=event.target.dataset.section;
    if(!key)return;
    const {entries,model}=issuance.outline(state);
    const hidden=entries.filter(e=>e.id===key?!event.target.checked:!e.checked).map(e=>e.id);
    state.hiddenSections={...state.hiddenSections,[model]:hidden};
    invalidateSignatures();renderReview();scheduleSave();
    $('reportSections').querySelector('[data-section="'+key+'"]')?.focus();
  });

  let printingMinutes=false,originalTitle=null;
  function finishPrint(){
    if(originalTitle!==null)document.title=originalTitle;
    originalTitle=null;printingMinutes=false;
  }
  function preparePrint() {
    if (electricalUI().printingTerm) return true;
    syncFieldsFromDom();
    const error=window.FastTrackPresentation.claimError(state);if(error){$('printHost').innerHTML='';return false;}
    $('printHost').innerHTML = REPORT().buildHTML(printingMinutes?issuance.minutesState(state):state,{draft:!state.finalizedAt,minutes:printingMinutes});
    originalTitle??=document.title;
    document.title=issuance.filename(state.fields,printingMinutes);
    return true;
  }
  function exportPdf(minutes=false) {
    electricalUI().resetPrint();
    printingMinutes=minutes;
    try{
      if (!preparePrint()) {finishPrint();alert(window.FastTrackPresentation.claimError(state));return;}
      window.print();
    }catch(error){finishPrint();throw error;}
  }

  async function exportWord(minutes=false) {
    syncFieldsFromDom();
    try {
      const coverError=window.FastTrackPresentation.claimError(state);if(coverError)throw new Error(coverError);
      if (!window.docx) throw new Error('A biblioteca de geração do Word não foi carregada. Verifique sua conexão e atualize a página.');
      if(minutes)await window.FastTrackV06Word.exportDocx(issuance.minutesState(state),{minutes:true});
      else if (ELECTRICAL().isElectrical(state)) await window.FastTrackElectricalReport.exportWord(state);
      else await window.FastTrackV06Word.exportDocx(state, {draft:!state.finalizedAt});
    } catch (error) {
      console.error(error);
      alert(`Não foi possível gerar o Word:\n${error.message || error}`);
    }
  }

  function exportBackup() {
    syncFieldsFromDom();
    const blob = new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
    download(blob,`Fast_Track_V06_${slug(resolveCaseId())}.json`);
    pendingEdit = null;
  }

  function readCaseBackup(text) {
    let data;
    try { data = JSON.parse(text); }
    catch { throw new Error('Arquivo inválido. Selecione um backup completo do atendimento em JSON.'); }
    const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    const records = list => Array.isArray(list) && list.every(record);
    // Os backups antigos já possuem campos e danos, mas podem não identificar o modelo.
    if (!record(data?.fields) || !simpleFields.some(id => hasOwn(data.fields,id)) || !records(data.damages)
        || (data.reportType != null && !['contingency','electrical'].includes(data.reportType))
        || [data.map,data.signatures,data.signatureDetails,data.electrical,data.contract,data.cooperatorSelection]
          .some(item => item != null && !record(item))
        || [data.photos,data.documents,data.causeEvidence,data.contractHistory,data.electrical?.documents,data.electrical?.utility?.attachments]
          .some(list => list != null && !records(list))) {
      throw new Error('Selecione o backup completo de um atendimento do Fast Track. Cadastros privados são importados separadamente.');
    }
    for (const id of simpleFields) {
      if (data.fields[id] === null) data.fields[id] = '';
      if (typeof data.fields[id] === 'object') throw new Error('Campo inválido no backup do atendimento.');
    }
    const image = url => typeof url === 'string' && /^data:image\/[\w.+-]+;base64,\S/i.test(url);
    if (data.photos?.some(photo => !image(photo.dataUrl)) || (data.map?.dataUrl && !image(data.map.dataUrl))) {
      throw new Error('O backup contém uma fotografia ou imagem de localização inválida.');
    }
    return normalizeState(data);
  }

  async function importBackup(file) {
    if (!file) return;
    try {
      const restored = readCaseBackup(await file.text());
      for (const role of ['regulator','claimant']) if(restored.signatures[role]) await SIGNATURES().validateImage(restored.signatures[role]);
      if (pendingEdit && !confirm('Há alterações no atendimento atual. Substituir o atendimento e o rascunho local pelo backup selecionado?')) return;
      const previous = state;
      const edit = pendingEdit;
      clearTimeout(saveTimer);
      try {
        state = restored;
        applyStateToDom();
        await saveState(false);
      } catch (error) {
        state = previous;
        applyStateToDom();
        if (pendingEdit) scheduleSave(false);
        throw error;
      }
      if (edit === pendingEdit) pendingEdit = null;
      if (['regulator','claimant'].some(role => state.signatureDetails?.[role]?.needsReview)) {
        $('signatureWarning').textContent = 'Confira as assinaturas pendentes do atendimento importado antes de concluir a versão assinada.';
        $('signatureWarning').classList.remove('hidden');
      }
      go(1);
      status('Backup importado com sucesso.');
    } catch (error) {
      alert(`Não foi possível importar o backup: ${error.message || error}`);
    } finally {
      $('backupInput').value = '';
    }
  }

  function normalizeState(data) {
    const base = createDefaultState();
    const incomingFields = data.fields || {};
    const inspectionMode = window.FastTrackInspection.savedMode(data);
    const fields = {...base.fields,...incomingFields,inspectionMode};
    fields.assessmentSummary = String(incomingFields.assessmentSummary ?? '');
    if (ELECTRICAL().isElectrical(data)) {
      const defaults = ELECTRICAL().newNarratives(fields,data.electrical);
      for (const key of Object.keys(defaults)) if (!hasOwn(incomingFields,key)) fields[key]=incomingFields[key+'Mode']==='custom'?'':defaults[key];
      if (hasOwn(incomingFields,'inspectionNarrative') && incomingFields.inspectionNarrativeMode!=='default') {
        fields.inspectionNarrativeMode='custom';
        fields.inspectionNarrativeDate=incomingFields.inspectionNarrativeDate ?? fields.inspectionDate;
      }
    } else {
      normalizeNarrativeFields(fields,incomingFields,'occurrence');
      normalizeNarrativeFields(fields,incomingFields,'inspection');
      if (!String(fields.documentaryNarrative || '').trim()) fields.documentaryNarrative = DOCUMENTARY_DEFAULT;
      fields.regulatorOpinion = window.FastTrackReportRefinements.normalizeOpinion(fields.regulatorOpinion);
    }
    return SIGNATURES().ensure(ELECTRICAL().normalize({
      ...base,
      ...data,
      version:VERSION,
      electrical:{...data.electrical,inspectionMode},
      fields,
      map:data.map || null,
      cooperatorSelection:COOPERATORS()?.normalizeSelection?.(data.cooperatorSelection) || null,
      contract:window.FastTrackPolicies.normalizeSnapshot(data.contract),
      damages:Array.isArray(data.damages) ? data.damages.map(newDamage) : [],
      photos:Array.isArray(data.photos) ? data.photos : [],
      documents:Array.isArray(data.documents) ? data.documents : [],
      causeEvidence:Array.isArray(data.causeEvidence) ? data.causeEvidence.map(normalizeEvidence) : [],
      signatures:{...base.signatures,...(data.signatures || {})}
    }));
  }

  function download(blob,name) {
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }

  function slug(value) {
    return String(value || 'processo').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'_').replace(/^_+|_+$/g,'');
  }

  function importV75() {
    let data=null;
    for (const key of ['ataV7_5','ataV7_4','ataV7']) {
      try { data=JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
      if (data) break;
    }
    if (!data) {
      alert('Nenhum rascunho da Ata V7.5 foi encontrado neste navegador.');
      return;
    }
    invalidateSignatures();
    const f=state.fields;
    f.insurer=data.seguradora || f.insurer;
    f.insured=data.cooperativaIntegradora || f.insured;
    f.claimantName=data.segurado || f.claimantName;
    f.claimantCpf=data.cpfCnpj || f.claimantCpf;
    f.riskAddress=data.endereco || f.riskAddress;
    f.policyNumber=data.apolice || f.policyNumber;
    f.broker=data.corretor || f.broker;
    f.lossDate=data.dataSinistro || f.lossDate;
    handleOfficialDateChange('occurrence');
    if (data.sinistro) {
      if (/^S/i.test(data.sinistro)) f.hsClaim=data.sinistro;
      else f.insurerClaim=data.sinistro;
    }
    f.inspectionDate=data.c5 || f.inspectionDate;
    handleOfficialDateChange('inspection');
    f.noticeDate=data.c2 || f.noticeDate;
    f.scheduleDate=data.c4 || f.scheduleDate;
    if (Array.isArray(data.damage)) state.damages=data.damage.map(newDamage);
    else if (Array.isArray(data.damages)) state.damages=data.damages.map(newDamage);
    applyStateToDom();
    scheduleSave();
    status('Dados da Ata V7.5 importados para conferência.');
  }

  function loadExample() {
    if (!confirm('Carregar o exemplo de teste e substituir o preenchimento atual?')) return;
    const f=createDefaultState().fields;
    Object.assign(f,{
      insurerClaim:'TESTE-001',hsClaim:'TESTE-HS-001',insurer:'Seguradora de Exemplo',
      insured:'Contratante de Exemplo',claimantName:'Cooperado Exemplo',
      claimantCpf:'000.000.000-00',riskAddress:'Linha Exemplo, Município/SC',
      policyNumber:'APOLICE-EXEMPLO',productName:'Produto de Exemplo',
      broker:'ALPER CONSULTORIA E CORRETORA DE SEGUROS S/A',lossDate:'2026-11-04',
      coverageName:'',inspectionDate:'2026-11-10',
      documentaryNarrative:DOCUMENTARY_DEFAULT,
      regulatorOpinion:REGULATOR_OPINION_DEFAULT,
      otherInsurance:'nao',bankName:'CRESOL',bankAgency:'2508',bankAccount:'1.801-5',
      noticeDate:'2026-11-05',scheduleDate:'2026-11-06',reportCity:'Blumenau (SC)',reportDate:'2026-11-10',
      regulatorName:'Regulador Exemplo',regulatorCpf:'000.000.000-00'
    });
    state=createDefaultState();
    state.fields=f;
    syncNarrativeDefault('occurrence',true);
    syncNarrativeDefault('inspection',true);
    state.damages=[
      newDamage({description:'Telhas e componentes de cobertura',quantity:'120',unit:'un.',age:'4',ageUnit:'anos',claimedTotal:'10000',assessedTotal:'10000'}),
      newDamage({description:'Cortinado lateral',quantity:'220',unit:'m²',age:'2',ageUnit:'anos',claimedTotal:'6480',assessedTotal:'6480'}),
      newDamage({description:'Tampa e acessórios do reservatório',quantity:'1',unit:'conjunto',age:'3',ageUnit:'anos',claimedTotal:'1896',assessedTotal:'1896'})
    ];
    applyStateToDom();
    scheduleSave();
  }

  async function newProcess() {
    if (!confirm('Iniciar um novo processo? O rascunho atual será removido deste navegador.')) return;
    clearTimeout(saveTimer);
    await dbClear();
    pendingEdit = null;
    state=createDefaultState();
    SIGNATURES().applyProfile(state,SIGNATURES().getProfile(),{automatic:true});
    applyStateToDom();
    await saveState(false);
    go(1);
  }

  function swap(array,index,delta) {
    const target=index+delta;
    if (target<0 || target>=array.length) return;
    [array[index],array[target]]=[array[target],array[index]];
  }

  async function replacePhoto(id) {
    const photo=state.photos.find(p=>p.id===id);
    if (!photo) return;
    const file=await pickFile('image/*');
    if (!file) return;
    const dataUrl=await compressImage(file,1800,1400,.88);
    if (!state.photos.includes(photo)) return;
    photo.dataUrl=dataUrl;
    photo.name=file.name;
    invalidateSignatures();
    renderPhotos();scheduleSave();
  }

  async function replaceDocument(id) {
    const file=await pickFile('*/*');
    if (!file) return;
    const doc=state.documents.find(d=>d.id===id);
    if (!doc) return;
    doc.name=file.name;doc.type=file.name;doc.mime=file.type || 'application/octet-stream';doc.dataUrl=await fileToDataUrl(file);
    invalidateSignatures();
    renderDocuments();scheduleSave();
  }

  function pickFile(accept) {
    return new Promise((resolve) => {
      const input=document.createElement('input');input.type='file';input.accept=accept;
      input.onchange=()=>resolve(input.files?.[0] || null);
      input.click();
    });
  }

  document.addEventListener('click', async (event) => {
    const button=event.target.closest('[data-action],[data-go]');
    if (!button) return;
    if (button.dataset.go) { go(Number(button.dataset.go)); return; }
    const action=button.dataset.action;

    if (action==='restore-occurrence-default') restoreNarrative('occurrence');
    else if (action==='restore-inspection-default') restoreNarrative('inspection');
    else if (action==='update-occurrence-date') updateNarrativeDate('occurrence');
    else if (action==='update-inspection-date') updateNarrativeDate('inspection');
    else if (action==='import-v75') importV75();
    else if (action==='import-backup') $('backupInput').click();
    else if (action==='load-example') loadExample();
    else if (action==='add-damage') { invalidateSignatures();state.damages.push(newDamage());renderDamages();scheduleSave(); }
    else if (action==='remove-damage') {
      const id=button.closest('.damage-card').dataset.id;invalidateSignatures();state.damages=state.damages.filter(d=>d.id!==id);renderDamages();scheduleSave();
    } else if (action==='move-damage-up' || action==='move-damage-down') {
      const card=button.closest('.damage-card');syncDamageCard(card);const i=state.damages.findIndex(d=>d.id===card.dataset.id);swap(state.damages,i,action.endsWith('up')?-1:1);invalidateSignatures();renderDamages();scheduleSave();
    } else if (action==='accept-claimed') {
      const card=button.closest('.damage-card');syncDamageCard(card);const item=state.damages.find(d=>d.id===card.dataset.id);item.assessedTotal=item.claimedTotal;invalidateSignatures();renderDamages();scheduleSave();
    } else if (action==='remove-map') {
      ++mapRequest;
      $('mapMessage').textContent = '';
      invalidateSignatures();state.map=null;renderMap();scheduleSave();
    } else if (action==='remove-photo') {
      const id=button.closest('.photo-card').dataset.id;invalidateSignatures();state.photos=state.photos.filter(p=>p.id!==id);renderPhotos();scheduleSave();
    } else if (action==='move-photo-up' || action==='move-photo-down') {
      const card=button.closest('.photo-card');const i=state.photos.findIndex(p=>p.id===card.dataset.id);swap(state.photos,i,action.endsWith('up')?-1:1);invalidateSignatures();renderPhotos();scheduleSave();
    } else if (action==='replace-photo') replacePhoto(button.closest('.photo-card').dataset.id);
    else if (action==='move-evidence-up' || action==='move-evidence-down') {
      const id=button.closest('.cause-evidence-card').dataset.id;
      swap(state.causeEvidence,state.causeEvidence.findIndex(d=>d.id===id),action.endsWith('up')?-1:1);
      invalidateSignatures();renderCauseEvidence();scheduleSave();
    }
    else if (action==='remove-evidence') {
      const id=button.closest('.cause-evidence-card').dataset.id;invalidateSignatures();state.causeEvidence=state.causeEvidence.filter(item=>item.id!==id);renderCauseEvidence();scheduleSave();
    } else if (action==='replace-evidence') replaceCauseEvidence(button.closest('.cause-evidence-card').dataset.id);
    else if (action==='view-evidence') {
      const item=state.causeEvidence.find(entry=>entry.id===button.closest('.cause-evidence-card').dataset.id);if(item?.dataUrl) window.open(item.dataUrl,'_blank','noopener');
    } else if (action==='sign-regulator') openSignature('regulator');
    else if (action==='sign-claimant') openSignature('claimant');
    else if (action==='clear-signature') clearSignatureCanvas();
    else if (action==='cancel-signature') closeSignature();
    else if (action==='confirm-signature') confirmSignature();
    else if (action==='save-draft') saveState(true);
    else if (action==='export-backup') exportBackup();
    else if (action==='finalize-signed') finalizeSigned();
    else if (action==='export-pdf') exportPdf();
    else if (action==='export-word') exportWord();
    else if(action==='minutes-word')exportWord(true);
    else if(action==='minutes-pdf')exportPdf(true);
    else if (action==='new-process') newProcess();
  });

  document.addEventListener('input', (event) => {
    const target=event.target;
    if (target.matches('[data-narrative]')) {
      const kind=target.dataset.narrative;
      const config=narrativeConfig(kind);
      const fields=state.fields;
      if (fields[config.mode] !== 'custom') fields[config.baseline]=fields[config.official] || '';
      fields[config.mode]='custom';
      fields[config.text]=target.value;
      if (narrativeHasOfficialDate(kind,target.value)) fields[config.baseline]=fields[config.official] || '';
      autoResizeTextarea(target);
      invalidateSignatures();
      renderNarrativeControl(kind,false);
      scheduleSave();
      return;
    }
    if (target.matches('[data-linked-date]')) {
      const official=target.dataset.linkedDate;
      const old=state.fields[official];
      state.fields[official]=target.value;
      const primary=$(official);
      if (primary && primary.value!==target.value) primary.value=target.value;
      if (old!==target.value) {
        handleOfficialDateChange(official==='lossDate'?'occurrence':'inspection');
        invalidateSignatures();
      }
      updateDerived();scheduleSave();
      return;
    }
    if (target.matches('[data-field]')) {
      const old=state.fields[target.id];
      state.fields[target.id]=target.type==='checkbox'?target.checked:target.value;
      if (target.id==='assessmentSummary') autoResizeTextarea(target);
      if (target.id==='otherInsuranceStatement')state.fields.otherInsuranceStatementMode='custom';
      if (target.id==='lossDate' && old!==state.fields[target.id]) handleOfficialDateChange('occurrence');
      if (target.id==='inspectionDate' && old!==state.fields[target.id]) handleOfficialDateChange('inspection');
      if (old!==state.fields[target.id] && target.id!=='mapPosX' && target.id!=='mapPosY') invalidateSignatures();
      if (['mapFit','mapPosX','mapPosY'].includes(target.id) && state.map) {
        state.map.fit=state.fields.mapFit;state.map.posX=state.fields.mapPosX;state.map.posY=state.fields.mapPosY;renderMap();
      }
      updateDerived();scheduleSave();
    }
    const damageCard=target.closest('.damage-card');
    if (damageCard && target.matches('[data-damage]')) {
      syncDamageCard(damageCard);invalidateSignatures();renderFinancialSummary();scheduleSave();
    }
    const photoCard=target.closest('.photo-card');
    if (photoCard && target.matches('[data-photo-caption]')) {
      const photo=state.photos.find(p=>p.id===photoCard.dataset.id);if(photo) photo.caption=target.value;invalidateSignatures();scheduleSave();
    }
    const evidenceCard=target.closest('.cause-evidence-card');
    if (evidenceCard && target.matches('[data-evidence-caption],[data-evidence-source]')) {
      syncCauseEvidenceCard(evidenceCard);invalidateSignatures();scheduleSave();
    }
  });

  $('de-inspectionMode').addEventListener('change',event=>{
    const f=state.fields,mode=event.target.value;
    if (mode===f.inspectionMode) return;
    f.inspectionMode=mode;
    state.electrical.inspectionMode=mode;
    if (f.inspectionNarrativeMode==='custom') {
      f.inspectionNarrative=window.FastTrackInspection.changeMode(f.inspectionNarrative,mode);
    } else syncNarrativeDefault('inspection',true);
    renderNarrativeControl('inspection',true);
    invalidateSignatures();
    scheduleSave();
  });

  $('mapSelect').addEventListener('click',()=>$('mapInput').click());
  $('mapPaste').addEventListener('click',()=>importMap({fromClipboard:true}));
  $('mapDrop').addEventListener('dragover',(e)=>{e.preventDefault();});
  $('mapDrop').addEventListener('drop',e=>{
    e.preventDefault();
    importMap({file:transferImage(e.dataTransfer)});
  });
  $('mapInput').addEventListener('change',e=>{
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) importMap({file});
  });
  document.addEventListener('paste',(event)=>{
    if (currentStep !== 2 || event.defaultPrevented) return;
    const editable = event.target.isContentEditable || event.target.matches?.('input, textarea');
    const transfer = event.clipboardData;
    if (editable && transfer?.types?.includes('text/plain')) return;
    const file = transferImage(transfer);
    if (!file) {
      if (!editable) $('mapMessage').textContent = noClipboardImage;
      return;
    }
    event.preventDefault();
    importMap({file});
  });
  $('photoInput').addEventListener('change',async()=>{await addPhotos(Array.from($('photoInput').files||[]));$('photoInput').value='';});
  $('causeEvidenceInput').addEventListener('change',async()=>{await addCauseEvidence(Array.from($('causeEvidenceInput').files||[]));$('causeEvidenceInput').value='';});
  $('backupInput').addEventListener('change',()=>importBackup($('backupInput').files?.[0]));

  const canvas=$('signatureCanvas');
  canvas.addEventListener('pointerdown',(e)=>{drawing=true;signatureDirty=true;lastPoint=canvasPoint(e);const ctx=canvas.getContext('2d');ctx.beginPath();ctx.arc(lastPoint.x,lastPoint.y,2,0,Math.PI*2);ctx.fillStyle='#111';ctx.fill();canvas.setPointerCapture?.(e.pointerId);});
  canvas.addEventListener('pointermove',(e)=>{
    if(!drawing)return;const p=canvasPoint(e);const ctx=canvas.getContext('2d');ctx.beginPath();ctx.moveTo(lastPoint.x,lastPoint.y);ctx.lineTo(p.x,p.y);ctx.stroke();lastPoint=p;
  });
  const stopDraw=()=>{drawing=false;lastPoint=null;};
  canvas.addEventListener('pointerup',stopDraw);canvas.addEventListener('pointercancel',stopDraw);canvas.addEventListener('pointerleave',stopDraw);

  window.addEventListener('beforeprint',preparePrint);
  window.addEventListener('afterprint',finishPrint);
  window.addEventListener('pagehide',()=>saveState(false));

  async function init() {
    setupCaptureFields();
    electricalUI().init({
      getState:()=>state,sync:syncFieldsFromDom,
      refreshNarrative:()=>renderNarrativeControl('occurrence',true),
      changed:({reportChanged=true}={})=>{if(reportChanged)invalidateSignatures();scheduleSave();},
      switchType:type=>{
        syncFieldsFromDom();
        const defaults=createDefaultState().fields;
        if(ELECTRICAL().switchType(state,type,defaults)){
          const f=state.fields;
          if (f.inspectionNarrativeMode==='custom') {
            if (f.inspectionNarrativeDate!==f.inspectionDate) window.FastTrackReportRefinements.syncInspection(f);
            f.inspectionNarrative=window.FastTrackInspection.changeMode(f.inspectionNarrative,f.inspectionMode);
          }
          invalidateSignatures();applyStateToDom();scheduleSave();
        }
      }
    });
    await SIGNATURES().init({getState:()=>state,loadProfile:()=>dbGet(PROFILE_KEY),saveProfile:profile=>dbSet(profile,PROFILE_KEY),applyFields:applyStateToDom,onChange:()=>{state.finalizedAt=null;renderSignatures();scheduleSave();}});
    const saved=await dbGet();
    if(saved) state=normalizeState(saved);
    else SIGNATURES().applyProfile(state,SIGNATURES().getProfile(),{automatic:true});

    const clearedSessionData = false;
    state.updatedAt = new Date().toISOString();
    await dbSet(cloneForSave());

    await POLICIES().init({getState:()=>state,loadRegistry:()=>dbGet(POLICY_KEY),saveRegistry:r=>dbSet(r,POLICY_KEY),onChange:()=>{invalidateSignatures();applyStateToDom();scheduleSave();}});
    await COOPERATORS()?.init?.({getState:() => state,onSelectionChanged:handleCooperatorSelectionChanged,status});
    await window.FastTrackBillingUI?.init({getState:()=>JSON.parse(JSON.stringify(state)),beforeExport:syncFieldsFromDom,loadModel:()=>dbGet(BILLING_KEY),saveModel:model=>dbSet(model,BILLING_KEY)});
    applyStateToDom();
    qsa('#progress span')[0].classList.add('on');
    status(clearedSessionData ? 'Nova sessão iniciada: fotos, danos e apuração foram reiniciados.' : 'V0.6 carregada com sucesso.');
  }

  init().catch((error)=>{
    console.error(error);
    $('statusNotice').className='notice error';
    $('statusNotice').textContent=`Não foi possível inicializar o aplicativo: ${error.message || error}`;
  });
})();
