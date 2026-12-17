/* =========================================================
   frete-pagamento.js — transportadoras, formas de pagamento e
   os blocos "Pagamento" e "Frete" do pedido.

   Cadastros de cada funil (ficam em dados, como os produtos):
   - dados.transportadoras = [{ id, nome, cnpj, telefone, whatsapp,
       email, site, contato, cidade, estado, observacao }]
   - dados.pixes         = [{ id, chave, banco, nome }]
   - dados.prazosBoleto  = [{ id, prazo:"30/45/60" }]
   Dinheiro e cartão (à vista até 12x) não precisam de cadastro.

   No pedido:
   - p.pagamento = { tipo:"pix"|"dinheiro"|"cartao"|"boleto",
       prazo, parcelas, pixId, pix:{chave,banco,nome} }   (ou null)
   - p.freteInfo = { tipo:"CIF"|"FOB"|"RETIRA", valor,
       transportadoraId, transportadora:{nome,telefone,email} } (ou null)
   O pedido guarda uma CÓPIA da chave PIX e da transportadora: mudar
   ou apagar o cadastro depois não estraga pedido já lançado.
   p.formaPagamento e p.frete continuam existindo como texto curto
   (é o que os pedidos antigos têm e o que aparece em listas).

   Regra do dinheiro: o frete NUNCA entra em totalPedido() — vendas
   e comissão contam só os produtos. totalAPagar() soma o frete FOB,
   que é o que o cliente paga (cobrado no 1º boleto).
   ========================================================= */

const PARCELAS = ["À vista", "2x", "3x", "4x", "5x", "6x", "7x", "8x", "9x", "10x", "11x", "12x"];
const PRAZOS_PADRAO = ["30", "30/45", "30/45/60", "30/60", "30/45/60/90"];
const TIPOS_PAG = { pix: "PIX", dinheiro: "Dinheiro", cartao: "Cartão de crédito", boleto: "Boleto" };

const txt = v => String(v == null ? "" : v).trim();
const centavos = v => Math.round((Number(v) || 0) * 100) / 100;

/* ---------------- normalização ---------------- */
/** "30 45,60" / "30-45-60" / "60/30" → "30/45/60" (dias em ordem, sem repetir) */
function normalizarPrazo(v){
  const nums = (String(v || "").match(/\d+/g) || []).map(Number).filter(n => n > 0 && n <= 999);
  return [...new Set(nums)].sort((a, b) => a - b).join("/");
}

function normalizarTransportadora(t){
  t = t || {};
  return {
    id: t.id || uid(), nome: txt(t.nome), cnpj: txt(t.cnpj), telefone: txt(t.telefone),
    whatsapp: txt(t.whatsapp), email: txt(t.email), site: txt(t.site), contato: txt(t.contato),
    cidade: txt(t.cidade), estado: txt(t.estado).toUpperCase().slice(0, 2), observacao: txt(t.observacao)
  };
}
function normalizarPix(x){
  x = x || {};
  return { id: x.id || uid(), chave: txt(x.chave), banco: txt(x.banco), nome: txt(x.nome) };
}

function normalizarPagamento(g){
  if(!g || typeof g !== "object" || !TIPOS_PAG[g.tipo]) return null;
  const o = { tipo: g.tipo };
  if(g.tipo === "boleto") o.prazo = normalizarPrazo(g.prazo);
  if(g.tipo === "cartao") o.parcelas = PARCELAS.includes(g.parcelas) ? g.parcelas : "À vista";
  if(g.tipo === "pix"){
    const p = g.pix || {};
    o.pixId = g.pixId || "";
    o.pix = { chave: txt(p.chave), banco: txt(p.banco), nome: txt(p.nome) };
  }
  return o;
}
function normalizarFreteInfo(f){
  if(!f || typeof f !== "object" || !["CIF", "FOB", "RETIRA"].includes(f.tipo)) return null;
  const o = { tipo: f.tipo, valor: f.tipo === "RETIRA" ? 0 : Math.max(0, centavos(f.valor)) };
  const t = f.transportadora || {};
  if(f.tipo !== "RETIRA" && txt(t.nome)){
    o.transportadoraId = f.transportadoraId || "";
    o.transportadora = { nome: txt(t.nome), telefone: txt(t.telefone), email: txt(t.email) };
  }
  return o;
}

/** Listas do funil, usadas ao abrir o arquivo/navegador.
    prazosBoleto ausente (nunca mexeu) = vem com os prazos padrão;
    lista vazia de propósito continua vazia. */
function normalizarListasFretePag(raw, d){
  raw = raw || {};
  d.transportadoras = (Array.isArray(raw.transportadoras) ? raw.transportadoras : [])
    .map(normalizarTransportadora).filter(t => t.nome);
  d.pixes = (Array.isArray(raw.pixes) ? raw.pixes : []).map(normalizarPix).filter(x => x.chave);
  const vistos = new Set();
  d.prazosBoleto = Array.isArray(raw.prazosBoleto)
    ? raw.prazosBoleto.map(x => ({ id: (x && x.id) || uid(), prazo: normalizarPrazo(x && x.prazo) }))
        .filter(x => x.prazo && !vistos.has(x.prazo) && vistos.add(x.prazo))
    : PRAZOS_PADRAO.map(prazo => ({ id: uid(), prazo }));
}

/* ---------------- contas ---------------- */
function freteCobrado(p){
  const f = p && p.freteInfo;
  return f && f.tipo === "FOB" ? (Number(f.valor) || 0) : 0;
}
/** O que o cliente paga: produtos + frete FOB. Vendas e comissão NÃO usam isto. */
function totalAPagar(p){ return totalPedido(p) + freteCobrado(p); }

function pagaNoBoleto(p){
  return p && p.pagamento ? p.pagamento.tipo === "boleto" : /boleto/i.test((p && p.formaPagamento) || "");
}

/* ---------------- textos (card, ficha, PDF, mensagens) ---------------- */
/** Texto curto da forma de pagamento. */
function textoPagamento(p){
  const g = p && p.pagamento;
  if(!g) return txt(p && p.formaPagamento);
  if(g.tipo === "pix") return "PIX";
  if(g.tipo === "dinheiro") return "Dinheiro";
  if(g.tipo === "cartao") return "Cartão de crédito — " + (g.parcelas === "À vista" || !g.parcelas ? "à vista" : g.parcelas);
  if(g.tipo === "boleto") return g.prazo ? `Boleto ${g.prazo} dias` : "Boleto";
  return "";
}
/** Com os dados da chave PIX (mensagem para o fornecedor). */
function textoPagamentoCompleto(p){
  const g = p && p.pagamento;
  if(g && g.tipo === "pix" && g.pix && g.pix.chave){
    return `PIX — chave ${[g.pix.chave, g.pix.banco, g.pix.nome].filter(Boolean).join(" · ")}`;
  }
  return textoPagamento(p);
}
/** Pares rótulo/valor da forma de pagamento (ficha e PDF). */
function paresPagamento(p){
  const g = p && p.pagamento;
  if(g && g.tipo === "pix" && g.pix && g.pix.chave){
    return [["Forma de pagamento", "PIX"], ["Chave PIX", g.pix.chave], ["Banco", g.pix.banco], ["Favorecido", g.pix.nome]]
      .filter(([, v]) => v);
  }
  return [["Forma de pagamento", textoPagamento(p) || "Não informada"]];
}
function ondeCobraFrete(p){ return pagaNoBoleto(p) ? "no 1º boleto" : "junto no pagamento"; }

/** Frete por extenso. ehCliente: via do cliente (sem instrução de nota). */
function textoFrete(p, ehCliente){
  const f = p && p.freteInfo;
  if(!f) return txt(p && p.frete);
  if(f.tipo === "RETIRA") return "Retira na fábrica";
  if(f.tipo === "CIF"){
    return "CIF — o cliente paga direto à transportadora, na entrega"
      + (!ehCliente && f.valor > 0 ? ` (valor informado: ${moeda(f.valor)})` : "");
  }
  if(!(f.valor > 0)) return "FOB — valor do frete não informado";
  return ehCliente
    ? `FOB — ${moeda(f.valor)}, cobrado ${ondeCobraFrete(p)}`
    : `FOB — ${moeda(f.valor)} (lançar no campo de frete da NF e cobrar ${ondeCobraFrete(p)})`;
}
function textoTransportadora(p, ehCliente){
  const t = p && p.freteInfo && p.freteInfo.transportadora;
  if(!t || !t.nome) return "";
  return [t.nome, t.telefone, ehCliente ? "" : t.email].filter(Boolean).join(" · ");
}
/** Resumo curto ("FOB · R$ 180,00 · Braspress"): card do pedido e texto antigo. */
function resumoFrete(p){
  const f = p && p.freteInfo;
  if(!f) return txt(p && p.frete);
  const partes = [f.tipo === "RETIRA" ? "Retira na fábrica" : f.tipo];
  if(f.tipo !== "RETIRA" && f.valor > 0) partes.push(moeda(f.valor));
  if(f.transportadora && f.transportadora.nome) partes.push(f.transportadora.nome);
  return partes.join(" · ");
}

/** Linhas de frete da mensagem para o fornecedor (Efetivar pedido). */
function linhasFreteFornecedor(p){
  const f = p && p.freteInfo;
  if(!f) return [`*Frete:* ${txt(p && p.frete) || "não informado"}`];
  const l = [];
  if(f.tipo === "FOB"){
    l.push("*Frete:* FOB");
    l.push(f.valor > 0
      ? `*Valor do frete:* ${moeda(f.valor)} — lançar no campo de frete da NF e cobrar ${ondeCobraFrete(p)}`
      : "*Valor do frete:* não informado");
  }else{
    l.push(`*Frete:* ${textoFrete(p, false)}`);
  }
  const t = f.transportadora;
  if(t && t.nome) l.push(`*Transportadora:* ${[t.nome, t.telefone].filter(Boolean).join(" · ")}`);
  return l;
}

/** Mensagem do botão Orçamento (vai para o cliente). */
function mensagemOrcamento(card, p){
  const total = totalPedido(p), f = p.freteInfo, g = p.pagamento;
  const fobComValor = !!(f && f.tipo === "FOB" && f.valor > 0);
  const nome = txt(card.razaoSocial) || txt(card.nome) || "Cliente";
  const l = [`*ORÇAMENTO — ${nome.toUpperCase()}*`, "", "*Itens:*"];
  (p.itens || []).forEach(it => l.push(
    `• ${(Number(it.quantidade) || 0).toLocaleString("pt-BR")} x ${it.produto || "—"} — ${moeda(it.preco)} = ${moeda(subtotalItem(it))}`));
  l.push("");
  if(fobComValor) l.push(`*Total do pedido:* ${moeda(total)}`);
  if(g && g.tipo === "pix" && g.pix && g.pix.chave){
    l.push("*Pagamento:* PIX", `*Chave PIX:* ${g.pix.chave}`);
    if(g.pix.banco) l.push(`*Banco:* ${g.pix.banco}`);
    if(g.pix.nome) l.push(`*Favorecido:* ${g.pix.nome}`);
  }else if(textoPagamento(p)){
    l.push(`*Pagamento:* ${textoPagamento(p)}`);
  }
  const t = f && f.transportadora && f.transportadora.nome ? f.transportadora.nome : "";
  if(f){
    l.push("");
    if(f.tipo === "FOB"){
      l.push("*Frete:* FOB");
      if(t) l.push(`*Transportadora:* ${t}`);
      if(fobComValor) l.push(`*Valor do frete:* ${moeda(f.valor)} — cobrado ${ondeCobraFrete(p)}`);
    }else if(f.tipo === "CIF"){
      l.push("*Frete:* CIF — você paga direto à transportadora, na entrega");
      if(t) l.push(`*Transportadora:* ${t}`);
    }else{
      l.push("*Frete:* Retira na fábrica");
    }
  }else if(txt(p.frete)){
    l.push("", `*Frete:* ${txt(p.frete)}`);
  }
  l.push("", fobComValor
    ? `*TOTAL A PAGAR COM FRETE:* ${moeda(total + f.valor)}`
    : `*TOTAL A PAGAR:* ${moeda(total)}`);
  l.push("", "Qualquer dúvida, estou à disposição!");
  return l.join("\n");
}

/** Telefone do cliente para o WhatsApp: WhatsApp do cadastro, senão celular, senão telefone. */
function telefoneWhatsCliente(card){
  for(const campo of ["whatsapp", "celular", "telefone"]){
    let d = String((card && card[campo]) || "").replace(/\D/g, "");
    if(d.length === 10 || d.length === 11) d = "55" + d;
    if(d.length >= 12) return d;
  }
  return "";
}

/** Sem as tabelas no banco (SQL não rodado), cadastrar aqui se perderia. */
function cadastroFretePagTravado(){
  return typeof fretePagBloqueado === "function" && fretePagBloqueado();
}
const AVISO_SQL_FRETEPAG = 'Para guardar este cadastro falta um passo: rode o arquivo <b>banco/atualizar-frete-pagamento.sql</b> no Supabase e recarregue a página. Até lá esta janela fica só para consulta.';
function avisoTravado(id){
  const el = document.getElementById(id);
  const trav = cadastroFretePagTravado();
  el.classList.toggle("hidden", !trav);
  el.innerHTML = trav ? AVISO_SQL_FRETEPAG : "";
  return trav;
}
function travarSeSemBanco(){
  if(!cadastroFretePagTravado()) return false;
  toast("Rode antes o arquivo banco/atualizar-frete-pagamento.sql no Supabase para poder cadastrar.", "err");
  return true;
}

/* =========================================================
   MENU "CADASTROS" DA BARRA
   ========================================================= */
function ligarMenuCadastros(){
  const btn = document.getElementById("cadBtn"), menu = document.getElementById("cadMenu");
  if(!btn || !menu) return;
  btn.onclick = e => {
    e.stopPropagation();
    const aberto = menu.classList.toggle("show");
    btn.setAttribute("aria-expanded", aberto ? "true" : "false");
  };
  document.addEventListener("click", () => { menu.classList.remove("show"); btn.setAttribute("aria-expanded", "false"); });
  menu.addEventListener("click", e => {
    e.stopPropagation();
    if(e.target.closest("button")){ menu.classList.remove("show"); btn.setAttribute("aria-expanded", "false"); }
  });
  document.getElementById("transpBtn").onclick = () => abrirTransportadoras();
  document.getElementById("pagBtn").onclick = () => abrirFormasPagamento();
}

/* =========================================================
   TRANSPORTADORAS
   ========================================================= */
let transpBusca = "";
let transpAoFechar = null;      // quem abriu (o pedido) atualiza a lista dele
let transpEditandoId = null;
let transpFichaAoSalvar = null;

function abrirTransportadoras(aoFechar){
  transpAoFechar = aoFechar || null;
  transpBusca = "";
  document.getElementById("trBusca").value = "";
  document.getElementById("trSub").textContent = `Funil ${(dados && dados.boardName) || ""} — cada funil tem as suas`;
  renderTransportadoras();
  document.getElementById("trNova").disabled = avisoTravado("trAviso");
  document.getElementById("transpOverlay").classList.add("show");
}
function fecharTransportadoras(){
  document.getElementById("transpOverlay").classList.remove("show");
  const f = transpAoFechar; transpAoFechar = null;
  if(f) f();
}

function renderTransportadoras(){
  const lista = (dados.transportadoras || []).slice().sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const b = transpBusca;
  const vis = lista.filter(t => !b || [t.nome, t.cidade, t.contato, t.email, t.telefone].some(x => chaveTexto(x || "").includes(b)));
  const box = document.getElementById("trLista");
  box.innerHTML = vis.length ? vis.map(t => `
    <div class="tr-item">
      <div class="tr-av">${ICONE_CAMINHAO}</div>
      <div class="tr-info">
        <b>${esc(t.nome)}</b>
        <span>${[t.telefone, t.email, [t.cidade, t.estado].filter(Boolean).join("/")].filter(Boolean).map(esc).join(" · ") || '<i class="muted">sem contato cadastrado</i>'}</span>
        ${t.contato ? `<span class="tr-cont">Contato: ${esc(t.contato)}</span>` : ""}
      </div>
      <span class="pr-acts tr-acts">
        <button class="icon-btn" type="button" data-tred="${esc(t.id)}" title="Editar" aria-label="Editar ${esc(t.nome)}">${icon("edit", 14, 1.9)}</button>
        <button class="icon-btn perigo" type="button" data-trdel="${esc(t.id)}" title="Excluir" aria-label="Excluir ${esc(t.nome)}">${icon("trash", 14, 1.9)}</button>
      </span>
    </div>`).join("")
    : `<div class="empty-state">${lista.length ? "Nenhuma transportadora com esse nome." : "Nenhuma transportadora cadastrada neste funil.<br>Clique em <b>Nova transportadora</b>."}</div>`;
  box.querySelectorAll("[data-tred]").forEach(x => x.onclick = () => abrirFichaTransportadora(x.dataset.tred));
  box.querySelectorAll("[data-trdel]").forEach(x => x.onclick = () => excluirTransportadora(x.dataset.trdel));
  const n = lista.length;
  document.getElementById("trConta").textContent = n ? `${n} ${n === 1 ? "transportadora" : "transportadoras"}` : "";
}

const CAMPOS_TRANSP = ["nome", "cnpj", "telefone", "whatsapp", "email", "site", "contato", "cidade", "estado", "observacao"];

function abrirFichaTransportadora(id, aoSalvar){
  if(travarSeSemBanco()) return;
  transpEditandoId = id || null;
  transpFichaAoSalvar = aoSalvar || null;
  const t = id ? (dados.transportadoras || []).find(x => x.id === id) : null;
  CAMPOS_TRANSP.forEach(k => { document.getElementById("tf_" + k).value = t ? (t[k] || "") : ""; });
  document.getElementById("tfTitulo").textContent = t ? "Editar transportadora" : "Nova transportadora";
  document.getElementById("tfExcluir").style.display = t ? "" : "none";
  document.getElementById("transpFichaOverlay").classList.add("show");
  setTimeout(() => document.getElementById("tf_nome").focus(), 60);
}
function fecharFichaTransportadora(){
  document.getElementById("transpFichaOverlay").classList.remove("show");
  transpEditandoId = null; transpFichaAoSalvar = null;
}
function salvarFichaTransportadora(){
  const v = {};
  CAMPOS_TRANSP.forEach(k => { v[k] = document.getElementById("tf_" + k).value; });
  const t = normalizarTransportadora({ ...v, id: transpEditandoId || uid() });
  if(!t.nome){ toast("Digite o nome da transportadora.", "err"); document.getElementById("tf_nome").focus(); return; }
  const repetida = (dados.transportadoras || []).find(x => x.id !== t.id && chaveTexto(x.nome) === chaveTexto(t.nome));
  if(repetida){ toast(`Já existe a transportadora "${repetida.nome}" neste funil.`, "err"); return; }
  dados.transportadoras = dados.transportadoras || [];
  const i = dados.transportadoras.findIndex(x => x.id === t.id);
  if(i >= 0) dados.transportadoras[i] = t; else dados.transportadoras.push(t);
  salvar();
  const cb = transpFichaAoSalvar;
  fecharFichaTransportadora();
  toast(i >= 0 ? "Transportadora atualizada." : "Transportadora cadastrada.");
  if(document.getElementById("transpOverlay").classList.contains("show")) renderTransportadoras();
  if(cb) cb(t.id);
}
async function excluirTransportadora(id){
  if(travarSeSemBanco()) return;
  const t = (dados.transportadoras || []).find(x => x.id === id);
  if(!t) return;
  const ok = await confirmar(`Excluir a transportadora "${t.nome}"? Os pedidos já lançados com ela continuam mostrando o nome dela.`,
    { titulo: "Excluir transportadora", ok: "Excluir", perigo: true });
  if(!ok) return;
  dados.transportadoras = dados.transportadoras.filter(x => x.id !== id);
  salvar();
  if(document.getElementById("transpFichaOverlay").classList.contains("show")) fecharFichaTransportadora();
  renderTransportadoras();
  toast("Transportadora excluída.");
}

/* =========================================================
   FORMAS DE PAGAMENTO
   ========================================================= */
let pagAoFechar = null;
let pixEditandoId = null;
let pixAoSalvar = null;

function abrirFormasPagamento(aoFechar){
  pagAoFechar = aoFechar || null;
  document.getElementById("pgSub").textContent = `Funil ${(dados && dados.boardName) || ""} — cada funil tem as suas`;
  document.getElementById("pgNovoPrazo").value = "";
  renderFormasPagamento();
  const trav = avisoTravado("pgAviso");
  ["pgNovaPix", "pgAddPrazo", "pgNovoPrazo"].forEach(id => { document.getElementById(id).disabled = trav; });
  document.getElementById("pagOverlay").classList.add("show");
}
function fecharFormasPagamento(){
  document.getElementById("pagOverlay").classList.remove("show");
  const f = pagAoFechar; pagAoFechar = null;
  if(f) f();
}

function renderFormasPagamento(){
  const pix = dados.pixes || [];
  document.getElementById("pgPixLista").innerHTML = pix.length ? pix.map(x => `
    <div class="pg-pix">
      <span class="pg-pix-txt"><span class="k">${esc(x.chave)}</span>${[x.banco, x.nome].filter(Boolean).map(v => ` <span class="d">· ${esc(v)}</span>`).join("")}</span>
      <span class="pr-acts tr-acts">
        <button class="icon-btn" type="button" data-pxed="${esc(x.id)}" title="Editar" aria-label="Editar chave PIX">${icon("edit", 14, 1.9)}</button>
        <button class="icon-btn perigo" type="button" data-pxdel="${esc(x.id)}" title="Excluir" aria-label="Excluir chave PIX">${icon("trash", 14, 1.9)}</button>
      </span>
    </div>`).join("") : `<p class="pg-vazio">Nenhuma chave PIX cadastrada.</p>`;
  document.querySelectorAll("#pgPixLista [data-pxed]").forEach(b => b.onclick = () => abrirFormPix(b.dataset.pxed));
  document.querySelectorAll("#pgPixLista [data-pxdel]").forEach(b => b.onclick = () => excluirPix(b.dataset.pxdel));

  document.getElementById("pgParcelas").innerHTML = PARCELAS.map(p => `<span class="pg-chip auto">${p}</span>`).join("");

  const prazos = dados.prazosBoleto || [];
  document.getElementById("pgPrazos").innerHTML = prazos.length ? prazos.map(x => `
    <span class="pg-chip">${esc(x.prazo)} dias
      <button type="button" class="pg-x" data-przdel="${esc(x.id)}" title="Tirar este prazo" aria-label="Tirar o prazo ${esc(x.prazo)} dias">×</button>
    </span>`).join("") : `<p class="pg-vazio">Nenhum prazo cadastrado.</p>`;
  document.querySelectorAll("#pgPrazos [data-przdel]").forEach(b => b.onclick = () => {
    if(travarSeSemBanco()) return;
    dados.prazosBoleto = (dados.prazosBoleto || []).filter(x => x.id !== b.dataset.przdel);
    salvar(); renderFormasPagamento();
  });
  atualizarPreviaPrazo();
}

function atualizarPreviaPrazo(){
  const v = normalizarPrazo(document.getElementById("pgNovoPrazo").value);
  document.getElementById("pgPrevia").innerHTML = v ? `vai aparecer como <b>${esc(v)} dias</b>` : "";
}

/** Acrescenta um prazo (da janela ou do pedido). Devolve o prazo normalizado ou "". */
function adicionarPrazo(valor){
  if(travarSeSemBanco()) return "";
  const v = normalizarPrazo(valor);
  if(!v){ toast("Digite os dias, por exemplo 30/45/60.", "err"); return ""; }
  dados.prazosBoleto = dados.prazosBoleto || [];
  if(dados.prazosBoleto.some(x => x.prazo === v)){ toast(`O prazo ${v} dias já está cadastrado.`); return v; }
  dados.prazosBoleto.push({ id: uid(), prazo: v });
  salvar();
  return v;
}

function abrirFormPix(id, aoSalvar){
  if(travarSeSemBanco()) return;
  pixEditandoId = id || null;
  pixAoSalvar = aoSalvar || null;
  const x = id ? (dados.pixes || []).find(p => p.id === id) : null;
  document.getElementById("px_chave").value = x ? x.chave : "";
  document.getElementById("px_banco").value = x ? x.banco : "";
  document.getElementById("px_nome").value = x ? x.nome : "";
  document.getElementById("pxTitulo").textContent = x ? "Editar chave PIX" : "Nova chave PIX";
  document.getElementById("pxExcluir").style.display = x ? "" : "none";
  document.getElementById("pixOverlay").classList.add("show");
  setTimeout(() => document.getElementById("px_chave").focus(), 60);
}
function fecharFormPix(){
  document.getElementById("pixOverlay").classList.remove("show");
  pixEditandoId = null; pixAoSalvar = null;
}
function salvarFormPix(){
  const x = normalizarPix({
    id: pixEditandoId || uid(),
    chave: document.getElementById("px_chave").value,
    banco: document.getElementById("px_banco").value,
    nome: document.getElementById("px_nome").value
  });
  if(!x.chave){ toast("Digite a chave PIX.", "err"); document.getElementById("px_chave").focus(); return; }
  dados.pixes = dados.pixes || [];
  const i = dados.pixes.findIndex(p => p.id === x.id);
  if(i >= 0) dados.pixes[i] = x; else dados.pixes.push(x);
  salvar();
  const cb = pixAoSalvar;
  fecharFormPix();
  toast(i >= 0 ? "Chave PIX atualizada." : "Chave PIX cadastrada.");
  if(document.getElementById("pagOverlay").classList.contains("show")) renderFormasPagamento();
  if(cb) cb(x.id);
}
async function excluirPix(id){
  if(travarSeSemBanco()) return;
  const x = (dados.pixes || []).find(p => p.id === id);
  if(!x) return;
  const ok = await confirmar(`Excluir a chave PIX "${x.chave}"? Os pedidos já lançados com ela continuam mostrando a chave.`,
    { titulo: "Excluir chave PIX", ok: "Excluir", perigo: true });
  if(!ok) return;
  dados.pixes = dados.pixes.filter(p => p.id !== id);
  salvar();
  if(document.getElementById("pixOverlay").classList.contains("show")) fecharFormPix();
  renderFormasPagamento();
  toast("Chave PIX excluída.");
}

/* =========================================================
   PEDIDO: blocos "Pagamento" e "Frete"
   ========================================================= */
let pedPag = { tipo: "", prazo: "", parcelas: "À vista", pixId: "" };
let pedFrete = { tipo: "", valor: 0, transportadoraId: "" };
let pedLegado = { pgto: "", frete: "" };   // texto de pedido antigo, mantido se nada for escolhido

/** Ao abrir o pedido (p = null para pedido novo). */
function iniciarBlocosPedido(p){
  const g = p && p.pagamento, f = p && p.freteInfo;
  pedPag = {
    tipo: g ? g.tipo : "",
    prazo: g && g.prazo ? g.prazo : "",
    parcelas: g && g.parcelas ? g.parcelas : "À vista",
    pixId: g && g.pixId ? g.pixId : "",
    pixCopia: g && g.pix ? { ...g.pix } : null
  };
  pedFrete = {
    tipo: f ? f.tipo : "",
    valor: f ? (Number(f.valor) || 0) : 0,
    transportadoraId: f && f.transportadoraId ? f.transportadoraId : "",
    transpCopia: f && f.transportadora ? { ...f.transportadora } : null
  };
  pedLegado = { pgto: g ? "" : txt(p && p.formaPagamento), frete: f ? "" : txt(p && p.frete) };
  document.getElementById("freteValor").value = pedFrete.valor ? moeda(pedFrete.valor) : "";
  renderBlocoPagamento();
  renderBlocoFrete();
}

function opcoesSelect(lista, valorAtual){
  return lista.map(([v, rot]) => `<option value="${esc(v)}"${v === valorAtual ? " selected" : ""}>${esc(rot)}</option>`).join("");
}

function renderBlocoPagamento(){
  document.querySelectorAll("#pagTipos [data-pag]").forEach(b => b.classList.toggle("on", b.dataset.pag === pedPag.tipo));
  const campo = document.getElementById("pagDetCampo"), sel = document.getElementById("pagDet");
  const rot = document.getElementById("pagDetRot"), ger = document.getElementById("pagGerenciar");
  const info = document.getElementById("pagInfo");
  campo.style.visibility = (pedPag.tipo === "boleto" || pedPag.tipo === "cartao" || pedPag.tipo === "pix") ? "" : "hidden";
  ger.style.display = (pedPag.tipo === "boleto" || pedPag.tipo === "pix") ? "" : "none";
  info.innerHTML = ""; info.style.display = "none";

  if(pedPag.tipo === "boleto"){
    rot.textContent = "Prazo do boleto";
    const prazos = (dados.prazosBoleto || []).map(x => x.prazo);
    if(pedPag.prazo && !prazos.includes(pedPag.prazo)) prazos.push(pedPag.prazo);   // prazo de pedido antigo que saiu do cadastro
    if(!pedPag.prazo && prazos.length) pedPag.prazo = prazos[0];
    sel.innerHTML = (prazos.length ? "" : `<option value="">Nenhum prazo cadastrado</option>`)
      + opcoesSelect(prazos.map(v => [v, v + " dias"]), pedPag.prazo)
      + `<option value="__novo">+ Novo prazo…</option>`;
  }else if(pedPag.tipo === "cartao"){
    rot.textContent = "Parcelas";
    sel.innerHTML = opcoesSelect(PARCELAS.map(v => [v, v]), pedPag.parcelas);
  }else if(pedPag.tipo === "pix"){
    rot.textContent = "Chave PIX";
    const pix = dados.pixes || [];
    if(!pedPag.pixId && pix.length && !pedPag.pixCopia) pedPag.pixId = pix[0].id;
    const atual = pix.find(x => x.id === pedPag.pixId);
    const ops = pix.map(x => [x.id, [x.chave, x.banco].filter(Boolean).join(" · ")]);
    if(!atual && pedPag.pixCopia && pedPag.pixCopia.chave) ops.unshift(["__copia", pedPag.pixCopia.chave + " (chave antiga)"]);
    sel.innerHTML = (ops.length ? "" : `<option value="">Nenhuma chave cadastrada</option>`)
      + opcoesSelect(ops, atual ? atual.id : (pedPag.pixCopia ? "__copia" : ""))
      + `<option value="__novo">+ Nova chave PIX…</option>`;
    const px = atual || pedPag.pixCopia;
    if(px && px.chave){
      info.style.display = "";
      info.innerHTML = `<span>Vai no PDF e na mensagem do cliente:</span> <b>Chave ${esc(px.chave)}</b>${[px.banco, px.nome].filter(Boolean).map(v => " · " + esc(v)).join("")}`;
    }
  }
  if(!pedPag.tipo && pedLegado.pgto){
    info.style.display = "";
    info.innerHTML = `<span>Forma anotada antes:</span> <b>${esc(pedLegado.pgto)}</b> <span>— escolha acima para padronizar; se não escolher, fica como está.</span>`;
  }
  atualizarLinhaFrete();
}

function renderBlocoFrete(){
  document.querySelectorAll("#freteTipos [data-frete]").forEach(b => b.classList.toggle("on", b.dataset.frete === pedFrete.tipo));
  const vCampo = document.getElementById("freteValorCampo"), tCampo = document.getElementById("freteTranspCampo");
  const info = document.getElementById("freteDica");
  const temTipo = !!pedFrete.tipo, retira = pedFrete.tipo === "RETIRA";
  vCampo.style.visibility = temTipo && !retira ? "" : "hidden";
  tCampo.style.visibility = temTipo && !retira ? "" : "hidden";
  document.getElementById("freteValorRot").textContent = pedFrete.tipo === "CIF" ? "Valor do frete (opcional)" : "Valor do frete";

  const lista = (dados.transportadoras || []).slice().sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const atual = lista.find(t => t.id === pedFrete.transportadoraId);
  const ops = [["", "Sem transportadora"], ...lista.map(t => [t.id, t.nome])];
  if(!atual && pedFrete.transpCopia && pedFrete.transpCopia.nome) ops.splice(1, 0, ["__copia", pedFrete.transpCopia.nome + " (cadastro antigo)"]);
  document.getElementById("freteTransp").innerHTML = opcoesSelect(ops, atual ? atual.id : (pedFrete.transpCopia ? "__copia" : ""))
    + `<option value="__novo">+ Nova transportadora…</option>`;

  let dica = "";
  if(pedFrete.tipo === "FOB") dica = `<b>FOB:</b> entra no total do cliente e é cobrado <b>${pedPag.tipo ? (pedPag.tipo === "boleto" ? "no 1º boleto" : "junto no pagamento") : "no 1º boleto"}</b>. Não conta nas vendas nem na comissão.`;
  else if(pedFrete.tipo === "CIF") dica = "<b>CIF:</b> o cliente paga o frete direto à transportadora, na entrega. Não soma no total do pedido.";
  else if(retira) dica = "<b>Retira na fábrica:</b> sem frete.";
  else if(pedLegado.frete) dica = `<span class="muted">Frete anotado antes:</span> <b>${esc(pedLegado.frete)}</b> <span class="muted">— escolha acima para padronizar; se não escolher, fica como está.</span>`;
  info.innerHTML = dica;
  info.style.display = dica ? "" : "none";
  atualizarLinhaFrete();
}

/** Linha "Frete FOB + R$ X · Total a pagar com frete" no total do pedido. */
function atualizarLinhaFrete(){
  const linha = document.getElementById("pedFreteLinha");
  if(!linha) return;
  const v = pedFrete.tipo === "FOB" ? (Number(pedFrete.valor) || 0) : 0;
  linha.style.display = v > 0 ? "" : "none";
  if(v > 0){
    const total = (pedidoItensTmp || []).reduce((s, it) => s + subtotalItem(it), 0);
    document.getElementById("pedFreteLbl").textContent = `Frete FOB + ${moeda(v)} · Total a pagar com frete`;
    document.getElementById("pedFreteTot").textContent = moeda(total + v);
  }
}

/** Monta o que vai para o pedido (com cópia da chave PIX e da transportadora). */
function lerBlocosPedido(){
  let pagamento = null, freteInfo = null;
  if(pedPag.tipo){
    pagamento = { tipo: pedPag.tipo };
    if(pedPag.tipo === "boleto") pagamento.prazo = normalizarPrazo(pedPag.prazo);
    if(pedPag.tipo === "cartao") pagamento.parcelas = pedPag.parcelas || "À vista";
    if(pedPag.tipo === "pix"){
      const x = (dados.pixes || []).find(p => p.id === pedPag.pixId);
      const px = x || pedPag.pixCopia;
      pagamento.pixId = x ? x.id : (pedPag.pixId || "");
      pagamento.pix = px ? { chave: px.chave || "", banco: px.banco || "", nome: px.nome || "" } : { chave: "", banco: "", nome: "" };
    }
    pagamento = normalizarPagamento(pagamento);
  }
  if(pedFrete.tipo){
    freteInfo = { tipo: pedFrete.tipo, valor: pedFrete.tipo === "RETIRA" ? 0 : (Number(pedFrete.valor) || 0) };
    if(pedFrete.tipo !== "RETIRA"){
      const t = (dados.transportadoras || []).find(x => x.id === pedFrete.transportadoraId);
      const tc = t || pedFrete.transpCopia;
      if(tc && tc.nome){
        freteInfo.transportadoraId = t ? t.id : (pedFrete.transportadoraId || "");
        freteInfo.transportadora = { nome: tc.nome, telefone: tc.telefone || "", email: tc.email || "" };
      }
    }
    freteInfo = normalizarFreteInfo(freteInfo);
  }
  const formaPagamento = pagamento ? textoPagamento({ pagamento }) : pedLegado.pgto;
  const frete = freteInfo ? resumoFrete({ freteInfo }) : pedLegado.frete;
  return { pagamento, freteInfo, formaPagamento, frete };
}

function ligarBlocosPedido(){
  document.querySelectorAll("#pagTipos [data-pag]").forEach(b => b.onclick = () => {
    pedPag.tipo = pedPag.tipo === b.dataset.pag ? "" : b.dataset.pag;   // clicar de novo desmarca
    renderBlocoPagamento();
    if(pedFrete.tipo === "FOB") renderBlocoFrete();
  });
  document.getElementById("pagDet").onchange = async e => {
    const v = e.target.value;
    if(v === "__novo"){
      if(pedPag.tipo === "boleto"){
        const r = await pedirTexto("Novo prazo de boleto", "Digite os dias (ex.: 30/45/60)", "");
        if(r){ const p = adicionarPrazo(r); if(p) pedPag.prazo = p; }
      }else if(pedPag.tipo === "pix"){
        abrirFormPix(null, id => { pedPag.pixId = id; pedPag.pixCopia = null; renderBlocoPagamento(); });
      }
      renderBlocoPagamento();
      return;
    }
    if(pedPag.tipo === "boleto") pedPag.prazo = v;
    if(pedPag.tipo === "cartao") pedPag.parcelas = v;
    if(pedPag.tipo === "pix"){ if(v !== "__copia"){ pedPag.pixId = v; pedPag.pixCopia = null; } }
    renderBlocoPagamento();
  };
  document.getElementById("pagGerenciar").onclick = e => { e.preventDefault(); abrirFormasPagamento(renderBlocoPagamento); };

  document.querySelectorAll("#freteTipos [data-frete]").forEach(b => b.onclick = () => {
    pedFrete.tipo = pedFrete.tipo === b.dataset.frete ? "" : b.dataset.frete;
    renderBlocoFrete();
  });
  const val = document.getElementById("freteValor");
  val.oninput = () => { pedFrete.valor = parseMoeda(val.value); atualizarLinhaFrete(); };
  val.onblur = () => { pedFrete.valor = parseMoeda(val.value); val.value = pedFrete.valor ? moeda(pedFrete.valor) : ""; atualizarLinhaFrete(); };
  val.onfocus = () => val.select();
  document.getElementById("freteTransp").onchange = e => {
    const v = e.target.value;
    if(v === "__novo"){
      abrirFichaTransportadora(null, id => { pedFrete.transportadoraId = id; pedFrete.transpCopia = null; renderBlocoFrete(); });
      renderBlocoFrete();
      return;
    }
    if(v !== "__copia"){ pedFrete.transportadoraId = v; pedFrete.transpCopia = null; }
    renderBlocoFrete();
  };
  document.getElementById("freteGerenciar").onclick = e => { e.preventDefault(); abrirTransportadoras(renderBlocoFrete); };
}

/* ---------------- ligação inicial ---------------- */
const ICONE_CAMINHAO = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M1 4h14v12H1z"/><path d="M15 9h4l3 3v4h-7z"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="18" cy="18.5" r="2"/></svg>';

function ligarFretePagamento(){
  ligarMenuCadastros();
  // transportadoras
  document.getElementById("trFechar").onclick = fecharTransportadoras;
  document.getElementById("trPronto").onclick = fecharTransportadoras;
  document.getElementById("trNova").onclick = () => abrirFichaTransportadora(null);
  const busca = document.getElementById("trBusca");
  busca.oninput = () => { transpBusca = chaveTexto(busca.value); renderTransportadoras(); };
  document.getElementById("tfFechar").onclick = fecharFichaTransportadora;
  document.getElementById("tfCancelar").onclick = fecharFichaTransportadora;
  document.getElementById("tfSalvar").onclick = salvarFichaTransportadora;
  document.getElementById("tfExcluir").onclick = () => transpEditandoId && excluirTransportadora(transpEditandoId);
  // formas de pagamento
  document.getElementById("pgFechar").onclick = fecharFormasPagamento;
  document.getElementById("pgPronto").onclick = fecharFormasPagamento;
  document.getElementById("pgNovaPix").onclick = () => abrirFormPix(null);
  const np = document.getElementById("pgNovoPrazo");
  np.oninput = atualizarPreviaPrazo;
  const addPrazo = () => { if(adicionarPrazo(np.value)){ np.value = ""; renderFormasPagamento(); np.focus(); } };
  document.getElementById("pgAddPrazo").onclick = addPrazo;
  np.onkeydown = e => { if(e.key === "Enter"){ e.preventDefault(); addPrazo(); } };
  document.getElementById("pxFechar").onclick = fecharFormPix;
  document.getElementById("pxCancelar").onclick = fecharFormPix;
  document.getElementById("pxSalvar").onclick = salvarFormPix;
  document.getElementById("pxExcluir").onclick = () => pixEditandoId && excluirPix(pixEditandoId);
  // pedido
  ligarBlocosPedido();
}
