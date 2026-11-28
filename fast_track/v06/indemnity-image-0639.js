/* Raster reproduction of the private workbook summary; no workbook or rates bundled. */
(() => {
  'use strict';
  let lastKey='',lastImage;
  const number=value=>value==null?'A apurar':new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
  function create(state) {
    const data=window.FastTrackBilling.indemnityData(state,window.FastTrackSettlement.calculate(state));
    const key=JSON.stringify(data);
    if(key===lastKey && lastImage)return lastImage;
    const width=2080,font=44,pad=12,gap=80,left=860,right=left+gap;
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    ctx.font='bold '+font+'px Arial';
    const wrap=(value,max)=>{
      const lines=[];let line='';
      for(const word of String(value).split(/\s+/).filter(Boolean)) {
        if(line && ctx.measureText(line+' '+word).width>max){lines.push(line);line='';}
        for(const letter of (line?' ':'')+word){if(ctx.measureText(line+letter).width>max && line){lines.push(line);line='';}line+=letter;}
      }
      lines.push(line);return lines;
    };
    const claim=wrap(data.claim || 'Sinistro não informado',left-2*pad),person=wrap('Cooperado: '+(data.claimant || 'Não informado'),width-right-2*pad);
    const identityHeight=Math.max(claim.length,person.length)*56+20,top=identityHeight+55,row=72;
    canvas.width=width;canvas.height=top+4*row+4;
    ctx.fillStyle='#fff';ctx.fillRect(0,0,width,canvas.height);ctx.strokeStyle='#000';ctx.fillStyle='#000';ctx.lineWidth=3;ctx.textBaseline='middle';
    const text=(value,x,y,bold=false,align='left')=>{ctx.font=(bold?'bold ':'')+font+'px Arial';ctx.textAlign=align;ctx.fillText(value,x,y);};
    ctx.strokeRect(2,2,left-4,identityHeight-2);ctx.strokeRect(right,2,width-right-2,identityHeight-2);
    claim.forEach((v,i)=>text(v,pad,30+i*56,true));person.forEach((v,i)=>text(v,right+pad,30+i*56,true));
    for(let i=0;i<=4;i++){ctx.beginPath();ctx.moveTo(2,top+i*row);ctx.lineTo(width-2,top+i*row);ctx.stroke();}
    text('Valores em Reais - R$',pad,top+row/2,true);text('Valor Total',width-pad,top+row/2,true,'right');
    [['(+) Prejuízo Apurado',data.assessed],['(-) Franquia Contratual',data.deductible],['(=) Valor Líquido',data.net]].forEach(([label,value],i)=>{
      text(label,pad,top+(i+1.5)*row,true);text(number(value),width-pad,top+(i+1.5)*row,i===2,'right');
    });
    lastKey=key;
    lastImage={...data,dataUrl:canvas.toDataURL('image/png'),width,height:canvas.height,alt:`Sinistro ${data.claim}. Cooperado: ${data.claimant}. Valores em Reais - R$. Prejuízo Apurado: ${number(data.assessed)}. Franquia Contratual: ${number(data.deductible)}. Valor Líquido: ${number(data.net)}.`};
    return lastImage;
  }
  window.FastTrackIndemnityImage={create};
})();
