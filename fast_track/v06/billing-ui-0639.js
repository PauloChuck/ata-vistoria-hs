(() => {
  'use strict';
  let ctx,model=null,profile=null,busy=false;
  const $=id=>document.getElementById(id);
  const bytes=base64=>Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
  const encode=data=>{let s='';for(let i=0;i<data.length;i+=8192)s+=String.fromCharCode(...data.subarray(i,i+8192));return btoa(s);};
  function message(text,error=false){$('billingMessage').textContent=text;$('billingMessage').className='notice '+(error?'warn':'info');}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function render(){
    if(!ctx)return;
    $('billingModelStatus').textContent=model?'Modelo salvo neste navegador: '+model.name:'Anexe uma vez o modelo de faturamento preparado para o Fast Track (.xlsm).';
    $('billingModelDownload').hidden=!model;
    if(profile){const state=ctx.getState(),calc=window.FastTrackSettlement.calculate(state),fee=window.FastTrackBilling.calculate(state,profile,calc);$('billingFee').textContent=fee.fee==null?fee.reason:'Honorários fixos: '+window.FastTrackSettlement.money(fee.fee)+' · Base: prejuízo apurado de '+window.FastTrackSettlement.money(calc.totalAssessed)+'.';}
    else $('billingFee').textContent='O Excel será preenchido com os totais do atendimento e os honorários por faixa de prejuízo.';
  }
  async function init(context){
    ctx=context;
    try{const saved=await ctx.loadModel();if(saved){const inspected=await window.FastTrackBillingExcel.inspect(bytes(saved.base64));model=saved;profile=inspected.profile;}}catch{message('Não foi possível carregar o modelo salvo. Anexe novamente o arquivo XLSM.',true);}
    $('billingModelInput').addEventListener('change',async e=>{
      const file=e.target.files?.[0];if(!file)return;
      try{if(!/\.xlsm$/i.test(file.name)||file.size>32*1024*1024)throw Error('Selecione um modelo XLSM de até 32 MB.');const data=new Uint8Array(await file.arrayBuffer()),inspected=await window.FastTrackBillingExcel.inspect(data),next={name:file.name,base64:encode(data)};await ctx.saveModel(next);model=next;profile=inspected.profile;message('Modelo salvo. O botão Gerar Excel já pode ser utilizado.');render();}
      catch(error){message(error.message||String(error),true);}finally{e.target.value='';}
    });
    $('billingModelDownload').addEventListener('click',()=>{if(model)download(new Blob([bytes(model.base64)]),model.name);});
    $('billingExportButton').addEventListener('click',async()=>{
      if(busy)return;
      if(!model){$('billingModelPanel').open=true;message('Anexe o modelo de faturamento para gerar a planilha.',true);$('billingModelInput').focus();return;}
      busy=true;$('billingExportButton').disabled=true;
      try{ctx.beforeExport?.();const state=ctx.getState(),calc=window.FastTrackSettlement.calculate(state),result=await window.FastTrackBillingExcel.generate(bytes(model.base64),state,calc);const id=String(state.fields.insurerClaim||state.fields.hsClaim).replace(/[^a-z0-9_-]+/gi,'_');download(result.blob,'Apuracao_Cobranca_'+id+'.xlsm');message(result.billing.fee==null?'Excel gerado. '+result.billing.reason:'Excel gerado com honorários fixos de '+window.FastTrackSettlement.money(result.billing.fee)+'.');}
      catch(error){message('Não foi possível gerar o Excel: '+(error.message||error),true);}finally{busy=false;$('billingExportButton').disabled=false;}
    });
    render();
  }
  window.FastTrackBillingUI={init,render};
})();
