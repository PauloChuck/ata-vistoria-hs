# Vistoria e síntese de apuração — revisão 0639.15

Base da proposta: revisão 0639.14 do PR 33, com o Termo de Aviso à Concessionária.

Na etapa 3, Contingência e Danos Elétricos usam o mesmo seletor, ao lado da data. Novos atendimentos começam em REMOTA. Ao importar um cadastro antigo, a aplicação conserva a modalidade registrada. Nos casos de Contingência que ainda não tinham o seletor, considera a modalidade indicada na narrativa. Sem indicação, conserva o padrão presencial anterior. A data do sinistro não preenche a data da vistoria.

O texto padrão do tópico 4.1 acompanha a data e a modalidade. O gerador usa uma constatação diferente para cada modelo. Nas edições manuais, o sistema atualiza o trecho reconhecido e mantém a descrição do regulador. Quando a narrativa não tem data identificável, “Inserir modalidade e data” permite acrescentar uma linha inicial. “Restaurar texto padrão” recompõe o texto inteiro.

A síntese é opcional e começa vazia. Ela acompanha o atendimento e o backup. Quando preenchida, aparece após os totais do tópico 6, uma única vez, com o mesmo padrão narrativo e espaço para continuação em outras páginas. A planilha, os cálculos e o quadro de indenização do tópico 10 continuam independentes da síntese.

## Como conferir

- Executar os testes unitários com Node e os arquivos de teste em `tests`.
- Executar `tests/inspection-summary.browser.cjs` com Playwright e uma pasta externa de saída em `FT_OUT`. Os exemplos usam dados fictícios. O navegador e a biblioteca Word locais podem ser indicados por `FT_BROWSER` e `FT_DOCX_LIB`. Para comparar a planilha antes e depois, informar um modelo privado em `FT_BILLING_MODEL`.
- A suíte `tests/electrical.browser.cjs` também verifica os documentos, o termo separado, a seleção de instalações, as assinaturas, o salvamento e o faturamento.

Na validação da prévia, os 154 testes passaram. Foram verificados oito pares de arquivos Word e PDF com as modalidades remota e presencial, texto ausente e síntese extensa nos dois modelos. O texto e os totais coincidiram nos dois formatos. Nas simulações extensas, o Word renderizado no LibreOffice ocupou uma página adicional. As planilhas de cada modelo tiveram conteúdo idêntico com e sem a síntese.

As capturas, planilhas privadas, cópias de demonstração e documentos de teste ficam fora do repositório.
