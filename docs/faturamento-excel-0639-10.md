# Excel de apuração e faturamento — revisão 0639.10

Na etapa 7, `Gerar Excel (.xlsm)` cria uma cópia do modelo privado usando os dados atuais do atendimento. Não altera o relatório, a apuração, a apólice, as fotos ou as assinaturas.

## Primeiro uso

1. Abra `Modelo Excel de faturamento`, na etapa 7.
2. Anexe o modelo XLSM preparado para o Fast Track, fornecido separadamente.
3. Confira a indicação `Modelo salvo neste navegador` e clique em `Gerar Excel (.xlsm)`.

O modelo, incluindo a tabela comercial, fica no navegador/dispositivo. `Baixar modelo salvo` permite copiá-lo para outro dispositivo; o backup do atendimento não contém esse modelo. As exportações são cópias independentes. Não publicar modelos reais, tabelas comerciais, assinaturas ou exportações no repositório.

## Cálculo e preenchimento

- A base dos honorários é o total dos prejuízos apurados antes da franquia.
- O perfil privado contém as faixas e seus valores fixos; horas não multiplicam nem limitam os honorários.
- Até R$ 200.000,00, inclusive, usa a faixa correspondente. Acima desse valor, a planilha é gerada com honorários `A definir`.
- Prejuízo zero, seguradora diferente ou data do aviso fora do início previsto na tabela também deixam os honorários a definir. O aviso é a data disponível no atendimento usada para verificar o início da tabela.
- Ausência de identificação mínima do sinistro ou de valores apurados impede somente a geração do Excel e informa o que falta.
- `Produtor APU` recebe uma linha consolidada com o total reclamado e o total apurado; o detalhamento dos materiais permanece no relatório do Fast Track.
- `Indenização` recebe identificação, prejuízo, franquia e líquido do atendimento.
- `Timesheet` recebe sinistro, segurado/cooperado, datas disponíveis e honorários fixos. Não inventa horas trabalhadas ou datas ausentes.
- `Honorários Despesas` recebe seguradora, apólice, identificação, datas, regulador e honorários. Despesas e adiantamentos já preenchidos no modelo são preservados; fórmulas não avaliáveis são recalculadas pelo Excel, sem resultados inventados.

## Preservação do modelo

O exportador altera células mapeadas, caches de resultados e a solicitação de recálculo. Preserva as abas, inclusive ocultas, estilos, imagens, áreas de impressão e o projeto VBA. Não executa macros. O modelo privado preparado tem 13 abas, sendo nove ocultas; sua preparação remove os dados do caso anterior, o cálculo por hora e as datas/minutos aleatórios.

Fórmulas e vínculos legados não relacionados ao faturamento permanecem no modelo. A exportação não corrige referências externas antigas. O Excel pode recalcular fórmulas quando houver edição; a validação visual em Modo de Exibição Protegido não comprova execução de macros.

## Validação

`node --test tests/*.test.cjs` inclui limites de faixas, base antes da franquia, ausência de multiplicador por horas e casos pendentes. Os testes versionados usam valores sintéticos.

`node tests/billing.browser.cjs` usa Playwright e as variáveis `FT_BROWSER`, `FT_BILLING_MODEL` e `FT_OUT`. Modelo e saída devem ficar fora do checkout. Confere exportação, persistência do modelo, reabertura, preservação do atendimento, caso acima do limite, valores incompletos, arquivo inválido e larguras de 320/390 px. A conferência privada deve verificar também as 13 abas, VBA idêntico, fórmulas compartilhadas, despesas e os valores calculados no Excel.
