const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async({page,step,backup,restore,model,report,download,out})=>{
 const initial=await backup(),calc=async()=>page.evaluate(s=>FastTrackSettlement.calculate(s),await backup()),before=await calc();
 const open=async()=>{await step(7);await page.locator('[data-de-action="open-term"]').click();};
 const term=async()=>{await page.locator('[data-de-action="preview-term"]').click();return page.locator('#electricalTermPreview').innerText();};
 await open();assert.equal(await page.locator('[data-de-action="open-term"]').count(),1);
 assert.equal(await page.locator('[data-term-select]:checked').count(),2);
 assert(!(await page.locator('[data-term-select="labour"]').isChecked()));
 await page.locator('[data-term-select="inverter"]').uncheck();
 await page.locator('[data-term-item-id="motor"] [data-term-item="description"]').fill('Motor revisado para a comunicação');
 await page.locator('[data-term-item-id="motor"] [data-term-item="damage"]').fill('Falha no bobinado informada pelo cooperado.');
 await page.locator('[data-de-utility="protocol"]').fill('000AB/2026-09');
 await page.locator('[data-de-utility="protocolDate"]').fill('2026-09-15');
 await page.locator('[data-de-utility="communicationText"]').fill('Texto manual para comunicar a falha. Sem conclusão de responsabilidade.');
 const selected=await backup();assert.equal(selected.damages[0].description,'Motor elétrico');assert.deepEqual(await calc(),before);
 for(const k of ['signatures','signatureDetails','finalizedAt','contract'])assert.deepEqual(selected[k],initial[k],k);
 let body=await term();for(const text of ['000AB/2026-09','15/09/2026','03/08/2026','Motor revisado para a comunicação','Falha no bobinado'])assert(body.includes(text),text);
 assert(!body.includes('Inversor fotovoltaico'));assert.equal(await page.locator('#electricalTermPreview .term-signature').count(),1);
 assert.equal(await page.locator('#electricalTermPreview .term-signature').evaluate(e=>getComputedStyle(e).borderTopWidth),'0px');
 assert.equal(await page.locator('#electricalTermPreview .report-watermark').count(),0);assert.equal(await page.locator('#electricalTermPreview .term-logo').getAttribute('alt'),'SOMPO Seguros');
 assert.equal(await page.locator('#electricalTermPreview .term-heading').first().evaluate(e=>getComputedStyle(e).textAlign),'center');assert.equal(await page.locator('#electricalTermPreview .term-identification').count(),9);
 await download(()=>page.locator('[data-de-action="word-term"]').click(),'term-partial.docx');
 await download(()=>page.locator('[data-de-action="pdf-term"]').click(),'term-partial.pdf');
 await page.screenshot({path:path.join(out,'term-panel.png'),fullPage:true});
 await step(3);await page.locator('.damage-card[data-id="motor"] [data-action="move-damage-down"]').click();
 await open();assert(await page.locator('[data-term-select="motor"]').isChecked());assert(!(await page.locator('[data-term-select="inverter"]').isChecked()));assert.deepEqual(await calc(),before);
 const reordered=await backup();await restore(reordered);await open();assert(await page.locator('[data-term-select="motor"]').isChecked());assert.equal(await page.locator('[data-term-item-id="motor"] [data-term-item="description"]').inputValue(),'Motor revisado para a comunicação');
 await page.locator('#electricalTermManual').check();assert.equal(await page.locator('#electricalTermSignature img').count(),0);await term();assert.equal(await page.locator('#electricalTermPreview .term-signature').count(),0);
 await download(()=>page.locator('[data-de-action="word-term"]').click(),'term-manual.docx');
 await download(()=>page.locator('[data-de-action="pdf-term"]').click(),'term-manual.pdf');
 await page.locator('[data-de-action="clear-items-term"]').click();assert.equal(await page.locator('[data-term-select]:checked').count(),0);assert.deepEqual(await calc(),before);
 await page.locator('[data-de-action="select-all-term"]').click();assert.equal(await page.locator('[data-term-select]:checked').count(),3);assert.deepEqual(await calc(),before);
 await restore(initial);await open();
 const image=Buffer.from(initial.signatures.claimant.split(',')[1],'base64'),empty=await backup();empty.signatures.claimant=null;empty.signatureDetails.claimant=null;
 await restore(empty);await open();await page.locator('[data-signature-file="claimant"]').setInputFiles({name:'assinatura-sintetica.png',mimeType:'image/png',buffer:image});
 await page.waitForFunction(()=>!!document.querySelector('#electricalTermSignature img'));let signed=await backup();assert.equal(signed.signatures.regulator,initial.signatures.regulator);assert.equal(signed.signatureDetails.claimant.caseUid,signed.caseUid);
 await page.locator('#electricalTermPanel [data-action="sign-claimant"]').click();const box=await page.locator('#signatureCanvas').boundingBox();await page.mouse.move(box.x+30,box.y+40);await page.mouse.down();await page.mouse.move(box.x+130,box.y+80);await page.mouse.move(box.x+240,box.y+30);await page.mouse.up();await page.locator('[data-action="confirm-signature"]').click();
 await page.waitForFunction(()=>document.querySelector('#signatureModal').classList.contains('hidden'));signed=await backup();assert.equal(signed.signatureDetails.claimant.type,'drawn');assert.equal(signed.signatures.regulator,initial.signatures.regulator);
 for(const company of ['COOPERATIVA ALFA','COOPERATIVA BETA']){
   const s=await backup();s.fields.insured=company;s.fields.claimantName='COOPERADO '+company;s.fields.claimantCpf='11.111.111/0001-11';await restore(s);await open();
   const t=await page.evaluate(s=>FastTrackElectrical.termData(s),await backup());assert.equal(t.name,s.fields.claimantName);assert.equal(t.document,s.fields.claimantCpf);assert.equal(t.signature,null);assert.equal(await page.locator('#electricalTermSignature img').count(),0);
 }
 await restore(initial);let long=await backup();long.electrical.utility.term={version:1,selectedIds:[],itemEdits:{},signatureMode:'current'};
 long.electrical.utility.communicationMode='custom';long.electrical.utility.communicationText='Comunicação sintética para conferir vários equipamentos, com descrição e danos separados.';
 long.damages=Array.from({length:24},(_,i)=>({id:'term-'+i,description:'EQUIP-'+String(i+1).padStart(2,'0')+' — Equipamento com descrição detalhada para conferência da comunicação e preservação integral das informações.',quantity:String(i+1),unit:'un.',claimedTotal:'1000',assessedTotal:'900',electrical:{brand:'Marca Teste',model:'Modelo T',defect:'Dano comunicado: falha de funcionamento no conjunto, conforme informações prestadas e documentos de teste.'}}));long.electrical.utility.term.selectedIds=long.damages.map(i=>i.id);
 await restore(long);await open();body=await term();assert.equal((body.match(/EQUIP-\d{2}/g)||[]).length,24);assert(await page.locator('#electricalTermPreview .report-content').evaluateAll(es=>es.every(e=>e.scrollHeight<=e.clientHeight+2 && e.scrollWidth<=e.clientWidth+2)));
 await download(()=>page.locator('[data-de-action="word-term"]').click(),'term-long.docx');await download(()=>page.locator('[data-de-action="pdf-term"]').click(),'term-long.pdf');
 await page.locator('[data-action="save-draft"]').click();await page.waitForFunction(()=>document.querySelector('#saveStatus').textContent.includes('Rascunho salvo'));const saved=await backup();await page.reload();await page.waitForFunction(()=>document.querySelector('#saveStatus').textContent);const reopened=await backup();assert.deepEqual(reopened.electrical.utility,saved.electrical.utility);await open();assert.equal(await page.locator('[data-term-select]:checked').count(),24);
 for(const width of [390,320]){await page.setViewportSize({width,height:1000});assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+2),'mobile term panel overflow');}await page.screenshot({path:path.join(out,'term-mobile.png'),fullPage:true});await page.setViewportSize({width:1440,height:1100});
 // The main report still exports with an untouched/empty term.
 const without=JSON.parse(JSON.stringify(initial));without.electrical.utility={};await restore(without);await report('electrical-without-term');assert.equal((await backup()).damages.length,3);await open();await download(()=>page.locator('[data-de-action="word-term"]').click(),'term-pending.docx');await download(()=>page.locator('[data-de-action="pdf-term"]').click(),'term-pending.pdf');assert.match(await page.locator('#electricalTermPending').innerText(),/Número do protocolo/);
 await restore(initial);await open();
 fs.writeFileSync(path.join(out,'term-checks.json'),JSON.stringify({success:true,partialSelection:true,stableIds:true,manualText:true,protocolText:true,distinctDates:true,existingUploadedDrawnAndManualSignature:true,identityChangeProtected:true,saveReopen:true,oldBackup:true,termItems:24,settlementUnchanged:true,mainReportWithoutTerm:true},null,2));
};

