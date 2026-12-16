# Excel de apuração e faturamento — revisão 0639.19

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
- `Timesheet` recebe os identificadores e as datas disponíveis. Em sete atividades, o Excel sugere estimativas de minutos em múltiplos de cinco e as recalcula quando a planilha é recalculada. Confira antes de usar. Para registrar o tempo efetivo, substitua a fórmula pelos minutos verificados. B13 (deslocamento) e B15 (envio da ata) ficam livres para preenchimento manual.
- As colunas auxiliares classificam as horas administrativas e técnicas. E24 mostra uma referência para os tempos estimados. O valor a pagar vem de `Honorários Despesas` e independe dos minutos.
- A apólice do atendimento preenche E5 de `Honorários Despesas`. As referências de apólice em `Adendo` e `Rel. Final (2)` acompanham essa célula quando as abas estão presentes.
- `Honorários Despesas` recebe seguradora, apólice, identificação, datas, regulador e honorários. Despesas e adiantamentos já preenchidos no modelo são preservados; fórmulas não avaliáveis são recalculadas pelo Excel, sem resultados inventados.

## Preservação do modelo

O exportador atualiza as células mapeadas e solicita o recálculo. Mantém as 13 abas, nove delas ocultas, as colunas auxiliares, os estilos, as imagens, as áreas de impressão e o projeto VBA. Não executa macros. As linhas de datas, atividades e subtotais do Timesheet ficam visíveis. O gerador também aplica as fórmulas de tempo ao exportar com o modelo privado anterior já salvo no navegador.

Fórmulas e vínculos legados não relacionados ao faturamento permanecem no modelo. A exportação não corrige referências externas antigas. O Excel pode recalcular fórmulas quando houver edição; a validação visual em Modo de Exibição Protegido não comprova execução de macros.

## Validação

`node --test tests/*.test.cjs` inclui limites de faixas, base antes da franquia, ausência de multiplicador por horas e casos pendentes. Os testes versionados usam valores sintéticos.

`node tests/billing.browser.cjs` usa Playwright e as variáveis `FT_BROWSER`, `FT_BILLING_MODEL` e `FT_OUT`. Modelo e saída devem ficar fora do checkout. Confere exportação, persistência do modelo, reabertura, preservação do atendimento, caso acima do limite, valores incompletos, arquivo inválido e larguras de 320/390 px. A conferência privada deve verificar também as 13 abas, VBA idêntico, fórmulas compartilhadas, despesas e os valores calculados no Excel.
