// Run in an isolated headless browser. All test images originate in this test.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require('playwright');
const fixture = require('./local-policy-fixture.cjs');
const root = path.resolve(__dirname,'..');
const out = path.resolve(process.env.FT_OUT || '');
assert(process.env.FT_OUT && out !== root && !out.startsWith(root+path.sep), 'Set FT_OUT outside checkout');
fs.mkdirSync(out,{recursive:true});
const server = http.createServer((req,res)=>{
  const file = path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if (!file.startsWith(path.join(root,'fast_track')+path.sep)) return res.writeHead(403).end();
  const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png'};
  try {
    res.setHeader('Content-Type',types[path.extname(file)] || 'application/octet-stream');
    res.end(fs.readFileSync(file));
  } catch { res.writeHead(404).end(); }
});

// A screen region with small coordinate labels. Never read a real map or a user file.
async function capture(context) {
  const source = await context.newPage();
  await source.setViewportSize({width:1600,height:1000});
  await source.setContent('<style>body{background:#fff;margin:0}</style><canvas width="1500" height="900"></canvas>');
  await source.evaluate(()=>{
    const ctx = document.querySelector('canvas').getContext('2d');
    const rect = (color,...box)=>{ctx.fillStyle=color;ctx.fillRect(...box);};
    rect('#e2ecda',0,0,1500,900);
    ctx.save();
    ctx.translate(740,440);
    ctx.rotate(-.22);
    for (let i=-4;i<5;i++) {
      rect(i%2 ? '#c6d9bb':'#d3e3bf',i*255,-800,239,1550);
      for (let n=0;n<10;n++) rect('#bdd3b3',i*255+n*24,-800,2,1550);
    }
    rect('#f8f6df',-1100,130,2100,45);
    rect('#fff',-1100,135,2100,35);
    rect('#fff',200,-455,24,610);
    rect('#dadbcb',-370,-200,610,310);
    for (const y of [-163,-40]) {
      rect('#7b8b84',-326,y+9,492,79);
      rect('#f1eee4',-333,y,492,79);
      rect('#b2bbb6',-333,y+41,492,38);
    }
    ctx.restore();
    ctx.fillStyle='#bc443d';
    ctx.beginPath();ctx.arc(845,330,35,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.moveTo(812,342);ctx.lineTo(845,409);ctx.lineTo(878,342);ctx.fill();
    ctx.beginPath();ctx.arc(845,330,14,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();
    rect('#fff',40,38,472,77);
    ctx.fillStyle='#143b4b';ctx.font='bold 30px Arial';ctx.fillText('LOCALIZAÇÃO SIMULADA',70,87);
    rect('#fff',862,779,595,79);
    ctx.font='32px Arial';ctx.fillStyle='#132e39';ctx.fillText('Latitude −00,012345    Longitude −00,067890',876,828,565);
  });
  const png = await source.locator('canvas').screenshot();
  await source.close();
  return png;
}

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin = 'http://127.0.0.1:'+server.address().port;
  const browser = await chromium.launch({executablePath:process.env.FT_BROWSER,headless:true});
  const context = await browser.newContext({viewport:{width:1210,height:1024},acceptDownloads:true});
  await context.grantPermissions(['clipboard-read','clipboard-write'],{origin});
  const png = await capture(context);
  const small = {name:'controle.png',mimeType:'image/png',buffer:null};
  const page = await context.newPage();
  const errors = [];
  let choosers = 0;
  page.on('filechooser',()=>choosers++);
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('dialog',d=>{if(d.type()==='alert')errors.push(d.message());d.accept();});
  await page.route('**/*',route=>{
    const req=route.request();
    if (req.method()==='GET' && req.url().startsWith(origin+'/')) return route.continue();
    if(req.url()==='https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js'){
      if(process.env.FT_DOCX_LIB)return route.fulfill({path:process.env.FT_DOCX_LIB,contentType:'text/javascript'});
      return route.continue();
    }
    errors.push('Unexpected request '+req.resourceType());
    return route.abort();
  });
  const el=id=>page.locator('#'+id);
  const step=n=>page.locator('[data-go="'+n+'"]').first().evaluate(n=>n.click());
  const action=a=>page.locator('[data-action="'+a+'"]').first().evaluate(n=>n.click());
  const paste=()=>el('mapPaste').click();
  const shortcut=()=>page.keyboard.press('Control+v');
  const src=()=>el('mapPreview').getAttribute('src');
  const ready=()=>page.waitForFunction(()=>document.getElementById('saveStatus').textContent);
  const changed=prev=>page.waitForFunction(old=>{
    const img=document.getElementById('mapPreview');
    return img.complete && img.naturalWidth && img.src!==old;
  },prev,{timeout:5000});
  const message=async text=>{
    await page.waitForFunction(t=>document.getElementById('mapMessage').textContent.includes(t),text,{timeout:4000});
  };
  async function download(a) {
    const pending = page.waitForEvent('download',{timeout:12000});
    await action(a);
    return pending;
  }
  const backup=async()=>JSON.parse(fs.readFileSync(await (await download('export-backup')).path(),'utf8'));
  async function restore(s) {
    await el('backupInput').setInputFiles({name:'simulado.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(s))});
    await page.waitForFunction(()=>!document.getElementById('backupInput').value);
    await step(2);
  }
  const copy=buffer=>page.evaluate(async data=>{
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    await navigator.clipboard.write([new ClipboardItem({'image/png':new Blob([bytes],{type:'image/png'})})]);
  },buffer.toString('base64'));
  try {
    await page.goto(origin+'/fast_track/v062.html');
    await ready();
    console.log('Browser',browser.version());
    await action('load-example');
    const s=await page.evaluate(({s,contract})=>{
      const p=FastTrackPolicies;
      p.apply(s,p.saveVersion(p.emptyRegistry(),contract).version);
      p.chooseCoverages(s,['wind']);
      Object.assign(s.fields,{insurerClaim:'SIM-MAPA-016',hsClaim:'HS-TESTE-016',claimantName:'Pessoa de demonstração',
        regulatorName:'Regulador de teste',assessmentSummary:'Síntese de teste preservada.'});
      s.cooperatorSelection={confirmed:{name:s.fields.claimantName,municipality:'Município de teste',companyGroup:'Cooperativa de teste',
        activity:'Aves',sourceCategory:'Renovação',latitude:'-0.012345',longitude:'-0.067890',vrBuildings:'125000',vrAnimals:'70000'}};
      const c=document.createElement('canvas');
      c.width=640;c.height=360;
      const ctx=c.getContext('2d');
      ctx.fillStyle='#13547c';ctx.fillRect(0,0,640,360);ctx.fillStyle='white';ctx.font='25px Arial';ctx.fillText('Fotografia de controle',36,84);
      s.photos=[{id:'control',dataUrl:c.toDataURL(),caption:'Fotografia de controle'}];
      return s;
    },{s:await backup(),contract:fixture.contract()});
    small.buffer=Buffer.from(s.photos[0].dataUrl.split(',')[1],'base64');
    await restore(s);
    assert.equal(await page.locator('#mapDrop button').count(),2);
    assert.equal(await page.locator('#mapDrop input[type=file]').count(),1);
    await copy(png);
    await paste();
    await changed(null);
    assert.equal(choosers,0);
    const image=await src();
    assert.deepEqual(await el('mapPreview').evaluate(i=>[i.naturalWidth,i.naturalHeight]),[1500,900]);
    await page.evaluate(()=>window.scrollTo(0,0));
    const start=await page.locator('.screen.active .card').boundingBox();
    const end=await el('mapEditor').boundingBox();
    await page.screenshot({path:path.join(out,'etapa-2.png'),fullPage:true,
      clip:{x:start.x,y:start.y,width:start.width,height:end.y+end.height-start.y+6}});
    console.log('Paste button, clipboard image and resolution OK');
    const pending=page.waitForEvent('filechooser');
    await el('mapSelect').click();
    await (await pending).setFiles(small);
    await changed(image);
    const other=await src();
    await el('mapPaste').focus();
    await shortcut();await changed(other);
    assert.equal((await src())===image,true);
    const drop=await page.evaluateHandle(data=>{
      const dt=new DataTransfer();
      dt.items.add(new File(['test'],'note.txt',{type:'text/plain'}));
      dt.items.add(new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],'controle.png',{type:'image/png'}));
      return dt;
    },small.buffer.toString('base64'));
    await el('mapDrop').dispatchEvent('drop',{dataTransfer:drop});
    await changed(image);assert.equal((await src())===other,true);
    const itemsOnly=await page.evaluate(data=>{
      const file=new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],'item.png',{type:'image/png'});
      const e=new Event('paste',{bubbles:true,cancelable:true});
      Object.defineProperty(e,'clipboardData',{value:{files:[],items:[{type:'image/png',getAsFile:()=>file}]}});
      return !document.dispatchEvent(e);
    },png.toString('base64'));
    assert(itemsOnly);await changed(other);
    assert.equal((await src())===image,true);
    await el('mapInput').setInputFiles({name:'mapa.png',mimeType:'image/png',buffer:png});
    await el('mapFit').selectOption('cover');
    for(const [id,value] of [['mapPosX','23'],['mapPosY','77']])await el(id).fill(value);
    assert.equal(await el('mapPreview').evaluate(i=>i.style.objectPosition),'23% 77%');
    await el('mapFit').selectOption('contain');
    await el('mapPosX').fill('50');await el('mapPosY').fill('50');
    console.log('File, drag/drop, Ctrl+V, image items and framing OK');
    await page.evaluate(()=>navigator.clipboard.writeText('Relato colado sem alterações.'));
    await el('occurrenceNarrative').fill('');
    await shortcut();
    assert.equal(await el('occurrenceNarrative').inputValue(),'Relato colado sem alterações.');
    await paste();
    await message('Nenhuma imagem encontrada na área de transferência. Faça uma captura de tela e tente novamente.');
    await copy(small.buffer);
    await step(3);
    await shortcut();await step(2);
    assert.equal((await src())===image,true);
    const signed=await page.evaluate(s=>{
      FastTrackSignatures.set(s,'regulator',{dataUrl:s.photos[0].dataUrl,width:640,height:360},{type:'uploaded'});
      return s;
    },await backup());
    await restore(signed);
    const before=await backup();
    assert(before.signatures.regulator);
    await el('mapInput').setInputFiles({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('invalid')});
    await message('Não foi possível abrir');
    await page.evaluate(()=>{Object.defineProperty(navigator.clipboard,'read',{configurable:true,value:async()=>[]});});
    await paste();await message('Nenhuma imagem encontrada');
    await page.evaluate(()=>{Object.defineProperty(navigator.clipboard,'read',{configurable:true,value:()=>Promise.reject(new DOMException('Blocked','NotAllowedError'))});});
    await paste();await message('Pressione Ctrl + V para colar a imagem capturada.');
    await page.evaluate(()=>{Object.defineProperty(navigator.clipboard,'read',{configurable:true,value:undefined});});
    await paste();await message('Pressione Ctrl + V para colar a imagem capturada.');
    await copy(png);
    await shortcut();
    await page.waitForFunction(()=>!document.getElementById('mapMessage').textContent);
    const after=await backup();
    for (const key of ['map','photos','signatures','signatureDetails','fields','damages','contract'])assert.deepEqual(after[key],before[key],key);
    await copy(small.buffer);
    await shortcut();await changed(image);
    assert.equal((await src())===other,true);
    await page.evaluate(()=>delete navigator.clipboard.read);
    console.log('Text, step isolation, failures, preservation and fallback OK');
    const delay=()=>page.evaluate(()=>{
      Object.defineProperty(navigator.clipboard,'read',{configurable:true,value:()=>new Promise(resolve=>{
        window.finishRead=()=>resolve([{types:['image/png'],getType:async()=>window.delayed}]);
      })});
    });
    await copy(png);
    await page.evaluate(async()=>{window.delayed=await (await navigator.clipboard.read())[0].getType('image/png');});
    await delay();await paste();
    await action('remove-map');
    await page.evaluate(()=>{window.finishRead();delete navigator.clipboard.read;});
    await el('mapInput').setInputFiles(small);await changed(null);
    await delay();await paste();
    await restore(before);
    await action('remove-map');
    await page.evaluate(()=>{window.finishRead();delete navigator.clipboard.read;});
    await page.setViewportSize({width:360,height:820});
    await el('mapDrop').screenshot({path:path.join(out,'mobile.png')});
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+2));
    assert.equal(await src(),null);
    await page.setViewportSize({width:1210,height:1024});
    await paste();await changed(null);
    await step(7);await action('save-draft');
    await page.waitForFunction(()=>document.getElementById('saveStatus').textContent.includes('Rascunho salvo'));
    const saved=await backup();
    await page.reload();await ready();await step(2);
    assert.equal((await src())===image,true);
    await action('remove-map');assert.equal(await src(),null);
    await restore(saved);
    assert.equal((await src())===image,true);
    console.log('Removal, mobile layout, save/reload and backup restore OK');
    for(const type of ['contingency','electrical']){
      await step(1);await el('reportType').selectOption(type);
      await step(2);
      await action('remove-map');
      await copy(png);
      if(type==='electrical'){await el('mapPaste').focus();await shortcut();}
      else await paste();
      await changed(null);
      const actual=await backup();
      assert.equal(actual.reportType,type);
      assert.equal(actual.map.dataUrl===image,true);
      assert.deepEqual(actual.photos,s.photos);
      assert.equal(actual.fields.assessmentSummary,s.fields.assessmentSummary);
      await step(7);
      await page.waitForFunction(()=>[...document.querySelectorAll('#reportPreview img')].every(i=>i.complete && i.naturalWidth));
      const maps=page.locator('#reportPreview .map-report img');
      assert.equal(await maps.count(),1);
      assert.equal((await maps.getAttribute('src'))===image,true);
      assert.deepEqual(await maps.evaluate(i=>{
        const s=getComputedStyle(i);
        return [s.outlineWidth,s.outlineStyle,s.outlineColor,!!(i.compareDocumentPosition(document.querySelector('#reportPreview .risk-register'))&Node.DOCUMENT_POSITION_FOLLOWING)];
      }),['1px','solid','rgb(0, 0, 0)',true]);
      const body=await el('reportPreview').innerText();
      assert.equal(body.split('Localização da propriedade sinistrada.').length,2);
      assert.match(body,/Figura 1\s*—\s*Fotografia de controle/i);
      await (await download('export-word')).saveAs(path.join(out,type+'.docx'));
      await page.evaluate(()=>window.print=()=>{});
      await action('export-pdf');
      await page.pdf({path:path.join(out,type+'.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});
      console.log(type,'map, register, separate photo and Word/PDF export OK');
    }
    assert.equal(choosers,1);
    assert.deepEqual(errors,[]);
  } catch(e) {
    console.error(errors);
    await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});
    throw e;
  } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
