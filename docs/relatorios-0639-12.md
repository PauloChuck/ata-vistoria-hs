# Aperfeiçoamento dos relatórios — revisão 0639.12

Base: revisão 0639.11, integrada pelo PR #30. Não altera a apuração, a franquia única nem as fórmulas do Excel.

## Apresentação

- Textos, campos da capa, tabelas e legendas usam espaçamento real de 1,5 na prévia/PDF e no Word. Espaços entre blocos foram ajustados separadamente; imagens conservam proporção e conteúdo interno.
- O quadro do cooperado mantém identificação, registros e histórico, sem os dois títulos externos da consulta. A ordem continua descrição, mapa com legenda e quadro, quando presentes. A pesquisa e a composição da propriedade permanecem iguais.
- O tópico 10 de Danos Elétricos usa uma imagem PNG gerada localmente, com identificação e três linhas financeiras no padrão do resumo Excel. A imagem tem 2.080 pixels de largura, acompanha alterações da identificação e dos valores e não exige Excel instalado. O total reclamado e a relação detalhada continuam nos locais anteriores.
- O resumo e a planilha recebem os mesmos valores finais da apuração por uma projeção compartilhada, sem novo cálculo. Nenhum arquivo Excel, taxa comercial, contrato ou imagem pessoal foi incluído.

## Preenchimento

- Danos Elétricos inicia sem causa selecionada. Os cartões **Descarga atmosférica** e **Oscilação na rede** usam nome do cooperado e data do sinistro por extenso. Texto automático acompanha alterações desses dados; texto manual, inclusive vazio, é preservado. Substituir um relato manual por um cartão requer confirmação da substituição. Clicar novamente no cartão ativo retira a opção automática.
- A seleção não muda cobertura, franquia, conclusão técnica ou parecer. Cada modelo mantém suas narrativas ao alternar entre Contingência e Danos Elétricos.
- A versão anterior tinha apenas manifestação livre de ressarcimento. A escolha opcional Sim/Não foi colocada nesse mesmo bloco. Sim preenche a indicação de verificação; a frase sobre o formulário anexado entra no texto automático quando os dados do termo estão completos. Não ou resposta vazia retiram apenas o texto automático. Textos manuais permanecem editáveis e preservados.
- O termo continua sendo documento separado, gerado na etapa final. Dados incompletos do termo não bloqueiam a elaboração do relatório principal.
- Outros seguros: Não preenche a declaração editável; Sim ou resposta vazia removem a declaração automática de inexistência. Textos manuais e os campos existentes de detalhamento são conservados nos dois modelos.
- Escolhas e modos de edição são salvos no atendimento e no backup. Backups antigos continuam aceitos, sem presumir que textos existentes são automáticos.

## Verificação

- 129 testes unitários, incluindo as regras financeiras anteriores e os novos textos automáticos/manuais.
- Navegador com dados fictícios: dois cartões, troca de nome/data, cancelamento e confirmação de substituição, texto manual vazio, seleção de ressarcimento, outros seguros em branco/Sim/Não, troca de modelo, salvamento, reabertura, backup e exportações.
- Regressões da consulta/importação, troca de pessoa e propriedade, proteção de CPF/assinatura, múltiplas instalações, VRs separados e associação de apólices Lar → Aurora → Lar aprovadas.
- Prévia/PDF sem transbordamento, textos com proporção de entrelinha 1,5 e até seis fotografias por página; Word com entrelinha 360 unidades (1,5) nos parágrafos de texto, inclusive células da capa.
- Resumo testado com R$ 12.430,00 → R$ 3.000,00 → R$ 9.430,00; R$ 40.000,00 → R$ 6.000,00 → R$ 34.000,00; R$ 2.500,00 → R$ 3.000,00 → R$ 0,00; além de nomes longos e troca de atendimento.
- Excel final conferido contra o modelo privado: valores, 13 abas, nove ocultas, fórmulas compartilhadas, macros, estilos, despesas e adiantamentos preservados.
- Dois modelos e termo renderizados para conferência de Word/PDF. Amostras de Danos Elétricos e do termo final também abertas no Microsoft Word 2010 em Modo de Exibição Protegido. A paginação pode diferir entre Word, PDF e outros programas.

Não foram executadas macros nem recalculados vínculos externos legados do Excel. Referências reais e arquivos de validação permanecem fora do repositório. Esta revisão é entregue em PR; a publicação depende da integração.
