# Imagem de localização · 0639.16

Em **Local, ocorrência e cobertura**, nos relatórios de Contingência e Danos Elétricos, use **Windows + Shift + S** para capturar a parte desejada do mapa. Volte à etapa 2 e clique em **Colar print da tela** ou pressione **Ctrl + V**. Se o navegador bloquear a leitura pelo botão, use o atalho. Também é possível selecionar uma imagem do dispositivo ou arrastá-la para a mesma área.

Uma nova captura substitui a anterior depois de processada. Confira a prévia e ajuste o enquadramento. O mapa aparece no tópico 1, antes do quadro do cooperado, e fica fora da numeração das fotos dos danos.

O processamento ocorre no dispositivo. A captura integra o rascunho e o backup do atendimento. Trate esses arquivos como privados.

## Verificação

Execute `node --test tests/*.test.cjs`. Para o teste de navegador, use Playwright, defina `FT_BROWSER` com o executável do Chrome ou Edge, `FT_OUT` com uma pasta externa ao repositório e `FT_DOCX_LIB` com uma cópia local de `docx@8.5.0/build/index.umd.js`. Execute `node tests/location-image.browser.cjs` em ambiente de teste. O teste grava uma captura sintética e texto na área de transferência.

O teste usa uma região da tela do navegador com um mapa simulado. Exercita o botão e Ctrl + V, seleção de arquivo, arraste, troca e remoção, texto comum, leitura bloqueada, imagem inválida, salvamento, reabertura, backup e exportações. Para conferir o recorte nativo do Windows, repita o procedimento do primeiro parágrafo com uma área de teste sem dados pessoais.
