// Exercise real file pickers and round trips using only synthetic cases in memory.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),fixture=require('./policies-fixture.cjs');
const root=path.resolve(__dirname,'..','fast_track');
const server=http.createServer((req,res)=>{
  const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end();
  res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');
  res.end(fs.readFileSync(file));
});

async function makeCase(page,base,type){
  return page.evaluate(({s,type,contract,selection})=>{
    const electrical=type==='electrical';
    s.reportType=type;
    s.caseUid='fixture-'+type;
    Object.assign(s.fields,{
      insurerClaim:electrical?'NAV-E':'NAV-C',claimantName:'Pessoa '+type,assessmentSummary:'Apuração '+type,
      occurrenceNarrative:'Relato '+type,occurrenceNarrativeMode:'custom',regulatorOpinion:'Parecer '+type,regulatorOpinionMode:'custom'
    });
    const p=FastTrackPolicies;
    p.apply(s,p.saveVersion(p.emptyRegistry(),contract).version);
    p.chooseCoverages(s,[electrical?'electric':'wind']);
    selection.confirmed.name=s.fields.claimantName;
    selection.confirmed.latitude='-20.12345';selection.confirmed.longitude='-50.12345';
    const records=['A','B'].map(id=>({id,name:s.fields.claimantName,activity:'Aves de Corte',vrAnimals:'40000',vrBuildings:'100000'}));
    selection.composition=FastTrackProperty.create(records,'Propriedade de teste');
    for(const {id} of records)FastTrackProperty.assign(selection.composition,[id],{kind:'new',label:'Instalação '+id,applicable:true});
    selection.composition.complete=true;
    s.cooperatorSelection=FastTrackCooperators.normalizeSelection(selection);
    const canvas=document.createElement('canvas');canvas.width=180;canvas.height=90;
    canvas.getContext('2d').fillText(type,20,40);
    const dataUrl=canvas.toDataURL();
    s.map={dataUrl};
    s.photos=[{id:'photo',dataUrl,caption:'Legenda '+type}];
    const doc={id:'file',name:'teste.png',mime:'image/png',dataUrl};
    if(electrical)s.electrical.documents=[{...doc,metadata:{type:'Laudo técnico',used:true},pages:[]}];
    else s.causeEvidence=[{...doc,sourceId:'',caption:'Evidência'}];
    s.damages[0].assessedTotal=electrical?'0':'10000';
    for(const role of ['regulator','claimant'])FastTrackSignatures.set(s,role,{dataUrl,width:180,height:90});
    return s;
  },{s:base,type,contract:fixture.contract(),selection:fixture.selection()});
}

async function run(browser){
  const page=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:960}});
  const errors=[],alerts=[],confirms=[],downloads=[];
  let cancel=false;
  page.on('pageerror',e=>errors.push(e.message));
  page.on('download',d=>downloads.push(d.suggestedFilename()));
  page.on('dialog',async d=>{
    if(d.type()==='confirm'){confirms.push(d.message());if(cancel)return d.dismiss();}
    else alerts.push(d.message());
    await d.accept();
  });
  await page.route('https://**',r=>r.abort());
  await page.goto('http://127.0.0.1:'+server.address().port+'/v062.html');
  await page.waitForFunction(()=>document.querySelector('#saveStatus').textContent);
  await page.evaluate(()=>{window.print=()=>{throw Error('Unexpected print')};});
  const active=page.locator('.screen.active'),first=page.locator('.screen[data-step="1"]');
  const button=name=>active.getByRole('button',{name,exact:true});
  const step=async n=>assert.equal(await active.getAttribute('data-step'),String(n),JSON.stringify({errors,alerts}));
  const last=async()=>{
    const count=downloads.length;
    await button('Última página').click();await step(7);
    assert.equal(await page.evaluate(()=>scrollY),0);
    assert.equal(await page.locator('#progress span.on').count(),1);
    assert.equal(await page.locator('#progress span.on:last-child').count(),1);
    assert.equal(await page.locator('#progress').getAttribute('aria-valuenow'),'7');
    assert.equal(downloads.length,count);
  };
  const backup=async()=>{
    const w=page.waitForEvent('download');
    await active.locator('[data-action="export-backup"]').click();
    return JSON.parse(fs.readFileSync(await(await w).path(),'utf8'));
  };
  const restore=async(value,final=false)=>{
    const pending=page.waitForEvent('filechooser');
    if(final)await active.locator('label:has(#backupInput)').click();
    else await button('Importar Backup').click();
    const picker=await pending;
    assert.equal(await picker.element().getAttribute('id'),'backupInput');
    await picker.setFiles({name:'teste.json',mimeType:'application/json',buffer:Buffer.from(typeof value==='string'?value:JSON.stringify(value))});
    await page.waitForFunction(()=>!document.querySelector('#backupInput').value);
    if(final)await first.waitFor({state:'visible'});
    await step(1);
  };

  await page.locator('#insurerClaim').fill('INCOMPLETO');
  await button('Continuar').click();await step(2);await button('Voltar').click();await step(1);
  await page.locator('#insurerClaim').fill('PARCIAL');
  await last();
  assert.match(await page.locator('#reviewSummary').innerText(),/PARCIAL/);
  assert(await page.locator('#reviewAlerts .warn').isVisible());
  assert.deepEqual(alerts,[]);
  await button('Concluir versão assinada').click();
  assert.match(alerts.pop(),/Não foi possível concluir a versão assinada/);
  assert.equal((await backup()).finalizedAt,null);
  await button('Voltar').click();await step(6);
  for(let n=5;n>=1;n--){await button('Voltar').click();await step(n);}
  assert.equal(await page.locator('#insurerClaim').inputValue(),'PARCIAL');
  await button('Carregar exemplo').click();await last();
  const base=await backup();
  const cases=await Promise.all(['contingency','electrical'].map(type=>makeCase(page,base,type)));
  const legacy=structuredClone(base);
  delete legacy.reportType;delete legacy.electrical;delete legacy.modelNarratives;delete legacy.signatureDetails;
  legacy.fields.insurerClaim='LEGADO';
  await restore(legacy,true);
  assert.equal(await page.locator('#reportType').inputValue(),'contingency');
  assert.equal(await page.locator('#caseBadge').textContent(),'LEGADO');

  // Keep the edit and picker click in one task, before the debounced draft save.
  cancel=true;
  const count=confirms.length;
  const pending=page.waitForEvent('filechooser');
  await button('Importar Backup').evaluate(el=>{
    const field=document.querySelector('#insurerClaim');
    field.value='EDIÇÃO RECENTE';field.dispatchEvent(new Event('input',{bubbles:true}));
    el.click();
  });
  await(await pending).setFiles({name:'outro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(base))});
  await page.waitForFunction(()=>!document.querySelector('#backupInput').value);
  assert.equal(confirms.length,count+1);await step(1);
  assert.equal(await page.locator('#insurerClaim').inputValue(),'EDIÇÃO RECENTE');
  cancel=false;

  for(const [i,s] of cases.entries()){
    const width=i?360:1440;
    await page.setViewportSize({width,height:850});
    const actions=first.locator('.inline-actions').first().locator('button');
    assert.deepEqual(await actions.allTextContents(),['Importar Ata V7.5','Importar Backup','Carregar exemplo']);
    assert.deepEqual(await first.locator('.nav-actions button').allTextContents(),['Última página','Continuar']);
    for(const name of ['Importar Backup','Última página','Continuar']){
      const r=await button(name).boundingBox();
      assert(r && r.x>=0 && r.x+r.width<=width+1,name);
    }
    await restore(s);
    assert.equal(await page.locator('#reportType').inputValue(),s.reportType);
    assert.equal(await page.locator('#caseBadge').textContent(),s.fields.insurerClaim);
    assert.equal(await page.locator('#claimantName').inputValue(),s.fields.claimantName);
    await last();
    const summary=await page.locator('#reviewSummary').innerText();
    assert(summary.includes(i?'8.376,00':'18.376,00'));
    assert((await page.locator('#reportPreview').innerText()).includes(s.fields.regulatorOpinion));
    const saved=await backup();
    for(const k of ['caseUid','finalizedAt','map','photos','signatures','signatureDetails','causeEvidence','damages'])assert.deepEqual(saved[k],s[k],k);
    for(const k of ['assessmentSummary','regulatorOpinion','occurrenceNarrative','policyNumber','lossDate','inspectionDate'])assert.equal(saved.fields[k],s.fields[k],k);
    assert.deepEqual(saved.contract.coverageIds,s.contract.coverageIds);
    assert.deepEqual(saved.electrical.documents,s.electrical.documents);
    assert.deepEqual(saved.cooperatorSelection.confirmed,s.cooperatorSelection.confirmed);
    assert.deepEqual(saved.cooperatorSelection.composition,s.cooperatorSelection.composition);
    assert.deepEqual(alerts,[]);
    await restore(saved,true);
    if(i){
      for(const invalid of ['{',{},fixture.contract(),{regulator:{name:'Teste'}},{records:[]},{...base,damages:[null]},{...base,photos:[{}]}]){
        const prior=alerts.length;
        await restore(invalid);
        assert.equal(alerts.length,prior+1);
        assert.match(alerts.at(-1),/backup|arquivo|atendimento/i);
        assert.equal(await page.locator('#caseBadge').textContent(),s.fields.insurerClaim);
      }
      await last();
      const again=await backup();
      for(const k of ['fields','photos','damages','contract','map','electrical','signatures','signatureDetails'])assert.deepEqual(again[k],saved[k],k);
      await restore(base,true);await restore(legacy);
      assert.equal(await page.locator('#caseBadge').textContent(),'LEGADO');
    }
  }
  assert.deepEqual(errors,[]);
  console.log('First-page import, review, persistence, legacy and invalid backups, desktop and mobile passed');
}

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({executablePath:process.env.FT_BROWSER,headless:true});
  try{await run(browser);}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
