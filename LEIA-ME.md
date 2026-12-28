# Omni Ads V4.1 — atualização de análises e relatórios

## Subir no GitHub

No repositório atual controller-rm/Omni_Ads_PWA, branch main, envie estes quatro arquivos para a raiz:
- index.html (substituir)
- app.js (substituir)
- reports.js (novo)
- sw.js (substituir)

NÃO substitua config.js, CNAME, model.js, store.js (já corrigido no GitHub) ou imagens oficiais. Este pacote parte do código publicado em ads.espacoomni.com.br, conferido em 28/12/2026. Nenhuma alteração de OAuth ou planilha é necessária.

Aguarde o GitHub Pages concluir a publicação e abra o site. A barra lateral deve mostrar OMNI ADS · V4.1. Os recursos foram versionados na URL e o PWA atualiza seu cache. Se uma versão antiga ainda aparecer, feche as abas e atualize com Ctrl+F5, ou teste em uma janela anônima. 

## Campos de lançamento

- Receita real da oferta: total atribuído às vendas aprovadas da oferta, após desconto. Campo opcional: vazio calcula vendas × preço praticado; zero informado significa nenhuma receita. Use o mesmo critério de apropriação em todos os registros (ex.: receita de vendas aprovadas).
- Novos clientes (primeira compra): pessoas diferentes que compraram pela primeira vez. Não duplicar uma pessoa em mais de um lançamento. Excluir clientes recorrentes e contatos sem compra. CAC = investimento / novos clientes.
- Receita de vendas posteriores: valor adicional de outro produto/plano atribuído à campanha original, líquido de abatimentos já contabilizados. Ex.: sessão R$ 27, plano R$ 290 com desconto da sessão: receita posterior R$ 263, total R$ 290.

## Relatórios

- Análises com quatro gráficos diferentes, acompanhados de tabelas detalhadas expansíveis: canal (investimento x receita), produto (composição da receita), campanha (saldo positivo/negativo), destino (ROAS com linha de equilíbrio 1x). Receita posterior aparece atribuída ao produto ofertado originalmente, não necessariamente ao produto efetivamente vendido depois.
- Visão geral e Análises possuem PDF / imprimir e Exportar Excel (.xlsx). PDF abre a impressão do navegador; selecione Salvar como PDF. Layout A4 paisagem com filtros, logo, indicadores e gráficos. Excel é um arquivo XLSX real, gerado localmente, com células numéricas e abas. O Excel não inclui gráficos incorporados.
- Os filtros se aplicam aos dados exportados. O orçamento por campanha é total de toda a campanha, tal como na tela; o relatório explica essa exceção. A evolução diária em Excel e PDF contém todo o período, enquanto o gráfico de tela apresenta os últimos 12 dias registrados.
- Não há transferência de dados a terceiros para exportar.

## Validação

Testes locais por simulação do DOM, com o exemplo de investimento 72 / receita 54 / saldo -18 / ROAS 0,75 / ROI -25% / CAC 72, passaram. As quatro visualizações, campos explicativos, filtros e os arquivos XLSX foram verificados; XLSX lido por openpyxl, incluindo data e valores numéricos. Sintaxe JavaScript verificada. 

Não foi possível executar um navegador Chromium funcional no ambiente de desenvolvimento. O layout final, a impressão em PDF e o login real devem ser homologados no site publicado. Não houve escrita em planilhas reais.
