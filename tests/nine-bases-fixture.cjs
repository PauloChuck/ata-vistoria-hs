// Imaginary records. Do not embed the original HTML, contracts or report samples.
const fixture=require('./local-policy-fixture.cjs');
const shed=(galpao,nucleo=5)=>({galpao,nucleo,fazenda:'Fazenda '+nucleo,endereco:'Via de teste '+nucleo,
  municipio:'Campo Sintético',uf:'XX',tipoGalpao:'Aberto',area:800,capacidade:4000,qtdSilo:2,capSilo:3,
  regiao:'Região Alfa',vrAviarios:10000*galpao,vrAves:2000*galpao,lucrosCessantes:123,qtdAvesAnual:35000});
const avivar={codigo:80123,galpao:1,cidade:'Cidade Experimental',area:840,comprimento:84,largura:10,
  capacidade:6000,latitude:'-00.0123456789012345',longitude:'-00.067890123456789',
  tipoGalpao:'Fechado',vrAviario:1025000.25,vrAnimais:12000,protocolo:'ABC',clausula:'Exemplo'};
const change=(resultado,codigo=80123,galpao=1)=>({codigo,galpao,planilha:'Planilha de teste 03',resultado,
  municipio:avivar.cidade,estado:'XX',valorAves:4,vrAviarios:115000,vrAnimais:24000,capacidade:6000,
  latitude:avivar.latitude,longitude:avivar.longitude});
const barn=(barracao,granja=4)=>({granja,barracao,municipio:'Cidade Simulada',nomeProdutor:'Suíno Sintético',
  valorEstrutura:15000*barracao,anoConstrucao:2018});
function source(){
  return {...fixture.source(),
    somave:{A:{nome:'Ágata Sintética',colunas:[{key:'galpao',label:'Galpão'}],registros:[shed(1),shed(2),shed(3,6)]},
      B:{nome:'Ágata Sintética',registros:[shed(4)]}},
    avivar:{
      A:{nome:'Produtor Experimental',inicial:[avivar],endossos:[change('INCLUSÕES'),change('EXCLUSÕES')]},
      B:{nome:'Apenas Movimentação',inicial:[],endossos:[change('INCLUSÕES',999,7)]},
      C:{nome:'Nome do Produtor',inicial:[],endossos:[{codigo:10,municipio:'CPF/CNPJ',resultado:'INCLUSÕES'}]},
      D:{nome:'988',inicial:[{codigo:null,galpao:null,area:800000,capacidade:123456,vrAviario:987654,vrAnimais:654321}],endossos:[]}
    },
    larSuinos:{A:{nome:'Suíno Sintético',registros:[barn(1),barn(2),barn(3,9)],endossos:['Planilha X']},
      B:{nome:'Referência Sintética',registros:[],endossos:['Planilha Y','Planilha Z']}}
  };
}
function policy(key,atividade,grupo){
  const contract=fixture.contract();
  Object.assign(contract.operacao,{id:key,numero_apolice:'TEST-'+key,empresa_grupo_exibicao:grupo,segurado_razao_social:grupo+' de teste'});
  contract.vinculos_propostos_consulta=[{chave_base:key,atividade}];
  return contract;
}
module.exports={source,policy,old:fixture.source,html:fixture.html};
