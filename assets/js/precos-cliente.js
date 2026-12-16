/* =========================================================
   precos-cliente.js — o preço combinado com cada cliente.

   O produto não tem preço fixo: tem um mínimo e um máximo
   (produtos.js), e com cada cliente você negocia um valor dentro
   dessa faixa. Aqui fica esse valor, produto por produto,
   cliente por cliente.

   Como não misturar um cliente com outro:
   - cada preço guarda o id do CLIENTE e o id do PRODUTO, nunca o
     nome. A chave do cliente é a mesma que o banco usa
     (card.clienteId; cliente novo usa o id do próprio cartão);
   - o pedido só procura preço no cliente do negócio aberto —
     cardAtual(), o mesmo cartão onde o pedido vai ser gravado;
   - no máximo um preço por cliente + produto (o banco também
     garante isso);
   - pedido já lançado não muda: o pedido guarda o próprio preço.

   No cadastro do cliente os preços são editados numa cópia e só
   gravam junto com o cadastro (Salvar). Cancelar descarta.
   ========================================================= */

/* ---------------- dados ---------------- */
function chaveCliente(card){ return card ? (card.clienteId || card.id) : ""; }

/**
 * Deixa a lista limpa: só preço maior que zero, de cliente e produto
 * que existem no funil, e um só por cliente + produto (fica o último).
 */
function limparPrecosCliente(lista, d){
  const base = d || dados;
  if(!base) return [];
  const prods = new Set((base.produtos || []).map(p => p.id));
  const clis = new Set((base.cards || []).map(c => c.clienteId || c.id));
  const unicos = new Map();
  (Array.isArray(lista) ? lista : []).forEach(x => {
    if(!x || !x.clienteId || !x.produtoId) return;
    const preco = Math.round((Number(x.preco) || 0) * 100) / 100;
    if(!(preco > 0)) return;
    if(!prods.has(x.produtoId) || !clis.has(x.clienteId)) return;
    unicos.set(x.clienteId + "|" + x.produtoId,
      { id: x.id || uid(), clienteId: x.clienteId, produtoId: x.produtoId, preco });
  });
  return [...unicos.values()];
}

/** Preços gravados de um cliente: Map produtoId → preço. */
function precosGravadosDoCliente(card){
  const chave = chaveCliente(card);
  const m = new Map();
  if(!chave || !dados) return m;
  (dados.precosCliente || []).forEach(r => { if(r.clienteId === chave) m.set(r.produtoId, Number(r.preco) || 0); });
  return m;
}

/**
 * Preço combinado com o cliente deste cartão para o produto com este
 * nome. 0 = não tem (o pedido deixa em branco).
 */
function precoCombinado(card, nomeProduto){
  if(!card || !dados) return 0;
  const prod = (typeof produtoPorNome === "function") ? produtoPorNome(nomeProduto) : null;
  if(!prod) return 0;
  const chave = chaveCliente(card);
  const r = (dados.precosCliente || []).find(x => x.clienteId === chave && x.produtoId === prod.id);
  return r ? (Number(r.preco) || 0) : 0;
}

/** No banco, sem a tabela nova, o preço digitado se perderia. */
function precosClienteBloqueados(){
  return typeof modoBanco !== "undefined" && modoBanco
      && typeof temPrecosCliente !== "undefined" && !temPrecosCliente;
}

/* ---------------- cópia usada pelo cadastro do cliente ---------------- */
let empPrecos = new Map();      // produtoId → preço (o que está na tela do cadastro)
let empPrecosMexeu = false;     // mudou algo que ainda não foi salvo

/** Chamado ao abrir o cadastro (card = null para cliente novo). */
function iniciarPrecosCadastro(card){
  empPrecos = card ? precosGravadosDoCliente(card) : new Map();
  empPrecosMexeu = false;
  atualizarResumoPrecos();
}

/** Chamado pelo Salvar do cadastro, com o cartão já na lista. */
function gravarPrecosCadastro(card){
  if(!empPrecosMexeu || !card || !dados) return;
  const chave = chaveCliente(card);
  const idsAntigos = new Map();
  (dados.precosCliente || []).forEach(r => { if(r.clienteId === chave) idsAntigos.set(r.produtoId, r.id); });
  const existe = new Set((dados.produtos || []).map(p => p.id));
  const meus = [];
  empPrecos.forEach((preco, produtoId) => {
    if(!(preco > 0) || !existe.has(produtoId)) return;
    meus.push({ id: idsAntigos.get(produtoId) || uid(), clienteId: chave, produtoId, preco });
  });
  dados.precosCliente = (dados.precosCliente || []).filter(r => r.clienteId !== chave).concat(meus);
  empPrecosMexeu = false;
}

function qtdPrecos(mapa){
  const existe = new Set((dados && dados.produtos || []).map(p => p.id));
  let n = 0;
  mapa.forEach((v, id) => { if(v > 0 && existe.has(id)) n++; });
  return n;
}

function atualizarResumoPrecos(){
  const el = document.getElementById("f_precosResumo");
  if(!el) return;
  const n = qtdPrecos(empPrecos);
  const semProdutos = !(dados && (dados.produtos || []).length);
  el.className = "pc-resumo" + (empPrecosMexeu ? " mexeu" : "");
  el.innerHTML = semProdutos
    ? "Cadastre os produtos primeiro (botão <b>Produtos</b>, na barra de cima)."
    : (n ? `<b>${n}</b> ${n === 1 ? "produto com preço combinado" : "produtos com preço combinado"}`
         : "Nenhum preço combinado ainda")
      + (empPrecosMexeu ? ` <span class="pc-pendente">· grava quando você salvar o cadastro</span>` : "");
}

/* ---------------- janela "Preços do cliente" ---------------- */
let pcTmp = new Map();          // cópia da janela; só volta ao cadastro no "Pronto"
let pcBusca = "";
let pcMexeu = false;

function abrirPrecosCliente(){
  pcTmp = new Map(empPrecos);
  pcBusca = ""; pcMexeu = false;
  const b = document.getElementById("pcBusca");
  if(b) b.value = "";
  const nome = (document.getElementById("f_nome") || {}).value || "";
  document.getElementById("pcSub").textContent =
    `${nome.trim() || "Cliente novo"} · funil ${(dados && dados.boardName) || "atual"}`;
  renderPrecosCliente();
  document.getElementById("precosOverlay").classList.add("show");
  document.querySelector("#precosOverlay .modal-body").scrollTop = 0;
}

function fecharPrecosCliente(){
  document.getElementById("precosOverlay").classList.remove("show");
}

async function cancelarPrecosCliente(){
  if(pcMexeu){
    const ok = await confirmar("Os preços que você digitou nesta janela vão ser descartados.",
      { titulo:"Sair sem aplicar?", ok:"Descartar", perigo:true });
    if(!ok) return;
  }
  fecharPrecosCliente();
}

function aplicarPrecosCliente(){
  if(precosClienteBloqueados()){ fecharPrecosCliente(); return; }
  if(pcMexeu){
    empPrecos = new Map([...pcTmp].filter(([, v]) => v > 0));
    empPrecosMexeu = true;
  }
  fecharPrecosCliente();
  atualizarResumoPrecos();
}

function pcBate(...textos){
  return !pcBusca || textos.some(t => chaveTexto(t || "").includes(pcBusca));
}

function htmlLinhaPreco(p, recuo){
  const v = pcTmp.get(p.id) || 0;
  const fora = v ? foraDaFaixa(p, v) : "";
  const travado = precosClienteBloqueados();
  return `
  <div class="pc-item${recuo ? " recuo" : ""}">
    <span class="pc-nome">${esc(p.nome)}</span>
    <span class="pr-preco min"><i>Mín.</i>${Number(p.precoMin) ? moeda(p.precoMin) : "—"}</span>
    <span class="pr-preco med"><i>Méd.</i>${Number(p.precoMed) ? moeda(p.precoMed) : "—"}</span>
    <span class="pr-preco max"><i>Máx.</i>${Number(p.precoMax) ? moeda(p.precoMax) : "—"}</span>
    <span class="pc-campo">
      <input class="inp num${fora ? " alerta" : ""}" data-pc="${esc(p.id)}" inputmode="decimal"
             placeholder="Sem preço" value="${v ? moeda(v) : ""}" ${travado ? "disabled" : ""}
             aria-label="Preço do cliente para ${esc(p.nome)}">
      <span class="pc-fora" data-pcfora="${esc(p.id)}">${fora === "abaixo" ? "abaixo do mínimo" : fora === "acima" ? "acima do máximo" : ""}</span>
    </span>
  </div>`;
}

function renderPrecosCliente(){
  const box = document.getElementById("pcArvore");
  if(!box) return;
  const aviso = document.getElementById("pcAviso");
  const travado = precosClienteBloqueados();
  if(aviso){
    aviso.classList.toggle("hidden", !travado);
    aviso.innerHTML = travado
      ? `Para guardar os preços do cliente falta um passo: rode o arquivo <b>banco/atualizar-precos-cliente.sql</b> no Supabase e recarregue a página. Até lá esta janela fica só para consulta.`
      : "";
  }
  document.getElementById("pcPronto").disabled = travado;

  let html = "";
  const soltos = produtosSemLinha().filter(p => pcBate(p.nome));
  if(soltos.length){
    html += `<div class="pr-linha">
      <div class="pr-linha-cab"><span class="pr-nome">Sem linha</span></div>
      ${soltos.map(p => htmlLinhaPreco(p, false)).join("")}
    </div>`;
  }
  linhasRaiz().forEach(l => {
    const diretos = produtosDaLinha(l.id).filter(p => pcBate(p.nome, l.nome));
    const subs = sublinhasDe(l.id).map(s => ({
      s, itens: produtosDaLinha(s.id).filter(p => pcBate(p.nome, s.nome, l.nome))
    })).filter(x => x.itens.length);
    if(!diretos.length && !subs.length) return;
    html += `<div class="pr-linha">
      <div class="pr-linha-cab"><span class="pr-nome">${esc(l.nome)}</span></div>
      ${diretos.map(p => htmlLinhaPreco(p, false)).join("")}
      ${subs.map(x => `
        <div class="pr-sub">
          <div class="pr-sub-cab"><span class="pr-nome">${esc(x.s.nome)}</span></div>
          ${x.itens.map(p => htmlLinhaPreco(p, true)).join("")}
        </div>`).join("")}
    </div>`;
  });

  if(!html){
    html = (dados && (dados.produtos || []).length)
      ? `<div class="empty-state">Nenhum produto com esse nome neste funil.</div>`
      : `<div class="empty-state">Nenhum produto cadastrado neste funil.<br>Cadastre primeiro no botão <b>Produtos</b>, na barra de cima.</div>`;
  }
  box.innerHTML = html;
  ligarCamposPreco();
  atualizarContaPc();
}

function atualizarContaPc(){
  const el = document.getElementById("pcConta");
  if(!el) return;
  const n = qtdPrecos(pcTmp);
  el.textContent = n ? `${n} ${n === 1 ? "produto com preço" : "produtos com preço"}` : "Nenhum preço digitado";
}

function ligarCamposPreco(){
  const campos = [...document.querySelectorAll("#pcArvore [data-pc]")];
  campos.forEach((inp, idx) => {
    const id = inp.dataset.pc;
    const marcar = () => {
      const v = parseMoeda(inp.value);
      const prod = produtoPorId(id);
      const fora = (v && prod) ? foraDaFaixa(prod, v) : "";
      inp.classList.toggle("alerta", !!fora);
      const tag = document.querySelector(`[data-pcfora="${CSS.escape(id)}"]`);
      if(tag) tag.textContent = fora === "abaixo" ? "abaixo do mínimo" : fora === "acima" ? "acima do máximo" : "";
      return v;
    };
    inp.oninput = () => {
      const v = marcar();
      if(v > 0) pcTmp.set(id, v); else pcTmp.delete(id);
      pcMexeu = true;
      atualizarContaPc();
    };
    inp.onblur = () => { const v = marcar(); inp.value = v ? moeda(v) : ""; };
    inp.onfocus = () => inp.select();
    // Enter pula para o próximo produto: dá para digitar a tabela inteira sem mouse
    inp.onkeydown = e => {
      if(e.key !== "Enter") return;
      e.preventDefault();
      const prox = campos[idx + 1];
      if(prox) prox.focus(); else inp.blur();
    };
  });
}

function ligarPrecosCliente(){
  const btn = document.getElementById("f_precosBtn");
  if(btn) btn.onclick = abrirPrecosCliente;
  document.getElementById("pcFechar").onclick = cancelarPrecosCliente;
  document.getElementById("pcCancelar").onclick = cancelarPrecosCliente;
  document.getElementById("pcPronto").onclick = aplicarPrecosCliente;
  const busca = document.getElementById("pcBusca");
  busca.oninput = () => { pcBusca = chaveTexto(busca.value); renderPrecosCliente(); };
}
