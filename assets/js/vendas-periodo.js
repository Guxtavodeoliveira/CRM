/* =========================================================
   vendas-periodo.js — "Vendas" no topo, ao lado do total do funil.

   O total que já existia ("R$ … · N negócios") soma só o pedido
   ATUAL de cada negócio, por isso não bate com o que foi vendido.
   Este soma TODOS os pedidos — o atual e os antigos que ficam no
   histórico do negócio — cuja data cai no período escolhido.

   - Período padrão: do dia 1 ao último dia do mês corrente. Toda
     vez que o CRM é aberto ele volta para o mês corrente.
   - Segue a busca e os filtros do funil (segmento, estado, cidade),
     igual ao total do lado — o board.js manda os cartões visíveis.
   - Data do pedido: o campo "data" do pedido, a mesma que o
     relatório de vendas usa. Datas no formato "AAAA-MM-DD" são
     comparadas como texto, sem conversão de fuso.
   - Não muda nada nos pedidos: quem é o pedido ativo continua igual.
   ========================================================= */

let vendasDe = "", vendasAte = "";
let vendasCartoes = [];   // cartões visíveis no último render do funil

const MESES_CURTOS = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];

function dataIsoLocal(d){
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** [primeiro dia, último dia] do mês corrente. */
function vendasPeriodoPadrao(){
  const h = new Date();
  return [dataIsoLocal(new Date(h.getFullYear(), h.getMonth(), 1)),
          dataIsoLocal(new Date(h.getFullYear(), h.getMonth() + 1, 0))];
}

const VENDAS_ATALHOS = {
  mes:     () => vendasPeriodoPadrao(),
  mes_ant: () => { const h = new Date();
                   return [dataIsoLocal(new Date(h.getFullYear(), h.getMonth() - 1, 1)),
                           dataIsoLocal(new Date(h.getFullYear(), h.getMonth(), 0))]; },
  ano:     () => { const y = new Date().getFullYear(); return [`${y}-01-01`, `${y}-12-31`]; }
};

function dataDoPedido(p){
  return String(p.data || (p.criadoEm || "").slice(0, 10) || "").slice(0, 10);
}

/** Soma todos os pedidos (atual + antigos) dos cartões com data no período.
    Período aberto: de vazio = desde o começo; até vazio = sem fim. */
function vendasNoPeriodo(cartoes, de, ate){
  if(de && ate && de > ate) [de, ate] = [ate, de];
  let total = 0, qtd = 0;
  (cartoes || []).forEach(card => (card.pedidos || []).forEach(p => {
    const data = dataDoPedido(p);
    if(de && (!data || data < de)) return;
    if(ate && (!data || data > ate)) return;
    total += totalPedido(p);
    qtd++;
  }));
  return { total, qtd };
}

/** Texto curto do período para o botão: "dez/2026", "ano 2026",
    "05/11 – 20/11", "desde 05/11", "todo o período"… */
function rotuloPeriodoVendas(de, ate){
  if(de && ate && de > ate) [de, ate] = [ate, de];
  if(!de && !ate) return "todo o período";
  const anoAtual = new Date().getFullYear();
  const curto = s => {
    const [y, m, d] = s.split("-");
    return `${d}/${m}` + (Number(y) !== anoAtual ? `/${y.slice(2)}` : "");
  };
  if(de && ate){
    const [y1, m1, d1] = de.split("-").map(Number);
    const [y2, m2, d2] = ate.split("-").map(Number);
    if(y1 === y2 && m1 === m2 && d1 === 1 && d2 === new Date(y1, m1, 0).getDate())
      return `${MESES_CURTOS[m1 - 1]}/${y1}`;
    if(y1 === y2 && m1 === 1 && d1 === 1 && m2 === 12 && d2 === 31)
      return `ano ${y1}`;
    return de === ate ? curto(de) : `${curto(de)} – ${curto(ate)}`;
  }
  return de ? `desde ${curto(de)}` : `até ${curto(ate)}`;
}

/** Chamado pelo render() do funil com os cartões que estão na tela. */
function atualizarVendasPeriodo(cartoes){
  if(cartoes) vendasCartoes = cartoes;
  if(!vendasDe && !vendasAte && !atualizarVendasPeriodo.iniciado){
    [vendasDe, vendasAte] = vendasPeriodoPadrao();
  }
  atualizarVendasPeriodo.iniciado = true;

  const { total, qtd } = vendasNoPeriodo(vendasCartoes, vendasDe, vendasAte);
  const rotulo = rotuloPeriodoVendas(vendasDe, vendasAte);
  const set = (id, txt) => { const el = document.getElementById(id); if(el) el.textContent = txt; };

  set("vendasValor", moeda(total));
  set("vendasValor2", moeda(total));
  set("vendasPeriodo", rotulo);
  set("vendasQtd", qtd + (qtd === 1 ? " pedido" : " pedidos"));

  const wrap = document.getElementById("vendasWrap");
  if(wrap) wrap.title = `Vendas (${rotulo}): ${qtd} ${qtd === 1 ? "pedido" : "pedidos"}, ${moeda(total)}`;

  const iDe = document.getElementById("vendasDe"), iAte = document.getElementById("vendasAte");
  if(iDe && document.activeElement !== iDe) iDe.value = vendasDe;
  if(iAte && document.activeElement !== iAte) iAte.value = vendasAte;

  document.querySelectorAll("[data-vper]").forEach(b => {
    const [a, c] = VENDAS_ATALHOS[b.dataset.vper]();
    b.classList.toggle("on", a === vendasDe && c === vendasAte);
  });
}

function ligarVendasPeriodo(){
  const btn = document.getElementById("vendasBtn");
  const pop = document.getElementById("vendasPop");
  if(!btn || !pop) return;

  const fechar = () => { pop.classList.remove("show"); btn.setAttribute("aria-expanded", "false"); };
  btn.onclick = e => {
    e.stopPropagation();
    const aberto = pop.classList.toggle("show");
    btn.setAttribute("aria-expanded", aberto ? "true" : "false");
  };
  pop.onclick = e => e.stopPropagation();
  document.addEventListener("click", fechar);
  document.addEventListener("keydown", e => { if(e.key === "Escape" && pop.classList.contains("show")) fechar(); });

  pop.querySelectorAll("[data-vper]").forEach(b => {
    b.onclick = () => {
      [vendasDe, vendasAte] = VENDAS_ATALHOS[b.dataset.vper]();
      atualizarVendasPeriodo();
    };
  });
  document.getElementById("vendasDe").addEventListener("change", e => { vendasDe = e.target.value; atualizarVendasPeriodo(); });
  document.getElementById("vendasAte").addEventListener("change", e => { vendasAte = e.target.value; atualizarVendasPeriodo(); });

  atualizarVendasPeriodo();
}
