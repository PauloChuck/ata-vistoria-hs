# Danos Elétricos — revisão 0639.11

O modelo é selecionado em **Tipo de relatório**, no início da etapa 1. Contingência continua sendo o padrão para atendimentos antigos e novos. A troca conserva a identificação, a apólice, as coberturas, a propriedade, instalações, históricos, VRs, itens, imagens e assinaturas; os textos de ocorrência, vistoria, documentação e parecer ficam separados por modelo. A mudança de conteúdo mantém a conferência de assinatura já existente.

## Preenchimento e emissão

1. **Etapa 1:** escolha Danos Elétricos. A cobertura continua sendo escolhida no seletor geral da apólice.
2. **Etapa 2:** informe a descrição da propriedade e o relato da ocorrência.
3. **Etapa 3:** escolha vistoria presencial/remota; os itens de danos são os mesmos da apuração. Abra os detalhes opcionais para marca, modelo, potência, série, instalação, defeito, situação, reparo, garantia e preservação. Uma linha de peças, mão de obra ou deslocamento pode ser vinculada ao equipamento.
4. **Etapa 4:** fotografias, documentação, conclusão da assistência e parecer. O texto documental aprovado é um padrão editável, não uma interpretação automática. Anexe os originais e escolha as páginas do PDF/imagem que entrarão no relatório. Uma versão nova preserva a anterior; arquivos idênticos geram aviso. Os vínculos documentais admitem vários equipamentos.
5. **Etapa 5:** sinistros anteriores, salvados, ressarcimento e duas datas adicionais da cronologia. Salvados não geram deduções. Datas ausentes permanecem identificadas como não informadas.
6. **Etapa 6:** assinaturas existentes.
7. **Etapa 7:** os botões Word/PDF existentes emitem o relatório de regulação. Abra **Gerar termo de aviso à concessionária**, preencha os dados do chamado e use **Conferir termo**, **Gerar termo Word** ou **Gerar termo PDF**. A falta de protocolo só impede a emissão do termo. O declarante usa nome e CPF do cooperado; outra pessoa pode ser identificada expressamente com seu próprio documento. O termo tem espaço de assinatura e não copia imagens ou altera a conclusão do relatório.

O relatório mantém mapa antes da ficha, coberturas expressamente selecionadas, documentação legível, até seis fotos por página e assinaturas sem contorno. As exportações possuem o mesmo conteúdo; Word pagina conforme seu próprio mecanismo e pode usar quantidade de páginas diferente do PDF do navegador.

## Dados e cálculo

- `reportType` identifica o modelo; `modelNarratives` conserva os textos de cada modelo; `electrical` guarda documentos, protocolo e campos específicos. Cada item pode conter `electrical` com seus detalhes e a identificação do equipamento associado.
- Originais completos, páginas selecionadas e vínculos ficam no atendimento e no backup. A biblioteca PDF.js 5.6.205 é carregada quando necessário e processa o PDF no navegador; os documentos não são enviados a serviço de leitura. O primeiro carregamento da biblioteca exige conexão.
- A apuração reutiliza o cálculo existente: valores totais por linha, franquia única de 15%, mínimo R$ 3.000,00; zero não equivale a valor vazio.
- O Excel reutiliza integralmente o gerador e o modelo privado da revisão 0639.10. Honorários fixos usam a faixa do prejuízo apurado antes da franquia, até R$ 200.000,00 inclusive; acima, ficam a definir. Despesas/adiantamentos do modelo são conservados.
- Não há contratos, documentos de referência preenchidos, assinaturas, tabelas comerciais ou dados pessoais reais nesta entrega. O modelo Excel permanece separado do backup do atendimento.

## Trecho normativo do termo

> Este termo registra a comunicação e os dados da ocorrência. A eventual solicitação de ressarcimento será analisada conforme a regulamentação aplicável ao caso, incluindo a Resolução Normativa ANEEL nº 1.000/2021 e o Módulo 9 do PRODIST, aprovado pela Resolução Normativa ANEEL nº 956/2021, quando aplicáveis. O registro não atesta o cumprimento de todos os requisitos nem conclui sobre a responsabilidade da distribuidora.

A revisão não transporta a declaração do documento de referência de que o caso teria cumprido todas as exigências. O enquadramento, inclusive o âmbito do procedimento administrativo de ressarcimento, depende das características do caso. O aplicativo não presume grupo tarifário, requisitos comprovados, causalidade ou responsabilidade.

Fontes oficiais consultadas em 28/11/2026:

- [ANEEL — PRODIST e normas vigentes](https://www.gov.br/aneel/pt-br/centrais-de-conteudos/procedimentos-regulatorios/prodist): informa a RN 1.000/2021 e a substituição da RN 414/2010; identifica a RN 956/2021 como aprovação do PRODIST.
- [ANEEL — Módulo 9, ressarcimento de danos elétricos](https://www2.aneel.gov.br/cedoc/aren2021956_2_8.pdf): referência específica do procedimento. O acesso automatizado direto ao PDF retornou restrição; a identificação foi conferida na fonte oficial indexada e no portal da ANEEL.

## Verificação

`node --test tests/*.test.cjs`: 121 testes. O fluxo `tests/electrical.browser.cjs` usa dados sintéticos, Word, PDF, backup, dois equipamentos, reparo relacionado, duas instalações, histórico, documento compartilhado, duplicidade, versões, página selecionada, protocolo somente ao final, valores zerados e larguras de 320/390 pixels.

Foram executadas também as regressões de seleção de cooperados, propriedades, seleção simplificada de apólice, associação Lar/Aurora/Lar e faturamento. As exportações e evidências de conferência ficam fora do repositório.

Conferência visual: relatório e termo abertos no Microsoft Word 2010 em Modo de Exibição Protegido; PDFs do navegador e renderizações independentes do DOCX conferidos. Na amostra, o relatório teve 10 páginas no Word e 9 no PDF; o termo ficou em uma página nos dois formatos. Capa, ficha, cobertura, seis fotos, laudo selecionado, apuração e cronologia foram conferidos.

A apuração foi aberta no Microsoft Excel 2010 em Modo de Exibição Protegido. A verificação do arquivo final confirmou os quatro totais, honorários pela faixa privada, despesas/adiantamentos e preservação das 13 abas (nove ocultas), estilos, imagens e projeto VBA. Não foram executadas macros nem habilitada edição para recalcular vínculos externos legados. A diferença de paginação entre Word e PDF permanece como característica dos dois formatos.

Esta revisão de implementação não constitui uma publicação; a integração e a publicação devem ser autorizadas e verificadas separadamente.

