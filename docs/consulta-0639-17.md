# Consulta de cooperados · 0639.17

Abra a etapa 1 e confira o nome do arquivo, o horário de atualização, o SHA-256 e a quantidade de bases reconhecidas. Em **Cadastros e registros por base**, confira os registros detalhados, referências e linhas ignoradas.

O aplicativo reprocessa localmente o HTML guardado pelo importador anterior. Se o navegador só tiver o índice ou se o arquivo ainda tiver seis bases, clique em **Atualizar base por HTML** e selecione a versão completa. O nome do arquivo pode variar. A consulta lê os dados sem executar os scripts do arquivo.

Pesquise por nome ou por código do produtor Avivar. Use os filtros de empresa e atividade para separar homônimos. Confirme o local principal e acrescente somente as instalações da mesma propriedade. Confira no histórico qual versão se aplica. Uma referência sem detalhes remete à planilha indicada.

O quadro do tópico 1 mostra os dados próprios de cada base. A associação da apólice requer vínculo compatível com a base e a atividade. Confira os dados da apólice ao trocar de local. As referências de endosso, a produção anual, os lucros cessantes e os valores unitários não compõem as somas dos VRs.

## Testes

Execute `node --test tests/*.test.cjs`. Para testar a interface, configure Playwright, `FT_BROWSER` com o caminho do navegador e `FT_OUT` com uma pasta de saída fora do repositório. Execute `node tests/nine-bases.browser.cjs`. O teste usa apenas dados fictícios. A variável opcional `FT_DOCX_LIB` aponta para uma cópia local da biblioteca docx 8.5.0.
