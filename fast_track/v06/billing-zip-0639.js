/* Patch only mapped OOXML cells. Unchanged ZIP entries (including VBA) retain their bytes. */
(() => {
  'use strict';
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const decoder = new TextDecoder(), encoder = new TextEncoder();
  const limit = 32 * 1024 * 1024;
  const parse = text => { const d = new DOMParser().parseFromString(text,'application/xml'); if(d.getElementsByTagName('parsererror').length) throw Error('XML inválido no modelo.'); return d; };
  const nodes = (d, tag) => Array.from(d.getElementsByTagNameNS(NS,tag));
  const serialize = d => encoder.encode(new XMLSerializer().serializeToString(d));
  function crc32(bytes) { let crc = -1; for (const b of bytes) { crc ^= b; for(let i=0;i<8;i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); } return (crc ^ -1) >>> 0; }
  function zipRead(bytes) {
    if(bytes.length > limit) throw Error('O modelo excede 32 MB.');
    const v = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    let end = -1;
    for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--) if(v.getUint32(p,true)===0x06054b50 && p+22+v.getUint16(p+20,true)===bytes.length){end=p;break;}
    if(end<0 || v.getUint16(end+4,true) || v.getUint16(end+6,true)) throw Error('Arquivo Excel inválido ou ZIP não suportado.');
    const count=v.getUint16(end+10,true);let pos=v.getUint32(end+16,true), total=0;
    if(count>2500 || count===65535) throw Error('Modelo muito complexo.');
    const entries=new Map();
    for(let i=0;i<count;i++) {
      if(pos+46>end || v.getUint32(pos,true)!==0x02014b50) throw Error('Diretório do modelo inválido.');
      const flags=v.getUint16(pos+8,true), method=v.getUint16(pos+10,true), size=v.getUint32(pos+24,true), compressed=v.getUint32(pos+20,true);
      const len=v.getUint16(pos+28,true), extra=v.getUint16(pos+30,true), comment=v.getUint16(pos+32,true), offset=v.getUint32(pos+42,true);
      total+=size;
      if(flags&1 || ![0,8].includes(method) || total>64*1024*1024 || offset+30>=bytes.length || pos+46+len+extra+comment>end) throw Error('Modelo criptografado, grande ou incompatível.');
      if(v.getUint32(offset,true)!==0x04034b50) throw Error('Entrada ZIP inválida.');
      const start=offset+30+v.getUint16(offset+26,true)+v.getUint16(offset+28,true), name=decoder.decode(bytes.subarray(pos+46,pos+46+len));
      if(entries.has(name) || name.includes('..') || start+compressed>bytes.length) throw Error('Entrada ZIP inválida.');
      entries.set(name,{name,method,size,crc:v.getUint32(pos+16,true),central:bytes.slice(pos,pos+46+len+extra+comment),local:bytes.slice(offset,start),data:bytes.slice(start,start+compressed)});
      pos+=46+len+extra+comment;
    }
    return entries;
  }
  async function unpack(entry) {
    if(!entry) throw Error('Parte obrigatória ausente no modelo.');
    let bytes=entry.data;
    if(entry.method===8) {
      if(typeof DecompressionStream==='undefined') throw Error('Atualize o Chrome ou Edge para gerar o Excel.');
      const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      const chunks=[];let length=0;
      while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>entry.size || length>64*1024*1024){await reader.cancel();throw Error('Modelo com tamanho inválido.');}chunks.push(value);}
      bytes=new Uint8Array(length);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length;}
    }
    if(bytes.length!==entry.size || crc32(bytes)!==entry.crc) throw Error('O arquivo está corrompido.');
    return bytes;
  }
  function zipWrite(entries, replacements) {
    const locals=[],centrals=[];let offset=0;
    for(const [name,e] of entries) {
      const changed=replacements.has(name), data=changed?replacements.get(name):e.data;
      const local=e.local.slice(),central=e.central.slice(),l=new DataView(local.buffer),c=new DataView(central.buffer);
      // Eliminate data descriptors; central-directory sizes are authoritative.
      const flags=c.getUint16(8,true)&~8;l.setUint16(6,flags,true);c.setUint16(8,flags,true);
      const crc=changed?crc32(data):e.crc, size=changed?data.length:e.size,method=changed?0:e.method;
      l.setUint16(8,method,true);c.setUint16(10,method,true);
      for(const [lv,cv,value] of [[14,16,crc],[18,20,data.length],[22,24,size]]){l.setUint32(lv,value,true);c.setUint32(cv,value,true);}
      c.setUint32(42,offset,true);locals.push(local,data);centrals.push(central);offset+=local.length+data.length;
    }
    const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.size,true);v.setUint16(10,entries.size,true);v.setUint32(12,centrals.reduce((a,b)=>a+b.length,0),true);v.setUint32(16,offset,true);
    return new Blob([...locals,...centrals,end],{type:'application/vnd.ms-excel.sheet.macroEnabled.12'});
  }
  async function inspect(bytes) {
    const entries=zipRead(bytes);
    const custom=parse(decoder.decode(await unpack(entries.get('docProps/custom.xml'))));
    const prop=Array.from(custom.documentElement.children).find(p=>p.getAttribute('name')==='FastTrackBillingProfile');
    if(!prop) throw Error('Use o modelo de faturamento preparado para o Fast Track.');
    const profile=window.FastTrackBilling.validateProfile(JSON.parse(prop.textContent));
    const wb=parse(decoder.decode(await unpack(entries.get('xl/workbook.xml'))));
    const rels=parse(decoder.decode(await unpack(entries.get('xl/_rels/workbook.xml.rels'))));
    const targets=new Map(Array.from(rels.documentElement.children).map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
    const sheets=new Map(nodes(wb,'sheet').map(s=>{const t=targets.get(s.getAttributeNS(REL,'id'));return [s.getAttribute('name'),t?.startsWith('/')?t.slice(1):'xl/'+t];}));
    for(const n of ['Indenização','Produtor APU','Timesheet','Honorários Despesas']) if(!entries.has(sheets.get(n))) throw Error('O modelo não contém a aba '+n+'.');
    if(!entries.has('xl/vbaProject.bin')) throw Error('Utilize o modelo original no formato XLSM.');
    return {entries,profile,wb,sheets,custom};
  }
  function setCell(doc, address, value, formula) {
    let cell=nodes(doc,'c').find(c=>c.getAttribute('r')===address);
    if(!cell) {
      const rowNum=Number(address.match(/\d+/)[0]);let row=nodes(doc,'row').find(r=>Number(r.getAttribute('r'))===rowNum);
      if(!row){row=doc.createElementNS(NS,'row');row.setAttribute('r',rowNum);const parent=nodes(doc,'sheetData')[0];parent.insertBefore(row,Array.from(parent.children).find(r=>Number(r.getAttribute('r'))>rowNum)||null);}
      cell=doc.createElementNS(NS,'c');cell.setAttribute('r',address);
      const col=a=>a.match(/[A-Z]+/)[0].split('').reduce((n,c)=>n*26+c.charCodeAt(0)-64,0);
      row.insertBefore(cell,Array.from(row.children).find(c=>col(c.getAttribute('r'))>col(address))||null);
    }
    while(cell.firstChild)cell.removeChild(cell.firstChild);cell.removeAttribute('t');
    if(formula!==undefined){const f=doc.createElementNS(NS,'f');f.textContent=formula;cell.appendChild(f);}
    if(value==null || value==='')return;
    if(typeof value==='number') { if(!Number.isFinite(value))throw Error('Valor inválido para '+address);const v=doc.createElementNS(NS,'v');v.textContent=String(value);cell.appendChild(v); }
    else if(formula!==undefined){cell.setAttribute('t','str');const v=doc.createElementNS(NS,'v');v.textContent=String(value);cell.appendChild(v);}
    else {cell.setAttribute('t','inlineStr');const is=doc.createElementNS(NS,'is'),t=doc.createElementNS(NS,'t');t.setAttribute('xml:space','preserve');t.textContent=String(value);is.appendChild(t);cell.appendChild(is);}
  }
  // Excel may move inline text into sharedStrings when a model is saved again.
  // Read the original value without modifying strings used in other cells.
  async function restoreBillingLabels(model, fees, hours) {
    const cell=(doc,address)=>nodes(doc,'c').find(c=>c.getAttribute('r')===address);
    const text=node=>nodes(node,'t').map(t=>t.textContent).join('');
    let shared;
    async function literal(c) {
      if(!c)return '';
      if(nodes(c,'f').length)return null; // Never replace a custom formula by its result.
      const type=c.getAttribute('t'),value=nodes(c,'v')[0]?.textContent ?? '';
      if(type==='inlineStr')return text(c);
      if(type!=='s')return value;
      if(!shared)shared=nodes(parse(decoder.decode(await unpack(model.entries.get('xl/sharedStrings.xml')))),'si');
      const item=shared[value];
      return item?text(item):null;
    }
    const label=await literal(cell(fees,'A8'));
    if(label==='' || label==='Honorários fixos por faixa')setCell(fees,'A8','Horas Técnicas');
    if(await literal(cell(fees,'A9'))==='')setCell(fees,'A9','Horas Administrativas');
    if(await literal(cell(fees,'E8'))==='Base: prejuízo apurado')setCell(fees,'E8',null);

    const message='REGULADOR NÃO DEVE MEXER NESSA PLANILHA';
    const formula='IF(A11="","'+message+'","")';
    const e8=cell(hours,'E8'),note=await literal(e8);
    if(note==='' || note==='Tempos estimados • conferir e ajustar antes do uso' ||
        (e8 && nodes(e8,'f')[0]?.textContent===formula)) {
      const date=await literal(cell(hours,'A11'));
      setCell(hours,'E8',date===''?message:null,formula);
    }
  }
  function excelDate(value) {
    if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return null;
    const t=Date.parse(value+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===value?Math.round((t-Date.UTC(1899,11,30))/86400000):null;
  }
  // A folha de horas é demonstrativa. As únicas entradas da cobrança são as da
  // aba Honorários Despesas e o prejuízo apurado, inclusive após um recálculo.
  function timesheet(sheet) {
    const put=(address,value,formula)=>setCell(sheet,address,value,formula);
    const minutes={11:[5,15],12:[10,15],14:[120,150],16:[20,30],17:[120,150],18:[60,75],19:[30,40]};
    for(let row=11;row<=19;row++) {
      const range=minutes[row];
      put('B'+row,null,range?'MROUND(RANDBETWEEN('+range.join(',')+'),5)':undefined);
      put('C'+row,null,'IF(B'+row+'="","",B'+row+'/60)');
      // D é uma coluna oculta, sem tarifa por atividade no modelo aprovado.
      put('D'+row,null);
    }
    for(const [address,formula] of Object.entries({
      B22:'C22*60',C22:'SUMIFS(C11:C82,H11:H82,"a")',
      B23:'C23*60',C23:'SUMIFS(C11:C82,H11:H82,"t")',
      B24:'SUM(B11:B20)',C24:'SUM(C11:C20)',E24:'C24*221'
    }))put(address,null,formula);
    for(const address of ['D22','D23','D24'])put(address,null);
    put('E25','Horas × R$ 221 • apenas referência');
    // O modelo salvo pode vir com atividades e subtotais recolhidos.
    for(const row of nodes(sheet,'row'))if([5,6,13,15,16,22,23].includes(Number(row.getAttribute('r'))))row.removeAttribute('hidden');
  }
  async function prepareTemplate(bytes) {
    const model=await inspect(bytes);
    const timesPath=model.sheets.get('Timesheet'),feesPath=model.sheets.get('Honorários Despesas');
    const hours=parse(decoder.decode(await unpack(model.entries.get(timesPath))));
    const fees=parse(decoder.decode(await unpack(model.entries.get(feesPath))));
    timesheet(hours);
    await restoreBillingLabels(model,fees,hours);
    return zipWrite(model.entries,new Map([[timesPath,serialize(hours)],[feesPath,serialize(fees)]]));
  }
  async function generate(bytes,state,settlement) {
    window.FastTrackBilling.validateCase(state,settlement);
    const model=await inspect(bytes),billing=window.FastTrackBilling.calculate(state,model.profile,settlement),f=state.fields,replacements=new Map();
    const summary=window.FastTrackBilling.indemnityData(state,settlement);
    const docs=new Map();
    for(const [name,path] of model.sheets) {
      const d=parse(decoder.decode(await unpack(model.entries.get(path))));
      // Recalculate formula results in Excel; never retain another claim's cached totals.
      for(const cell of nodes(d,'c'))if(nodes(cell,'f').length){for(const v of nodes(cell,'v'))v.remove();if(['e','str'].includes(cell.getAttribute('t')))cell.removeAttribute('t');}
      docs.set(name,d);
    }
    const put=(sheet,address,value,formula)=>setCell(docs.get(sheet),address,value,formula);
    const formula=(sheet,address,value)=>{const d=docs.get(sheet),c=nodes(d,'c').find(c=>c.getAttribute('r')===address),f=c&&nodes(c,'f')[0];if(!f || !f.textContent)throw Error('Fórmula do modelo ausente: '+sheet+' '+address);const attributes=Array.from(f.attributes).map(a=>[a.name,a.value]);setCell(d,address,value,f.textContent);const next=nodes(c,'f')[0];for(const [name,val] of attributes)next.setAttribute(name,val);};
    put('Indenização','C1',summary.claim);put('Indenização','I1',summary.claimant);put('Indenização','C2',f.insured);
    put('Produtor APU','B2',f.insured);put('Produtor APU','K2',String(f.insurerClaim||f.hsClaim));
    formula('Produtor APU','G8','Sinistro:');formula('Produtor APU','H8',String(f.insurerClaim||f.hsClaim));
    put('Produtor APU','B10','Consolidado do relatório');put('Produtor APU','F10',settlement.totalClaimed);put('Produtor APU','H10',settlement.totalAssessed);
    for(const cell of ['F26'])formula('Produtor APU',cell,settlement.totalClaimed);
    for(const cell of ['K10','L10','H26','K26','L26','H29'])formula('Produtor APU',cell,settlement.totalAssessed);
    for(const cell of ['N10','N12'])formula('Indenização',cell,summary.assessed);
    formula('Indenização','N13',summary.deductible);formula('Indenização','N14',summary.net);
    formula('Produtor APU','H30',settlement.deductible);formula('Produtor APU','H31',settlement.net);
    const identity=f.insured+' - '+f.claimantName;
    formula('Timesheet','E3',String(f.insurerClaim||f.hsClaim));formula('Timesheet','E4',identity);
    for(const [cell,key] of [['E5','noticeDate'],['E6','reportDate'],['A11','noticeDate'],['A12','scheduleDate'],['A14','inspectionDate'],['A17','reportDate'],['A18','reportDate'],['A19','reportDate'],['B29','reportDate']])put('Timesheet',cell,excelDate(f[key]));
    put('Honorários Despesas','A3',f.insurer);put('Honorários Despesas','E5',String(f.policyNumber));
    for(const sheet of ['Adendo','Rel. Final (2)'])if(docs.has(sheet)) {
      put(sheet,'E11',String(f.policyNumber),"'Honorários Despesas'!E5");
    }
    formula('Honorários Despesas','E3',String(f.insurerClaim||f.hsClaim));formula('Honorários Despesas','A5',identity);
    put('Honorários Despesas','A29',excelDate(f.inspectionDate));put('Honorários Despesas','C45',f.regulatorName||'');formula('Honorários Despesas','A45',excelDate(f.reportDate));
    const amount=billing.fee??'A definir';
    const eligible=/\bSOMPO\b/i.test(f.insurer||'') && f.noticeDate>=model.profile.effectiveFrom;
    put('Honorários Despesas','D8',amount,window.FastTrackBilling.feeFormula(model.profile,eligible));
    // Keep manual expenses/advances. Unknown formula inputs must recalculate in Excel,
    // rather than displaying an invented cached total in protected/read-only viewers.
    const chargeDoc=docs.get('Honorários Despesas');
    const input=address=>{const c=nodes(chargeDoc,'c').find(c=>c.getAttribute('r')===address);if(!c)return 0;if(nodes(c,'f').length || (c.hasAttribute('t') && c.getAttribute('t')!=='n'))return null;const n=Number(nodes(c,'v')[0]?.textContent||0);return Number.isFinite(n)?n:null;};
    const sum=values=>values.some(v=>v==null)?null:Math.round(values.reduce((a,b)=>a+b,0)*100)/100;
    const extra=input('D9'),expenses=sum(Array.from({length:8},(_,i)=>input('D'+(i+30)))),advance=input('D41');
    const subtotal=billing.fee==null?'A definir':sum([billing.fee,extra]);
    const total=billing.fee==null?'A definir':sum([subtotal,expenses]);
    const balance=billing.fee==null?'A definir':sum([total,advance==null?null:-advance]);
    formula('Honorários Despesas','D25',subtotal);formula('Honorários Despesas','D38',expenses);
    formula('Honorários Despesas','D40',total);formula('Honorários Despesas','D42',balance);
    timesheet(docs.get('Timesheet'));
    await restoreBillingLabels(model,chargeDoc,docs.get('Timesheet'));
    for(const [name,d] of docs)replacements.set(model.sheets.get(name),serialize(d));
    let calc=nodes(model.wb,'calcPr')[0];if(!calc){calc=model.wb.createElementNS(NS,'calcPr');model.wb.documentElement.appendChild(calc);}calc.setAttribute('calcMode','auto');calc.setAttribute('fullCalcOnLoad','1');calc.setAttribute('forceFullCalc','1');
    replacements.set('xl/workbook.xml',serialize(model.wb));
    return {blob:zipWrite(model.entries,replacements),billing};
  }
  window.FastTrackBillingExcel={inspect,generate,prepareTemplate};
})();
