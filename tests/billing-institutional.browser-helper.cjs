// Test only: minimal synthetic OOXML parts, synthetic prices and a dummy VBA marker.
// No workbook, customer data or billing profile is read from disk by this helper.
const assert=require('node:assert/strict'),{crc32}=require('node:zlib');
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const profile={schema:1,id:'synthetic',mode:'fixed-by-assessed-loss',insurer:'SOMPO',effectiveFrom:'2025-01-01',
  bands:[{upToCents:1000000,feeCents:12300},{upToCents:20000000,feeCents:45600}]};
const feeFormula='IF(\'Produtor APU\'!H26>0,IF(\'Produtor APU\'!H26<=10000,123,IF(\'Produtor APU\'!H26<=200000,456,"A definir")),"A definir")';
const institution='IF(A11="","REGULADOR NÃO DEVE MEXER NESSA PLANILHA","")';
const legacy=['Honorários fixos por faixa','Base: prejuízo apurado','Tempos estimados • conferir e ajustar antes do uso'];
const inline=text=>'<is><t>'+text+'</t></is>',shared=i=>'<v>'+i+'</v>';
const formula=text=>'<f>'+text.replaceAll('<','&lt;')+'</f>';
function sheet(cells){
  const rows={};
  for(const [address,value] of Object.entries(cells)){
    const row=address.slice(1),type=value.startsWith('<is>')?' t="inlineStr"':address!=='D9'&&value.startsWith('<v>')?' t="s"':'';
    rows[row]=(rows[row]||'')+'<c r="'+address+'" s="'+row+'"'+type+'>'+value+'</c>';
  }
  return '<worksheet xmlns="'+ns+'"><sheetData>'+Object.keys(rows).map(n=>'<row r="'+n+'">'+rows[n]+'</row>').join('')+'</sheetData></worksheet>';
}
// Store-only records let the browser inspect each test part without a ZIP dependency.
function archive(parts){
  const local=[],central=[];
  let offset=0;
  for(const [name,text] of parts){
    const data=Buffer.from(text),file=Buffer.from(name),header=Buffer.alloc(30),directory=Buffer.alloc(46);
    header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4);
    header.writeUInt32LE(crc32(data),14);header.writeUInt32LE(data.length,18);header.writeUInt32LE(data.length,22);
    header.writeUInt16LE(file.length,26);
    directory.writeUInt32LE(0x02014b50);directory.writeUInt16LE(20,4);header.copy(directory,6,4);
    directory.writeUInt32LE(offset,42);
    local.push(header,file,data);central.push(directory,file);offset+=header.length+file.length+data.length;
  }
  const end=Buffer.alloc(22),table=Buffer.concat(central);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(parts.size,8);end.writeUInt16LE(parts.size,10);
  end.writeUInt32LE(table.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...local,table,end]).toString('base64');
}
function fixture([a8,a9,e8,t8],extra){
  const zip=new Map(),sheets={
    'Honorários Despesas':sheet({E3:formula('1'),A5:formula('1'),A8:a8,D8:formula(feeFormula),E8:e8,A9:a9,
      D9:'<v>'+extra+'</v>',D25:formula('SUM(D8:D9)'),D38:formula('SUM(D30:D37)'),D40:formula('D25+D38'),D42:formula('D40-D41'),A45:formula('1')}),
    Timesheet:sheet({E3:formula('1'),E4:formula('1'),E8:t8,A11:''}),
    'Produtor APU':sheet(Object.fromEntries(['G8','H8','K10','L10','F26','H26','K26','L26','H29','H30','H31'].map(k=>[k,formula('1')]))),
    'Indenização':sheet(Object.fromEntries(['N10','N12','N13','N14'].map(k=>[k,formula('1')])))
  };
  const names=Object.keys(sheets);
  zip.set('docProps/custom.xml','<Properties><property name="FastTrackBillingProfile"><text>'+JSON.stringify(profile)+'</text></property></Properties>');
  zip.set('xl/workbook.xml','<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+names.map((name,i)=>'<sheet name="'+name+'" r:id="id'+i+'"/>').join('')+'</sheets></workbook>');
  zip.set('xl/_rels/workbook.xml.rels','<Relationships>'+names.map((_,i)=>'<Relationship Id="id'+i+'" Target="worksheets/sheet'+i+'.xml"/>').join('')+'</Relationships>');
  names.forEach((name,i)=>zip.set('xl/worksheets/sheet'+i+'.xml',sheets[name]));
  zip.set('xl/vbaProject.bin','synthetic');
  zip.set('xl/sharedStrings.xml','<sst xmlns="'+ns+'">'+[...legacy,'Texto do regulador'].map(text=>'<si><t>'+text+'</t></si>').join('')+'</sst>');
  return archive(zip);
}

module.exports=async page=>{
  const corrected=['Horas Técnicas','Horas Administrativas','',institution];
  for(const [inputs,expected,extra] of [
    [[shared(0),'',inline(legacy[1]),shared(2)],corrected,0],
    [[inline(legacy[0]),'',shared(1),inline(legacy[2])],corrected,0],
    [[shared(3),inline('Tarefa especial'),inline('Nota do regulador'),formula('IF(A11="","Aviso","")')],
     ['Texto do regulador','Tarefa especial','Nota do regulador','IF(A11="","Aviso","")'],25],
    [[inline('Outra descrição'),formula('IF(A8="","","Apoio")'),formula('D8+D9'),inline('Estimativa própria')],
     ['Outra descrição','IF(A8="","","Apoio")','D8+D9','Estimativa própria'],25]
  ]){
    const results=await page.evaluate(async base64=>{
      const excel=FastTrackBillingExcel,bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
      const state={fields:{insurer:'SOMPO',noticeDate:'2026-11-18',claimantName:'Teste',insured:'Empresa',policyNumber:'TEST',insurerClaim:'TEST'},damages:[{}]};
      const amounts={totalClaimed:18000,totalAssessed:8000,deductible:3000,net:5000,pending:[]};
      const prepared=new Uint8Array(await (await excel.prepareTemplate(bytes)).arrayBuffer());
      const exportBytes=async input=>new Uint8Array(await (await excel.generate(input,state,amounts)).blob.arrayBuffer());
      const audit=async input=>{
        const {entries,sheets,profile}=await excel.inspect(input);
        const xml=file=>new DOMParser().parseFromString(new TextDecoder().decode(entries.get(file).data),'application/xml');
        const fees=xml(sheets.get('Honorários Despesas')),time=xml(sheets.get('Timesheet')),strings=xml('xl/sharedStrings.xml').querySelectorAll('si');
        const cell=(doc,a)=>doc.querySelector('c[r="'+a+'"]');
        const value=c=>c.getAttribute('t')==='s'?strings[Number(c.textContent)].textContent:c.querySelector('f')?.textContent??c.textContent;
        const cells=[cell(fees,'A8'),cell(fees,'A9'),cell(fees,'E8'),cell(time,'E8')];
        return {values:cells.map(value),styles:cells.map(c=>c.getAttribute('s')),profile,
          macro:new TextDecoder().decode(entries.get('xl/vbaProject.bin').data),fee:value(cell(fees,'D8')),
          extra:Number(value(cell(fees,'D9'))),date:value(cell(time,'A11')),notice:cell(time,'E8').querySelector('v')?.textContent??'',
          amounts:['D8','D25','D38','D40','D42'].map(a=>Number(cell(fees,a).querySelector('v')?.textContent))};
      };
      return {prepared:await audit(prepared),legacy:await audit(await exportBytes(bytes)),updated:await audit(await exportBytes(prepared))};
    },fixture(inputs,extra));
    for(const [stage,r] of Object.entries(results)){
      assert.deepEqual(r.values,expected,stage);
      assert.deepEqual(r.styles,['8','9','8','8']);
      assert.deepEqual(r.profile,profile);assert.equal(r.macro,'synthetic');
      assert.equal(r.fee,feeFormula);assert.equal(r.extra,extra);
      if(expected===corrected)assert.equal(r.notice,stage==='prepared'?'REGULADOR NÃO DEVE MEXER NESSA PLANILHA':'');
      if(stage==='prepared')assert.equal(r.date,'');
      else {assert(Number(r.date)>0);assert.deepEqual(r.amounts,[123,123+extra,0,123+extra,123+extra]);}
    }
  }
};
