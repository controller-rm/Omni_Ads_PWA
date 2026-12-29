# Omni Ads V4.8 — indicadores comerciais explicados

## Subir no GitHub

No repositório controller-rm/Omni_Ads_PWA, branch main, envie estes arquivos para a raiz, todos juntos:
- index.html
- app.js
- sw.js
- LEIA-ME.md

Os demais arquivos não mudaram desde a V4.6. Não envie CNAME.txt nem as pastas _backup. A barra lateral deve mostrar OMNI ADS · V4.8; se aparecer a versão antiga, use Ctrl+F5.

## O que mudou na V4.8

- Indicadores comerciais: "Entenda o cálculo" em cada um, com os números do período.
- Aparecem só os indicadores que se aplicam às campanhas do período. Página de vendas ganhou custo por visita e por checkout.
- Custo por etapa usa os lançamentos em que a etapa foi informada (investimento e quantidade dos mesmos dias) e mostra quantos são. Antes, um campo em branco escondia o resultado.
- Orçamento por campanha: explicação e botão Definir orçamento.
- Formulário avisa quando há checkouts ou vendas sem cliques ou visitas, ou números incoerentes. Não preenche nem bloqueia.
- Excel: aba Indicadores em lista, com a base de cada cálculo.

## O que mudou na V4.7

- Investimento × receita total mostra todos os dias do período filtrado (antes, só os últimos 12). A soma das barras é igual à dos cards.
- Valores visíveis em cada barra, na tela e no PDF.
- Opção de agrupar por Dia, Semana (domingo a sábado) ou Mês.
- O gráfico ocupa a largura toda; Indicadores comerciais ficam logo abaixo.

## O que mudou na V4.6

- Novos clientes em branco conta como 0 nos cards, no CAC, em Lançamentos, Análises e Excel. Substitui os avisos de pendência da V4.5.
- A planilha não é alterada: o campo continua em branco até ser preenchido.

## O que mudou na V4.5

- Os cards Novos clientes e CAC mostram o que já foi informado, mesmo com lançamentos pendentes. Nesse caso, a soma é parcial e o CAC é o valor máximo.
- Lançamentos: coluna Novos clientes com sinal (verde = houve, contorno = zero informado, amarelo = falta informar, traço = dia sem venda), total e filtro.
- "Falta informar" abre o lançamento direto no campo.
- Receita de produto com quantidade zero passa a ser contada como lançamento sem quantidade.

## O que mudou na V4.4

- Filtro Período com dois calendários (início e término), atalhos, Cancelar e Aplicar.
- O sistema abre sempre em "Este mês". Limpar volta para "Este mês"; para ver tudo, use "Todo o período".
- Depois de importar uma planilha, o filtro passa para "Todo o período".
- Ao salvar um lançamento com data fora do período exibido, o sistema avisa.

## O que mudou na V4.3

- Configurações > Exportar todos os dados: Excel com Sessões e produtos, Campanhas e Lançamentos, todos os campos e IDs, sem depender dos filtros.
- Configurações > Importar planilha: aceita o arquivo exportado, o modelo preenchido, o backup JSON e a planilha "Omni Ads — Dados" baixada do Google como .xlsx.
- "Atualizar e acrescentar" mantém o que não está no arquivo. "Substituir tudo" deixa os dados iguais aos do arquivo.
- Antes de gravar: conferência com novos, alterados, removidos, totais e erros por linha. Com erro, nada é gravado.
- Antes de gravar, uma cópia dos dados atuais é baixada. A gravação é feita em um único pedido ao Google e conferida em seguida.
- Baixar modelo em branco: listas de opções e instruções de preenchimento.

## O que mudou na V4.2

- Receita sessão: vendas de campanhas com objetivo "Venda de sessões" e receita de sessões dos registros V3.
- Receita produto: vendas das demais campanhas, planos/pacotes/produtos comprados depois da sessão (coluna receitaAdicional) e pacotes dos registros V3. Sessão + produto = receita total.
- Lançamentos: busca sem acento, total por coluna, linhas com conversão em verde, dois cliques para editar e botões sempre visíveis.
- Filtro Sessão / produto usa o nome atual do cadastro. Registros sem produto usam o da campanha, só na tela.
- CAC = investimento ÷ novos clientes. Dia sem venda e em branco vale zero; venda sem novos clientes informados é listada como pendência.
- Dados detalhados e explicações de ROAS, ROI e CAC abrem em janela.

## O que mudou na V4.1.2

- Novo lançamento mostra só o essencial: campanha, data, investimento, etapas do destino, vendas e novos clientes, com receita e resultado calculados na hora.
- Preço praticado, receita com desconto, sessões realizadas, vendas posteriores e observação ficam em "Mais detalhes", que abre sozinho ao editar um registro que use esses campos.
- Investimento começa em branco e é obrigatório; informe 0 se não houve gasto.
- Cálculos, planilha e relatórios não mudaram.

## O que mudou na V4.1.1

- Celular: a página cabe na largura da tela, inclusive o login.
- Imagem de fundo: fundo-oficial.png era pedido pelo programa, mas não existia. Agora é fundo-oficial.jpg, gerado de espaco-omni-marcadagua.png. Sem ele o cache do aplicativo não era instalado.
- PDF da Visão geral: o valor de Receita atribuída voltou a aparecer.
- Formulários: pedem confirmação antes de descartar dados digitados. Se a sessão Google expirar ao salvar, os campos são mantidos e aparece o botão Reconectar ao Google.
- Acabamento: orçamento estourado em vermelho, "Nova campanha", subtítulo por tela, ícones SVG e rodapé do formulário.

## Campos de lançamento

- Receita real da oferta: total atribuído às vendas aprovadas da oferta, após desconto. Campo opcional: vazio calcula vendas × preço praticado; zero informado significa nenhuma receita. Use o mesmo critério de apropriação em todos os registros (ex.: receita de vendas aprovadas).
- Novos clientes (primeira compra): pessoas diferentes que compraram pela primeira vez. Não duplicar uma pessoa em mais de um lançamento. Excluir clientes recorrentes e contatos sem compra. CAC = investimento / novos clientes.
- Receita de vendas posteriores: valor adicional de outro produto/plano atribuído à campanha original, líquido de abatimentos já contabilizados. Ex.: sessão R$ 27, plano R$ 290 com desconto da sessão: receita posterior R$ 263, total R$ 290.

## Relatórios

- Análises com quatro gráficos diferentes, acompanhados de tabelas detalhadas expansíveis: canal (investimento x receita), produto (composição da receita), campanha (saldo positivo/negativo), destino (ROAS com linha de equilíbrio 1x). Receita posterior aparece atribuída ao produto ofertado originalmente, não necessariamente ao produto efetivamente vendido depois.
- Visão geral e Análises possuem PDF / imprimir e Exportar Excel (.xlsx). PDF abre a impressão do navegador; selecione Salvar como PDF. Layout A4 paisagem com filtros, logo, indicadores e gráficos. Excel é um arquivo XLSX real, gerado localmente, com células numéricas e abas. O Excel não inclui gráficos incorporados.
- Os filtros se aplicam aos dados exportados. O orçamento por campanha é total de toda a campanha, tal como na tela; o relatório explica essa exceção. A evolução diária em Excel e PDF contém todo o período, enquanto o gráfico de tela apresenta os últimos 12 dias registrados.
- Não há transferência de dados a terceiros para exportar.

## Validação da V4.1

Testes locais por simulação do DOM, com o exemplo de investimento 72 / receita 54 / saldo -18 / ROAS 0,75 / ROI -25% / CAC 72, passaram. As quatro visualizações, campos explicativos, filtros e os arquivos XLSX foram verificados; XLSX lido por openpyxl, incluindo data e valores numéricos. Sintaxe JavaScript verificada. 

Não foi possível executar um navegador Chromium funcional no ambiente de desenvolvimento. O layout final, a impressão em PDF e o login real devem ser homologados no site publicado. Não houve escrita em planilhas reais.
