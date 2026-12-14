const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async({page,step,backup,restore,model,out})=>{
 const initial=await backup();
 await step(2);assert.equal(await page.locator('[data-occurrence-choice][aria-pressed="true"]').count(),0);
 await page.locator('[data-occurrence-choice="lightning"]').click();assert.match(await page.locator('#occurrenceNarrative').inputValue(),/Conforme relato prestado pelo cooperado PESSOA SINTETICA ELETRICA, no dia 03 de agosto de 2026,.*descargas atmosféricas/);
 await step(1);await page.locator('#claimantName').fill('OUTRA PESSOA SINTÉTICA');await page.locator('#lossDate').fill('2026-09-07');await step(2);assert.match(await page.locator('#occurrenceNarrative').inputValue(),/OUTRA PESSOA SINTÉTICA, no dia 07 de setembro de 2026/);
 await page.locator('#occurrenceNarrative').fill('Relato manual preservado.');
 page.removeAllListeners('dialog');page.on('dialog',d=>d.dismiss());await page.locator('[data-occurrence-choice="voltage"]').click();assert.equal(await page.locator('#occurrenceNarrative').inputValue(),'Relato manual preservado.');assert.equal(await page.locator('[data-occurrence-choice="lightning"]').getAttribute('aria-pressed'),'true');
 await step(1);await page.locator('#lossDate').fill('2026-10-01');await step(2);assert.equal(await page.locator('#occurrenceNarrative').inputValue(),'Relato manual preservado.');
 page.removeAllListeners('dialog');page.on('dialog',d=>d.accept());await page.locator('[data-occurrence-choice="voltage"]').click();assert.match(await page.locator('#occurrenceNarrative').inputValue(),/01 de outubro de 2026, foram observadas variações de tensão/);
 const automatic=await backup();await restore(automatic);assert.equal(await page.locator('[data-occurrence-choice="voltage"]').getAttribute('aria-pressed'),'true');
 await step(7);await page.locator('[data-action="save-draft"]').click();await page.waitForFunction(()=>document.querySelector('#saveStatus').textContent.includes('Rascunho salvo'));await page.reload();await page.waitForFunction(()=>document.querySelector('#saveStatus').textContent);assert.equal((await backup()).electrical.occurrenceChoice,'voltage');
 await step(1);await page.locator('#claimantName').fill('');await page.locator('#lossDate').fill('');await step(2);assert.doesNotMatch(await page.locator('#occurrenceNarrative').inputValue(),/\[|undefined|null/);
 await page.locator('#occurrenceNarrative').fill('');const blank=await backup();await restore(blank);await model('contingency');await model('electrical');assert.equal(await page.locator('#occurrenceNarrative').inputValue(),'');
 await restore(initial);
 for(const type of ['electrical','contingency']){
  await model(type);await step(5);
  await page.locator('#otherInsurance').selectOption('');assert.equal((await backup()).fields.otherInsuranceStatement,'');
  await page.locator('#otherInsurance').selectOption('nao');assert.equal(await page.locator('#otherInsuranceStatement').inputValue(),'O cooperado declara não possuir outros seguros contratados para os bens sinistrados.');
  await page.locator('#otherInsurance').selectOption('sim');assert.equal((await backup()).fields.otherInsuranceStatement,'');await page.locator('#otherInsuranceDetails').fill('Detalhamento preservado.');
  await page.locator('#otherInsurance').selectOption('nao');await page.locator('#otherInsuranceStatement').fill('Declaração manual de teste.');await page.locator('#otherInsurance').selectOption('sim');assert.equal(await page.locator('#otherInsuranceStatement').inputValue(),'Declaração manual de teste.');
  const s=await backup();await restore(s);assert.equal((await backup()).fields.otherInsuranceStatement,'Declaração manual de teste.');
  await restore(initial);
 }
 await model('electrical');await step(5);await page.locator('#de-recoveryIndicated').selectOption('sim');assert.equal(await page.locator('#de-recoveryOpinion').inputValue(),'Indicamos a verificação da possibilidade de ressarcimento contra a concessionária de energia elétrica.');
 await page.locator('#de-recoveryIndicated').selectOption('nao');assert.equal(await page.locator('#de-recoveryOpinion').inputValue(),'');await page.locator('#de-recoveryIndicated').selectOption('sim');await page.locator('#de-recoveryOpinion').fill('Manifestação manual de teste.');await page.locator('#de-recoveryIndicated').selectOption('nao');assert.equal(await page.locator('#de-recoveryOpinion').inputValue(),'Manifestação manual de teste.');
 const edited=await backup();await restore(edited);assert.equal((await backup()).electrical.recoveryOpinion,'Manifestação manual de teste.');
 const images=await page.evaluate(s=>{
  const output=[];
  for(const [name,amount] of [['PESSOA UM',12430],['PESSOA DOIS',40000],['PESSOA TRÊS',2500]]){
   s.fields.claimantName=name;s.damages=[{id:'one',quantity:10,claimedTotal:amount,assessedTotal:amount}];
   const calc=FastTrackSettlement.calculate(s),image=FastTrackIndemnityImage.create(s),data=FastTrackBilling.indemnityData(s,calc);
   output.push({image,data});
  }
  s.fields.claimantName='Nome longo de pessoa sintética '.repeat(8);output.push({image:FastTrackIndemnityImage.create(s)});
  return output;
 },initial);
 for(let i=0;i<3;i++){const {image,data}=images[i];for(const k of ['claim','claimant','assessed','deductible','net'])assert.equal(image[k],data[k]);assert.equal(image.width,2080);fs.writeFileSync(path.join(out,'summary-'+i+'.png'),Buffer.from(image.dataUrl.split(',')[1],'base64'));}
 assert.deepEqual(images.slice(0,3).map(x=>[x.image.assessed,x.image.deductible,x.image.net]),[[12430,3000,9430],[40000,6000,34000],[2500,3000,0]]);assert.notEqual(images[0].image.dataUrl,images[1].image.dataUrl);assert(images[3].image.height>images[0].image.height);
 fs.writeFileSync(path.join(out,'summary-long.png'),Buffer.from(images[3].image.dataUrl.split(',')[1],'base64'));
 await restore(initial);await step(2);await page.locator('[data-occurrence-choice="lightning"]').click();await page.screenshot({path:path.join(out,'occurrence-cards.png'),fullPage:true});await restore(initial);
};
