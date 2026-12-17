# Testes

Verificação automática dos caminhos críticos. Roda **sem navegador e sem
internet**: os scripts do sistema são carregados num jsdom, e o Supabase é
simulado por um objeto que registra tudo que *seria* enviado ao banco.

## Rodar

```bash
cd testes
npm install jsdom
node smoke.js
node campos-novos.js
node relatorio-clientes.js
```

Saída esperada: `37 de 37`, `18 de 18` e `23 de 23` verificações passaram.

O `relatorio-clientes.js` cobre o relatório de clientes: filtros de etapa,
estado e cidade, a dependência da cidade em relação ao estado, as quatro
ordenações, as colunas da folha e a exportação para Excel.

As três suítes carregam também o `assets/js/segmentos.js`, o
`assets/js/produtos.js` e o `assets/js/ordenacao.js` (a ordem dos arquivos
no array `arquivos` de cada uma é a mesma do `index.html`). Os **segmentos do
negócio** ainda não têm suíte própria em jsdom: eles foram verificados em
navegador de verdade (cadastro por funil, chips no cartão, seletor com vários
marcados, filtro segmento/estado/cidade, exclusão de segmento em uso e a
gravação no Supabase, inclusive com o banco ainda sem as tabelas novas).

O mesmo vale para a **tabela de preços** (`produtos.js`): linhas e sublinhas,
os três preços, a anotação particular, a lista de produtos no pedido, o aviso
de preço fora da faixa, a linha do produto na ficha em PDF e o relatório de
produtos foram verificados em navegador. Ao mexer nessas partes, confira esses
caminhos na mão — ou escreva a suíte, seguindo o modelo do
`relatorio-clientes.js`.

A **ordenação por etapa** (`ordenacao.js`) também foi verificada em navegador:
cada critério isolado, os critérios somados na ordem em que são marcados, o
sentido de cada um, a independência entre as colunas, o "último pedido" só onde
há pedido, a volta para a ordem manual e a gravação no `localStorage`.

A **via do cliente da ficha do pedido** (botão *PDF cliente*) e o **nome
automático do arquivo** também foram verificados em navegador de verdade
(Chromium): a via do cliente sai sem logo, representante, nome do funil,
comissão, linha do produto, dados bancários e autor de comentário; as duas vias
trocam o título da página para `<cliente> pedido <nº>` só durante a impressão
(e devolvem depois); a página sai com `@page{margin:0}` e a margem repetida em
toda folha; pedido com 45 itens quebra direito em duas páginas; e a data só com
dia (`2026-10-14`) aparece como 14/10, não 13/10. As suítes em jsdom continuam
abrindo a ficha sem dizer a via, o que cai na via do fornecedor — por isso elas
não mudaram.

O relatório **Produtos vendidos** foi verificado em navegador (20 verificações):
médio pela quantidade (1 a R$ 100 + 9 a R$ 150 = R$ 145), preço em branco fora
do médio/menor, junção de "Frete"/"FRETE " e de espaços sobrando em Fora do
cadastro, ordem por linha/sublinha, total igual ao de Vendas e sem o frete FOB,
caixinhas, períodos, Excel (openpyxl) e cartões no celular.

**Frete, transportadoras, formas de pagamento e Orçamento** foram verificados
em navegador de verdade (60 verificações): menu Cadastros (Segmentos e Produtos
continuam abrindo), planilha renomeada; transportadoras (obrigatório, sem
repetir, editar, excluir); formas de pagamento (prazos padrão, digitação
arrumada, sem repetir, Enter, ×, chave PIX); no pedido, cada forma com o seu
detalhe, "+ Novo prazo" e "+ Nova transportadora" direto do pedido (por cima),
CIF/FOB/Retira, total a pagar com frete; vendas e comissão sem frete; pedido
antigo mantém o texto; cópia da transportadora apagada continua no pedido;
ficha/PDF do cliente e do fornecedor (pdftotext), Orçamento abrindo o WhatsApp
do cliente com a mensagem exata, Efetivar com o frete detalhado; CIF + PIX e
FOB + cartão; recarregar; banco sem o SQL (janelas travadas); celular. A parte
do banco (Supabase simulado, 18 verificações): só a diferença vai, apaga antes
de gravar, sem as tabelas não trava nem repete aviso, sem as colunas novas o
pedido vai como texto, o SQL antigo do frete continua avisando.

Os **Preços do cliente** foram verificados em navegador de verdade (43
verificações) com dois clientes de nome parecido ("SAINT LEEZ" e "Saint Leez"):
cada um puxa só o próprio preço no pedido; produto sem preço fica em branco;
trocar o produto do item tira o preço que veio sozinho e mantém o digitado;
digitar o nome inteiro também puxa; pedido já lançado não muda; janela por linha
e sublinha, aviso de fora da faixa, Enter para o próximo, busca; nada grava antes
do Salvar do cadastro e sair sem salvar pergunta; cliente novo; excluir produto
ou cliente leva os preços; um preço só por cliente+produto; continua depois de
recarregar; sem a tabela no banco a janela trava com o aviso do SQL; celular em
tela cheia com campos de 16px. A parte do banco foi verificada com o Supabase
simulado (15 verificações: só a diferença vai, apaga antes de gravar, sem a
tabela não trava nada nem repete aviso, erro de leitura não derruba o CRM, ordem
dentro da sincronização). No computador, pedido, ficha, relatórios, agenda e
tela do negócio saíram idênticos pixel a pixel; só o cadastro mudou (a parte
nova).

Em dezembro/2026 as três suítes daqui foram postas em dia: a lista `arquivos`
ganhou os arquivos novos (`pdf-pedido.js`, `vendas-periodo.js`, `celular.js`,
`precos-cliente.js`) e o Supabase simulado do `smoke.js` aprendeu `.range()`
(leitura em páginas). Voltaram a passar 37, 18 e 23.

O **pedido, a ficha, os relatórios e a agenda no celular** (parte 3) foram
verificados em navegador de verdade a 390px e 360px (49 verificações): janelas
na tela toda, sem faixa vazia; nada saindo pelo lado; campos com 16px; salvar
pedido; botões da aba Pedidos tocáveis; itens da ficha e as tabelas dos três
relatórios virando cartões com o rótulo certo em cada campo, inclusive depois
de trocar período, agrupamento, ordem, filtro e via da ficha; baixar o PDF;
períodos em 2 fileiras; ao rolar o relatório, filtros subindo e título/botões
parados; agenda com Hoje/Amanhã/Período numa fileira e abrindo o negócio. No
computador (1440px) pedido, aba Pedidos, ficha (2 vias), relatórios, agenda e
período saíram idênticos pixel a pixel; e o PDF de impressão dos relatórios e
da ficha (gerado em A4) saiu igual ao de antes do celular — só muda o horário
do "Emitido em". Também conferido: numa tela de celular em modo impressão a
tabela continua tabela.

A **tela do negócio e o cadastro no celular** (parte 2) foram verificados em
navegador de verdade a 390px: janela em tela cheia; as 3 abas do histórico
cabendo; a lista de etapas trocando o negócio de etapa; a tela rolando inteira
com o X sempre visível; registrar atividade; os botões do rodapé do cadastro
inteiros na tela; nenhum campo espremido; salvar o cadastro; e a caixinha de
confirmação continuando pequena. No computador, tela do negócio, cadastro,
agendar, relatório e confirmação saíram idênticos pixel a pixel.

O **funil no celular** (parte 1) foi verificado em navegador de verdade a
390px e 360px, com 16 negócios, nomes compridos, segmentos e atividades:
ferramentas recolhidas e o *Mais* abrindo tudo (e contando filtro ligado);
fileira de etapas levando até a etapa, marcando a etapa ao deslizar e presa no
topo ao rolar; nenhum nome cortado no meio; página sem rolagem para o lado;
cartão e botão flutuante abrindo as janelas certas. No computador (1440px) as
imagens antes/depois saíram idênticas pixel a pixel.

O **PDF baixado, o Frete e o "Efetivar pedido"** foram verificados em
navegador de verdade, com o PDF lido de volta (`pdftotext`, `pdfinfo`,
`pdfimages`): nome do arquivo `<razão social> <AAAAMMDD>` nas duas vias (e o
nome fantasia quando falta a razão social); via do fornecedor com logo,
representante, linha do produto, banco, frete e comentários com autor; via do
cliente sem nada disso — nem nos metadados, nem imagem; pedido de 45 itens em 3
páginas com o cabeçalho da tabela e o número da página repetindo; frete gravado
no pedido, editado e mantido depois de recarregar; o botão abre
`web.whatsapp.com/send` no 554799026317 com a mensagem exatamente no formato
combinado e baixa a via do fornecedor; aviso antes de mandar pedido sem
pagamento/frete/e-mail. A gravação do frete com e sem a coluna no banco
(`gravarPedidos()`) foi testada com um Supabase falso.

As **janelas que não fecham com clique fora nem Esc** foram verificadas em
navegador de verdade, uma por uma (cliente, negócio, pedido, agendar, ficha,
relatório, agenda, período da agenda, tabela de preços, segmentos, meus dados,
confirmação e pergunta): clique fora em três cantos, selecionar texto e soltar
o mouse fora, Esc — a janela continua aberta e o texto digitado continua lá; o X
(ou Cancelar) fecha. Os menus ainda fecham com clique fora e Esc.

O **"Vendas" da barra de cima** (`vendas-periodo.js`) foi verificado em
navegador de verdade (Chromium) com pedidos em meses diferentes, ativos e do
histórico: período padrão = mês corrente; soma do atual + antigos do mês;
atalhos *mês passado* e *este ano*; De/Até livres, vazios e invertidos; busca
do funil; pedido novo entrando na hora; volta ao mês corrente ao recarregar; o
total antigo e o pedido ativo de cada negócio sem mudança. A leitura em páginas
(`lerTudo()` do `banco.js`) foi testada com o `supabase.js` embutido e um
servidor falso que corta em 1000 linhas: 2345 linhas lidas em 3 páginas, sem
repetir nem pular, filtros e ordem mantidos.

O `campos-novos.js` cobre a mudança da ficha do cliente: campos removidos,
inscrição estadual, responsável da empresa, dados bancários, etapa automática,
a ficha em PDF e o caso do banco que ainda não recebeu o
`banco/atualizar-campos.sql`.

## O que é coberto

**Modo arquivo** (sem login, dados do `.json`)
- abertura, marca aplicada, remoções pedidas pelo dono
- `uid()` gerando UUID
- cadastro de cliente: validação, numeração, cidade travada sem estado
- atividades e comentários
- pedidos: pedido atual único, totais, comissão, percentual com vírgula
- ficha em PDF: conteúdo, comissão opcional, isolamento da impressão
- agenda: hoje / amanhã / atrasadas / período
- relatório: soma do período e planilha
- arrastar cartão respeitando a posição do marcador
- leitura de arquivos antigos e conserto de arquivo inconsistente
- regras de senha

**Modo banco** (Supabase simulado)
- carga pelo caminho real de abertura
- cliente + negócio virando um cartão só, guardando os dois ids
- gravação enviando **apenas** o que mudou
- vínculos corretos (atividade→negócio, comentário→pedido)
- ordem das operações no lançamento de pedido
- exclusões

## Por que vale manter

Os quatro bugs mais chatos do projeto foram achados aqui, não em produção:

1. arrastar cartão caindo sempre no fim da coluna;
2. `migrar.js` estourando por índice de `legacy_id` ausente e `ON CONFLICT` com
   índice parcial;
3. senha do banco com símbolos quebrando a conexão;
4. sincronização marcando cliente e negócio como alterados juntos.

## Ao adicionar recurso

Acrescente um bloco `t("descrição", () => { ... })` (ou `await ta(...)` se for
assíncrono) na seção correspondente. As funções internas do sistema ficam
disponíveis em `w.__x` — veja a lista no fim de `montar()`.

## Limitações honestas

- **Não substitui olhar a tela.** jsdom não calcula layout: não pega cor errada,
  texto cortado nem elemento fora de lugar.
- **Não fala com o Supabase real.** Erros que só aparecem contra o servidor de
  verdade (política de RLS mal escrita, coluna com nome diferente) passam
  batido. Teste no ar depois de publicar.
- Um Postgres local ajuda a testar `banco/schema.sql` e `banco/migrar.js` de
  verdade: `apt-get install postgresql`, criar um schema `auth` com a tabela
  `users` e a função `auth.uid()`, e rodar o `schema.sql`.
