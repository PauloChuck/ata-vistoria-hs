// FT_BILLING_MODEL and FT_OUT must point to private files outside the checkout.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=path.resolve(process.env.FT_OUT||''),model=process.env.FT_BILLING_MODEL;
if(!model||!process.env.FT_OUT||out.startsWith(root+path.sep))throw Error('Set private FT_BILLING_MODEL and FT_OUT outside checkout');fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(file));}catch{res.writeHead(404).end();}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.FT_BROWSER,headless:true}),page=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:1000}}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());await page.route('https://cdn.jsdelivr.net/**',r=>r.fulfill({body:'',contentType:'text/javascript'}));
 const step=async n=>page.locator('[data-go="'+n+'"]').first().evaluate(e=>e.click());
 const backup=async()=>{await step(7);const w=page.waitForEvent('download');await page.locator('[data-action="export-backup"]').click();return JSON.parse(fs.readFileSync(await(await w).path(),'utf8'));};
 const restore=async state=>{await page.locator('#backupInput').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(state))});await page.waitForFunction(()=>!document.querySelector('#backupInput').value);await step(7);};
 try {
  await page.goto('http://127.0.0.1:'+server.address().port+'/fast_track/v062.html');await page.waitForFunction(()=>document.querySelector('#saveStatus').textContent);
  await page.locator('[data-action="load-example"]').evaluate(e=>e.click());await step(7);await page.locator('#billingExportButton').click();assert.equal(await page.locator('#billingModelPanel').evaluate(e=>e.open),true);
  await page.locator('#billingModelInput').setInputFiles(model);await page.waitForFunction(()=>document.querySelector('#billingModelStatus').textContent.includes('Modelo salvo'));
  const s=await backup();s.fields={...s.fields,insurer:'SOMPO SEGUROS S/A',claimantName:'PESSOA DE TESTE EXCEL',insured:'EMPRESA DE TESTE EXCEL',policyNumber:'TEST-EXCEL-001',insurerClaim:'EXCEL-TEST-001',noticeDate:'2026-11-18',scheduleDate:'2026-11-18',inspectionDate:'2026-11-19',reportDate:'2026-11-26'};s.damages=[{id:'billing-test',description:'Material de teste',quantity:'1',unit:'un',age:'1',ageUnit:'anos',claimedTotal:'18000',assessedTotal:'8000'}];await restore(s);
  const before=await backup();const exportFile=async name=>{const w=page.waitForEvent('download');await page.locator('#billingExportButton').click();await(await w).saveAs(path.join(out,name+'.xlsm'));};
  await exportFile('fixed');const after=await backup();for(const key of ['fields','damages','contract','cooperatorSelection','photos','map','signatures'])assert.deepEqual(after[key],before[key],key);
  await page.reload();await page.waitForFunction(()=>document.querySelector('#billingModelStatus').textContent.includes('Modelo salvo'));await step(7);assert.equal((await backup()).fields.claimantName,before.fields.claimantName);assert.match(await page.locator('#billingModelStatus').textContent(),/Modelo salvo/);
  await exportFile('reopened');
  let large=structuredClone(before);large.damages[0].assessedTotal='200000.01';await restore(large);await exportFile('above-limit');assert.match(await page.locator('#billingMessage').innerText(),/a definir/);
  large.damages[0].assessedTotal='';await restore(large);await page.locator('#billingExportButton').click();await page.waitForFunction(()=>document.querySelector('#billingMessage').textContent.includes('Conclua os valores'));
  await restore(before);await page.locator('#billingModelPanel').evaluate(e=>e.open=true);await page.locator('#billingModelInput').setInputFiles({name:'bad.xlsm',mimeType:'application/octet-stream',buffer:Buffer.from('bad')});await page.waitForFunction(()=>document.querySelector('#billingMessage').textContent.includes('inválido'));await exportFile('after-invalid-model');
  await page.locator('#billingExportButton').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(out,'billing-desktop.png')});
  for(const width of [390,320]){await page.setViewportSize({width,height:1000});assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+1));}await page.screenshot({path:path.join(out,'billing-mobile.png')});assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({success:true,checks:['Export and reopen','Private template persistence','Report state preserved','Above-limit pending','Incomplete amounts blocked','Invalid template preserves saved model','Mobile widths'],errors},null,2));console.log('Billing browser checks passed');
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
