// Run against an isolated local checkout. All examples are synthetic. Keep exports outside the repository.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fixture=require('./nine-bases-fixture.cjs');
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
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('dialog',d=>{if(d.type()==='alert')errors.push(d.message());d.accept();});
  if(process.env.FT_DOCX_LIB)await page.route('https://cdn.jsdelivr.net/npm/docx@8.5.0/**',r=>r.fulfill({path:process.env.FT_DOCX_LIB,contentType:'text/javascript'}));
  const el=id=>page.locator('#'+id),step=n=>page.locator('[data-go="'+n+'"]').first().evaluate(node=>node.click());
  const action=name=>page.locator('[data-action="'+name+'"]').first().evaluate(node=>node.click());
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
    await step(1);
  }
  const load=async (contents,name)=>{
    await el('cooperatorBaseInput').setInputFiles({name,mimeType:'text/html',buffer:Buffer.from(contents)});
    await page.waitForFunction(()=>!document.querySelector('#cooperatorBaseInput').value);
  };
  const info=()=>page.evaluate(()=>{
    const b=FastTrackCooperators.getBase();
    return {sha:b.sha256,keys:b.recognizedBases,count:b.totalDetailedRecords,rows:b.records};
  });
  const search=async (r,query=r.name)=>{
    await step(1);
    await el('cooperatorCooperativeFilter').selectOption(r.companyGroup);
    await el('cooperatorActivityFilter').selectOption(r.activity);
    await el('cooperatorSearch').fill(query);
    await action('search-cooperators');
  };
  const use=async (r,query)=>{
    await search(r,query);
    await page.locator('button[data-record-id="'+r.id+'"]').click();
    assert.equal(await el('claimantName').inputValue(),r.name);
    const current=await backup();
    assert.equal(current.cooperatorSelection.sourceRecordId,r.id);
    assert.equal(current.cooperatorSelection.confirmed.municipality,r.municipality);
    assert.equal(current.cooperatorSelection.confirmed.latitude,r.latitude);
    assert.equal(current.cooperatorSelection.confirmed.longitude,r.longitude);
    return current;
  };
  const add=async r=>{
    await search(r);
    await page.locator('button[data-add-record-id="'+r.id+'"]').click();
    return backup();
  };
  const totals=async s=>page.evaluate(c=>FastTrackProperty.totals(c),s.cooperatorSelection.composition);
  try{
    await page.goto('http://127.0.0.1:'+server.address().port+'/fast_track/v062.html');
    await ready();
    await action('load-example');
    const initial=await backup();
    initial.fields.assessmentSummary='Texto livre preservado.';
    initial.fields.inspectionMode='presencial';
    initial.map=await page.evaluate(()=>{
      const c=document.createElement('canvas');c.width=1000;c.height=500;
      const ctx=c.getContext('2d');ctx.fillStyle='#ccdfcc';ctx.fillRect(0,0,1000,500);
      ctx.fillStyle='#233648';ctx.font='36px Arial';ctx.fillText('Localização simulada',200,200);
      return {dataUrl:c.toDataURL(),name:'mapa.png',fit:'contain',posX:50,posY:50};
    });
    await restore(initial);
    await load(fixture.html(fixture.old()),'antiga.html');
    assert.equal((await info()).keys.length,6);
    const data=fixture.source();
    const source=fixture.html({...data,'origem nova':{}})+'<script>window.unsafeBase=true;</script>';
    await load(source,'consulta (3) 2026.html');
    const b=await info();
    assert.equal(b.keys.length,9);assert(!await page.evaluate(()=>window.unsafeBase));
    assert((await el('cooperatorBaseStatus').textContent()).includes('origem nova'));
    assert((await el('cooperatorBaseStatus').textContent()).includes(b.sha));
    await load(fixture.html({}),'invalida.html');
    assert.equal((await info()).sha,b.sha);
    assert.match(errors.shift(),/nenhum registro detalhado/);
    const one=key=>b.rows.find(r=>r.baseKey===key&&r.recordType==='detail');
    const primary=await use(one('lar'));
    await action('save-draft');
    await page.waitForFunction(()=>document.querySelector('#saveStatus').textContent.includes('Rascunho salvo'));
    // Simulate an index created before the three sources were recognized.
    await page.evaluate(async policies=>{
      async function set(name,store,key,value) {
        const request=indexedDB.open(name);
        const db=await new Promise((ok,fail)=>{request.onsuccess=()=>ok(request.result);request.onerror=fail;});
        await new Promise((ok,fail)=>{const tx=db.transaction(store,'readwrite');tx.objectStore(store).put(value,key);tx.oncomplete=ok;tx.onerror=fail;});
        db.close();
      }
      const b=structuredClone(FastTrackCooperators.getBase());
      b.importerVersion='0.6.3.9';b.recognizedBases=b.recognizedBases.slice(0,6);
      b.records=b.records.filter(r=>b.recognizedBases.includes(r.baseKey));
      await set('HSFastTrackCooperators','base','current-v2',b);
      const p=FastTrackPolicies;
      let registry=p.emptyRegistry();
      for (const d of policies) registry=p.saveVersion(registry,d).registry;
      await set('HSFastTrackV06Direct','state','policies-v1',registry);
    },[fixture.policy('somave','Aves de Corte','Somave'),fixture.policy('avivar','Aves de Corte','Avivar'),
      fixture.policy('lar','Aves de Corte','Lar'),fixture.policy('larSuinos','Suínos','Lar')]);
    await page.reload();await ready();
    const restored=await backup();
    assert.equal((await info()).keys.length,9);
    for(const key of ['contract','damages','photos','signatures','map','cooperatorSelection'])assert.deepEqual(restored[key],primary[key],key);
    assert.equal(restored.fields.assessmentSummary,initial.fields.assessmentSummary);
    assert.equal(restored.fields.inspectionMode,'presencial');
    console.log('6 to 9, reindex, retained case, unsafe script, unknown source and failed import OK');
    for(const k of b.keys) {
      const s=await use(one(k),k==='avivar'?'80123':k==='somave'?'agata':undefined);
      if(['somave','avivar','larSuinos','lar'].includes(k))assert.equal(s.fields.policyNumber,'TEST-'+k);
      else {assert.equal(s.contract,null);assert.equal(s.fields.insured,'');assert.equal(s.fields.policyNumber,'');}
    }
    console.log('Selection and policy change for all 9 sources OK');
    const [a,barn,other,twin]=b.rows.filter(r=>r.baseKey==='somave');
    await use(a);await search(a);
    for(const r of [other,twin])assert.equal(await page.locator('[data-add-record-id="'+r.id+'"]').count(),0);
    const multi=await add(barn),t=await totals(multi);
    assert.equal(t.count,2);assert.equal(t.fields.vrBuildings.amount,30000);assert.equal(t.fields.vrAnimals.amount,6000);
    await page.locator('[data-property-action="none"]').evaluate(e=>e.click());
    assert.equal((await totals(await backup())).count,0);
    await page.locator('[data-property-action="all"]').evaluate(e=>e.click());
    assert.equal((await totals(await backup())).count,2);
    await restore(multi);
    assert.deepEqual((await backup()).cooperatorSelection,multi.cooperatorSelection);
    const pig=b.rows.filter(r=>r.baseKey==='larSuinos');
    await use(pig[0]);
    const pt=await totals(await add(pig[1]));
    assert.equal(pt.fields.vrBuildings.amount,45000);assert.equal(pt.fields.vrAnimals.amount,null);
    await search(pig.at(-1),'referencia');
    assert.equal(await page.locator('.cooperator-reference-card').count(),2);
    assert.equal(await page.locator('#cooperatorResults button[data-record-id]').count(),0);
    const [first,version,excluded,movement]=b.rows.filter(r=>r.baseKey==='avivar');
    await use(first);
    const v=await totals(await add(version));
    assert.equal(v.count,1);assert.equal(v.fields.vrBuildings.amount,1025000.25);
    assert.equal((await totals(await use(excluded))).count,0);
    assert.equal((await totals(await use(movement))).fields.vrAnimals.amount,24000);
    console.log('Separate properties, history, text references and VR OK');
    for(const type of ['contingency','electrical']){
      await step(1);await el('reportType').selectOption(type);
      for(const r of [a,first,movement,pig[0]]){
        await use(r);
        if (r===a) await add(barn);
        const tag=type+'-'+r.baseKey+(r===movement?'-endorsement':'');
        await step(7);
        await page.waitForFunction(()=>[...document.querySelectorAll('#reportPreview img')].every(i=>i.complete && i.naturalWidth));
        const card=page.locator('#reportPreview .risk-card').first();
        const text=await card.innerText();
        assert(text.includes(r.name.toUpperCase()));
        assert(await card.evaluate(c=>!!(document.querySelector('#reportPreview .map-report').compareDocumentPosition(c)&Node.DOCUMENT_POSITION_FOLLOWING)));
        assert(await card.evaluate(c=>[...c.querySelectorAll('td,th')].every(e=>e.scrollWidth<=e.clientWidth+1)),tag+' overflow');
        if(r===pig[0]){assert(text.includes('2018'));assert(!text.includes('VR ANIMAIS'));}
        else assert(text.includes('VR ANIMAIS')&&text.includes('VR BENFEITORIAS'));
        if(r===movement)assert(text.includes('INCLUSÕES')&&!text.includes('ÁREA'));
        await card.screenshot({path:path.join(out,tag+'.png')});
        await download(()=>action('export-word'),tag+'.docx');
        await page.evaluate(()=>window.print=()=>{});
        await action('export-pdf');
        await page.pdf({path:path.join(out,tag+'.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});
        console.log(tag,'OK');
      }
    }
    assert.deepEqual(errors,[]);
  }catch(e){console.error(errors);await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});throw e;}
  finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
