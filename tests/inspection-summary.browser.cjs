// Run against an isolated local checkout. All examples are synthetic. Keep exports outside the repository.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fixture=require('./local-policy-fixture.cjs');
const root=path.resolve(__dirname,'..'),out=path.resolve(process.env.FT_OUT || '');
if(!process.env.FT_OUT || out===root || out.startsWith(root+path.sep))throw Error('Set FT_OUT outside checkout');
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
  const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(path.join(root,'fast_track')+path.sep))return res.writeHead(403).end();
  const types={'.js':'text/javascript','.css':'text/css','.png':'image/png','.html':'text/html'};
  try{res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));}
  catch{res.writeHead(404).end();}
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const browser=await chromium.launch({executablePath:process.env.FT_BROWSER,headless:true});
  const page=await browser.newPage({viewport:{width:1280,height:1024},acceptDownloads:true});
  const errors=[],results=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('dialog',d=>{if(d.type()==='alert')errors.push(d.message());d.accept();});
  if(process.env.FT_DOCX_LIB)await page.route('https://cdn.jsdelivr.net/npm/docx@8.5.0/**',r=>r.fulfill({path:process.env.FT_DOCX_LIB,contentType:'text/javascript'}));
  const el=id=>page.locator('#'+id),step=n=>page.locator('[data-go="'+n+'"]').first().evaluate(node=>node.click());
  const action=name=>page.locator('[data-action="'+name+'"]').first().evaluate(node=>node.click());
  const mode=el('de-inspectionMode'),date=el('inspectionDate'),text=el('inspectionNarrative'),summary=el('assessmentSummary');
  const ready=()=>page.waitForFunction(()=>document.querySelector('#saveStatus').textContent);
  async function download(click,file) {
    const pending=page.waitForEvent('download');await click();
    const item=await pending;
    if(file)await item.saveAs(path.join(out,file));
    else return JSON.parse(fs.readFileSync(await item.path(),'utf8'));
  }
  const backup=()=>download(()=>action('export-backup'));
  async function restore(value) {
    await el('backupInput').setInputFiles({name:'teste.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
    await page.waitForFunction(()=>!document.querySelector('#backupInput').value);
    await step(3);
  }
  async function excel(file) {
    if(!process.env.FT_BILLING_MODEL)return;
    await step(7);
    await el('billingModelPanel').evaluate(e=>e.open=true);
    if(!(await el('billingModelStatus').innerText()).includes('Modelo salvo')){
      await el('billingModelInput').setInputFiles(process.env.FT_BILLING_MODEL);
      await page.waitForFunction(()=>document.querySelector('#billingModelStatus').textContent.includes('Modelo salvo'));
    }
    await download(()=>el('billingExportButton').click(),file+'.xlsm');
    await step(3);
  }
  const heading='SÍNTESE DE APURAÇÃO';
  async function report(name,notes) {
    const narrative=await text.inputValue();
    await step(7);
    await page.waitForFunction(()=>[...document.querySelectorAll('#reportPreview img')].every(i=>i.complete&&i.naturalWidth));
    const body=await el('reportPreview').innerText(),normalized=body.replace(/\s+/g,' ');
    assert(normalized.includes(narrative),name+' inspection');
    assert(!body.includes('Descreva os critérios adotados'));
    assert.equal(body.split(heading).length-1,notes?1:0);
    if(notes){
      assert(body.indexOf('Prejuízo Indenizável')<body.indexOf(heading));
      assert(body.indexOf(heading)<body.indexOf('7. '));
      const paragraphs=await page.locator('#reportPreview .assessment-paragraph').allTextContents();
      assert.equal(paragraphs.join(' ').replace(/\s+/g,' ').trim(),notes.replace(/\s+/g,' ').trim(),name+' missing paragraphs');
      const h=page.locator('#reportPreview .assessment-heading');
      assert(await h.evaluate(n=>n.nextElementSibling?.classList.contains('assessment-paragraph') && !!n.nextElementSibling.textContent.trim()));
      const css=await h.evaluate(n=>{const s=getComputedStyle(n.nextElementSibling);return [s.textAlign,parseFloat(s.lineHeight)/parseFloat(s.fontSize),getComputedStyle(n).color,getComputedStyle(n).fontWeight];});
      assert.equal(css[0],'justify');assert(Math.abs(css[1]-1.5)<.02);assert.equal(css[2],'rgb(0, 0, 0)');assert(Number(css[3])>=700);
      if(name.endsWith('long'))assert(await page.locator('#reportPreview .report-page:has(.assessment-paragraph)').count()>=2);
      if(name.startsWith('electrical'))assert(body.includes('10. QUADRO DE INDENIZAÇÃO'));
    }
    assert(await page.locator('#reportPreview .report-content').evaluateAll(es=>es.every(e=>e.scrollHeight<=e.clientHeight+2 && e.scrollWidth<=e.clientWidth+2)),'overflow '+name);
    await download(()=>action('export-word'),name+'.docx');
    await page.evaluate(()=>window.print=()=>{});
    await action('export-pdf');
    await page.pdf({path:path.join(out,name+'.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});
    results.push({name,notes,narrative,pages:await page.locator('#reportPreview .report-page').count()});
    console.log(name+' OK');
    await step(3);
  }
  try{
    await page.goto('http://127.0.0.1:'+server.address().port+'/fast_track/v062.html');
    await ready();await step(3);
    assert.equal(await mode.count(),1);assert.deepEqual(await mode.locator('option').allTextContents(),['REMOTA','PRESENCIAL']);
    assert.equal(await mode.inputValue(),'remota');assert.equal(await summary.inputValue(),'');
    assert.match(await text.inputValue(),/\[data da vistoria\]/);
    await step(1);await action('load-example');const example=await backup();
    const old=JSON.parse(JSON.stringify(example));
    delete old.fields.inspectionMode;delete old.fields.assessmentSummary;delete old.electrical;
    old.fields.inspectionNarrative='Em vistoria presencial realizada no dia 10 de novembro de 2026, acompanhados do cooperado, foram evidenciados danos.';
    await restore(old);assert.equal(await mode.inputValue(),'presencial');assert.match(await text.inputValue(),/vistoria presencial/);
    old.reportType='electrical';old.fields.inspectionNarrative='Laudo manual integral, sem datas.';delete old.fields.inspectionNarrativeMode;
    for(const m of ['remota','presencial']){
      old.electrical={inspectionMode:m};await restore(old);assert.equal(await mode.inputValue(),m);
      assert.equal(await text.inputValue(),old.fields.inspectionNarrative);
    }
    for (const type of ['contingency','electrical']) {
      const electric=type==='electrical',s=JSON.parse(JSON.stringify(example));
      Object.assign(s.fields,{claimantName:'Cooperado de Demonstração',insurerClaim:'SIM-2026-014',hsClaim:'HS-TESTE-014',riskAddress:'Linha das Araucárias, Município de Exemplo – SC',lossDate:'2026-12-08',noticeDate:'2026-12-09',scheduleDate:'2026-12-10',inspectionDate:'2026-12-14',reportDate:'2026-12-14',insurer:'Seguradora de Exemplo',inspectionMode:'remota',assessmentSummary:'',inspectionNarrativeMode:'default',regulatorName:'Regulador de Demonstração'});
      s.damages=[
        {id:'a',description:electric?'Motor do sistema de ventilação':'Telhas de fibrocimento',quantity:electric?'2':'80',unit:'un.',age:'4',ageUnit:'anos',claimedTotal:'10000',assessedTotal:'10000'},
        {id:'b',description:electric?'Substituição e instalação dos motores':'Mão de obra para recomposição da cobertura',quantity:'1',unit:'serv.',age:'',ageUnit:'anos',claimedTotal:'3750',assessedTotal:'2430'}
      ];
      const data=await page.evaluate(({s,contract,electric})=>{
        const p=FastTrackPolicies;
        for (const c of contract.coberturas) { c.franquia={tipo:'percentual_com_minimo',percentual:15,minimo_brl:3000}; }
        contract.coberturas[0].nome_contratual='Vendaval / Granizo';contract.coberturas[1].nome_contratual='Danos Elétricos';
        p.apply(s,p.saveVersion(p.emptyRegistry(),contract).version);p.chooseCoverages(s,[electric?'electric':'wind']);
        return s;
      },{s,contract:fixture.contract(),electric});
      await restore(data);await step(1);await el('reportType').selectOption(type);await step(3);
      if(electric){
        await step(2);await el('de-propertyDescription').fill('Propriedade rural com dois aviários e sistema de ventilação automatizado.');
        await el('occurrenceNarrative').fill('O cooperado informou que, no dia 08 de dezembro de 2026, dois motores do sistema de ventilação pararam de funcionar após oscilação na rede de energia.');
        await step(3);
      }
      assert.equal(await mode.inputValue(),'remota');assert.equal(await summary.inputValue(),'');
      const original=await text.inputValue(),before=await backup();
      assert.match(original,/vistoria remota realizada no dia 14 de dezembro de 2026/);
      await text.fill('Registro manual sem data.');await mode.selectOption('presencial');
      assert.equal(await text.inputValue(),'Registro manual sem data.');
      await el('updateInspectionDateButton').click();
      assert.equal(await text.inputValue(),'Vistoria presencial realizada no dia 14 de dezembro de 2026.\nRegistro manual sem data.');
      await mode.selectOption('remota');
      const extra='\nRelato preservado. Sinistro em 08/12/2026. Aviso em 09/12/2026.';
      await text.fill(original+extra);await mode.selectOption('presencial');await date.fill('2026-12-15');
      assert.match(await text.inputValue(),/presencial realizada no dia 15 de dezembro de 2026, acompanhados do cooperado/);
      assert((await text.inputValue()).endsWith(extra));
      await date.fill('');assert.match(await text.inputValue(),/\[data da vistoria\]/);
      await date.fill('2026-12-14');await mode.selectOption('remota');assert.equal(await text.inputValue(),original+extra);
      await action('restore-inspection-default');assert.equal(await text.inputValue(),original);
      const after=await backup();assert.deepEqual(after.contract,before.contract);
      assert.equal(after.fields.regulatorOpinion,before.fields.regulatorOpinion);
      const totals=await el('financialSummary').innerText();
      for(const amount of ['13.750,00','12.430,00','3.000,00','9.430,00'])assert(totals.includes(amount));
      await report(type+'-empty','');await excel(type+'-empty');
      const notes=electric
        ?'Foram acatados os R$ 10.000,00 relativos aos dois motores, conforme as especificações do laudo e os preços dos equipamentos equivalentes.\n\nA mão de obra foi ajustada de R$ 3.750,00 para R$ 2.430,00. A diferença de R$ 1.320,00 corresponde a serviços de manutenção preventiva sem relação com o dano.'
        :'Acatamos integralmente o valor das 80 telhas, compatível com os preços praticados na região e com a área atingida.\n\nPara a mão de obra, consideramos os serviços de retirada e reposição das telhas. Excluímos R$ 1.320,00 referentes à pintura de uma área sem danos.';
      await summary.fill(notes);assert.equal(await el('financialSummary').innerText(),totals);
      await excel(type+'-filled');
      const restored=await backup();assert.equal(restored.fields.assessmentSummary,notes);
      await restore(restored);assert.equal(await summary.inputValue(),notes);
      await action('save-draft');await page.waitForFunction(()=>document.querySelector('#saveStatus').textContent.includes('Rascunho salvo'));
      await page.reload();await ready();await step(3);
      assert.equal(await mode.inputValue(),'remota');assert.equal(await summary.inputValue(),notes);
      for(const m of ['remota','presencial']){
        await mode.selectOption(m);
        const current=await text.inputValue();assert(current.startsWith('Em vistoria '+m+' realizada no dia 14 de dezembro de 2026'));
        assert(current.includes(electric?'nos equipamentos elétricos':'tempos severos'));
        if((electric && m==='presencial')||(!electric && m==='remota')){
          await page.evaluate(()=>{window.scrollTo(0,0);document.activeElement?.blur();});
          const snap=async (a,b,file)=>{
            const start=await page.locator(a).boundingBox(),end=await page.locator(b).boundingBox();
            await page.screenshot({path:path.join(out,file+'.png'),fullPage:true,clip:{x:start.x-8,y:start.y-4,width:start.width+16,height:end.y+end.height-start.y+10}});
          };
          await snap('.inspection-fields','#inspectionNarrativeEditor',type+'-editor');
          await snap('#financialSummary','.assessment-editor',type+'-summary');
        }
        await report(type+'-'+m,notes);
      }
      const long=Array.from({length:14},(_,i)=>'Critério '+String(i+1).padStart(2,'0')+' — '+notes.split('\n')[0]+' A conferência considerou os quantitativos, a especificação dos materiais e os serviços necessários à recomposição.').join('\n\n')+'\n'+('Verificamos as quantidades e os custos unitários de cada serviço. '.repeat(72))+'Fim da análise.';
      await summary.fill(long);assert(await summary.evaluate(n=>n.scrollHeight<=n.clientHeight+1 && n.clientHeight>500));
      assert.equal(await el('financialSummary').innerText(),totals);
      await report(type+'-long',long);
      await summary.fill(' \n ');await step(7);assert.equal(await page.locator('#reportPreview .assessment-heading').count(),0);
      await step(3);await page.setViewportSize({width:360,height:820});assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+2));
      await page.setViewportSize({width:1280,height:1024});
    }
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(results,null,2));
  } catch(e) {console.error(errors);await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});throw e;}
  finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
