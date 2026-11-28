# Termo à concessionária — revisão 0639.14

O modelo de Danos Elétricos passa a oferecer, na etapa final, um painel independente para preparar, visualizar e baixar o Termo de Aviso à Concessionária. O painel é opcional: o relatório de regulação e a planilha de faturamento continuam disponíveis sem seu preenchimento.

## Funcionamento

- Reaproveita o cooperado declarante, seu CPF/CNPJ, endereço, sinistro da seguradora e data da ocorrência, sem usar a empresa contratante, o número interno ou a assinatura do regulador como substitutos.
- Permite revisar concessionária, unidade consumidora opcional, protocolo alfanumérico, sua data, observações e comunicação. Os textos editados são preservados; restaurar a sugestão exige uma ação expressa.
- Os itens são selecionados por identificador estável, inclusive após reordenação. As descrições e os danos ajustados no termo ficam separados da apuração. Despesas vinculadas a um equipamento e linhas sem identificação técnica não são selecionadas automaticamente; continuam disponíveis para escolha expressa.
- Reutiliza os mecanismos existentes de assinatura anexada ou desenhada do cooperado do próprio atendimento, ou deixa espaço para assinatura manual. A troca de pessoa impede o uso da assinatura anterior. Gerar o termo não invalida as assinaturas do relatório.
- O comprovante opcional de protocolo permanece no atendimento, sem inserção automática de suas páginas no termo.
- A prévia, o Word editável e o PDF baixado diretamente usam o mesmo conteúdo. Os nomes dos arquivos identificam documento, sinistro e declarante. Nenhum arquivo é enviado à concessionária.
- Seleção, edições, protocolo, anexos e opção de assinatura acompanham o salvamento e o backup. Atendimentos antigos continuam compatíveis. Ficha de risco, instalações, VRs separados, apuração, contratos e modelo de Contingência permanecem preservados.

As pendências aparecem somente no painel. Não há bloqueio da exportação; informações ausentes são identificadas sem inventar dados. A biblioteca de PDF é carregada sob demanda, em versão fixa, assim como já ocorre com a geração Word. Esse primeiro carregamento requer conexão; o conteúdo do atendimento é processado localmente.

## Redação normativa adotada

> Este termo registra a comunicação e os dados da ocorrência. A eventual solicitação de ressarcimento será analisada conforme a regulamentação aplicável ao caso, incluindo a Resolução Normativa ANEEL nº 1.000/2021 e o Módulo 9 do PRODIST, aprovado pela Resolução Normativa ANEEL nº 956/2021, quando aplicáveis. O registro não atesta o cumprimento de todos os requisitos nem conclui sobre a responsabilidade da distribuidora.

Foi mantida e conferida a redação cautelosa já existente no aplicativo. O corpo e o rodapé gerados não reproduzem as referências antigas à REN 414/2010 e à REN 499/2012, nem seus artigos ou prazos. O rodapé contém somente a identificação institucional e a paginação. A comunicação factual não afirma registro prévio quando o protocolo está ausente.

A [página oficial do PRODIST na ANEEL](https://www.gov.br/aneel/pt-br/centrais-de-conteudos/procedimentos-regulatorios/prodist), consultada em 28/11/2026, apresenta a REN 1.000/2021, a revogação da REN 414/2010 e a REN 956/2021 como ato de aprovação do PRODIST. Não foram transplantados artigos, prazos ou declarações de cumprimento do modelo antigo.

Os acessos diretos aos PDFs do CEDOC, inclusive à [publicação indicada no pedido](https://www2.aneel.gov.br/cedoc/retrea202110878.pdf) e ao [Módulo 9](https://www2.aneel.gov.br/cedoc/aren2021956_prodist_modulo_9_v1.pdf), retornaram HTTP 403 nesta sessão. A conferência das referências gerais foi possível pela página oficial; não se declara análise integral desses PDFs indisponíveis.

## Validação e limites

- 146 testes automatizados aprovados.
- Navegador: separação de pessoas e números, seleção parcial e por identificador, reordenação, protocolos com zeros/letras, datas distintas, narrativa editada, assinatura existente/anexada/desenhada/manual, troca de pessoa, salvamento, reabertura, backup e telas estreitas.
- Exportações sintéticas: termo simples, seleção parcial, assinatura manual, ausência de protocolo e 24 equipamentos com descrições extensas; documentos principais de Contingência e Danos Elétricos e planilha Excel sem preenchimento do termo.
- Conferência de conteúdo e renderização do Word e PDF; planilha preservando macros, fórmulas compartilhadas, estilos, abas ocultas, valores e despesas.
- Abertura e inspeção visual de um termo com seleção parcial no Microsoft Word 2010: identificação, protocolo, item, assinatura e rodapé legíveis, em uma página. A inspeção ocorreu em modo protegido; o Office informa falha de ativação. Não foi habilitada edição nesse aplicativo. O texto editável e a ausência de borda na assinatura também foram verificados na estrutura do arquivo.

O novo Word mencionado na resposta “Segue em anexo” não ficou disponível nesta conversa. A estrutura aproveita o termo já existente no aplicativo e as especificações textuais, sem declarar comparação visual com esse anexo ausente.

Todos os atendimentos, assinaturas e documentos usados na validação são sintéticos; os artefatos de conferência e o modelo privado da planilha ficam fora do repositório. Esta revisão é entregue como alteração proposta em PR. A publicação exige a integração à versão principal.
