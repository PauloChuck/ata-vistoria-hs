# Ajustes dos relatórios — revisão 0639.13

Base: revisão 0639.12, integrada pelo PR #31. Ajustes pontuais sobre a implementação existente; apuração, contratos, instalações, VRs, assinaturas e faturamento permanecem com as regras anteriores.

## Apresentação

- Somente os dois títulos da capa usam entrelinha 1,0. Corpo, tabelas, números de sinistro, legendas e assinaturas continuam em 1,5. Fontes, cores e títulos próprios de cada modelo foram preservados.
- Contingência e Danos Elétricos compartilham a apresentação da relação detalhada: descrição e idade, quantidade/unidade, valor reclamado e valor apurado. Idade vazia aparece como não informada; zero explícito é mantido. Valores são totais por item e não são multiplicados pela quantidade.
- Descrições têm a maior coluna, valores ficam à direita, cabeçalhos se repetem nas continuações e cada linha permanece inteira. Não há grades completas ou bordas verticais. Os quatro totais aparecem uma única vez, com valores em negrito e prejuízo indenizável em azul.
- A relação inicial de vistoria continua sem valores monetários; os detalhes técnicos dos equipamentos permanecem disponíveis.
- O resumo independente do tópico 10 mantém a geração automática e recebe borda externa preta de 0,75 pt na prévia/PDF e no Word. A imagem e o Excel continuam recebendo os mesmos valores finais. Assinaturas permanecem sem borda.

## Textos editáveis em Danos Elétricos

- O parecer solicitado é inicializado em atendimentos novos e campos antigos vazios. Parecer existente não é substituído; edição manual, inclusive exclusão intencional do texto, é preservada ao navegar, salvar, restaurar e trocar de modelo. Esse texto não altera cobertura, cálculo ou aprovação.
- O tópico 12 recebe oito documentos padrão, na ordem solicitada. A lista pode ser editada na etapa de fotografias, documentos e parecer, com um documento por linha. Pode incluir documentos enviados fora do aplicativo e pode ser deixada vazia.
- A lista não obriga uploads, não confirma recebimento ou assinatura, não seleciona páginas documentais e não incorpora arquivos no relatório. O termo da concessionária continua separado. A Contingência não recebe essa lista.

## Verificação

- 132 testes unitários, incluindo migração do parecer, preservação de textos manuais/vazios e lista de documentos.
- Navegador com dados fictícios: edição, salvamento, reabertura, restauração de backups e troca entre modelos; propriedades, instalações, VRs, contratos, imagens e assinaturas preservados.
- Dois cenários de 24 descrições longas, idades vazias/zero/meses e apuração em várias páginas. Cabeçalhos repetidos, itens sem duplicação e totais únicos: reclamado R$ 48.006,00, apurado R$ 30.012,00, franquia R$ 4.501,80 e indenizável R$ 25.510,20.
- Seis amostras Word e seis PDF: Contingência antes/depois da troca de modelo, Danos Elétricos, termo separado e cenários extensos dos dois modelos. Entrelinha da capa/corpo, linhas indivisíveis, borda da imagem e ausência de borda nas assinaturas conferidas também na estrutura do Word.
- Amostra de Danos Elétricos examinada no Microsoft Word 2010, em Modo de Exibição Protegido: capa, demonstrativo, quadro financeiro, documentos e assinaturas.
- Excel com os mesmos valores de apuração, 13 abas, nove ocultas, fórmulas compartilhadas, VBA, estilos, despesas e adiantamento preservados.

A paginação pode variar entre Word, PDF e outros leitores. Macros e vínculos externos legados do Excel não foram executados. Documentos de referência, planilha privada e resultados dos testes permanecem fora do repositório. A entrega em PR não equivale à publicação no endereço público.
