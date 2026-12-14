/* Local-only PDF download for the independent term. Content comes from the shared term blocks. */
(() => {
  'use strict';
  let library;
  function loadLibrary() {
    if(window.PDFLib)return Promise.resolve(window.PDFLib);
    if(!library)library=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
      script.onload=()=>resolve(window.PDFLib);
      script.onerror=()=>{script.remove();library=null;reject(Error('Não foi possível carregar a geração do PDF. Verifique a conexão e tente novamente.'));};
      document.head.appendChild(script);
    });
    return library;
  }
  async function build(state,blocks) {
    const {PDFDocument,StandardFonts,rgb}=await loadLibrary();
    const doc=await PDFDocument.create(),regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
    const black=rgb(.067,.067,.067),gray=rgb(.65,.65,.65),blue=rgb(.02,.39,.76),brand=window.FastTrackElectrical.termBrand(state);
    const embed=async url=>{
      const source=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('Não foi possível carregar a imagem do termo.'));i.src=url;});
      const canvas=document.createElement('canvas');canvas.width=source.naturalWidth;canvas.height=source.naturalHeight;canvas.getContext('2d').drawImage(source,0,0);
      return doc.embedPng(await (await fetch(canvas.toDataURL('image/png'))).arrayBuffer());
    };
    const logo=await embed(brand.logo);
    const left=85.05,width=489,top=771,bottom=71,size=12,line=13.8,pages=[];
    let page,y;
    const fitImage=(img,maxW,maxH)=>{const scale=Math.min(maxW/img.width,maxH/img.height);return {width:img.width*scale,height:img.height*scale};};
    function nextPage() {
      page=doc.addPage([595.28,841.89]);pages.push(page);y=top;
      const mark=fitImage(logo,170,37);page.drawImage(logo,{x:555.6-mark.width,y:818.5-mark.height,...mark});
      page.drawText(brand.website,{x:left+width-regular.widthOfTextAtSize(brand.website,10),y:37,font:regular,size:10,color:blue});
    }
    const normalize=text=>String(text ?? '').replace(/\u202f|\u00a0/g,' ').replace(/\r/g,'');
    function wrap(text,max,font=regular,fontSize=size) {
      const lines=[];
      for(const paragraph of normalize(text).split('\n')){
        let current='';
        for(const token of paragraph.split(/\s+/).filter(Boolean)){
          if(font.widthOfTextAtSize(token,fontSize)>max){
            if(current){lines.push(current);current='';}
            for(const char of token){if(current && font.widthOfTextAtSize(current+char,fontSize)>max){lines.push(current);current='';}current+=char;}
          } else if(current && font.widthOfTextAtSize(current+' '+token,fontSize)>max){lines.push(current);current=token;}
          else current+=(current?' ':'')+token;
        }
        lines.push(current);
      }
      return lines;
    }
    function ensure(height){if(y-height<bottom)nextPage();}
    function textLines(lines,{font=regular,fontSize=size,x=left,spacing=line,color=black}={}){
      for(const value of lines){ensure(spacing);page.drawText(value,{x,y:y-fontSize,font,size:fontSize,color});y-=spacing;}
    }
    function heading(title){ensure(44);if(y<top)y-=8;for(const value of wrap(title,width,bold,12))textLines([value],{font:bold,x:left+(width-bold.widthOfTextAtSize(value,12))/2});y-=10;}
    function table(block) {
      const widths=block.widths.map(v=>width*v/100),header=block.headers;
      const linesFor=row=>row.map((v,i)=>wrap(v,widths[i]-9));
      const drawRow=(columns,{isHeader=false}={})=>{
        const height=Math.max(...columns.map(v=>v.length),1)*line+4,base=y;let x=left;
        if(isHeader)page.drawRectangle({x:left,y:y-height,width,height,color:rgb(.95,.95,.95)});
        for(let i=0;i<columns.length;i++){columns[i].forEach((value,n)=>page.drawText(value,{x:x+3,y:base-size-2-n*line,font:isHeader?bold:regular,size,color:black}));x+=widths[i];}
        y-=height;page.drawLine({start:{x:left,y},end:{x:left+width,y},thickness:.4,color:gray});
      };
      const headerColumns=header?linesFor(header):null,headerHeight=headerColumns?Math.max(...headerColumns.map(x=>x.length))*line+4:0;
      const newTablePage=()=>{nextPage();if(headerColumns)drawRow(headerColumns,{isHeader:true});};
      if(headerColumns){ensure(headerHeight+line+4);drawRow(headerColumns,{isHeader:true});}
      for(const values of block.rows){
        const columns=linesFor(values),height=Math.max(...columns.map(x=>x.length))*line+4;
        if(height<=top-bottom-headerHeight && y-height<bottom)newTablePage();
        while(columns.some(c=>c.length)){
          const available=Math.floor((y-bottom-4)/line);
          if(available<1){newTablePage();continue;}
          const chunk=columns.map(c=>c.splice(0,available));
          drawRow(chunk);
          if(columns.some(c=>c.length))newTablePage();
        }
      }
      y-=5;
    }
    nextPage();
    for(const block of blocks) {
      if(block.title)heading(block.title);
      if(block.kind==='text' && block.text){if(block.text===window.FastTrackElectrical.LEGAL)ensure(wrap(block.text,width).length*line+5);for(const paragraph of block.text.split('\n').filter(Boolean)){textLines(wrap(paragraph,width));y-=5;}}
      else if(block.termIdentification){for(const [label,value] of block.rows){const missing=value==='Não informado' && /protocolo/i.test(label),font=missing?bold:regular;textLines(wrap(label+': '+value,width,font),{font,color:missing?rgb(.8,0,0):black});y-=4;}}
      else if(block.kind==='table')table(block);
      else if(block.kind==='declarant'){
        const closing=wrap(block.closing,width),name=wrap(block.name,width),identity=wrap('CPF/CNPJ: '+block.document,width);
        const signature=block.signature?await embed(block.signature):null;
        const dims=signature?fitImage(signature,172,61.5):{width:0,height:40};
        ensure((closing.length+name.length+identity.length+2)*line+dims.height+10);
        textLines(closing);y-=4;
        if(signature)page.drawImage(signature,{x:left,y:y-dims.height,...dims});
        y-=dims.height+5;
        page.drawLine({start:{x:left,y},end:{x:left+220,y},thickness:.5,color:black});y-=4;
        textLines(['Assinatura do declarante']);textLines(name);textLines(identity);
      }
    }
    pages.forEach((p,i)=>{const label=(i+1)+' de '+pages.length;p.drawText(label,{x:left+width-regular.widthOfTextAtSize(label,8),y:20,font:regular,size:8,color:black});});
    doc.setTitle('Termo de Aviso à Concessionária');doc.setAuthor('Horizon Servitas');
    return new Blob([await doc.save()],{type:'application/pdf'});
  }
  async function download(state,blocks) {
    const blob=await build(state,blocks),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=window.FastTrackElectrical.termFilename(state)+'.pdf';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  window.FastTrackTermPdf={build,download};
})();

