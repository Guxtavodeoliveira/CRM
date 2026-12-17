# Leia isto primeiro

## Como as atualizações chegam agora

Desde dezembro/2026 o Claude tem acesso ao repositório do CRM no GitHub e
**envia as mudanças direto**. O Cloudflare republica sozinho em cerca de
1 minuto. Do seu lado é só abrir o site e apertar **Ctrl+Shift+R** para o
navegador largar a versão antiga que ele guarda em cache.

**A pasta `crm` do seu computador fica para trás** quando o envio é feito
direto. Ela não é usada pelo site, então não atrapalha nada. Mas **não rode o
`publicar.bat` nela sem atualizar antes** — senão volta o erro de "o GitHub
tem uma versão mais nova". Para atualizar a pasta, peça no chat ou rode
`git pull` dentro dela.

---

## Esta versão precisa de 1 SQL no Supabase (Frete e formas de pagamento)

Rode **uma vez** o arquivo `banco/atualizar-frete-pagamento.sql` (mesmo jeito
de sempre: Supabase → SQL Editor → New query → colar tudo → Run). Tem que
aparecer **Success** e 4 linhas: `transportadoras`, `pagamento_opcoes`,
`pedidos.pagamento` e `pedidos.frete_info`. Depois **Ctrl+Shift+R** no CRM.

Enquanto não rodar: o CRM funciona, mas as janelas de Transportadoras e Formas
de pagamento ficam só para consulta, e no pedido o pagamento/frete ficam
gravados só como texto (aparece um aviso). Se ainda não rodou o SQL dos Preços
do cliente (versão anterior), rode os dois.

---

## O que mudou nesta versão — Frete, transportadoras, formas de pagamento e Orçamento

- **Menu Cadastros** na barra: junta Segmentos, Produtos, **Transportadoras** e
  **Formas de pagamento** (cada funil tem os seus). A planilha que se chamava
  *Cadastros* agora se chama **Clientes**.
- **Transportadoras:** lista com busca e ficha (nome, CNPJ, telefone, WhatsApp,
  e-mail, site, contato, cidade/UF, observações; só o nome é obrigatório).
- **Formas de pagamento:** PIX (você cadastra chave, banco e favorecido),
  Dinheiro, Cartão de crédito (à vista até 12x, automático) e Boleto (você
  cadastra os prazos digitando só os números — `30 45 60` vira **30/45/60 dias**).
  Já vem com 30, 30/45, 30/45/60, 30/60 e 30/45/60/90.
- **No pedido**, dois blocos novos:
  - **Pagamento**: escolhe a forma e, ao lado, o prazo / as parcelas / a chave
    PIX. Dá para criar um prazo ou uma chave nova sem sair do pedido.
  - **Frete**: CIF, FOB ou Retira na fábrica, o valor e a transportadora (com
    "+ Nova transportadora" e "Gerenciar").
  - O total mostra *Total do pedido* (só produtos — vendas e comissão) e, no
    FOB, *Total a pagar com frete*.
- **Ficha e PDF:** no FOB, os totais viram *Total do pedido · Frete (FOB) ·
  Total a pagar com frete*; no CIF, *Total a pagar* (sem frete). Na parte
  "Pagamento e frete" aparecem a forma (no PIX: chave, banco e favorecido), o
  frete por extenso e a transportadora. Na via do fornecedor, o FOB vem com
  "lançar no campo de frete da NF e cobrar no 1º boleto" e a transportadora com
  e-mail.
- **Botão Orçamento** (via do cliente): baixa o PDF do cliente e abre o
  WhatsApp **do cliente** com o orçamento pronto (itens, total, pagamento, o
  frete numa parte separada e **TOTAL A PAGAR** / **TOTAL A PAGAR COM FRETE**).
  O **Efetivar pedido** continua na via do fornecedor, agora com o frete
  detalhado e a transportadora.
- **O frete nunca entra nas vendas nem na comissão.** Pedidos antigos continuam
  com o texto que já tinham (e o PDF deles mostra esse texto).
- O pedido guarda uma cópia da chave PIX e da transportadora: mudar ou apagar o
  cadastro depois não estraga pedido já lançado.
- **Relatório novo: Produtos vendidos** (botão *Relatórios*). No período que
  você escolher, mostra por produto: **quantidade vendida, preço médio, maior e
  menor preço e total vendido**, separado por linha e sublinha.
  - Médio **pela quantidade** (total ÷ quantidade = o valor real por unidade).
  - Produto que não vendeu fica escondido (caixinha *mostrar também os não
    vendidos*).
  - Item digitado à mão (ou produto renomeado depois) aparece no fim, em
    **Fora do cadastro**; nomes que só mudam em maiúscula, acento ou espaço
    juntam numa linha. Entram nos totais, que batem com o de Vendas.
  - Item com preço em branco conta na quantidade, mas fica fora do médio, do
    maior e do menor. O frete não entra.
  - Excel e Imprimir/Salvar PDF, como os outros relatórios; no celular vira
    cartões.

---

## Versão anterior — Preços do cliente

Rode **uma vez** o arquivo `banco/atualizar-precos-cliente.sql`:

1. Entre em https://supabase.com e abra o seu projeto.
2. No menu da esquerda, clique em **SQL Editor** → **New query**.
3. Copie **tudo** do arquivo `banco/atualizar-precos-cliente.sql`, cole e clique
   em **Run**.
4. Tem que aparecer **Success** e, embaixo, o nome `precos_cliente`.
5. Volte ao CRM e aperte **Ctrl+Shift+R**.

Enquanto o SQL não for rodado, o CRM funciona normal; só a janela *Preços do
cliente* fica para consulta, com um aviso, para você não digitar preço que se
perderia. Rodar de novo não estraga nada.



O produto não tem preço fixo: você tem o mínimo e o máximo, e com cada cliente
negocia um valor dentro disso. Agora esse valor fica guardado no cliente.

- **No cadastro do cliente** (Editar empresa ou Adicionar negócio) há uma parte
  nova, **Preços do cliente**, com um botão que abre todos os produtos do funil,
  separados por linha e sublinha como no cadastro de produtos. Ao lado de cada
  produto aparecem o seu mínimo, médio e máximo, e um campo para o preço daquele
  cliente. Deixe em branco o que não tiver preço combinado.
  - Preço fora da faixa fica marcado em vermelho ("abaixo do mínimo" / "acima do
    máximo") — só avisa, não impede.
  - **Enter** pula para o próximo produto; a busca acha por produto, linha ou
    sublinha.
  - Os preços são gravados quando você clica em **Salvar** no cadastro. Se
    tentar sair sem salvar, o CRM pergunta antes.
- **No pedido**, ao escolher o produto, o preço daquele cliente já vem
  preenchido — sem frase nem etiqueta. Produto sem preço combinado fica em
  branco, como antes. Você sempre pode mudar o valor à mão.
- **Sem mistura de cliente:** o preço é guardado pela identidade do cliente e do
  produto (não pelo nome) e o pedido só procura no cliente do negócio aberto.
  Dois clientes com nome parecido (ex.: "SAINT LEEZ" e "Saint Leez") têm preços
  separados — isso foi testado.
- **Pedido já lançado nunca muda.** Mudar o preço do cliente depois só vale para
  os próximos pedidos.
- Excluiu o produto ou o cliente? Os preços dele somem junto.
- **Saiu do menu do botão direito o "Duplicar negócio".** A cópia ficava presa
  ao mesmo cadastro de cliente e aos mesmos pedidos do original. Se você já
  tinha usado, procure no funil um negócio com "(cópia)" no nome e **não exclua
  a cópia sem antes falar com o Claude** — excluir a cópia pode levar junto o
  original.

---

## Versão anterior — celular, parte 3: pedido, ficha, relatórios e agenda

Com esta parte o CRM inteiro fica usável no celular. Também só muda em tela de
celular (até 820px); no computador fica tudo igual — conferido imagem por
imagem, e os relatórios e a ficha impressos (ou salvos em PDF) também saem
iguais.

- **Ficha do pedido, relatórios e agenda ocupam a tela toda** — acabou a faixa
  vazia que sobrava embaixo.
- **Tabelas viram cartões.** Nos relatórios (vendas, produtos e clientes) e nos
  itens da ficha do pedido, cada linha vira um bloquinho com o nome do campo
  em cima do valor (Data, Pedido, Venda, Comissão…). O nome do cliente ou do
  produto vira o título do cartão. Nada de rolar a tela para o lado.
- **Relatórios:**
  - os períodos (Este mês, Mês passado, Últimos 30 dias…) ficam em 2 fileiras,
    todos à vista — o *Tudo* não some mais pela direita;
  - as datas *De / Até* e os filtros (Etapa, Estado, Cidade, Ordenar por,
    Linha) ocupam a largura da tela, com letra de 16px (o iPhone não dá zoom);
  - o relatório inteiro rola: os filtros sobem junto, e o título e os botões
    **Excel / Imprimir** ficam parados.
- **Agenda:** *Hoje / Amanhã / Período* ganharam uma fileira só deles, e o
  título "Atividades de hoje" voltou a caber numa linha.
- **Aba Pedidos do negócio:** os botões de cada pedido (Comentários, PDF
  fornecedor, PDF cliente, Editar, Excluir) ficaram maiores para o dedo.
- **Conserto na impressão:** a parte 1 tinha deixado as etiquetas de cidade um
  pouco maiores no relatório impresso. Agora o que é do celular vale só na
  tela, e o papel sai como antes.

---

## Versão anterior — celular, parte 2: tela do negócio e cadastro

Também só no celular (até 820px). No computador fica tudo igual — as janelas
foram comparadas imagem por imagem.

- **Janelas em tela cheia.** Tela do negócio, cadastro do cliente, novo pedido
  e as outras janelas grandes ocupam a tela inteira do celular, sem a margem
  em volta. As caixinhas pequenas (confirmação, agendar atividade) continuam
  pequenas, no meio.
- **Nenhum botão saindo da tela.** O rodapé das janelas quebra em linhas — no
  cadastro do cliente, o *Excluir cliente* (que ficava cortado) foi para uma
  linha só dele, embaixo de *Cancelar* e *Salvar*.
- **Tela do negócio:**
  - as etapas (aquelas setas que ficavam ilegíveis) viraram uma **lista**:
    toque em *Etapa* e escolha para onde o negócio vai, com os dias na etapa
    ao lado;
  - a tela rola inteira, e os botões de **editar** e **fechar (X)** ficam
    flutuando no canto de cima, sempre à mão;
  - os tipos de atividade (Nota, E-mail, Ligação, WhatsApp…) quebram em
    linhas em vez de sumir pela direita; *Prazo*, *Já concluída* e *Registrar
    atividade* ficam maiores para o dedo;
  - as abas *Histórico de atividades / WhatsApp / Pedidos* cabem na tela, e as
    atividades do histórico usam a largura toda.
- **Cadastro do cliente:** os campos que ficavam espremidos lado a lado (CEP,
  estado, bairro, número) agora ocupam a largura toda; letra de 16px em todos
  os campos.

---

## Versão anterior — funil no celular (parte 1)

Só muda em tela de celular (até 820px de largura). **No computador fica
tudo igual** — conferido imagem por imagem.

- **Ferramentas recolhidas.** No topo do funil ficam só a **busca**, o
  **Hoje / Amanhã / Personalizado** e um botão **Mais**. O *Mais* abre
  Relatórios, Segmentos, Produtos, Importar, Exportar, Planilhas e os
  filtros (segmento, estado, cidade). Se algum filtro estiver ligado, o *Mais*
  mostra um número — para você não esquecer um filtro escondido.
- **Fileira de etapas.** Logo acima das colunas, um botão para cada etapa com
  quantos negócios ela tem. Tocar leva direto até a etapa; deslizar o funil
  com o dedo marca a etapa que está na tela. A fileira fica presa no topo
  enquanto você rola a lista para baixo.
- **Uma etapa por tela.** Cada coluna ocupa a largura do celular e o funil
  desliza para o lado, parando certinho em cada etapa (aparece um pedaço da
  próxima, para saber que tem mais).
- **Cartões maiores e com o nome inteiro.** Letra maior em tudo, e o nome do
  cliente quebra em até 3 linhas em vez de cortar com "…".
- **Adicionar negócio** virou um botão flutuante no canto de baixo.
- **Barra de cima** rola junto com a página, liberando espaço para os cartões.
- **Campos com letra de 16px** — no iPhone, campo com letra menor faz a tela
  dar zoom sozinha quando você toca nele.
- Mover, reordenar e excluir **etapas** ficou só no computador (no celular os
  botõezinhos invisíveis do cabeçalho podiam ser tocados sem querer). Mudar um
  negócio de etapa continua pela tela do negócio.

Próxima parte: 3) pedido, ficha, relatórios e agenda.

---

## Versão anterior — SQL do Frete (1 linha)

1. Abra o Supabase → **SQL Editor** → **New query**.
2. Cole tudo o que está em **`banco/atualizar-frete.sql`** e clique em **Run**.
3. Volte ao CRM e aperte **Ctrl+Shift+R**.

Pode rodar de novo sem medo: não apaga nada. Enquanto não rodar, o CRM
funciona normal, mas o frete não fica gravado (ele avisa uma vez).

---

## Versão anterior — PDF com nome certo, Frete e "Efetivar pedido"

**PDF baixa direto com o nome certo.** Na ficha do pedido, o botão principal
agora é **Baixar PDF**: o arquivo é montado no próprio CRM e baixa direto, já
com o nome **`<razão social> <ano><mês><dia de hoje>`** — por exemplo
`SAINT LEEZ COMPANY LTDA 20261209.pdf`. Vale para a via do cliente e a do
fornecedor. Sem razão social cadastrada, usa o nome fantasia. Antes, com a
impressora *Microsoft Print to PDF*, a janela de salvar do Windows vinha sem
nome nenhum. O **Imprimir** continua lá, para papel.

O PDF tem as mesmas informações da ficha da tela, é de texto de verdade (dá
para copiar e buscar) e a via do cliente continua sem logo, representante,
funil, comissão, linha do produto, dados bancários e autor dos comentários —
nem escondido nas propriedades do arquivo.

**Frete no pedido.** Novo campo **Frete** ao lado da forma de pagamento, no
novo pedido e na edição (com sugestões: CIF, FOB, retira na fábrica — ou
escreva o que quiser). Aparece no pedido e no PDF, em *Pagamento e frete*.

**Efetivar pedido.** Botão verde na ficha, ao lado do Baixar PDF. Quando o
cliente aprova o orçamento:

1. clique em **Efetivar pedido** (pode estar em qualquer uma das vias — ele
   sempre manda a **via do fornecedor**);
2. o PDF baixa e o **WhatsApp Web** abre numa nova aba, na conversa do
   **+55 47 9902-6317**, com a mensagem já escrita:

   ```
   *🤑NOVO PEDIDO EFETIVADO🤑*
   *Pedido:* SAINT LEEZ COMPANY LTDA 20261209
   *Pagamento:* (forma de pagamento do pedido)
   *Frete:* (frete do pedido)
   *E-mail para envio da NF e/ou boletos:* (e-mail do cliente) (com cópia para gustavodeoliveiraconsultoria@gmail.com)
   *Observações:* (comentários do pedido, um por linha)
   ```
3. arraste o PDF baixado para a conversa e aperte **Enter**.

O WhatsApp não deixa um site anexar arquivo sozinho, por isso o PDF é
arrastado à mão. Se faltar forma de pagamento, frete ou e-mail do cliente, o
CRM avisa antes e pergunta se manda assim mesmo. Depois do clique aparece um
quadro verde na ficha com **Abrir WhatsApp** (caso o navegador bloqueie a
aba), **Baixar o PDF de novo**, **Copiar mensagem** e — onde o sistema
permite — **PDF + texto juntos**, que usa o compartilhar do Windows/celular
para mandar o arquivo e a mensagem na mesma mensagem (aí você escolhe o
contato). No celular o botão já vai direto para esse compartilhar.

O número do WhatsApp e o e-mail de cópia ficam em `assets/js/config.js`
(`WHATSAPP_PEDIDOS` e `EMAIL_COPIA_NF`) — vale para todos os funis.

---

## Versão anterior — janelas só fecham no X

**Nenhuma janela fecha mais sozinha.** Cadastro e edição de cliente, negócio,
novo pedido, agendar atividade, ficha do pedido, relatórios, agenda, tabela de
preços, segmentos, meus dados e as caixinhas de confirmação: **clicar fora não
fecha** e **o Esc não fecha**. Elas só fecham no **X** do canto ou nos botões
**Fechar** / **Cancelar** do rodapé.

Antes, um clique fora da janela — ou selecionar um texto num campo e soltar o
mouse fora dela, ou apertar Esc para fechar a sugestão de preenchimento do
Chrome — fechava tudo e perdia o que estava digitado.

Os **menus** (Relatórios, funis, ordenação, segmentos, o período das vendas)
continuam fechando com clique fora e com Esc: neles não tem nada para perder.

---

## Versão anterior — vendas do período no topo

**"Vendas" ao lado do total.** Na barra de cima, depois do total de sempre
(*R$ … · N negócios*), apareceu **Vendas R$ … [dez/2026]**.

- O total de sempre **continua igual**: ele soma só o **pedido atual** de cada
  negócio — por isso não batia com o que foi vendido.
- O **Vendas** soma **todos os pedidos**, o atual e os antigos que ficam no
  histórico do negócio, cuja **data do pedido** cai no período escolhido.
- **Período padrão:** do dia 1 ao último dia do mês corrente. Toda vez que o
  CRM é aberto ele volta para o mês corrente.
- **Trocar o período:** clique no botão com o calendário (*dez/2026*). Tem os
  atalhos *Este mês*, *Mês passado* e *Este ano*, e os campos **De** e **Até**
  para qualquer intervalo. Ali também aparece quantos pedidos entraram na soma.
  Deixar o **De** vazio soma desde o primeiro pedido; deixar o **Até** vazio
  soma até o último.
- **Segue os filtros do funil:** a busca e os filtros de segmento, estado e
  cidade valem para os dois totais. Sem filtro nenhum, é o funil inteiro — o
  mesmo número do relatório *Vendas e comissões* no mesmo período.
- **Nada muda nos pedidos:** o pedido ativo continua sendo um só, e os antigos
  continuam na lista do histórico.

**Todas as vendas carregam.** O Supabase entrega no máximo 1000 linhas por
consulta. Quando pedidos, itens de pedido, atividades ou comentários passassem
disso, o resto não vinha para a tela — e a soma das vendas ficaria menor do que
a real, sem aviso. Agora o CRM busca em páginas de 1000 até acabar.

**Barra de cima em telas menores.** Com o *Vendas* do lado, a barra precisa de
mais espaço. Em notebook ela vai enxugando sozinha: some o nome do usuário (fica
a bolinha com as iniciais), depois o texto "Salvo na nuvem" (fica o ponto
verde) e, abaixo de 1100px, o logo vira só o monograma. No celular os totais
descem para uma segunda linha — antes eles ficavam por cima do logo.

---

## Versão anterior — PDF do cliente

**Dois PDFs no pedido.** No rodapé de cada pedido, o antigo botão *PDF* virou
dois:

- **PDF fornecedor** — a ficha completa de sempre, para a empresa faturar:
  logo, representante, funil, linha › sublinha do produto, dados bancários e,
  se marcar a caixa, a comissão.
- **PDF cliente** — a via para mandar para o cliente. **Não tem nada que mostre
  que existe uma consultoria no meio**: sem logo, sem representante, sem nome
  do funil, sem comissão, sem a linha do produto (só o nome do produto e o
  preço), sem dados bancários e sem o nome de quem escreveu os comentários.
  Tem os dados do cliente, contato, endereço de faturamento, itens com
  quantidade e preço, totais, forma de pagamento, comentários (só o texto) e
  as linhas de assinatura. Se algum comentário do pedido for só seu, desmarque
  **Incluir comentários** antes de imprimir.

Dentro da ficha também dá para trocar de uma via para a outra no seletor
*Via do fornecedor / Via do cliente*, logo no topo.

**Nome do arquivo automático.** Nas duas vias, ao clicar em *Imprimir / Salvar
PDF* e escolher *Salvar como PDF*, o arquivo já vem com o nome do cliente
cadastrado e o número do pedido — por exemplo **`SAINT LEEZ COMPANY LTDA
pedido 3.pdf`**. A ficha mostra o nome que vai sair, embaixo do seletor.
Caracteres que o Windows não aceita em nome de arquivo (`/ \ : * ? " < > |`)
são trocados por espaço.

**Sem o endereço do site no PDF.** As duas fichas agora saem sem o cabeçalho e
o rodapé que o navegador colocava sozinho (endereço `shaliach.pages.dev`,
data e título). Se em algum computador eles ainda aparecerem, na janela de
impressão abra *Mais definições* e desmarque *Cabeçalhos e rodapés* — o
navegador lembra da escolha.

**Data do pedido corrigida.** Datas sem horário (a do pedido, início e
conclusão do negócio, período do relatório) apareciam **um dia antes** — um
pedido do dia 14 aparecia como 13. Agora mostram o dia certo. Nada foi
alterado no banco: a data gravada sempre esteve certa, só a exibição errava.

**Pedido grande.** Quando o pedido tem muitos itens, a tabela começa já na
primeira página e continua na seguinte, em vez de pular inteira para a
página 2.

Nada mais mudou: negócios, segmentos, produtos, agenda, relatórios e comissões
continuam iguais.

---

## Versão anterior — ordenar os cartões da etapa


**Ordenar os cartões dentro de cada etapa.** Embaixo do nome de cada coluna do
funil apareceu um botãozinho **Ordenar**. Cada etapa tem a sua própria
ordenação, independente das outras.

Os critérios:

- **Estado** — A → Z ou Z → A; quem está sem estado vai para o fim.
- **Cidade** — mesma coisa.
- **Segmento em destaque** — você escolhe **qual** segmento quer em cima. Quem
  tem aquele segmento sobe, mesmo que o negócio tenha mais de um (marcando
  *DTF*, um cartão com *DTF + Confecção* também sobe).
- **Data de cadastro** — mais antigos ou mais novos primeiro.
- **Data do último pedido** — aparece só nas etapas que têm pedido lançado (na
  prática, a *Cliente Comprador*). Começa pelos **mais antigos**, que é o que
  serve para você ir chamando quem não compra há mais tempo.

**Os critérios somam.** Marque quantos quiser: eles valem **na ordem em que
você marcar**, e o número 1, 2, 3 aparece do lado de cada um. Exemplo: marcando
*Estado*, depois *Cidade* e depois *DTF*, a etapa fica agrupada por estado, as
cidades em ordem dentro de cada estado, e quem é DTF na frente no caso de
empate.

**A tirinha da etapa** mostra a ordenação que está valendo (por exemplo
*Estado · Cidade · DTF*) e tem um **x** para voltar à ordem manual — aquela que
você monta arrastando os cartões, que continua guardada o tempo todo. Se você
arrastar um cartão numa etapa ordenada, o CRM avisa que a posição foi guardada
mas não aparece enquanto a ordenação estiver ligada.

A escolha fica gravada no seu navegador, por funil e por etapa: ao reabrir o
CRM, a etapa continua ordenada do jeito que você deixou. Ordenação é só
visualização — **nenhum dado é alterado**, e ela convive com a busca e com o
filtro de segmento/estado/cidade que já existiam.

---

## Ainda pendente dos pacotes anteriores

São arquivos diferentes e um não substitui o outro. Se você ainda não rodou
algum deles, rode agora (SQL Editor → New query → colar → Run):

- **`banco/atualizar-campos.sql`** — inscrição estadual e dados bancários do
  cliente.
- **`banco/atualizar-segmentos.sql`** — os segmentos coloridos do negócio.
- **`banco/atualizar-produtos.sql`** — a tabela de preços desta versão.

---

## Se um dia precisar substituir a pasta à mão

### Não apague a pasta antiga

Agora a sua pasta `crm` tem dentro dela uma pasta **oculta chamada `.git`**.
É ela que guarda a ligação com o GitHub e faz o `publicar.bat` funcionar.

Se você **apagar a pasta e extrair a nova no lugar**, essa ligação some, e o
`publicar.bat` vai dizer *"esta pasta ainda nao foi conectada ao GitHub"*.

### O jeito certo de substituir

1. Descompacte o zip novo em qualquer lugar (a Área de Trabalho serve).
2. Abra a pasta `crm` que saiu do zip e selecione **tudo** que está dentro
   dela (Ctrl+A) — os arquivos e as pastas `assets`, `banco`, `img`, `testes`.
3. Copie (Ctrl+C).
4. Abra a sua pasta `crm` de sempre, em
   `D:\TRABALHO\...\CRM_GUSTAVO_FINAL\CRM GUSTAVO FINAL\crm`, e cole (Ctrl+V).
5. Quando o Windows perguntar, escolha **Substituir os arquivos no destino**.

Assim os arquivos são trocados e o `.git` continua no lugar.

> Se mesmo assim der o erro de "não conectada ao GitHub", não tem problema:
> é só rodar de novo os comandos do `COMANDOS-GIT.md`.
