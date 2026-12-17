# CRM — Gustavo de Oliveira · Consultoria e Representação

Kanban de clientes que grava tudo em **um arquivo `.json` na pasta do seu computador**.
Nada vai para a internet: o arquivo é seu, e é ele que você leva ao trocar de máquina.

> **Atenção:** a partir da versão com login, o sistema usa o banco na nuvem.
> Este arquivo descreve também o modo antigo (arquivo .json), que continua
> disponível como emergência. Veja `COMO-USAR-AGORA.md`.

## Como abrir

1. Descompacte a pasta em algum lugar fixo (ex.: `Documentos\CRM`).
2. Dê dois cliques em **`index.html`**.
3. Use **Chrome, Edge ou Opera**. (No Firefox e no Safari o navegador não deixa gravar direto
   em arquivos; o CRM continua funcionando, mas salvando dentro do navegador — nesse caso use
   Exportar/Importar como backup.)

## Primeira vez

Na tela inicial:

- **Criar novo arquivo de dados** → escolha a pasta e o nome (sugestão: `crm-dados.json`).
- **Abrir arquivo existente** → se você já tem um `.json`, inclusive **o da versão antiga**:
  ele é lido e convertido sem perder nenhum cliente, atividade ou ordem das etapas.

Depois disso o CRM reabre sozinho no mesmo arquivo. Só na primeira vez após reiniciar o
navegador ele pede um clique em **Reconectar** — é uma exigência de segurança do navegador.

## Como os dados são salvos

- Toda alteração é gravada no arquivo automaticamente (com um atraso de ~0,2s).
- `Ctrl + S` força a gravação na hora.
- O chip no topo direito mostra em qual arquivo você está gravando; **trocar** muda de arquivo.

## Trocar de computador

Duas formas, escolha a que preferir:

1. **Levar o arquivo**: copie o `crm-dados.json` (pendrive, Drive, Dropbox) e, na outra
   máquina, abra o CRM e use *Abrir arquivo existente*.
2. **Exportar / Importar**: botão **Exportar** baixa um `crm-backup-AAAA-MM-DD.json`.
   Na outra máquina, **Importar** carrega esse arquivo. Importar substitui o funil atual,
   então ele pede confirmação antes.

Dica: se apontar o arquivo para uma pasta sincronizada (OneDrive, Google Drive, Dropbox),
você tem backup automático. Só não deixe o CRM aberto em dois computadores ao mesmo tempo.

## O que dá para fazer

**No funil**
- Arrastar cartões entre etapas; renomear, reordenar e excluir etapas.
- Buscar por nome, CNPJ, telefone, cidade, produto ou pessoa de contato.
- Filtrar por Em andamento / Ganhos / Perdidos.
- Total em R$ por etapa e no funil inteiro (soma o **pedido atual** de cada negócio).
- **No celular** o funil se ajeita sozinho: ferramentas recolhidas no botão
  **Mais** (com o número de filtros ligados), fileira de etapas para pular de
  uma para outra, uma etapa por tela deslizando para o lado, cartões maiores
  com o nome inteiro e o **Adicionar negócio** flutuante. As janelas grandes
  abrem em tela cheia; na tela do negócio as etapas viram uma lista e o
  editar/fechar ficam sempre à mão. Nos relatórios e na ficha do pedido as
  tabelas viram cartões (nome do campo em cima do valor), sem rolar para o
  lado; a impressão e o PDF continuam iguais aos do computador.
- **Vendas do período**, na barra de cima ao lado do total: soma **todos os
  pedidos** — o atual e os antigos do histórico — com data dentro do período.
  Abre sempre no mês corrente (dia 1 ao último dia); no botão do calendário dá
  para trocar (*Este mês*, *Mês passado*, *Este ano* ou **De/Até** livre) e ver
  quantos pedidos entraram. Segue a busca e os filtros de segmento, estado e
  cidade.

**Clique com o botão direito em um cartão**
- Abrir negócio, editar empresa;
- Agendar WhatsApp, visita, ligação, reunião, e-mail, proposta ou nota;
- Abrir a conversa no WhatsApp;
- Marcar ganho/perdido ou excluir.

**Cadastro da empresa** (botão *Adicionar negócio* ou *Editar empresa*)
Dados básicos (nome, CNPJ, razão social, categoria, origem, responsável, setor, descrição),
negócio no funil (etapa, valor, data de início), privacidade, contatos (e-mail, WhatsApp,
telefone, celular, fax, ramal, site), endereço completo, produtos e serviços, pessoas da
empresa e redes sociais.

- O **CNPJ**, telefones e **CEP** têm máscara automática.
- Ao sair do campo CEP, o endereço é preenchido sozinho (usa o ViaCEP; se estiver sem
  internet, basta digitar à mão).
- Categoria, origem, setor, responsável e produtos guardam o que você digita e passam a
  aparecer como sugestão nos próximos cadastros.

**Ordenar cada etapa** (botão *Ordenar*, embaixo do nome da coluna)
Cada etapa tem a sua ordenação, independente das outras: **estado**, **cidade**,
**segmento em destaque** (você escolhe qual segmento sobe; vale mesmo para quem
tem mais de um), **data de cadastro** e, nas etapas com pedido lançado, **data
do último pedido** — começando pelos mais antigos, para você ir chamando quem
não compra há mais tempo. Dá para marcar vários: valem na ordem em que você
marcar (1, 2, 3). A tirinha embaixo do nome da etapa mostra o que está valendo e
tem um **x** para voltar à ordem manual. Fica guardado no navegador e não altera
nenhum dado.

**Ordem dos cartões**
Arraste o cartão para cima ou para baixo **dentro da mesma coluna** para definir a
prioridade. Uma linha roxa mostra onde ele vai entrar. A ordem fica salva no arquivo,
então ela volta igual quando você reabrir ou migrar de computador. Arrastando para outra
coluna, ele também entra na altura em que você soltar.

**Segmentos** (menu *Cadastros* da barra)
Cada funil tem a sua própria lista de segmentos — no funil da PRICOREL pode ser
*Sublimação*, *Esporte*, *Confecção*; no da NST Print pode ser outra lista, ou
nenhuma. Em *Segmentos* você escreve o nome, escolhe uma das 8 cores e clica em
*Adicionar segmento*. Na lista de baixo dá para editar ou excluir; ao excluir um
segmento que está em uso, o sistema avisa quantos negócios usam e, se você
confirmar, ele só sai desses negócios — nada mais é apagado.

**Segmento no cartão**
- No pé do cartão aparece **+ adicionar segmento**. Clique e marque quantos
  quiser (dá para marcar mais de um sem fechar a janelinha).
- Quem já tem segmento mostra as etiquetas coloridas lado a lado, com um **x**
  em cada uma para tirar aquele segmento e um **+** para acrescentar outro.
- Negócio sem segmento continua funcionando normalmente — é opcional.

**Filtrar o funil** (barra logo abaixo da busca)
- **Segmento**: marque um ou vários. Marcando vários, aparece quem tiver
  **pelo menos um** deles.
- **Estado** e **Cidade**: a cidade só oferece as do estado escolhido.
- Os três filtros valem juntos, e o filtro só esconde cartões na tela — nenhum
  dado é alterado. *Limpar filtros* volta tudo.

**Produtos** (menu *Cadastros* da barra)
A sua tabela de preços, uma para cada funil. Você monta em três níveis: **linha**
(Papel para sublimação), **sublinha** (Fast Dry, High Tack) e **produto**. Cada
produto tem **preço mínimo (vermelho)**, **médio (marrom)** e **máximo (verde)**,
sempre **por unidade do que você vende** — a bobina, o galão, o pacote; o que a
unidade contém (100 metros, 1 litro) entra no nome do produto.

- O **lápis** edita o produto; ali dentro tem a **Anotação — só para você**:
  texto livre que fica guardado e **não aparece** no pedido, na ficha em PDF,
  no relatório nem na planilha.
- A **lixeira** exclui. Excluindo uma linha, os produtos dela não somem: ficam
  em *Sem linha*, no topo, para você reorganizar.
- A busca acha por produto, linha ou sublinha.

**Preços do cliente** (no cadastro do cliente)
O preço que você combinou com cada cliente, produto por produto, dentro da sua
faixa de mínimo e máximo. O botão *Preços do cliente* abre todos os produtos do
funil (por linha e sublinha), com o mínimo, médio e máximo ao lado e um campo
para o preço daquele cliente; em branco = sem preço combinado. Preço fora da
faixa fica marcado em vermelho, mas pode. Os preços gravam junto com o
**Salvar** do cadastro. Cada preço fica preso ao cliente e ao produto (não ao
nome), então um cliente nunca pega o preço de outro.

**Produto no pedido**
No item do pedido, o campo do produto filtra enquanto você digita, e a setinha
do lado abre a lista inteira, separada por linha e sublinha, com a faixa de
preço de cada um. Abaixo do campo aparece a faixa do produto escolhido. Ao
escolher o produto, o **preço combinado com o cliente** do negócio já vem
preenchido; sem preço combinado, fica em branco para você digitar. Pedido já
lançado não muda quando você altera os preços do cliente. Se o preço ficar fora
da faixa, o CRM avisa ao salvar e você confirma — **o aviso nunca bloqueia**,
porque cada cliente tem a sua negociação.

**Relatórios** (botão na barra)
Abre um menu com os relatórios disponíveis.

- **Produtos vendidos**: no período escolhido, por produto, quantidade vendida,
  preço médio (pela quantidade), maior e menor preço e total vendido, por linha
  e sublinha. Itens fora do cadastro aparecem no fim (entram nos totais, que
  batem com o de Vendas); preço em branco não entra no médio/maior/menor; o
  frete não entra.

- **Vendas e comissões**: escolha o período no calendário (ou use os atalhos:
  este mês, mês passado, últimos 30/90 dias, este ano, tudo). Ele traz todos os
  pedidos do período agrupados por cliente, com data, número do pedido, forma de
  pagamento, valor da venda, o percentual e o valor da comissão — com subtotal por
  cliente e o total geral. Dá para desmarcar *Agrupar por cliente* e ver como lista
  corrida.
- **Produtos**: a sua tabela de preços do funil, agrupada por linha e sublinha,
  com mínimo, médio, máximo e a margem entre eles. É só o que está cadastrado —
  não entra nada de venda. Filtra por linha, ordena por nome ou por preço, e sai
  em PDF ou Excel.
- **Imprimir / Salvar PDF**: abre a impressão do navegador já com a folha formatada
  em A4, com a logo no cabeçalho. No destino, escolha *Salvar como PDF*.
- **Excel**: baixa a mesma informação em planilha, com totais no rodapé.

**Hoje / Amanhã** (botões na barra, ao lado da busca)
Abrem o painel com as atividades agendadas do dia. O botão mostra o número de pendências.
Em *Hoje* aparece primeiro a seção **Atrasadas**, com o que passou do prazo. Em cada item
você pode marcar *Finalizar*, abrir a conversa no WhatsApp ou clicar para abrir o negócio.

**Pedidos** (aba dentro da tela do negócio)
Registra o que o cliente efetivamente fechou.

- **Pedido atual**: sempre um só. Ao lançar um novo, o anterior desce sozinho para o
  histórico — nada é apagado.
- **Novo pedido**: informe a data, e monte os itens com **produto, quantidade e preço
  unitário**. O subtotal de cada linha e o total do pedido são calculados na hora.
  O botão **+ Adicionar item** cria uma nova linha (`Enter` em qualquer campo também).
  A **forma de pagamento** é um campo livre — escreva do seu jeito ("28/56 dias",
  "Pix à vista com 5%", "boleto para 30").
- **Histórico de pedidos**: todos os anteriores, com um seletor de ordenação por
  data, número do pedido ou valor (crescente e decrescente), a soma do que já foi
  fechado, e cada pedido expandindo para mostrar os itens.
- **Comissão (%)**: informe o percentual no pedido e ele mostra os dois valores —
  **Total do pedido** e **Total comissão** —, tanto na hora de lançar quanto no card do
  pedido. No topo da aba fica o acumulado do cliente: quantos pedidos, total fechado e
  comissão gerada. Aceita vírgula (3,5) e o histórico pode ser ordenado por comissão.
- **PDF do pedido — duas vias**: no rodapé do pedido há dois botões.
  - **PDF fornecedor** gera a *ficha do pedido* para mandar para a empresa
    faturar. Ela traz o cabeçalho com logo, número, data e representante, os
    dados cadastrais do cliente (dados básicos, bancários, contato e endereço de
    faturamento), a tabela de itens com a linha do produto e os totais, a forma
    de pagamento, os comentários do pedido e espaço para assinatura.
    A sua **comissão fica de fora por padrão** — tem uma caixa para incluir, caso
    a ficha seja de uso interno.
  - **PDF cliente** gera a via para mandar ao cliente, **sem nada que mostre a
    consultoria**: sem logo, representante, nome do funil, comissão, linha do
    produto, dados bancários nem autor dos comentários. Só dados do cliente,
    produto, quantidade, preço, totais, pagamento e comentários (dá para
    desmarcar). Dentro da ficha dá para trocar de via no seletor do topo.
  - Na ficha, **Baixar PDF** monta o arquivo no próprio CRM e baixa direto com
    o nome **`<razão social> <AAAAMMDD de hoje>`** (ex.:
    `SAINT LEEZ COMPANY LTDA 20261209.pdf`; sem razão social, usa o nome
    fantasia). **Imprimir** abre a impressão do navegador, para papel.
  - **Efetivar pedido** (botão verde, na via do fornecedor): baixa a **via do
    fornecedor** e abre o WhatsApp Web na conversa do fornecedor
    (+55 47 9902-6317) com a mensagem pronta — pedido, pagamento, frete,
    transportadora, e-mail para NF/boletos (com cópia para o seu) e
    observações (os comentários do pedido). É só arrastar o PDF e apertar
    Enter. Número e e-mail de cópia ficam em `assets/js/config.js`.
  - **Orçamento** (botão verde, na via do cliente): baixa a **via do cliente**
    e abre o WhatsApp **do cliente** (o WhatsApp do cadastro; sem ele, o
    celular ou o telefone) com o orçamento pronto: itens, total, pagamento
    (no PIX: chave, banco e favorecido), frete numa parte separada e
    **TOTAL A PAGAR** (no FOB, **TOTAL A PAGAR COM FRETE**).
- **Pagamento** em cada pedido: PIX (escolhe a chave), Dinheiro, Cartão de
  crédito (à vista até 12x) ou Boleto (escolhe o prazo). As chaves PIX e os
  prazos de boleto você cadastra em *Cadastros › Formas de pagamento* (cada
  funil tem os seus); dá para criar um prazo ou uma chave nova direto do pedido.
- **Frete** em cada pedido: **CIF** (o cliente paga direto à transportadora, na
  entrega; valor opcional), **FOB** (você orça, vai na nota e o cliente paga no
  1º boleto — ou junto no pagamento, se não for boleto) ou **Retira na
  fábrica**, mais a transportadora (cadastro em *Cadastros › Transportadoras*,
  cada funil com as suas). **O frete nunca entra nas vendas nem na comissão**;
  no FOB ele soma no **total a pagar** do cliente (ficha, PDF e mensagem).
  Pedidos antigos continuam com o texto que já tinham.
- **Comentários em cada pedido**, igual às atividades: prazo de entrega, combinação de
  frete, atraso da transportadora, o que for.
- Você pode **editar** um pedido depois (mantém o número e os comentários) ou excluí-lo.
  Se excluir o pedido atual, o mais recente do histórico volta a ser o atual.
- Os produtos digitados nos pedidos viram sugestão nos próximos.

**Tela do negócio** (clique no cartão)
- Etapas em sequência, com o tempo parado na etapa atual; clique na etapa para mover.
- Perdido / Em andamento / Ganho e classificação por estrelas.
- Registrar atividade: Nota, E-mail, Ligação, WhatsApp, Proposta, Reunião, Visita — com
  prazo e opção de já marcar como concluída.
- Histórico com prazo, atraso destacado em vermelho e caixa *Finalizar*.
- **Comentários em cada atividade**: no rodapé da atividade, ao lado de *Excluir*, o botão
  *Comentários* abre a conversa daquela atividade. É onde você escreve o resumo do que
  aconteceu — como foi a visita, o que o cliente respondeu no WhatsApp, o que ficou
  combinado. Vale para qualquer tipo (visita, ligação, nota, proposta...), aceita vários
  comentários em ordem, mostra a contagem no botão e `Ctrl + Enter` envia. Assim, quando
  você agendar a próxima atividade, o histórico do que já foi feito continua registrado.
- Ações rápidas: e-mail (abre o programa de e-mail), ligação (abre o discador),
  WhatsApp (abre a conversa) e proposta.
- Valor do negócio e produtos editáveis ali mesmo; responsável, datas e descrição também.
- Dados do contato com link para o Google Maps, pessoas da empresa e redes sociais.
- Código do negócio com botão de copiar.

## Atalhos

| Atalho | O que faz |
|---|---|
| `Ctrl + K` | vai para a busca |
| `Ctrl + S` | grava no arquivo agora |
| `Esc` | fecha menus e listas (as janelas **não** fecham com Esc nem com clique fora — só no **X** ou em Fechar/Cancelar) |
| Botão direito no cartão | menu de ações e agendamentos |
| `Ctrl + Enter` | envia o comentário que você está escrevendo |
| Arrastar cartão na vertical | muda a prioridade dentro da coluna |

## Arquivos da pasta

```
index.html            a tela do CRM — é este que você abre
assets/css/app.css    aparência
assets/js/util.js     formatação, máscaras, avisos, ícones
assets/js/storage.js  leitura e gravação do .json, exportar/importar
assets/js/board.js    funil, cartões, arrastar, menu do botão direito
assets/js/empresa.js  modal de cadastro/edição da empresa
assets/js/negocio.js  modal do negócio, agendamentos e comentários
assets/js/agenda.js   painel Hoje / Amanhã
assets/js/pedidos.js  aba Pedidos: pedido atual, histórico e itens
assets/js/relatorios.js  relatórios, impressão em PDF e Excel
assets/js/segmentos.js   segmentos do negócio, etiquetas no cartão e filtro
assets/js/produtos.js    tabela de preços do funil (linhas, sublinhas, produtos)
assets/js/precos-cliente.js  preços combinados com cada cliente (janela no cadastro + pedido)
assets/js/frete-pagamento.js transportadoras, formas de pagamento e os blocos Pagamento/Frete do pedido
assets/js/rel-vendidos.js    relatório Produtos vendidos
assets/js/ordenacao.js   ordenação dos cartões dentro de cada etapa
img/                  logo, favicon e ícones
banco/                schema.sql, as migrações .sql e migrar.js (Supabase)
assets/js/main.js     inicialização e atalhos
```

Pode editar o CSS à vontade: as cores estão todas no bloco `:root` no começo do `app.css`.

---

## Exportar para o Agendor

Os dois botões **AGENDOR** na barra de ferramentas geram planilhas `.xlsx`:

- **Negócios** → arquivo no layout idêntico ao modelo oficial
  `exemplo-importacao-negocios.xlsx`: uma aba chamada `Negócios` com as 16 colunas na
  ordem exata. É este que você joga no importador do Agendor. Respeita o filtro e a busca
  ativos na tela, então dá para importar em lotes.
- **Clientes** → planilha de conferência com três abas (Empresas, Pessoas, Atividades),
  contendo tudo o que o modelo de negócios **não** carrega. Não é para importar: serve para
  você não perder nada e conferir depois.

### Como cada campo é convertido

| Coluna do Agendor | Vem de |
|---|---|
| Título do negócio | `nº - Nome` |
| CNPJ da empresa relacionada | CNPJ (com ou sem máscara, gravado como texto) |
| Nome da empresa relacionada | Nome |
| Pessoa relacionada | primeira pessoa cadastrada na empresa |
| Usuário responsável | Responsável (ou o usuário do funil) |
| Data de início / conclusão | datas reais, formato `dd/mm/aaaa` |
| Valor Total | Valor do negócio |
| Funil / Etapa | nome do funil / nome da etapa |
| Status | Em andamento · Ganho · Perdido |
| Motivo de perda | preenchido quando você marca o negócio como perdido |
| Ranking | estrelas (1 a 5) |
| Descrição | Descrição |
| Produtos e Serviços | produtos separados por vírgula |

### Antes de importar de verdade

1. No Agendor, crie o **funil** e as **etapas** com os mesmos nomes que você usa aqui,
   e os **usuários** com os mesmos nomes de responsável. Nome que não existe lá costuma
   fazer a linha ser recusada ou cair na etapa errada.
2. Teste com **2 ou 3 linhas primeiro**. Se o importador reclamar da coluna
   *Pessoa relacionada*, apague essa coluna e importe de novo — o vínculo pela empresa
   já é suficiente.
3. O modelo de negócios não importa **histórico de atividades**, nem endereço, telefones e
   redes sociais da empresa. Para esses, o Agendor tem modelos separados de Empresas e
   Pessoas — a aba *Cadastros* já tem os dados prontos para remapear.
