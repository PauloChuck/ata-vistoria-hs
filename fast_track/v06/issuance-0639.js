/* Stable section keys belong to the case. Display numbers belong to one emission. */
(() => {
  'use strict';
  const propertyText='Trata-se de propriedade rural destinada a engorda de animais (matérias-primas) do segurado.';
  const common=[
    ['local','Local do sinistro'],['occurrence','Descrição da ocorrência'],['coverage','Cobertura reclamada'],
    ['investigation','Apurações da regulação'],['inspection','Levantamentos em vistoria','investigation'],
    ['evidence','Levantamentos documentais','investigation'],['opinion','Parecer do regulador']
  ];
  const other=['other','Declaração de outros seguros'],dates=['dates','Cronologia'];
  const models={
    contingency:[...common,['settlement','Demonstrativo de indenização'],other,dates,['closing','Informações complementares']],
    electrical:[...common,['settlement','Demonstrativo dos prejuízos'],['prior','Sinistros anteriores'],['salvage','Salvados'],
      ['recovery','Ressarcimento'],['indemnity','Quadro de indenização'],other,['annexes','Documentos anexos'],dates,['closing','Encerramento']]
  };
  const minutesIds=new Set(['local','occurrence','investigation','inspection','other','dates','closing']);
  function outline(state,minutes=false) {
    const model=!minutes && state.reportType==='electrical'?'electrical':'contingency';
    const saved=state.hiddenSections?.[model];
    const hidden=new Set(!minutes && Array.isArray(saved)?saved:[]);
    const entries=[],numbers=new Map();
    let ordinal=0,child=0,visible=0,visibleChild=0;
    for(const [id,label,parent] of models[model]) {
      const key=parent?ordinal+'.'+(++child):String(++ordinal);
      if(!parent)child=visibleChild=0;
      const disabled=!!parent && hidden.has(parent);
      const show=minutes?minutesIds.has(id):!disabled && !hidden.has(id);
      const number=!show?'':parent?visible+'.'+(++visibleChild):String(++visible);
      if(show)numbers.set(key,number);
      entries.push({key,id,label,parent,number,disabled,checked:!hidden.has(id)});
    }
    const title=value=>value.replace(/^(\d+(?:\.\d+)?)(\.? )/,(_,k,tail)=>(numbers.get(k)||k)+tail);
    const html=value=>value.replace(/(<div class="doc-(?:sub)?section">)(\d+(?:\.\d+)?\.? )/g,(_,tag,num)=>tag+title(num));
    return {entries,model,title,html,has:id=>entries.some(x=>x.id===id && x.number)};
  }
  function filterBlocks(state,blocks) {
    const layout=outline(state);
    const byKey=new Map(layout.entries.map(entry=>[entry.key,entry]));
    let active;
    return blocks.filter(b=>{
      const key=b.title?.match(/^(\d+(?:\.\d+)?)\.? /)?.[1];
      if(key)active=byKey.get(key);
      return active?.number;
    });
  }
  function filename(fields,minutes=false) {
    const clean=value=>String(value??'').normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001f]/g,' ')
      .replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g,'').replace(/\s+/g,' ').trim().replace(/[. ]+$/,'').toLocaleUpperCase('pt-BR');
    const claimant=clean(fields.claimantName).replace(/\b\d{11}\b/g,'').replace(/\s+/g,' ').trim();
    const hs=clean(fields.hsClaim).replace(/^(?:S\s*)+/,'');
    const cpf=String(fields.claimantCpf || '').replace(/\D/g,'');
    const usable=value=>cpf.length===11 && value.replace(/\D/g,'')===cpf?'':value;
    const prefix=minutes?'ATA DE VISTORIA':usable(hs)?'S'+hs:usable(clean(fields.insurerClaim));
    const result=[prefix,claimant].filter(Boolean).join(' - ') || 'RELATÓRIO';
    return (/^(CON|AUX|NUL|PRN|LPT\d|COM\d)(\.|$)/i.test(result)?'_':'')+result.slice(0,220).replace(/[. ]+$/,'');
  }
  function wordLists(d) {
    const run=[{font:'Arial Black',bold:true,size:28},{font:'Arial',bold:true,size:24}];
    const number=(level,reference='ftSections')=>({reference,level,custom:true});
    const id=level=>level?'FTSubsection':'FTSection';
    const levelOptions=(level,annex=false)=>({
      level,start:1,format:d.LevelFormat.DECIMAL,text:level?'%1.%2.':'%1.',suffix:'space',alignment:d.AlignmentType.LEFT,
      style:{run:annex?{font:'Arial',size:22}:run[level],paragraph:{indent:annex?{left:360,hanging:360}:{left:0,hanging:0}}}
    });
    const styles=run.map((style,level)=>({
      id:id(level),name:level?'Subtópico Fast Track':'Tópico Fast Track',basedOn:'Normal',next:'Normal',quickFormat:true,
      run:style,paragraph:{outlineLevel:level,numbering:number(level),keepNext:true,keepLines:true}
    }));
    const config=[{reference:'ftSections',levels:[levelOptions(0),levelOptions(1)]},
      {reference:'ftDocuments',levels:[levelOptions(0,true)]}];
    return {styles,config,annex:number(0,'ftDocuments'),heading:level=>({style:id(level),numbering:number(level)})};
  }
  function evidence(items){
    return items.map(item=>{
      const source=item.sourceId && items.find(d=>d.id===item.sourceId);
      return source?{...item,caption:(item.caption || item.name)+' — '+(source.caption || source.name)}:item;
    });
  }
  function minutesState(state){
    // A assinatura ainda não reconfirmada continua disponível para revisão na etapa 6.
    const signatures={...state.signatures};
    for(const role of ['regulator','claimant'])if(state.signatureDetails?.[role]?.needsReview)signatures[role]=null;
    return {...state,signatures};
  }
  const api={minutesState,evidence,outline,filterBlocks,filename,wordLists,propertyText};
  if(typeof module!=='undefined')module.exports=api;
  if(typeof window!=='undefined')window.FastTrackIssuance=api;
})();
