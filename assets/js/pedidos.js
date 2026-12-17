/* =========================================================
   pedidos.js — aba PEDIDOS do negócio.

   Regra principal: só existe UM pedido atual. Ao lançar um novo,
   o que era atual desce para o histórico automaticamente.
   ========================================================= */

let pedidoOrdem = "data_desc";                 // ordenação do histórico
const pedidosAbertos = new Set();              // ids com os itens expandidos
const pedidoComentAbertos = new Set();         // ids com a thread aberta
let pedidoEditandoId = null;                   // null = criando um novo
let pedidoItensTmp = [];                       // itens dentro do modal

const ORDENS_PEDIDO = {
  data_desc:  { label:"Data (mais novo primeiro)", fn:(a,b) => (b.data||"").localeCompare(a.data||"") },
  data_asc:   { label:"Data (mais antigo primeiro)", fn:(a,b) => (a.data||"").localeCompare(b.data||"") },
  numero_desc:{ label:"Nº do pedido (maior primeiro)", fn:(a,b) => b.numero - a.numero },
  numero_asc: { label:"Nº do pedido (menor primeiro)", fn:(a,b) => a.numero - b.numero },
  valor_desc: { label:"Valor (maior primeiro)", fn:(a,b) => totalPedido(b) - totalPedido(a) },
  valor_asc:  { label:"Valor (menor primeiro)", fn:(a,b) => totalPedido(a) - totalPedido(b) },
  comis_desc: { label:"Comissão (maior primeiro)", fn:(a,b) => comissaoPedido(b) - comissaoPedido(a) }
};

/* ---------------- cálculos ---------------- */
function subtotalItem(it){
  return (Number(it.quantidade) || 0) * (Number(it.preco) || 0);
}
function totalPedido(p){
  return (p.itens || []).reduce((s,it) => s + subtotalItem(it), 0);
}
/** Comissão em reais = total do pedido x percentual. */
function comissaoPedido(p){
  return totalPedido(p) * ((Number(p.comissaoPct) || 0) / 100);
}
/** Aceita "5", "5,5", "5%" e devolve número. */
function parsePct(v){
  const n = parseFloat(String(v == null ? "" : v).replace("%","").replace(",","."));
  return isNaN(n) ? 0 : Math.max(0, Math.min(100, n));
}
function fmtPct(n){
  const v = Number(n) || 0;
  return (Number.isInteger(v) ? v : v.toFixed(2).replace(".", ",")) + "%";
}
function pedidoAtual(card){
  return (card.pedidos || []).find(p => p.atual) || null;
}
function pedidosHistorico(card){
  return (card.pedidos || []).filter(p => !p.atual);
}

/* =========================================================
   Aba PEDIDOS dentro do modal do negócio
   ========================================================= */
function abaPedidos(card){
  const atual = pedidoAtual(card);
  const hist = pedidosHistorico(card).sort(ORDENS_PEDIDO[pedidoOrdem].fn);

  const somaHist = hist.reduce((s,p) => s + totalPedido(p), 0);
  const comisHist = hist.reduce((s,p) => s + comissaoPedido(p), 0);
  const todos = card.pedidos || [];
  const somaTudo = todos.reduce((s,p) => s + totalPedido(p), 0);
  const comisTudo = todos.reduce((s,p) => s + comissaoPedido(p), 0);

  return `
  ${todos.length ? `
  <div class="ped-resumo-geral">
    <div><span>Pedidos deste cliente</span><b>${todos.length}</b></div>
    <div><span>Total fechado</span><b>${moeda(somaTudo)}</b></div>
    <div class="destaque"><span>Comissão gerada</span><b>${moeda(comisTudo)}</b></div>
  </div>` : ""}

  <div class="ped-topo">
    <div>
      <div class="ped-secao">Pedido atual</div>
      <div class="ped-sub">O último pedido lançado. Ao lançar outro, este desce para o histórico.</div>
    </div>
    <button class="btn btn-primary btn-sm" id="pedNovo">${icon("plus",13,2.6)} Novo pedido</button>
  </div>

  ${atual ? pedidoCard(atual, true)
    : `<div class="empty-state">Nenhum pedido lançado ainda.<br>Use <b>Novo pedido</b> para registrar o primeiro.</div>`}

  <div class="ped-topo" style="margin-top:22px">
    <div>
      <div class="ped-secao">Histórico de pedidos ${hist.length ? `<span class="ag-cont">${hist.length}</span>` : ""}</div>
      ${hist.length ? `<div class="ped-sub">Histórico: <b>${moeda(somaHist)}</b> em pedidos · <b>${moeda(comisHist)}</b> de comissão</div>` : ""}
    </div>
    ${hist.length > 1 ? `
      <div class="select-wrap" style="min-width:210px">
        <select class="inp" id="pedOrdem">
          ${Object.entries(ORDENS_PEDIDO).map(([k,v]) =>
            `<option value="${k}" ${k === pedidoOrdem ? "selected" : ""}>${esc(v.label)}</option>`).join("")}
        </select>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>
      </div>` : ""}
  </div>

  ${hist.length ? hist.map(p => pedidoCard(p, false)).join("")
    : `<div class="empty-state">Ainda não há pedidos anteriores.</div>`}
  `;
}

function pedidoCard(p, ehAtual){
  const aberto = ehAtual || pedidosAbertos.has(p.id);
  const qtdCom = (p.comentarios || []).length;
  const itens = p.itens || [];
  const pecas = itens.reduce((s,it) => s + (Number(it.quantidade) || 0), 0);

  return `
  <div class="ped ${ehAtual ? "atual" : ""}">
    <div class="ped-head" data-pedtoggle="${p.id}">
      <div class="ped-id">
        ${ehAtual ? `<span class="ped-flag">ATUAL</span>` : ""}
        <b>Pedido #${p.numero}</b>
        <span class="ped-data">${icon("clock",12,2.2)} ${esc(fmtData(p.data) || "sem data")}</span>
      </div>
      <div class="ped-resumo">
        <span>${itens.length} ${itens.length === 1 ? "item" : "itens"} · ${pecas.toLocaleString("pt-BR")} un.</span>
        <b class="ped-total">${moeda(totalPedido(p))}</b>
        ${p.comissaoPct ? `<span class="ped-comis">${esc(fmtPct(p.comissaoPct))} = <b>${moeda(comissaoPedido(p))}</b></span>` : ""}
        ${!ehAtual ? `<span class="ped-chev ${aberto ? "on" : ""}">${icon("dots",14,2.4)}</span>` : ""}
      </div>
    </div>

    ${aberto ? `
    <div class="ped-corpo">
      ${itens.length ? `
      <table class="ped-tab">
        <thead>
          <tr><th>Produto</th><th class="num">Qtd</th><th class="num">Preço unit.</th><th class="num">Subtotal</th></tr>
        </thead>
        <tbody>
          ${itens.map(it => {
            const prod = (typeof produtoPorNome === "function") ? produtoPorNome(it.produto) : null;
            const cam = prod ? caminhoProduto(prod) : "";
            const fora = prod ? foraDaFaixa(prod, it.preco) : "";
            return `
            <tr>
              <td>${esc(it.produto || "—")}${cam ? `<span class="it-cam">${esc(cam)}</span>` : ""}</td>
              <td class="num">${(Number(it.quantidade)||0).toLocaleString("pt-BR")}</td>
              <td class="num">${moeda(it.preco)}${fora
                ? `<span class="it-fora" title="Faixa cadastrada: ${esc(textoSimplesFaixa(prod))}">${fora === "abaixo" ? "abaixo do mín." : "acima do máx."}</span>`
                : ""}</td>
              <td class="num forte">${moeda(subtotalItem(it))}</td>
            </tr>`;
          }).join("")}
        </tbody>
        <tfoot>
          <tr><td colspan="3" class="num">Total do pedido</td><td class="num total">${moeda(totalPedido(p))}</td></tr>
          <tr class="linha-comis">
            <td colspan="3" class="num">Total comissão ${p.comissaoPct ? `(${esc(fmtPct(p.comissaoPct))})` : "— sem % definida"}</td>
            <td class="num total comis">${moeda(comissaoPedido(p))}</td>
          </tr>
        </tfoot>
      </table>` : `<div class="muted" style="font-size:12.5px">Pedido sem itens.</div>`}

      <div class="ped-pgto">
        <span class="k">Forma de pagamento</span>
        <span class="v">${textoPagamento(p) ? esc(textoPagamento(p)) : '<span class="muted">não informada</span>'}</span>
      </div>
      <div class="ped-pgto">
        <span class="k">Frete</span>
        <span class="v">${resumoFrete(p) ? esc(resumoFrete(p)) : '<span class="muted">não informado</span>'}</span>
      </div>

      <div class="ped-foot">
        <span class="g">Lançado por <span class="avatar">${esc(iniciais(p.criadoPor || dados.usuario))}</span></span>
        <span class="g">${esc(fmtLongo(p.criadoEm))}</span>
        <button class="cm ${pedidoComentAbertos.has(p.id) ? "on" : ""}" data-pedcoment="${p.id}">
          ${icon("chat",13,2)} Comentários${qtdCom ? ` (${qtdCom})` : ""}
        </button>
        <button class="cm destaque" data-pedpdf="${p.id}" title="Ficha completa para mandar ao fornecedor faturar">
          ${icon("doc",13,2)} PDF fornecedor
        </button>
        <button class="cm destaque" data-pedpdfcli="${p.id}" title="Via do cliente: sem logo, representante, funil, comissão nem linha do produto">
          ${icon("doc",13,2)} PDF cliente
        </button>
        <button class="cm" data-pededit="${p.id}">${icon("edit",13,2)} Editar</button>
        <button class="rm" data-peddel="${p.id}">Excluir</button>
      </div>

      ${pedidoThread(p)}
    </div>` : ""}
  </div>`;
}

function pedidoThread(p){
  if(!pedidoComentAbertos.has(p.id)) return "";
  const lista = p.comentarios || [];
  return `
  <div class="thread" style="padding-left:12px">
    ${lista.length ? lista.map(k => `
      <div class="coment">
        <span class="avatar">${esc(iniciais(k.autor))}</span>
        <div class="coment-corpo">
          <div class="coment-topo">
            <b>${esc(k.autor)}</b>
            <span>${esc(fmtCriada(k.criadoEm).replace("Criada ",""))}</span>
            <button class="coment-rm" data-rmpedcom="${p.id}|${k.id}" title="Excluir comentário">${icon("x",12,2.4)}</button>
          </div>
          <div class="coment-txt">${esc(k.texto)}</div>
        </div>
      </div>`).join("")
      : `<div class="thread-vazio">Nenhum comentário neste pedido.</div>`}
    <div class="coment-novo">
      <textarea class="inp" data-novopedcom="${p.id}" rows="2"
        placeholder="Prazo de entrega, combinação de frete, o que o cliente pediu de diferente..."></textarea>
      <button class="btn btn-primary btn-sm" data-addpedcom="${p.id}">${icon("plus",13,2.6)} Comentar</button>
    </div>
  </div>`;
}

/* ---------------- eventos da aba ---------------- */
function ligarPedidos(card){
  const box = document.getElementById("dealContent");
  if(!box) return;

  const nv = box.querySelector("#pedNovo");
  if(nv) nv.onclick = () => abrirPedidoModal(card, null);

  const ord = box.querySelector("#pedOrdem");
  if(ord) ord.onchange = () => { pedidoOrdem = ord.value; renderNegocio(); };

  box.querySelectorAll("[data-pedtoggle]").forEach(h => {
    h.onclick = e => {
      if(e.target.closest("button")) return;
      const id = h.dataset.pedtoggle;
      const p = (card.pedidos || []).find(x => x.id === id);
      if(p && p.atual) return;                       // o atual fica sempre aberto
      if(pedidosAbertos.has(id)) pedidosAbertos.delete(id);
      else pedidosAbertos.add(id);
      renderNegocio();
    };
  });

  box.querySelectorAll("[data-pedpdf]").forEach(b => {
    b.onclick = () => abrirFichaPedido(card, b.dataset.pedpdf, "fornecedor");
  });
  box.querySelectorAll("[data-pedpdfcli]").forEach(b => {
    b.onclick = () => abrirFichaPedido(card, b.dataset.pedpdfcli, "cliente");
  });

  box.querySelectorAll("[data-pededit]").forEach(b => {
    b.onclick = () => abrirPedidoModal(card, b.dataset.pededit);
  });

  box.querySelectorAll("[data-peddel]").forEach(b => {
    b.onclick = async () => {
      const p = (card.pedidos || []).find(x => x.id === b.dataset.peddel);
      if(!p) return;
      const ok = await confirmar(
        `Excluir o pedido #${p.numero} (${moeda(totalPedido(p))}) e os comentários dele?`,
        { titulo:"Excluir pedido", ok:"Excluir", perigo:true });
      if(!ok) return;
      const eraAtual = p.atual;
      card.pedidos = card.pedidos.filter(x => x.id !== p.id);
      // se o atual foi excluído, o mais recente do histórico volta a ser o atual
      if(eraAtual && card.pedidos.length){
        const novo = [...card.pedidos].sort((a,b) => b.numero - a.numero)[0];
        novo.atual = true;
      }
      card.atualizadoEm = new Date().toISOString();
      salvar(); renderNegocio(); render();
      toast("Pedido excluído.");
    };
  });

  // comentários do pedido
  box.querySelectorAll("[data-pedcoment]").forEach(b => {
    b.onclick = () => {
      const id = b.dataset.pedcoment;
      if(pedidoComentAbertos.has(id)) pedidoComentAbertos.delete(id);
      else pedidoComentAbertos.add(id);
      renderNegocio();
    };
  });
  box.querySelectorAll("[data-addpedcom]").forEach(b => {
    b.onclick = () => adicionarComentarioPedido(card, b.dataset.addpedcom);
  });
  box.querySelectorAll("[data-novopedcom]").forEach(ta => {
    ta.onkeydown = e => {
      if(e.key === "Enter" && (e.ctrlKey || e.metaKey)){
        e.preventDefault();
        adicionarComentarioPedido(card, ta.dataset.novopedcom);
      }
    };
  });
  box.querySelectorAll("[data-rmpedcom]").forEach(b => {
    b.onclick = async () => {
      const [idPed, idCom] = b.dataset.rmpedcom.split("|");
      if(!(await confirmar("Excluir este comentário?", { titulo:"Excluir comentário", ok:"Excluir", perigo:true }))) return;
      const p = (card.pedidos || []).find(x => x.id === idPed);
      if(p){
        p.comentarios = (p.comentarios || []).filter(k => k.id !== idCom);
        card.atualizadoEm = new Date().toISOString();
        salvar(); renderNegocio();
      }
    };
  });
}

function adicionarComentarioPedido(card, idPed){
  const ta = document.querySelector(`[data-novopedcom="${idPed}"]`);
  const texto = ta ? ta.value.trim() : "";
  if(!texto){ toast("Escreva o comentário antes de salvar.", "err"); return; }
  const p = (card.pedidos || []).find(x => x.id === idPed);
  if(!p) return;
  p.comentarios = p.comentarios || [];
  p.comentarios.push({
    id: uid(), texto,
    autor: dados.usuario,
    criadoEm: new Date().toISOString()
  });
  card.atualizadoEm = new Date().toISOString();
  pedidoComentAbertos.add(idPed);
  salvar(); renderNegocio();
  toast("Comentário adicionado ao pedido.");
}

/* =========================================================
   Modal de lançamento / edição do pedido
   ========================================================= */
function abrirPedidoModal(card, pedidoId){
  pedidoEditandoId = pedidoId || null;
  const p = pedidoId ? (card.pedidos || []).find(x => x.id === pedidoId) : null;

  document.getElementById("pedTitulo").textContent = p ? `Editar pedido #${p.numero}` : "Novo pedido";
  document.getElementById("pedSub").textContent = `${card.numero} · ${card.nome}`;
  document.getElementById("ped_data").value = p ? (p.data || "").slice(0,10)
    : new Date().toISOString().slice(0,10);
  iniciarBlocosPedido(p);        // blocos Pagamento e Frete (frete-pagamento.js)
  document.getElementById("ped_comis").value = p && p.comissaoPct ? String(p.comissaoPct).replace(".", ",") : "";

  pedidoItensTmp = p && (p.itens || []).length
    ? JSON.parse(JSON.stringify(p.itens))
    : [{ id: uid(), produto:"", quantidade:1, preco:0 }];
  pedidoItensTmp.forEach(it => { if(!it.id) it.id = uid(); });
  pedidoPrecoAuto = new Set();

  renderItensPedido();
  document.getElementById("pedidoOverlay").classList.add("show");
  setTimeout(() => {
    const primeiro = document.querySelector('[data-it="0"][data-k="produto"]');
    if(primeiro) primeiro.focus();
  }, 80);
}

function fecharPedidoModal(){
  document.getElementById("pedidoOverlay").classList.remove("show");
  pedidoEditandoId = null;
  pedidoItensTmp = [];
  pedidoPrecoAuto = new Set();
}

/* ---------------- preço combinado com o cliente ----------------
   Ao escolher o produto, o preço vem do cliente do negócio aberto
   (cardAtual(), o mesmo cartão onde o pedido é gravado — nunca de
   outro cliente). Sem preço combinado, fica em branco.
   Só mexe no item que você está escolhendo: os itens que já estavam
   no pedido mantêm o preço que têm. */
let pedidoPrecoAuto = new Set();   // ids dos itens cujo preço veio sozinho

/** soSeLivre: só preenche se o preço estiver vazio ou tiver vindo sozinho. */
function aplicarPrecoDoCliente(i, soSeLivre){
  const it = pedidoItensTmp[i];
  if(!it) return;
  if(!it.id) it.id = uid();
  const veioSozinho = pedidoPrecoAuto.has(it.id);
  if(soSeLivre && Number(it.preco) && !veioSozinho) return;
  const preco = (typeof precoCombinado === "function") ? precoCombinado(cardAtual(), it.produto) : 0;
  if(preco > 0){
    it.preco = preco;
    pedidoPrecoAuto.add(it.id);
  }else if(veioSozinho){
    // o preço era do produto escolhido antes; este não tem preço combinado
    it.preco = 0;
    pedidoPrecoAuto.delete(it.id);
  }else{
    return;
  }
  const campo = document.querySelector(`[data-it="${i}"][data-k="preco"]`);
  if(campo) campo.value = it.preco ? moeda(it.preco) : "";
  atualizarFaixaItem(i);
  atualizarTotais();
}

function renderItensPedido(){
  const box = document.getElementById("pedItens");
  box.innerHTML = pedidoItensTmp.map((it,i) => `
    <div class="it-bloco">
    <div class="it-linha">
      <div class="field it-prod">
        ${i === 0 ? "<label>Produto</label>" : ""}
        <div class="prod-campo">
          <input class="inp" data-it="${i}" data-k="produto" autocomplete="off"
                 value="${esc(it.produto)}" placeholder="Digite ou escolha na lista">
          <button class="prod-lupa" type="button" data-abrelista="${i}" tabindex="-1"
                  title="Escolher da tabela de preços" aria-label="Escolher da tabela de preços">
            ${icon("dots",14,2.4)}
          </button>
        </div>
        <div class="prod-lista" data-lista="${i}"></div>
      </div>
      <div class="field it-qtd">
        ${i === 0 ? "<label>Qtd</label>" : ""}
        <input class="inp num" type="number" min="0" step="any" data-it="${i}" data-k="quantidade"
               value="${it.quantidade}" placeholder="0">
      </div>
      <div class="field it-preco">
        ${i === 0 ? "<label>Preço unit.</label>" : ""}
        <input class="inp num" data-it="${i}" data-k="preco"
               value="${it.preco ? moeda(it.preco) : ""}" placeholder="R$ 0,00" inputmode="decimal">
      </div>
      <div class="field it-sub">
        ${i === 0 ? "<label>Subtotal</label>" : ""}
        <div class="it-subvalor" data-sub="${i}">${moeda(subtotalItem(it))}</div>
      </div>
      <button class="icon-btn it-rm" data-rmit="${i}" title="Remover item"
        ${pedidoItensTmp.length === 1 ? "disabled style=\"opacity:.3\"" : ""}>${icon("trash",14,2)}</button>
    </div>
    <div class="faixa-dica" data-faixa="${i}"></div>
    </div>`).join("");

  ligarListasProduto();

  // digitação nos campos
  box.querySelectorAll("[data-it]").forEach(inp => {
    const i = Number(inp.dataset.it), k = inp.dataset.k;
    inp.oninput = () => {
      pedidoItensTmp[i][k] = k === "produto" ? inp.value
        : k === "quantidade" ? (Number(inp.value) || 0)
        : parseMoeda(inp.value);
      if(k === "preco") pedidoPrecoAuto.delete(pedidoItensTmp[i].id);   // digitou: é seu
      if(k === "produto") abrirListaProduto(i, inp.value);
      atualizarFaixaItem(i);
      atualizarTotais();
    };
    if(k === "produto"){
      // digitou o nome inteiro de um produto da tabela sem usar a lista
      inp.onblur = () => aplicarPrecoDoCliente(i, true);
    }
    if(k === "preco"){
      inp.onblur = () => {
        if(!pedidoItensTmp[i]) return;          // a janela já fechou
        const v = parseMoeda(inp.value);
        pedidoItensTmp[i].preco = v;
        inp.value = v ? moeda(v) : "";
        atualizarFaixaItem(i);
        atualizarTotais();
      };
    }
    // a lista não abre sozinha ao entrar no campo: abre ao digitar
    // ou ao clicar na setinha, para não tapar o modal na hora que abre
    // Enter no último campo cria a próxima linha
    inp.onkeydown = e => {
      if(e.key === "Escape" && k === "produto"){ fecharListasProduto(); return; }
      if(e.key !== "Enter") return;
      e.preventDefault();
      // no campo do produto, Enter pega o primeiro da lista aberta
      if(k === "produto"){
        const lista = document.querySelector(`[data-lista="${i}"].show .prod-op`);
        if(lista){ lista.click(); return; }
      }
      addItemPedido();
    };
  });

  box.querySelectorAll("[data-rmit]").forEach(b => {
    b.onclick = () => {
      if(pedidoItensTmp.length === 1) return;
      pedidoItensTmp.splice(Number(b.dataset.rmit), 1);
      renderItensPedido();
    };
  });

  atualizarTotais();
}

function atualizarTotais(){
  pedidoItensTmp.forEach((it,i) => {
    atualizarFaixaItem(i, true);
    const el = document.querySelector(`[data-sub="${i}"]`);
    if(el) el.textContent = moeda(subtotalItem(it));
  });
  const total = pedidoItensTmp.reduce((s,it) => s + subtotalItem(it), 0);
  const pecas = pedidoItensTmp.reduce((s,it) => s + (Number(it.quantidade) || 0), 0);
  const pct = parsePct(document.getElementById("ped_comis").value);
  document.getElementById("pedTotal").textContent = moeda(total);
  document.getElementById("pedComisVal").textContent = moeda(total * pct / 100);
  document.getElementById("pedComisLbl").textContent =
    pct ? `Total comissão (${fmtPct(pct)})` : "Total comissão";
  document.getElementById("pedPecas").textContent =
    `${pedidoItensTmp.length} ${pedidoItensTmp.length === 1 ? "item" : "itens"} · ${pecas.toLocaleString("pt-BR")} un.`;
  atualizarLinhaFrete();        // "Frete FOB + R$ X · Total a pagar com frete"
}

/* =========================================================
   Produto do item: lista da tabela de preços do funil
   (digitando filtra; pela setinha abre tudo, separado por linha)
   ========================================================= */
function catalogoDoPedido(filtro){
  const f = chaveTexto(filtro);
  const doFunil = (typeof produtosEmOrdem === "function") ? produtosEmOrdem() : [];
  const achados = doFunil.filter(p =>
    !f || chaveTexto(p.nome + " " + (p.linha || "") + " " + (p.sub || "")).includes(f));

  // nomes que você já digitou à mão em pedidos anteriores
  const card = (typeof cardAtual === "function") ? cardAtual() : null;
  const jaNoFunil = new Set(doFunil.map(p => chaveTexto(p.nome)));
  const antigos = [...new Set([...((card && card.produtos) || []), ...((dados.listas && dados.listas.produtos) || [])])]
    .filter(v => v && !jaNoFunil.has(chaveTexto(v)) && (!f || chaveTexto(v).includes(f)));

  return { achados, antigos };
}

function abrirListaProduto(i, filtro){
  const box = document.querySelector(`[data-lista="${i}"]`);
  if(!box) return;
  const { achados, antigos } = catalogoDoPedido(filtro);

  if(!achados.length && !antigos.length){
    box.innerHTML = `<div class="prod-nada">Nada com esse nome na sua tabela de preços — pode digitar do jeito que quiser, o pedido aceita.</div>`;
  }else{
    let html = "", linhaAtual = null, subAtual = null;
    achados.forEach(p => {
      const nomeLinha = p.linha || "Sem linha";
      if(nomeLinha !== linhaAtual){
        html += `<div class="prod-grupo">${esc(nomeLinha)}</div>`;
        linhaAtual = nomeLinha; subAtual = null;
      }
      if(p.sub && p.sub !== subAtual){
        html += `<div class="prod-grupo sub">${esc(p.sub)}</div>`;
        subAtual = p.sub;
      }
      html += `<button class="prod-op" type="button" data-escolher="${i}" data-nome="${esc(p.nome)}">
        <span>${esc(p.nome)}</span>
        <span class="faixa">${textoFaixa(p) || "sem preço"}</span>
      </button>`;
    });
    if(antigos.length){
      html += `<div class="prod-grupo">Já usados antes</div>`;
      html += antigos.map(v => `<button class="prod-op" type="button" data-escolher="${i}" data-nome="${esc(v)}">
        <span>${esc(v)}</span></button>`).join("");
    }
    box.innerHTML = html;
  }

  fecharListasProduto(i);
  box.classList.add("show");
  box.querySelectorAll("[data-escolher]").forEach(b => {
    b.onclick = () => escolherProdutoItem(Number(b.dataset.escolher), b.dataset.nome);
  });
}

function fecharListasProduto(menosEste){
  document.querySelectorAll(".prod-lista.show").forEach(el => {
    if(menosEste != null && el.dataset.lista === String(menosEste)) return;
    el.classList.remove("show");
  });
}

function escolherProdutoItem(i, nome){
  if(!pedidoItensTmp[i]) return;
  pedidoItensTmp[i].produto = nome;
  const inp = document.querySelector(`[data-it="${i}"][data-k="produto"]`);
  if(inp) inp.value = nome;
  fecharListasProduto();
  atualizarFaixaItem(i);
  aplicarPrecoDoCliente(i, false);
  const p = document.querySelector(`[data-it="${i}"][data-k="preco"]`);
  if(p){ p.focus(); p.select(); }
}

function ligarListasProduto(){
  document.querySelectorAll("[data-abrelista]").forEach(b => {
    b.onclick = e => {
      e.stopPropagation();
      const i = Number(b.dataset.abrelista);
      const box = document.querySelector(`[data-lista="${i}"]`);
      const aberta = box && box.classList.contains("show");
      fecharListasProduto();
      if(!aberta) abrirListaProduto(i, "");     // pela setinha, mostra tudo
    };
  });
}

/** Linha de apoio embaixo do item: a faixa do produto, ou o aviso. */
function atualizarFaixaItem(i){
  const el = document.querySelector(`[data-faixa="${i}"]`);
  if(!el) return;
  const it = pedidoItensTmp[i] || {};
  const prod = (typeof produtoPorNome === "function") ? produtoPorNome(it.produto) : null;
  const campoPreco = document.querySelector(`[data-it="${i}"][data-k="preco"]`);

  if(!prod){
    el.className = "faixa-dica";
    el.innerHTML = "";
    if(campoPreco) campoPreco.classList.remove("alerta");
    return;
  }

  const fora = foraDaFaixa(prod, it.preco);
  el.className = "faixa-dica" + (fora ? " fora" : "");
  el.innerHTML = fora
    ? `${icon("clock",11,2.4)} <b>${fora === "abaixo" ? "Abaixo do mínimo" : "Acima do máximo"}</b> — a faixa deste produto é
       ${textoFaixa(prod)} por unidade. Você ainda pode salvar assim.`
    : `Faixa deste produto: ${textoFaixa(prod)} <span class="por-un">por unidade</span>${
        prod.precoMin || prod.precoMax ? "" : " (sem preço cadastrado)"}`;
  if(campoPreco) campoPreco.classList.toggle("alerta", !!fora);
}

/** Itens do pedido que ficaram fora da faixa cadastrada. */
function itensForaDaFaixa(itens){
  if(typeof produtoPorNome !== "function") return [];
  return itens.map(it => {
    const prod = produtoPorNome(it.produto);
    const fora = prod ? foraDaFaixa(prod, it.preco) : "";
    return fora ? { it, prod, fora } : null;
  }).filter(Boolean);
}

function addItemPedido(){
  pedidoItensTmp.push({ id: uid(), produto:"", quantidade:1, preco:0 });
  renderItensPedido();
  const inputs = document.querySelectorAll('[data-k="produto"]');
  if(inputs.length) inputs[inputs.length-1].focus();
}

async function salvarPedido(){
  const card = cardAtual();
  if(!card) return;

  const itens = pedidoItensTmp
    .filter(it => (it.produto || "").trim() || Number(it.quantidade) || Number(it.preco))
    .map(it => ({
      id: it.id || uid(),
      produto: (it.produto || "").trim(),
      quantidade: Number(it.quantidade) || 0,
      preco: Number(it.preco) || 0
    }));

  if(!itens.length){ toast("Adicione pelo menos um item ao pedido.", "err"); return; }
  if(itens.some(it => !it.produto)){ toast("Todo item precisa do nome do produto.", "err"); return; }

  /* aviso de preço fora da faixa — avisa e deixa salvar mesmo assim,
     porque cada cliente tem a sua negociação */
  const fora = itensForaDaFaixa(itens);
  if(fora.length){
    const linhas = fora.map(x =>
      `• ${x.it.produto}: ${moeda(x.it.preco)} — ${x.fora === "abaixo"
        ? "abaixo do mínimo de " + moeda(x.prod.precoMin)
        : "acima do máximo de " + moeda(x.prod.precoMax)}`).join("\n");
    const ok = await confirmar(
      `${fora.length === 1 ? "Um item está" : fora.length + " itens estão"} fora da faixa que você cadastrou:\n\n${linhas}\n\nSe foi esse o preço que você fechou, é só confirmar.`,
      { titulo:"Preço fora da faixa", ok:"Está certo, salvar assim" });
    if(!ok) return;
  }

  const data = document.getElementById("ped_data").value;
  // pagamento e frete escolhidos nos blocos; o texto curto fica para listas e pedidos antigos
  const { pagamento, freteInfo, formaPagamento: pgto, frete } = lerBlocosPedido();
  const pct = parsePct(document.getElementById("ped_comis").value);

  card.pedidos = card.pedidos || [];

  if(pedidoEditandoId){
    const p = card.pedidos.find(x => x.id === pedidoEditandoId);
    if(p){
      p.itens = itens;
      p.data = data;
      p.formaPagamento = pgto;
      p.frete = frete;
      p.pagamento = pagamento;
      p.freteInfo = freteInfo;
      p.comissaoPct = pct;
      p.atualizadoEm = new Date().toISOString();
    }
    toast("Pedido atualizado.");
  } else {
    // o que era atual desce para o histórico
    card.pedidos.forEach(p => { p.atual = false; });
    const numero = card.pedidos.reduce((m,p) => Math.max(m, p.numero || 0), 0) + 1;
    card.pedidos.push({
      id: uid(), numero, data,
      itens, formaPagamento: pgto, frete, pagamento, freteInfo, comissaoPct: pct,
      atual: true, comentarios: [],
      criadoEm: new Date().toISOString(),
      criadoPor: dados.usuario,
      atualizadoEm: new Date().toISOString()
    });
    toast(card.pedidos.length > 1
      ? `Pedido #${numero} lançado. O anterior foi para o histórico.`
      : `Pedido #${numero} lançado.`);
  }

  // guarda os produtos novos para sugerir depois
  itens.forEach(it => {
    if(it.produto && !dados.listas.produtos.includes(it.produto)) dados.listas.produtos.push(it.produto);
  });

  card.atualizadoEm = new Date().toISOString();
  salvar();
  fecharPedidoModal();
  histAba = "pedidos";
  renderNegocio();
  render();
}

/* ---------------- ligações fixas do modal ---------------- */
function ligarPedidoModal(){
  document.getElementById("pedFechar").onclick = fecharPedidoModal;
  document.getElementById("pedCancelar").onclick = fecharPedidoModal;
  document.getElementById("pedSalvar").onclick = salvarPedido;
  document.getElementById("pedAddItem").onclick = addItemPedido;
  document.getElementById("ped_comis").addEventListener("input", atualizarTotais);
  document.getElementById("pedidoOverlay").addEventListener("click", e => {
    if(!e.target.closest(".it-prod")) fecharListasProduto();
  }, true);
}


/* =========================================================
   Ficha do pedido — para imprimir ou salvar em PDF.

   Duas vias, escolhidas no rodapé do pedido (ou na própria ficha):

   - FORNECEDOR: a ficha completa que vai para a empresa faturar.
     Logo, representante, funil, linha do produto e, se marcar,
     a comissão.

   - CLIENTE: a via que vai para o cliente. Não pode ter nada que
     mostre que existe uma consultoria/representante no meio:
     sem logo, sem representante, sem nome do funil, sem comissão,
     sem a linha do produto (ex.: "Tinta · Premium"), sem dados
     bancários e sem o autor dos comentários. Só os dados do
     cliente, o produto com qtd e preço, os totais e o pagamento.

   Nas duas vias o arquivo sai com o nome
   "<razão social> <AAAAMMDD de hoje>" (ex.: "SAINT LEEZ 20261209").
   "Baixar PDF" gera o arquivo aqui mesmo (pdf-pedido.js) e baixa
   direto com esse nome — não depende da janela de salvar do
   Windows, que com "Microsoft Print to PDF" vinha sem nome.
   "Imprimir" continua usando a impressão do navegador, sem o
   cabeçalho/rodapé que ele põe sozinho (endereço do site, data).
   "Efetivar pedido" manda a via do fornecedor para o WhatsApp
   do dono (pdf-pedido.js).
   ========================================================= */
let fichaComissao = false;      // por padrão a comissão NÃO vai na ficha
let fichaVia = "fornecedor";    // "fornecedor" ou "cliente"
let fichaComentCliente = true;  // comentários na via do cliente (só o texto)

function abrirFichaPedido(card, pedidoId, via){
  const p = (card.pedidos || []).find(x => x.id === pedidoId);
  if(!p) return;
  fichaVia = via === "cliente" ? "cliente" : "fornecedor";
  renderFicha(card, p);
  document.getElementById("fichaOverlay").classList.add("show");
}
function fecharFicha(){
  document.getElementById("fichaOverlay").classList.remove("show");
}

/** Data de hoje no formato do nome do arquivo: 20261209. */
function dataHojeArquivo(){
  const d = new Date();
  return d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
}

/** Nome do arquivo do PDF: "<razão social> <AAAAMMDD de hoje>".
    Sem razão social cadastrada, usa o nome fantasia.
    Tira só o que o Windows não aceita em nome de arquivo. */
function nomeArquivoPedido(card){
  const nome = String((card && (card.razaoSocial || card.nome)) || "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/, "") || "Cliente";
  return `${nome} ${dataHojeArquivo()}`;
}

function linhaFicha(rot, val){
  if(!val) return "";
  return `<div class="fi-linha"><span>${esc(rot)}</span><b>${esc(val)}</b></div>`;
}

/* ---------------- pedaços da folha (iguais nas duas vias) ---------------- */
function fichaEndereco(card){
  return [
    card.rua && (card.rua + (card.numero_end ? ", " + card.numero_end : "")),
    card.complemento, card.bairro,
    [card.cidade, card.estado].filter(Boolean).join(" - "),
    card.cep && ("CEP " + card.cep),
    card.pais
  ].filter(Boolean).join(" · ");
}

function fichaSecaoCliente(card){
  return `
        <div class="fi-secao">
          <h4>Dados do cliente</h4>
          <div class="fi-grade">
            ${linhaFicha("Nome fantasia", card.nome)}
            ${linhaFicha("Razão social", card.razaoSocial)}
            ${linhaFicha("CNPJ", card.cnpj)}
            ${linhaFicha("Inscrição estadual", card.inscricaoEstadual)}
            ${linhaFicha("Responsável", card.responsavelEmpresa)}
          </div>
        </div>`;
}

function fichaSecaoContato(card){
  return `
        <div class="fi-secao">
          <h4>Contato</h4>
          <div class="fi-grade">
            ${linhaFicha("E-mail", card.email)}
            ${linhaFicha("WhatsApp", card.whatsapp)}
            ${linhaFicha("Telefone", card.telefone)}
            ${linhaFicha("Celular", card.celular)}
            ${linhaFicha("Fax", card.fax)}
            ${linhaFicha("Ramal", card.ramal)}
            ${linhaFicha("Website", card.website)}
          </div>
        </div>`;
}

function fichaSecaoEndereco(card){
  const endereco = fichaEndereco(card);
  return `
        <div class="fi-secao">
          <h4>Endereço de faturamento</h4>
          ${endereco
            ? `<p class="fi-endereco">${esc(endereco)}</p>`
            : `<p class="fi-endereco vazio">Endereço não cadastrado.</p>`}
        </div>`;
}

/** Tabela de itens + totais. comLinha = mostra a linha do produto
    embaixo do nome (só na via do fornecedor). */
function fichaItensETotais(p, comLinha){
  const pecas = (p.itens||[]).reduce((s,it) => s + (Number(it.quantidade)||0), 0);
  return `
          <table class="rel-tab">
            <thead>
              <tr>
                <th style="width:34px">#</th><th>Produto</th>
                <th class="num">Qtd</th><th class="num">Preço unit.</th><th class="num">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              ${(p.itens||[]).map((it,i) => {
                const prod = (comLinha && typeof produtoPorNome === "function") ? produtoPorNome(it.produto) : null;
                const cam = prod ? caminhoProduto(prod) : "";
                return `
                <tr>
                  <td>${i+1}</td>
                  <td><b>${esc(it.produto || "—")}</b>${cam ? `<span class="fi-cam">${esc(cam)}</span>` : ""}</td>
                  <td class="num">${(Number(it.quantidade)||0).toLocaleString("pt-BR")}</td>
                  <td class="num">${moeda(it.preco)}</td>
                  <td class="num" style="font-weight:700">${moeda(subtotalItem(it))}</td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>

          ${freteCobrado(p) > 0 ? `
          <div class="fi-totais">
            <div><span>Itens</span><b>${(p.itens||[]).length}</b></div>
            <div><span>Total do pedido</span><b>${moeda(totalPedido(p))}</b></div>
            <div><span>Frete (FOB)</span><b>${moeda(freteCobrado(p))}</b></div>
            <div class="destaque"><span>Total a pagar com frete</span><b>${moeda(totalAPagar(p))}</b></div>
          </div>` : `
          <div class="fi-totais">
            <div><span>Itens</span><b>${(p.itens||[]).length}</b></div>
            <div><span>Quantidade total</span><b>${pecas.toLocaleString("pt-BR")} un.</b></div>
            <div class="destaque"><span>Total a pagar</span><b>${moeda(totalPedido(p))}</b></div>
          </div>`}`;
}

function fichaSecaoPagamento(p, ehCliente){
  const tr = textoTransportadora(p, ehCliente);
  const pares = [...paresPagamento(p), ["Frete", textoFrete(p, ehCliente) || "Não informado"]]
    .concat(tr ? [["Transportadora", tr]] : []);
  return `
        <div class="fi-secao">
          <h4>Pagamento e frete</h4>
          <div class="fi-grade">
            ${pares.map(([r, v]) => `<div class="fi-linha"><span>${esc(r)}</span><b>${esc(v)}</b></div>`).join("")}
          </div>
        </div>`;
}

/** comAutor = mostra quem escreveu e quando (só na via do fornecedor). */
function fichaSecaoComentarios(p, comAutor){
  const lista = (p.comentarios || []).filter(k => String(k.texto || "").trim());
  return `
        <div class="fi-secao">
          <h4>Comentários</h4>
          ${lista.length
            ? `<ul class="fi-coments">${lista.map(k => `
                <li>
                  ${comAutor ? `<div class="fi-coment-topo">${esc(k.autor || "")} · ${esc(fmtLongo(k.criadoEm))}</div>` : ""}
                  <div class="fi-coment-txt">${esc(k.texto)}</div>
                </li>`).join("")}</ul>`
            : `<p class="fi-endereco vazio">Nenhum comentário neste pedido.</p>`}
        </div>`;
}

function fichaFechamento(card, p){
  return `
        <div class="fi-assinaturas">
          <div><span></span>Conferido por</div>
          <div><span></span>Aprovado por</div>
        </div>

        <div class="rel-rodape">
          Emitido em ${esc(fmtLongo(new Date().toISOString()))} · Pedido #${p.numero} · ${esc(card.nome)}
        </div>`;
}

/* ---------------- via do FORNECEDOR (ficha completa) ---------------- */
function folhaFornecedor(card, p){
  return `
        <div class="folha-topo">
          <img src="img/logo.svg" alt="Gustavo de Oliveira" class="folha-logo">
          <div class="folha-info">
            <h3>Pedido nº ${p.numero}</h3>
            <div>Data do pedido: <b>${esc(fmtData(p.data) || "—")}</b></div>
            <div>Representante: <b>${esc(dados.usuario || "—")}</b>${dados.boardName ? " · " + esc(dados.boardName) : ""}</div>
          </div>
        </div>

        ${fichaSecaoCliente(card)}

        ${(card.banco || card.agencia || card.contaCorrente || card.contaPoupanca || card.pix) ? `
        <div class="fi-secao">
          <h4>Dados bancários</h4>
          <div class="fi-grade">
            ${linhaFicha("Banco", card.banco)}
            ${linhaFicha("Agência", card.agencia)}
            ${linhaFicha("Conta corrente", card.contaCorrente)}
            ${linhaFicha("Conta poupança", card.contaPoupanca)}
            ${linhaFicha("Pix", card.pix)}
          </div>
        </div>` : ""}

        ${fichaSecaoContato(card)}
        ${fichaSecaoEndereco(card)}

        <div class="fi-secao fi-itens">
          <h4>Itens do pedido</h4>
          ${fichaItensETotais(p, true)}

          ${fichaComissao && p.comissaoPct ? `
            <div class="fi-comis">Comissão do representante: ${esc(fmtPct(p.comissaoPct))} · <b>${moeda(comissaoPedido(p))}</b></div>` : ""}
        </div>

        ${fichaSecaoPagamento(p, false)}
        ${fichaSecaoComentarios(p, true)}
        ${fichaFechamento(card, p)}`;
}

/* ---------------- via do CLIENTE (limpa) ----------------
   Nada de logo, representante, funil, comissão, linha do
   produto, dados bancários ou autor de comentário. */
function folhaCliente(card, p){
  return `
        <div class="folha-topo folha-topo-cli">
          <div class="folha-info">
            <h3>Pedido nº ${p.numero}</h3>
            <div>Data do pedido: <b>${esc(fmtData(p.data) || "—")}</b></div>
          </div>
        </div>

        ${fichaSecaoCliente(card)}
        ${fichaSecaoContato(card)}
        ${fichaSecaoEndereco(card)}

        <div class="fi-secao fi-itens">
          <h4>Itens do pedido</h4>
          ${fichaItensETotais(p, false)}
        </div>

        ${fichaSecaoPagamento(p, true)}
        ${fichaComentCliente ? fichaSecaoComentarios(p, false) : ""}
        ${fichaFechamento(card, p)}`;
}

/* ---------------- o modal da ficha ---------------- */
function renderFicha(card, p){
  const ehCliente = fichaVia === "cliente";
  const total = totalPedido(p);
  const arquivo = nomeArquivoPedido(card);

  document.getElementById("fichaContent").innerHTML = `
    <div class="modal-head">
      <div class="avatar-sq">${icon("doc",20,1.9)}</div>
      <div style="flex:1;min-width:0">
        <h2>Ficha do pedido #${p.numero} · ${ehCliente ? "via do cliente" : "via do fornecedor"}</h2>
        <div class="sub">${esc(card.nome)} · ${esc(fmtData(p.data) || "sem data")} · ${moeda(total)}</div>
      </div>
      <button class="icon-btn lg" id="fichaFechar" aria-label="Fechar">${icon("x",17,2.2)}</button>
    </div>

    <div class="modal-body">
      <div class="fi-topo-tela nao-imprime">
        <div class="fi-vias" role="group" aria-label="Qual via gerar">
          <button type="button" data-fivia="fornecedor" class="${ehCliente ? "" : "on"}" aria-pressed="${!ehCliente}">Via do fornecedor</button>
          <button type="button" data-fivia="cliente" class="${ehCliente ? "on" : ""}" aria-pressed="${ehCliente}">Via do cliente</button>
        </div>
        <div class="fi-aviso">
          ${ehCliente
            ? "Sem logo, representante, funil, comissão e linha do produto — pode mandar direto para o cliente."
            : "Ficha completa para o fornecedor faturar."}
          <span class="fi-arquivo">Arquivo: <b>${esc(arquivo)}.pdf</b></span>
        </div>
      </div>

      <div id="fichaEnvio" class="nao-imprime"></div>

      <div class="folha" id="fichaFolha">
        <table class="folha-pagina">
          <thead class="folha-margem"><tr><td><div></div></td></tr></thead>
          <tfoot class="folha-margem"><tr><td><div></div></td></tr></tfoot>
          <tbody><tr><td class="folha-miolo">
            ${ehCliente ? folhaCliente(card, p) : folhaFornecedor(card, p)}
          </td></tr></tbody>
        </table>
      </div>
    </div>

    <div class="modal-foot">
      ${ehCliente
        ? `<label class="check left" title="Desmarque se algum comentário deste pedido for só para você">
             <input type="checkbox" id="fichaComent" ${fichaComentCliente ? "checked" : ""}> Incluir comentários
           </label>`
        : `<label class="check left" title="Marque se a ficha for de uso interno">
             <input type="checkbox" id="fichaComis" ${fichaComissao ? "checked" : ""}> Incluir minha comissão
           </label>`}
      <button class="btn" id="fichaFechar2">Fechar</button>
      <button class="btn" id="fichaPrint" title="Abre a impressão do navegador (papel)">Imprimir</button>
      <button class="btn btn-primary" id="fichaBaixar" title="Baixa o PDF já com o nome ${esc(arquivo)}.pdf">${icon("doc",14,2)} Baixar PDF</button>
      ${ehCliente
        ? `<button class="btn btn-zap" id="fichaOrcamento" title="Baixa a via do cliente e abre o WhatsApp do cliente com o orçamento pronto">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.2a9.7 9.7 0 0 0-8.4 14.6L2.3 21.7l5-1.3A9.7 9.7 0 1 0 12 2.2zm0 17.7c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .1-1.2c0-.1-.2-.2-.6-.4z"/></svg>
        Orçamento
      </button>`
        : `<button class="btn btn-zap" id="fichaEfetivar" title="Baixa a via do fornecedor e abre o WhatsApp do fornecedor com a mensagem pronta">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.2a9.7 9.7 0 0 0-8.4 14.6L2.3 21.7l5-1.3A9.7 9.7 0 1 0 12 2.2zm0 17.7c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .1-1.2c0-.1-.2-.2-.6-.4z"/></svg>
        Efetivar pedido
      </button>`}
    </div>
  `;

  document.getElementById("fichaFechar").onclick = fecharFicha;
  document.getElementById("fichaFechar2").onclick = fecharFicha;
  document.getElementById("fichaPrint").onclick = () =>
    imprimirFolha("fichaOverlay", { titulo: arquivo, semCabecalho: true });
  document.getElementById("fichaBaixar").onclick = () => baixarPdfFicha(card, p);
  const btEf = document.getElementById("fichaEfetivar");
  if(btEf) btEf.onclick = () => efetivarPedido(card, p);
  const btOr = document.getElementById("fichaOrcamento");
  if(btOr) btOr.onclick = () => enviarOrcamento(card, p);
  mostrarPainelEnvio(card, p);

  document.querySelectorAll("[data-fivia]").forEach(b => {
    b.onclick = () => {
      if(fichaVia === b.dataset.fivia) return;
      fichaVia = b.dataset.fivia;
      renderFicha(card, p);
    };
  });
  const chkComis = document.getElementById("fichaComis");
  if(chkComis) chkComis.onchange = e => {
    fichaComissao = e.target.checked;
    renderFicha(card, p);
  };
  const chkComent = document.getElementById("fichaComent");
  if(chkComent) chkComent.onchange = e => {
    fichaComentCliente = e.target.checked;
    renderFicha(card, p);
  };
}

function ligarFicha(){
  // a ficha só fecha pelo X ou pelo botão Fechar (clique fora não fecha mais)
}
