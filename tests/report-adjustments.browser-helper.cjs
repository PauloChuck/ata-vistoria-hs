const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async({page,step,backup,restore,model,report,out})=>{
 const original=await backup();
 await step(4);assert.equal(await page.locator('#regulatorOpinion').inputValue(),original.fields.regulatorOpinion);
 assert.equal(await page.locator('#de-documentsList').inputValue(),await page.evaluate(()=>FastTrackElectrical.DOCUMENTS.join('\n')));
 const old=JSON.parse(JSON.stringify(original));old.fields.regulatorOpinion='';delete old.fields.regulatorOpinionMode;await restore(old);
 await step(4);assert.equal(await page.locator('#regulatorOpinion').inputValue(),await page.evaluate(()=>FastTrackElectrical.OPINION));
 for(const text of ['Parecer manual preservado.','']){
  await page.locator('#regulatorOpinion').fill(text);const saved=await backup();await restore(saved);await model('contingency');await model('electrical');await step(4);assert.equal(await page.locator('#regulatorOpinion').inputValue(),text);
 }
 await page.locator('#regulatorOpinion').fill('Parecer manual preservado.');
 const list='1. Documento externo de teste\n2) Laudo ajustado\nComprovante adicional';
 await page.locator('#de-documentsList').fill(list);await step(7);await page.locator('[data-action="save-draft"]').click();await page.waitForFunction(()=>document.querySelector('#saveStatus').textContent.includes('Rascunho salvo'));await page.reload();await page.waitForFunction(()=>document.querySelector('#saveStatus').textContent);await step(4);
 assert.equal(await page.locator('#de-documentsList').inputValue(),list);assert.equal(await page.locator('#regulatorOpinion').inputValue(),'Parecer manual preservado.');
 const edited=await backup();await restore(edited);await step(7);let docList=await page.locator('#reportPreview .document-list li').allTextContents();assert.deepEqual(docList,['Documento externo de teste','Laudo ajustado','Comprovante adicional']);
 await model('contingency');await step(7);assert(!(await page.locator('#reportPreview').innerText()).includes('Documento externo de teste'));await model('electrical');await step(4);assert.equal(await page.locator('#de-documentsList').inputValue(),list);
 await page.locator('#de-documentsList').fill('');const cleared=await backup();await restore(cleared);assert.equal((await backup()).electrical.documentsList,'');await step(7);assert((await page.locator('#reportPreview').innerText()).includes('Nenhum documento relacionado.'));
 await restore(original);
 const long=JSON.parse(JSON.stringify(original));long.photos=[];long.map=null;long.electrical.documents=[];long.damages=Array.from({length:24},(_,i)=>({id:'long-'+i,description:'ITEM-'+String(i+1).padStart(2,'0')+' Equipamento e serviço com descrição longa para conferir a quebra natural sem invadir a coluna financeira e manter a idade e todos os valores associados.',quantity:String(i+1),unit:'un.',age:i===0?'':i===1?'0':i===2?'6':'4',ageUnit:i===2?'meses':'anos',claimedTotal:'2000.25',assessedTotal:'1250.50'}));
 long.electrical.documentsList=list;
 const stats=[];
 for(const type of ['contingency','electrical']){
  await restore(long);await model(type);const body=await report('stress-'+type);
  assert.equal(await page.locator('#reportPreview .indemnity-clean-row').count(),24);
  const rows=page.locator('#reportPreview .indemnity-clean-row');assert.equal(await rows.nth(0).locator('small').innerText(),'Idade: não informada');assert.equal(await rows.nth(1).locator('small').innerText(),'Idade: 0 anos');assert.equal(await rows.nth(2).locator('small').innerText(),'Idade: 6 meses');
  assert(await page.locator('#reportPreview .indemnity-clean-head').count()>1);
  assert.equal(await page.locator('#reportPreview .financial-summary-clean').count(),1);
  const totals=await page.locator('#reportPreview .financial-summary-clean').innerText();
  for(const value of ['48.006,00','30.012,00','4.501,80','25.510,20'])assert(totals.includes(value),value);
  assert(await page.locator('#reportPreview .doc-title,#reportPreview .doc-subtitle').evaluateAll(nodes=>nodes.every(n=>{const s=getComputedStyle(n);return Math.abs(parseFloat(s.lineHeight)/parseFloat(s.fontSize)-1)<.02;})));
  assert(await rows.evaluateAll(nodes=>nodes.every(n=>{const cells=[...n.children].map(x=>x.getBoundingClientRect());return cells[0].width>cells[1].width&&cells.every((c,i)=>!i||c.left>=cells[i-1].right-1);})));
  const rowPages=await page.locator('#reportPreview .report-page').evaluateAll(nodes=>nodes.filter(n=>n.querySelector('.indemnity-clean-row')).map(n=>({rows:n.querySelectorAll('.indemnity-clean-row').length,header:!!n.querySelector('.indemnity-clean-head')})));assert(rowPages.every(x=>x.header));
  if(type==='electrical'){
   assert.equal(await page.locator('#reportPreview .indemnity-image').count(),1);
   assert.equal(await page.locator('#reportPreview .indemnity-image img').evaluate(n=>getComputedStyle(n).borderTopWidth),'1px');
   assert.deepEqual(await page.locator('#reportPreview .document-list li').allTextContents(),['Documento externo de teste','Laudo ajustado','Comprovante adicional']);
  }
  stats.push({type,settlementPages:rowPages,totals});await page.locator('#reportPreview .report-page').first().screenshot({path:path.join(out,'cover-'+type+'.png')});
 }
 fs.writeFileSync(path.join(out,'adjustments-checks.json'),JSON.stringify({success:true,stats},null,2));
 await restore(original);
};

