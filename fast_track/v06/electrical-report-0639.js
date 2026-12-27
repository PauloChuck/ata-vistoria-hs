(() => {
  'use strict';
  const E=window.FastTrackElectrical,R=window.FastTrackV06Report,L=window.FastTrackLayoutTools,esc=R.esc;
  const oldHTML=R.buildHTML,oldContents=R.buildContents,oldInspection=R.effectiveInspectionText;
  R.effectiveInspectionText=s=>E.isElectrical(s)?String(s.fields?.inspectionNarrative ?? ''):oldInspection(s);
  const section=(title,text)=>({kind:'text',title,text:String(text ?? '')});
  function blocks(state) {
    const f=state.fields,e=state.electrical || E.defaults(),damage=state.damages || [];
    const documents=(e.documents || []).filter(d=>d.metadata?.used!==false && d.dataUrl);
    let figure=window.FastTrackIssuance.outline(state).has('inspection')?(state.photos || []).filter(x=>x.dataUrl).length:0;
    const result=[
      section('1. PROPRIEDADE RURAL RECLAMADA / LOCAL DO SINISTRO',e.propertyDescription),
      {kind:'map'},{kind:'risk'},
      section('2. DESCRIÇÃO DA OCORRÊNCIA PELO COOPERADO',f.occurrenceNarrative),
      {kind:'table',title:'3. COBERTURA RECLAMADA',headers:['Cobertura','Limite de Indenização','Franquia'],rows:window.FastTrackPolicies.reportRows(state),widths:[40,30,30]},
      section('4. APURAÇÕES DA REGULAÇÃO',''),
      section('4.1 LEVANTAMENTOS EM VISTORIA',f.inspectionNarrative),
      {kind:'equipment',title:'RELAÇÃO DOS EQUIPAMENTOS E DANOS',items:damage},
      {kind:'photos'},
      section('4.2 LEVANTAMENTOS DOCUMENTAIS',E.documentaryForReport(state)),
      ...(e.technicalConclusion?[section('Conclusão apresentada pela assistência técnica',e.technicalConclusion)]:[])
    ];
    for(const doc of documents) {
      const pages=(doc.pages || []).filter(p=>p.selected && p.dataUrl).sort((a,b)=>a.number-b.number);
      if(pages.length) {
        result.push(section('',E.documentLabel(doc,state)));
        for(const p of pages)result.push({kind:'image',dataUrl:p.dataUrl,width:p.width,height:p.height,caption:'Figura '+(++figure)+' — '+(doc.metadata?.identification || doc.name)+' — página '+p.number,document:true});
      }
    }
    result.push(
      section('5. PARECER DO REGULADOR',E.opinionText(f)),
      {kind:'settlement',title:'6. DEMONSTRATIVO DOS PREJUÍZOS'},
      section('7. SINISTROS ANTERIORES',E.priorText(e)),
      section('8. SALVADOS',E.salvageText(e)),
      section('9. RESSARCIMENTO',e.recoveryOpinion),
      {kind:'indemnity',title:'10. QUADRO DE INDENIZAÇÃO',image:window.FastTrackIndemnityImage.create(state)},
      section('11. DECLARAÇÃO SOBRE OUTROS SEGUROS',window.FastTrackReportRefinements.otherInsuranceText(f)),
      {kind:'list',title:'12. DOCUMENTOS ANEXOS',items:E.documentList(state)},
      {kind:'table',title:'13. CRONOLOGIA',rows:E.chronology(state),widths:[72,28],keep:true},
      section('14. ENCERRAMENTO',''),
      {kind:'signatures'}
    );
    return window.FastTrackIssuance.filterBlocks(state,result);
  }
  function tableRow(values,widths,{header=false,summary=false,term=false}={}) {
    return `<div class="electrical-report-row${header?' electrical-report-header':''}${summary?' electrical-summary-row':''}" style="grid-template-columns:${widths.map(w=>w+'fr').join(' ')}">${values.map((v,i)=>`<div style="text-align:${term?'left':i===0?'left':summary?'right':'center'};${term?'padding:.3mm 1.5mm':''}">${esc(v)}</div>`).join('')}</div>`;
  }
  function paginate(state,entries,{term=false}={}) {
    const p=L.createFlowPaginator({pageClass:term?'utility-term-page':''});
    const layout=window.FastTrackIssuance.outline(state);
    const h=title=>title?`<div class="doc-section${term?' term-heading':''}">${esc(term?title:layout.title(title))}</div>`:'';
    try {
      for(const b of entries) {
        if(b.kind==='text') {if(term && b.text===E.LEGAL)p.add('<p class="doc-text">'+esc(b.text)+'</p>');else if(b.text)p.addTextSection(h(b.title),b.text);else if(b.title)p.add(h(b.title),{keepWithNext:'<p class="doc-text">Texto</p>'});}
        else if(term && b.termIdentification) {
          for(const [label,value] of b.rows)p.add('<p class="term-identification'+(value==='Não informado' && /protocolo/i.test(label)?' term-pending':'')+'">'+esc(label)+': '+esc(value)+'</p>');
        }
        else if(b.kind==='table') {
          const header=b.headers?tableRow(b.headers,b.widths,{header:true,term}):'',prefix=h(b.title)+header;
          if(b.summary || b.keep)p.add(prefix+b.rows.map(row=>tableRow(row,b.widths,{summary:b.summary})).join(''));
          else if(b.rows.length)p.addRecordList({prefix,continuationPrefix:prefix,rows:b.rows.map(row=>tableRow(row,b.widths,{term})),wrapClass:'electrical-report-table'});
          else p.add(prefix);
        }
        else if(b.kind==='settlement') {
          const prefix=h(b.title)+L.indemnityHeader;
          p.addRecordList({prefix,continuationPrefix:prefix,rows:(state.damages || []).map(item=>L.indemnityRow(item,state)),wrapClass:'indemnity-clean-body'});
          const calc=R.calculate(state);
          for(const note of calc.pending || [])p.addTextSection('','Pendência da apuração: '+note);
          p.add(L.financialSummary(calc));
          p.addAssessmentSummary(state.fields.assessmentSummary);
        }
        else if(b.kind==='list'){if(b.items.length)p.addList({prefix:h(b.title),continuationPrefix:h(b.title),rows:b.items.map(x=>'<li>'+esc(x)+'</li>')});else p.addTextSection(h(b.title),'Nenhum documento relacionado.');}
        else if(b.kind==='equipment') {
          p.add(h(b.title),{keepWithNext:'<p class="doc-text">Equipamento</p>'});
          for(const item of b.items)p.addTextSection('<div class="doc-subsection">'+esc([item.quantity,item.unit,item.description].filter(Boolean).join(' '))+'</div>',[item.age!==''&&item.age!=null?'Idade: '+item.age+' '+(item.ageUnit || ''):'',E.equipmentDetails(item,state)].filter(Boolean).join('\n'));
        }
        else if(b.kind==='indemnity')p.add(h(b.title)+`<figure class="indemnity-image"><img src="${b.image.dataUrl}" width="${b.image.width}" height="${b.image.height}" alt="${esc(b.image.alt)}"></figure>`);
        else if(b.kind==='map' && state.map?.dataUrl)p.add(`<div class="map-report"><img src="${esc(state.map.dataUrl)}" style="object-fit:${state.map.fit || 'contain'};object-position:${Number(state.map.posX ?? 50)}% ${Number(state.map.posY ?? 50)}%"></div><p class="doc-caption">Localização da propriedade sinistrada.</p>`);
        else if(b.kind==='risk') {
          const view=window.FastTrackRiskCard,model=view.data(state);
          for(const card of model?.cards || []) {
            const rows=view.entries(card);let i=0;
            while(i<rows.length){let n=1,html=count=>view.chunkHtml(card,rows.slice(i,i+count));if(!p.fits(html(1))&&!p.isEmpty())p.newPage();while(i+n<rows.length&&p.fits(html(n+1)))n++;p.add(html(n));i+=n;if(i<rows.length)p.newPage();}
          }
        }
        else if(b.kind==='photos') {
          const rows=window.FastTrackReportRefinements.photoRows((state.photos || []).filter(x=>x.dataUrl));let offset=0;
          while(offset<rows.length) {const html=count=>`<div class="survey-photo-page">${offset===0?h('REGISTRO FOTOGRÁFICO'):''}${rows.slice(offset,offset+count).map(L.photoRowContent).join('')}</div>`;if(!p.fits(html(1))&&!p.isEmpty())p.newPage();let n=1;while(n<3&&offset+n<rows.length&&p.fits(html(n+1)))n++;p.add(html(n));offset+=n;if(offset<rows.length)p.newPage();}
        }
        else if(b.kind==='image'){
          // Reserve the capture's actual height before images load in the pagination probe.
          const height=b.width>0 && b.height>0?Math.min(210,160*b.height/b.width+1,b.height*25.4/96+1):0;
          const style=height?' style="height:'+height+'mm"':'';
          p.add(`<figure class="electrical-document-page"><div class="electrical-document-frame"${style}><img src="${esc(b.dataUrl)}" alt="Página documental selecionada"></div><figcaption class="doc-caption">${esc(b.caption)}</figcaption></figure>`);
        }
        else if(b.kind==='signatures')p.add(window.FastTrackPresentation.signatureHtml(state));
        else if(b.kind==='declarant')p.add('<div class="electrical-declarant">'+(b.closing?'<p>'+esc(b.closing).replaceAll('\n','<br>')+'</p>':'')+(b.signature?'<img class="term-signature" src="'+esc(b.signature)+'" alt="Assinatura do cooperado">':'<div class="term-manual-space"></div>')+'<div>________________________________________</div><p>Assinatura do declarante</p><p>'+esc(b.name)+'<br>CPF/CNPJ: '+esc(b.document)+'</p></div>');
      }
      return p.finish().map(html=>({html}));
    } finally {p.destroy();}
  }
  function buildContents(state) {
    if(!E.isElectrical(state))return oldContents(state);
    const cover=L.buildCover(state);
    cover.html=cover.html.replace('RELATÓRIO DE CONTINGÊNCIA','RELATÓRIO DE REGULAÇÃO');
    return [cover,...paginate(state,blocks(state))];
  }
  const htmlPages=pages=>pages.map((page,i)=>L.reportPage(page.html,i+1,pages.length,{first:page.first})).join('');
  R.buildContents=buildContents;
  R.buildHTML=(state,opts)=>E.isElectrical(state)&&!opts?.minutes?htmlPages(buildContents(state)):oldHTML(state,opts);
  async function composeWord(ctx,entries,{term=false}={}) {
    const {state,d,para,heading,narrativeParagraphs,caption,run,tcell,riskCardTable,photoSections,canvasBytes,noBorder,horizontalBorder,attachmentOutline,settlementTable}=ctx;
    const {Paragraph,ImageRun,Table,TableRow,TableCell,WidthType,TableLayoutType,AlignmentType,VerticalAlign,HeightRule}=d,children=[];
    const imageParagraph=async(dataUrl,maxW,maxH,border=true,alignment=AlignmentType.CENTER)=>{
      const image=await canvasBytes(dataUrl,2200,3000),scale=Math.min(maxW/image.width,maxH/image.height,1);
      return new Paragraph({children:[new ImageRun({data:image.data,type:'png',...(border?{outline:attachmentOutline}:{}),transformation:{width:Math.max(1,Math.round(image.width*scale)),height:Math.max(1,Math.round(image.height*scale))}})],alignment,spacing:{before:0,after:80},keepNext:true,keepLines:true});
    };
    for(const b of entries) {
      if(b.title && b.kind!=='settlement')children.push(term?para(b.title,{font:'Arial',size:24,bold:true,alignment:AlignmentType.CENTER,before:120,after:160,line:276,keepNext:true,keepLines:true}):heading(b.title));
      if(b.kind==='text')children.push(...(term?b.text.split('\n').filter(Boolean).map(line=>para(line,{size:24,line:276,after:100,keepLines:b.text===E.LEGAL})):narrativeParagraphs(b.text)));
      else if(term && b.termIdentification) {
        for(const [label,value] of b.rows)children.push(para(label+': '+value,{size:24,line:276,after:80,alignment:AlignmentType.LEFT,keepLines:true,color:value==='Não informado' && /protocolo/i.test(label)?'CC0000':'111111',bold:value==='Não informado' && /protocolo/i.test(label)}));
      }
      else if(b.kind==='table') {
        const cells=(row,header,index)=>row.map((value,i)=>tcell(String(value).split('\n'),{width:b.widths[i],align:term?AlignmentType.LEFT:i===0?AlignmentType.LEFT:b.summary?AlignmentType.RIGHT:AlignmentType.CENTER,bold:header||b.summary&&index===b.rows.length-1,border:horizontalBorder({bottom:header || !b.summary}),keepNext:header || (b.summary||b.keep)&&index<b.rows.length-1,size:term?24:21,line:term?276:360,margins:{top:term?40:80,bottom:term?40:80,left:50,right:50}}));
        children.push(new Paragraph({spacing:{after:0,line:1},keepNext:true}));
        children.push(new Table({width:{size:term?9780:9072,type:WidthType.DXA},layout:TableLayoutType.FIXED,columnWidths:b.widths.map(w=>Math.round(w*(term?97.8:90.72))),borders:noBorder,rows:[...(b.headers?[new TableRow({cantSplit:true,tableHeader:true,children:cells(b.headers,true,0)})]:[]),...b.rows.map((row,i)=>new TableRow({cantSplit:true,children:cells(row,false,i)}))]}));
      }
      else if(b.kind==='settlement')children.push(...settlementTable({title:b.title}));
      else if(b.kind==='list')children.push(...(b.items.length?b.items.map(v=>para(v,{numbering:ctx.lists.annex,alignment:AlignmentType.LEFT,indent:{left:360,hanging:360},after:40,keepLines:true})): [para('Nenhum documento relacionado.')]));
      else if(b.kind==='equipment')for(const item of b.items)children.push(para([item.quantity,item.unit,item.description].filter(Boolean).join(' '),{bold:true,keepNext:true}),...narrativeParagraphs([item.age!==''&&item.age!=null?'Idade: '+item.age+' '+(item.ageUnit || ''):'',E.equipmentDetails(item,state)].filter(Boolean).join('\n')));
      else if(b.kind==='indemnity') {
        const image=await canvasBytes(b.image.dataUrl,2200,3000),width=604;
        children.push(new Paragraph({children:[new ImageRun({data:image.data,type:'png',outline:attachmentOutline,altText:{title:'Quadro de indenização',description:b.image.alt,name:'Quadro de indenização'},transformation:{width,height:Math.round(width*image.height/image.width)}})],spacing:{before:0,after:120},keepLines:true}));
      }
      else if(b.kind==='map' && state.map?.dataUrl)children.push(await imageParagraph(state.map.dataUrl,490,340),caption('Localização da propriedade sinistrada.'));
      else if(b.kind==='risk'){const card=window.FastTrackRiskCard.data(state);if(card)children.push(...riskCardTable(card));}
      else if(b.kind==='photos')children.push(...await photoSections());
      else if(b.kind==='image')children.push(await imageParagraph(b.dataUrl,600,790),caption(b.caption));
      else if(b.kind==='signatures') {
        const f=state.fields,cells=[];
        children.push(para((f.reportCity || '')+', '+R.longDate(f.reportDate)+'.',{alignment:AlignmentType.RIGHT,keepNext:true}));
        for(const role of ['regulator','claimant']) {
          const person=window.FastTrackSignatures.identity(state,role),image=window.FastTrackSignatures.get(state,role);
          const items=[...(image?[await imageParagraph(image,245,136,false)]:[para('',{before:600})]),para('________________________________',{alignment:AlignmentType.CENTER,keepNext:true}),para('Assinatura '+(role==='regulator'?'do regulador':'do cooperado/segurado'),{alignment:AlignmentType.CENTER,keepNext:true}),para(person.name,{alignment:AlignmentType.CENTER,keepNext:true}),para(person.cpf?'CPF: '+person.cpf:'',{alignment:AlignmentType.CENTER})];
          cells.push(new TableCell({children:items,width:{size:50,type:WidthType.PERCENTAGE},borders:noBorder,verticalAlign:VerticalAlign.CENTER}));
        }
        children.push(new Table({width:{size:100,type:WidthType.PERCENTAGE},borders:noBorder,rows:[new TableRow({cantSplit:true,children:cells})]}));
      }
      else if(b.kind==='declarant') {
        const items=[
          ...(b.closing?b.closing.split('\n').filter(Boolean).map(line=>para(line,{size:term?24:22,after:0,before:0,line:term?276:360,keepNext:true})):[]),
          ...(b.signature?[await imageParagraph(b.signature,230,82,false,AlignmentType.LEFT)]:[para('',{before:term?400:500,after:0,keepNext:true})]),
          para('________________________________________',{size:term?24:22,before:0,after:0,line:term?276:360,keepNext:true}),
          para('Assinatura do declarante',{size:term?24:22,after:0,line:term?276:360,keepNext:true}),
          para(b.name,{size:term?24:22,after:0,line:term?276:360,keepNext:true}),
          para('CPF/CNPJ: '+b.document,{size:term?24:22,after:0,line:term?276:360})
        ];
        children.push(new Table({width:{size:100,type:WidthType.PERCENTAGE},borders:noBorder,rows:[new TableRow({cantSplit:true,children:[new TableCell({children:items,borders:noBorder,margins:{top:0,bottom:0,left:0,right:0}})]})]}));
      }
    }
    return children;
  }
  function exportWord(state){return window.FastTrackV06Word.exportDocx(state,{coverTitle:'RELATÓRIO DE REGULAÇÃO',compose:ctx=>composeWord(ctx,blocks(state))});}
  function exportTermWord(state){return window.FastTrackV06Word.exportDocx(state,{coverTitle:'TERMO DE AVISO À CONCESSIONÁRIA',filename:E.termFilename(state)+'.docx',includeCover:false,stationery:E.termBrand(state),compose:ctx=>composeWord(ctx,E.termBlocks(state),{term:true})});}
  function exportTermPdf(state){return window.FastTrackTermPdf.download(state,E.termBlocks(state));}
  function termHTML(state){
    const pages=paginate(state,E.termBlocks(state),{term:true}),brand=E.termBrand(state);
    return pages.map((page,i)=>'<section class="report-page utility-term-page"><img class="term-logo" src="'+esc(brand.logo)+'" alt="'+esc(brand.name)+'"><div class="report-content">'+page.html+'</div><div class="term-footer">'+esc(brand.website)+'</div><div class="term-page-number">'+(i+1)+' de '+pages.length+'</div></section>').join('');
  }
  window.FastTrackElectricalReport={blocks,buildContents,exportWord,exportTermWord,exportTermPdf,termHTML};
})();

