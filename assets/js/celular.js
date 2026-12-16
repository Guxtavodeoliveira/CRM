/* =========================================================
   celular.js — o funil no celular (tela de até 820px).

   O visual fica todo no CSS (procure "FUNIL NO CELULAR" no
   app.css). Aqui só o que precisa de JavaScript:

   - botão "Mais": no celular a barra de ferramentas fica
     recolhida (busca + Hoje/Amanhã/Personalizado). O "Mais" abre
     o resto: relatórios, segmentos, produtos, planilhas e os
     filtros. O número no botão diz quantos filtros estão ligados,
     para não esquecer um filtro escondido.
   - etapas: uma fileira de botões com o nome de cada etapa e
     quantos negócios ela tem. Tocar leva até a etapa; deslizar o
     funil para o lado marca a etapa que está na tela.

   No computador nada disso aparece.
   ========================================================= */

const MQ_CELULAR = window.matchMedia ? matchMedia("(max-width: 820px)") : { matches: false, addEventListener(){} };

function ligarCelular(){
  const btn = document.getElementById("maisBtn");
  if(btn) btn.onclick = () => abrirFerramentasCelular(!document.body.classList.contains("toolbar-aberta"));

  const board = document.getElementById("board");
  if(board && !board.dataset.celularLigado){
    board.dataset.celularLigado = "1";
    let pendente = false;
    board.addEventListener("scroll", () => {
      if(pendente) return;
      pendente = true;
      requestAnimationFrame(() => { pendente = false; marcarEtapaNaTela(); });
    }, { passive: true });
  }
}

function abrirFerramentasCelular(abrir){
  document.body.classList.toggle("toolbar-aberta", abrir);
  const btn = document.getElementById("maisBtn");
  if(btn) btn.setAttribute("aria-expanded", abrir ? "true" : "false");
  const txt = document.getElementById("maisTxt");
  if(txt) txt.textContent = abrir ? "Fechar" : "Mais";
}

/** Chamado no fim do render() do funil. */
function depoisDoRenderCelular(visiveis){
  // quantos filtros ligados (fica no botão "Mais")
  let n = 0;
  if(typeof filtroSegmentos !== "undefined" && filtroSegmentos.length) n++;
  if(typeof filtroUF !== "undefined" && filtroUF !== "todos") n++;
  if(typeof filtroCidade !== "undefined" && filtroCidade !== "todas") n++;
  const cnt = document.getElementById("maisCnt");
  if(cnt){ cnt.textContent = n; cnt.classList.toggle("hidden", !n); }

  // fileira de etapas
  const nav = document.getElementById("etapasNav");
  if(!nav || !dados) return;
  nav.innerHTML = dados.columns.map(col => {
    const qtd = (visiveis || []).filter(c => c.columnId === col.id).length;
    return `<button type="button" data-ir="${col.id}"><span class="t">${esc(col.name || "Etapa")}</span><span class="n">${qtd}</span></button>`;
  }).join("");
  nav.querySelectorAll("[data-ir]").forEach(b => { b.onclick = () => irParaEtapa(b.dataset.ir); });
  marcarEtapaNaTela();
}

function irParaEtapa(colId){
  const board = document.getElementById("board");
  const col = board && board.querySelector(`.column[data-col-id="${colId}"]`);
  if(!col) return;
  board.scrollTo({ left: col.offsetLeft - board.offsetLeft - 12, behavior: "smooth" });
  // se a página está rolada lá embaixo, volta para o começo das colunas
  const nav = document.getElementById("etapasNav");
  const topo = board.getBoundingClientRect().top + window.scrollY - (nav ? nav.offsetHeight : 0);
  if(window.scrollY > topo + 4) window.scrollTo({ top: topo, behavior: "smooth" });
}

/** Marca na fileira a etapa que está aparecendo no funil. */
function marcarEtapaNaTela(){
  const board = document.getElementById("board");
  const nav = document.getElementById("etapasNav");
  if(!board || !nav || !MQ_CELULAR.matches) return;
  const cols = [...board.querySelectorAll(".column")];
  if(!cols.length) return;
  let atual = cols[0], dist = Infinity;
  cols.forEach(c => {
    const d = Math.abs(c.offsetLeft - board.offsetLeft - 12 - board.scrollLeft);
    if(d < dist){ dist = d; atual = c; }
  });
  nav.querySelectorAll("[data-ir]").forEach(b => {
    const on = b.dataset.ir === atual.dataset.colId;
    if(on && !b.classList.contains("on")){
      // traz o botão para a vista sem mexer na rolagem da página
      const alvo = b.offsetLeft - nav.offsetLeft - 12;
      nav.scrollTo({ left: Math.max(0, alvo), behavior: "smooth" });
    }
    b.classList.toggle("on", on);
    b.setAttribute("aria-current", on ? "true" : "false");
  });
}
