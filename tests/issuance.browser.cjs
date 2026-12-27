/* Run with FT_BROWSER and FT_DOCX_LIB. All inputs are synthetic. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const out=process.env.FT_OUT;
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.FT_BROWSER,headless:true,args:['--disable-background-networking']});
 try{
 const context=await browser.newContext({offline:true,serviceWorkers:'block',viewport:{width:1400,height:1000}});
 const page=await context.newPage(),errors=[];
 page.setDefaultTimeout(14000);
 page.on('pageerror',e=>{console.log(e.message);errors.push(e.message);});page.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,220));});
 page.on('dialog',async d=>{errors.push(d.message());console.log(d.message());await d.accept();});
 await page.route('**/*',r=>{
   const url=new URL(r.request().url());
   if(url.href==='https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js')return r.fulfill({path:process.env.FT_DOCX_LIB,contentType:'text/javascript'});
   if(url.origin==='http://127.0.0.1' && /^\/fast_track\/(?:v06\/)?[\w.-]+$/.test(url.pathname))return r.fulfill({path:path.join(process.cwd(),url.pathname)});
   return r.abort();
 });
 const ready=()=>page.waitForFunction(()=>document.querySelector('#saveStatus').textContent.includes('carregada com sucesso'));
 const click=sel=>page.locator(sel).first().evaluate(e=>e.click());
 const step=n=>click('[data-go="'+n+'"]');
 const action=name=>click('[data-action="'+name+'"]');
 const restore=async data=>{
   await page.locator('#backupInput').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
   await page.waitForFunction(()=>!document.querySelector('#backupInput').value);
 };
 const download=async name=>{
   const w=page.waitForEvent('download');await action(name);return await w;
 };
 const backup=async()=>JSON.parse(fs.readFileSync(await(await download('export-backup')).path(),'utf8'));
 const preview=()=>page.locator('#reportPreview').innerText();
 const paste=async (sel,list,kind='paste')=>page.locator(sel).evaluate((el,[list,kind])=>{
   el.focus();const t=new DataTransfer();
   list.forEach((src,i)=>t.items.add(new File([Uint8Array.from(atob(src.split(',')[1]),x=>x.charCodeAt(0))],i+'.png',{type:'image/png'})));
   return el.dispatchEvent(kind==='drop'?new DragEvent('drop',{dataTransfer:t,bubbles:true,cancelable:true}):new ClipboardEvent('paste',{clipboardData:t,bubbles:true,cancelable:true}));
 },[list,kind]);
 const clipboardButton=async(id,src)=>{
   await page.evaluate(async url=>{
     const image=await (await fetch(url)).blob();
     Object.defineProperty(navigator,'clipboard',{configurable:true,value:{read:async()=>[{types:['image/png'],getType:async()=>image}]}});
   },src);
   await page.locator(id).click();
 };
 const emit=async (base,minutes=false)=>{
   await step(7);
   const doc=await download(minutes?'minutes-word':'export-word');
   const title=minutes?'ATA DE VISTORIA - COOPERADO FICTÍCIO':'S0000001 - COOPERADO FICTÍCIO';
   assert.equal(doc.suggestedFilename(),title+'.docx');
   await doc.saveAs(path.join(out,base+'.docx'));
   const old=await page.title();
   await page.evaluate(()=>{window.print=()=>window.dispatchEvent(new Event('beforeprint'));});
   await action(minutes?'minutes-pdf':'export-pdf');
   assert.equal(await page.title(),title);
   await page.waitForFunction(()=>[...document.querySelectorAll('#printHost img')].every(el=>el.complete && el.naturalWidth));
   const body=await page.locator('#printHost').textContent();
   if(minutes){
     for(const section of ['ATA DE VISTORIA','1. LOCAL DO SINISTRO','2. DESCRIÇÃO','3. APURAÇÕES','3.1. LEVANTAMENTOS','4. DECLARAÇÃO','5. CRONOLOGIA','6. INFORMAÇÕES','POL-TESTE','INTEGRADA TESTE','MATERIAL DE TESTE'])assert(body.includes(section),section);
     assert(!/R\$|DOCUMENTAIS|FOTOGRÁFICO|PARECER|SUBTOTAL|APURADOS|DOCUMENTOS ANEXOS|QUADRO DE INDENIZAÇÃO|DEMONSTRATIVO|COBERTURA RECLAMADA|CONSULTA DE COOPERADOS/i.test(body));
   }
   await page.pdf({path:path.join(out,base+'.pdf'),printBackground:true,preferCSSPageSize:true,format:'A4'});
   await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
   assert.equal(await page.title(),old);
 };
 await page.goto('http://127.0.0.1/fast_track/v062.html');console.log(await page.locator('#statusNotice').textContent());await ready();
 const images=await page.evaluate(()=>Array.from({length:7},(_,i)=>{
   const c=document.createElement('canvas');c.width=880;c.height=i>=4?230:440;
   const g=c.getContext('2d');g.fillStyle=['#dfecdf','#f8eddc','#ccecf3','#c6dcec'][i]||'#fff';g.fillRect(0,0,c.width,c.height);
   if(!i){
     g.fillStyle='#b9d2b3';g.fillRect(0,0,290,440);g.fillStyle='#96b8a3';g.fillRect(635,0,300,440);
     g.lineWidth=22;g.strokeStyle='#fff';g.beginPath();g.moveTo(0,380);g.lineTo(880,130);g.stroke();
     g.fillStyle='#ca4b3e';g.beginPath();g.arc(440,236,24,0,Math.PI*2);g.fill();
   }
   g.font='bold 30px Arial';g.fillStyle='#184264';g.textAlign='center';g.fillText(i===0?'LOCALIZAÇÃO ILUSTRATIVA':i<4?'DOCUMENTO FICTÍCIO '+i:'ASSINATURA DE TESTE '+i,440,i>=4?125:85);
   return c.toDataURL();
 }));
 const blank=await backup();
 const sample={...blank,fields:{...blank.fields,claimantName:'Cooperado Fictício',hsClaim:'s0000001',insurerClaim:'0000002',policyNumber:'POL-TESTE',
   insured:'INTEGRADA TESTE',insurer:'SEGURADORA EXEMPLO',productName:'RISCOS NOMEADOS',broker:'CORRETORA EXEMPLO',coverageName:'Vendaval / Granizo',riskAddress:'ÁREA RURAL, MUNICÍPIO EXEMPLO (SC)',
   lossDate:'2026-12-01',noticeDate:'2026-12-02',scheduleDate:'2026-12-03',inspectionDate:'2026-12-04',reportDate:'2026-12-08',reportCity:'Blumenau (SC)',regulatorName:'REGULADOR FICTÍCIO',
   otherInsurance:'nao',occurrenceNarrative:'Segundo relato do cooperado, a tempestade atingiu as instalações da propriedade em 01 de dezembro de 2026.',occurrenceNarrativeMode:'custom',
   inspectionMode:'presencial',inspectionNarrativeMode:'custom',inspectionNarrative:'Em vistoria presencial realizada em 04 de dezembro de 2026, verificamos danos no material indicado pelo cooperado.',regulatorOpinion:'',documentaryNarrative:'Verificação dos documentos apresentados.'},
   damages:[{description:'MATERIAL DE TESTE',age:0,ageUnit:'anos',quantity:3,unit:'un',claimedTotal:'',assessedTotal:''}],
   map:{dataUrl:images[0],fit:'contain',posX:50,posY:50},photos:[{id:'p',caption:'Registro de teste',dataUrl:images[3]}]};
 for(const electrical of [false,true]){
   const tag=electrical?'eletrico':'contingencia';
   console.log('Testando '+tag);
   await restore({...sample,reportType:electrical?'electrical':'contingency'});
   await step(4);
   assert(await page.locator('#documentaryNarrative').evaluate(el=>{
     const data=new DataTransfer();data.setData('text/plain','texto');
     return el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
   }));
   assert(await paste('#documentaryNarrative',[images[1]]));
   assert.equal(await paste('#captureZone',[images[1],images[2]]),false);
   const card=electrical?'.electrical-document':'.cause-evidence-card';
   await page.locator(card).nth(1).waitFor();
   await paste('#captureZone',[images[3]],'drop');
   await page.locator(card).nth(2).waitFor();
   await clipboardButton('#pasteCapture',images[0]);
   await page.locator(card).nth(3).waitFor();
   await page.locator(card).last().locator(electrical?'[data-de-action="remove-document"]':'[data-action="remove-evidence"]').click();
   await page.locator(card).nth(2).waitFor();
   const move=electrical?'[data-de-action="up-document"]':'[data-action="move-evidence-up"]';
   await page.locator(card).nth(1).locator(move).click();
   const link=electrical?'[data-de-doc="sourceId"]':'[data-evidence-source]';
   await page.locator(card).first().locator(link).selectOption({index:1});
   const data=await backup(),items=electrical?data.electrical.documents:data.causeEvidence;
   assert.equal(items[0].dataUrl,images[2]);assert.equal((items[0].metadata||items[0]).sourceId,items[1].id);
   assert.equal(data.map.dataUrl,images[0]);assert.equal(data.photos.length,1);
   await page.locator(card).last().locator(electrical?'[data-de-action="remove-document"]':'[data-action="remove-evidence"]').click();
   await step(6);
   await page.locator('[data-signature-file="regulator"]').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from(images[4].split(',')[1],'base64')});
   await page.waitForSelector('#regulatorSignaturePreview img');
   await paste('#claimantSignaturePreview',[images[5]]);
   await page.waitForSelector('#claimantSignaturePreview img');
   await click('[data-signature-action="crop"][data-target="claimant"]');
   await page.locator('#signatureCropleft').evaluate(el=>{el.value='10';el.dispatchEvent(new Event('input',{bubbles:true}));});
   await page.locator('[data-signature-action="crop-apply"]').click();
   await page.waitForFunction(()=>document.querySelector('#signatureCropModal').classList.contains('hidden'));
   assert.equal((await backup()).signatureDetails.claimant.crop.left,10);
   await clipboardButton('#pasteSignature',images[6]);
   await page.waitForFunction(src=>document.querySelector('#claimantSignaturePreview img')?.src===src,images[6]);
   const saved=await backup();assert.equal(saved.signatures.regulator,images[4]);
   await restore(saved);await step(7);
   assert.equal(await page.locator(electrical?'#reportPreview .electrical-document-frame img':'#reportPreview .cause-evidence-cell-report img').count(),2);
   assert((await preview()).includes('Trata-se de propriedade rural destinada a engorda'));
   const outlines=await page.locator('#reportPreview .electrical-document-frame img,#reportPreview .cause-evidence-cell-report img').evaluateAll(imgs=>imgs.map(img=>getComputedStyle(img).outline));
   assert(outlines.every(line=>line.includes('solid') && line.includes('1px') && line.includes('rgb(0, 0, 0)')));
   await emit('ata-'+tag,true);
   saved.damages[0].claimedTotal='13000';saved.damages[0].assessedTotal='12430';
   saved.fields.regulatorOpinion='Parecer de teste';
   saved.electrical.propertyDescription='Descrição editada pelo regulador.';
   await restore(saved);await step(7);
   assert((await preview()).includes('Descrição editada pelo regulador.'));
   const toggle=id=>click('[data-section="'+id+'"]');
   if(electrical){
     const annexes=page.locator('#reportPreview .document-list li');
     assert.equal(await annexes.count(),7);
     assert.equal(await annexes.nth(5).textContent(),'Dados Bancários');
     assert((await preview()).includes('12. DOCUMENTOS ANEXOS'));
     await emit('completo-'+tag);
     await toggle('prior');
     assert((await preview()).includes('7. SALVADOS'));
     assert((await preview()).includes('11. DOCUMENTOS ANEXOS'));
     assert.equal(await annexes.count(),7);
     assert.equal(await annexes.nth(5).textContent(),'Dados Bancários');
   }
   await toggle('coverage');
   assert.match(await preview(),/3\.1\.? LEVANTAMENTOS EM VISTORIA/);
   assert((await preview()).includes('3.2 LEVANTAMENTOS DOCUMENTAIS'));
   await toggle('inspection');assert((await preview()).includes('3.1 LEVANTAMENTOS DOCUMENTAIS'));
   assert(!(await preview()).includes('REGISTRO FOTOGRÁFICO'));
   await toggle('inspection');
   await toggle('investigation');assert(!(await preview()).includes('LEVANTAMENTOS DOCUMENTAIS'));
   await toggle('investigation');assert((await preview()).includes('3.2 LEVANTAMENTOS DOCUMENTAIS'));
   await toggle('coverage');
   const last=await backup();
   await restore(last);await page.reload();await ready();await step(7);
   assert.deepEqual((await backup()).hiddenSections,last.hiddenSections);
   assert((await preview()).includes('4.2 LEVANTAMENTOS DOCUMENTAIS'));
   if(electrical)assert((await preview()).includes('11. DOCUMENTOS ANEXOS'));
   await emit('relatorio-'+tag);
   if(electrical){
     const lines=Array.from({length:95},(_,i)=>(i+1)+'. Documento de teste '+i);
     last.electrical.documentsList=lines.join('\n');await restore(last);await step(7);
     const lists=await page.locator('#reportPreview ol.document-list').evaluateAll(nodes=>nodes.map(n=>[n.start,n.children.length]));
     let next=1;assert(lists.length>1);
     for(const [start,size] of lists){assert.equal(start,next);next+=size;}
     assert.equal(next,96);
   }
   assert.deepEqual(errors,[]);
 }
 console.log('OK');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
