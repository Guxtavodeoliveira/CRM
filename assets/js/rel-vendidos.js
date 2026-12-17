/* =========================================================
   rel-vendidos.js — relatório "Produtos vendidos".

   No período escolhido (o mesmo de Vendas e comissões), soma
   todos os itens de todos os pedidos (atual + histórico) e
   mostra, por produto: quantidade vendida, preço médio, maior e
   menor preço e o total vendido.

   Combinado com o Gustavo:
   - preço médio PELA QUANTIDADE (total ÷ quantidade): 1 un a
     R$ 100 e 9 a R$ 150 dá R$ 145, o valor real por unidade;
   - produto que não vendeu no período fica escondido (caixinha
     "mostrar também os não vendidos");
   - item digitado à mão, ou produto renomeado depois da venda,
     vai para "Fora do cadastro", com o nome do pedido. Nomes que
     só mudam em maiúscula, acento ou espaço juntam na mesma linha.
     Entram nos totais, para bater com o relatório de Vendas;
   - item com preço em branco (R$ 0) conta na quantidade, mas fica
     fora do médio, do maior e do menor;
   - o frete não é item, então não aparece aqui.
   ========================================================= */

let relVendNaoVendidos = false;
let relVendForaCadastro = true;

function abrirRelVendidos(){
  if(!relDe && !relAte){
    const [a, b] = PERIODOS.mes.fn();
    relDe = a; relAte = b;
  }
  renderRelVendidos();
  document.getElementById("relOverlay").classList.add("show");
}

/** Soma os itens vendidos no período. Devolve { cadastro:[...], fora:[...], pedidos, clientes }. */
function produtosVendidos(de, ate){
  const linhas = pedidosNoPeriodo(de, ate);
  const mapa = new Map();
  const pedidos = new Set(), clientes = new Set();
  linhas.forEach(l => (l.pedido.itens || []).forEach(it => {
    const nome = String(it.produto || "").trim();
    const qtd = Number(it.quantidade) || 0, preco = Number(it.preco) || 0;
    if(!nome && !qtd && !preco) return;
    const prod = nome ? produtoPorNome(nome) : null;
    const chave = prod ? "p:" + prod.id : "t:" + (chaveTexto(nome) || "(sem nome)");
    let a = mapa.get(chave);
    if(!a){
      a = { prod, nome: prod ? prod.nome : (nome.replace(/\s+/g, " ") || "(sem nome)"),
            qtd: 0, total: 0, qtdComPreco: 0, totalComPreco: 0, maior: 0, menor: 0,
            pedidos: new Set(), clientes: new Set() };
      mapa.set(chave, a);
    }
    a.qtd += qtd;
    a.total += subtotalItem(it);
    if(preco > 0 && qtd > 0){
      a.qtdComPreco += qtd;
      a.totalComPreco += qtd * preco;
      a.maior = a.maior ? Math.max(a.maior, preco) : preco;
      a.menor = a.menor ? Math.min(a.menor, preco) : preco;
    }
    a.pedidos.add(l.pedido.id); a.clientes.add(l.card.id);
    pedidos.add(l.pedido.id); clientes.add(l.card.id);
  }));
  const fechar = a => ({ ...a, medio: a.qtdComPreco ? a.totalComPreco / a.qtdComPreco : 0,
                         nPedidos: a.pedidos.size, nClientes: a.clientes.size });

  // produtos do cadastro, na ordem da tabela (linha › sublinha)
  const cadastro = produtosEmOrdem().map(p => {
    const a = mapa.get("p:" + p.id);
    const base = a ? fechar(a) : { nome: p.nome, qtd: 0, total: 0, medio: 0, maior: 0, menor: 0, nPedidos: 0, nClientes: 0 };
    return { ...base, nome: p.nome, linha: p.linha, sub: p.sub, vendeu: !!a };
  });
  const fora = [...mapa.entries()].filter(([k]) => k.startsWith("t:")).map(([, a]) => fechar(a))
    .sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
  return { cadastro, fora, pedidos: pedidos.size, clientes: clientes.size };
}

function linhaVendido(a){
  const m = v => v ? moeda(v) : "—";
  return `
  <tr${a.vendeu === false ? ' class="rel-zerado"' : ""}>
    <td><b>${esc(a.nome)}</b></td>
    <td class="num">${a.qtd ? a.qtd.toLocaleString("pt-BR") : "—"}</td>
    <td class="num pr-med">${m(a.medio)}</td>
    <td class="num pr-max">${m(a.maior)}</td>
    <td class="num pr-min">${m(a.menor)}</td>
    <td class="num" style="font-weight:700">${m(a.total)}</td>
  </tr>`;
}

function cabecalhoVendidos(){
  return `
  <thead>
    <tr>
      <th style="width:38%">Produto</th>
      <th class="num">Qtd</th>
      <th class="num">Médio</th>
      <th class="num">Maior</th>
      <th class="num">Menor</th>
      <th class="num">Total</th>
    </tr>
  </thead>`;
}

function blocoVendidos(titulo, itens, comSublinha){
  if(!itens.length) return "";
  const qtd = itens.reduce((s, a) => s + a.qtd, 0), total = itens.reduce((s, a) => s + a.total, 0);
  let corpo = "";
  if(comSublinha){
    let subAtual = null;
    itens.forEach(a => {
      if((a.sub || "") !== subAtual){
        subAtual = a.sub || "";
        if(subAtual) corpo += `<tr class="rel-sublinha"><td colspan="6">${esc(subAtual)}</td></tr>`;
      }
      corpo += linhaVendido(a);
    });
  }else{
    corpo = itens.map(linhaVendido).join("");
  }
  return `
    <div class="rel-grupo">
      <div class="rel-grupo-head">
        <div><b>${esc(titulo)}</b></div>
        <div class="rel-grupo-tot"><span>${qtd.toLocaleString("pt-BR")} un.</span><b>${moeda(total)}</b></div>
      </div>
      <table class="rel-tab">
        ${cabecalhoVendidos()}
        <tbody>${corpo}</tbody>
      </table>
    </div>`;
}

function renderRelVendidos(){
  const r = produtosVendidos(relDe, relAte);
  const vendidos = r.cadastro.filter(a => a.vendeu);
  const mostrar = relVendNaoVendidos ? r.cadastro : vendidos;
  const fora = relVendForaCadastro ? r.fora : [];
  const todos = [...vendidos, ...r.fora];   // totais sempre com tudo, para bater com Vendas
  const totalValor = todos.reduce((s, a) => s + a.total, 0);
  const totalQtd = todos.reduce((s, a) => s + a.qtd, 0);
  const periodoTxt = (relDe || relAte)
    ? `${relDe ? fmtData(relDe) : "início"} a ${relAte ? fmtData(relAte) : "hoje"}`
    : "todo o histórico";

  // agrupa por linha, na ordem do cadastro
  const grupos = [];
  mostrar.forEach(a => {
    const nome = a.linha || "Sem linha";
    let g = grupos.find(x => x.nome === nome);
    if(!g){ g = { nome, itens: [] }; grupos.push(g); }
    g.itens.push(a);
  });

  document.getElementById("relContent").innerHTML = `
    <div class="modal-head">
      <div class="avatar-sq">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 12l9 5 9-5"/><path d="M3 16l9 5 9-5"/></svg>
      </div>
      <div style="flex:1;min-width:0">
        <h2>Produtos vendidos</h2>
        <div class="sub">${esc(periodoTxt)} · ${r.pedidos} pedido(s) · ${r.clientes} cliente(s)</div>
      </div>
      <button class="icon-btn lg" id="relFechar" aria-label="Fechar">${icon("x", 17, 2.2)}</button>
    </div>

    <div class="rel-filtros">
      <div class="seg" id="relPeriodos">
        ${Object.entries(PERIODOS).map(([k, v]) => `<button data-per="${k}">${esc(v.label)}</button>`).join("")}
      </div>
      <div class="rel-datas">
        <label>De <input type="date" class="inp" id="relDe" value="${relDe}"></label>
        <label>Até <input type="date" class="inp" id="relAte" value="${relAte}"></label>
      </div>
      <label class="check"><input type="checkbox" id="rvNaoVend" ${relVendNaoVendidos ? "checked" : ""}> Mostrar também os não vendidos</label>
      <label class="check"><input type="checkbox" id="rvFora" ${relVendForaCadastro ? "checked" : ""}> Mostrar itens fora do cadastro</label>
    </div>

    <div class="modal-body" id="relBody">
      <div id="relFolha" class="folha">
        <div class="folha-topo">
          <img src="img/logo.svg" alt="Gustavo de Oliveira" class="folha-logo">
          <div class="folha-info">
            <h3>Relatório de produtos vendidos</h3>
            <div>Período: <b>${esc(periodoTxt)}</b></div>
            <div>${r.pedidos} pedido(s) · ${r.clientes} cliente(s) · Funil: ${esc(dados.boardName || "")}</div>
          </div>
        </div>

        <div class="rel-cards">
          <div class="destaque"><span>Total vendido</span><b>${moeda(totalValor)}</b></div>
          <div><span>Quantidade vendida</span><b>${totalQtd.toLocaleString("pt-BR")} un.</b></div>
          <div><span>Produtos diferentes</span><b>${todos.length}</b></div>
        </div>

        ${todos.length || mostrar.length
          ? grupos.map(g => blocoVendidos(g.nome, g.itens, true)).join("") + blocoVendidos("Fora do cadastro", fora, false)
          : `<div class="empty-state">Nenhum produto vendido nesse período.</div>`}

        ${r.fora.length && !relVendForaCadastro ? `<div class="rel-aviso">${r.fora.length} item(ns) fora do cadastro escondido(s) — continuam somados nos totais.</div>` : ""}

        <div class="rel-legenda">
          <b>Médio</b> = total ÷ quantidade (o valor real por unidade). Item com preço em branco conta na quantidade,
          mas fica fora do médio, do maior e do menor. <b>Fora do cadastro</b> = item digitado à mão ou produto
          renomeado depois da venda. O frete não entra.
        </div>

        <div class="rel-totais">
          <div><span>Total vendido no período</span><b>${moeda(totalValor)}</b></div>
          <div><span>Quantidade vendida</span><b>${totalQtd.toLocaleString("pt-BR")} un.</b></div>
        </div>

        <div class="rel-rodape">
          Emitido em ${esc(fmtLongo(new Date().toISOString()))} · ${esc(dados.boardName || "")}
        </div>
      </div>
    </div>

    <div class="modal-foot">
      <span class="left muted" style="font-size:12.5px">Em “Imprimir”, escolha <b>Salvar como PDF</b> no destino.</span>
      <button class="btn" id="relXlsx">${icon("save", 14, 2)} Excel</button>
      <button class="btn btn-primary" id="relPrint">${icon("doc", 14, 2)} Imprimir / Salvar PDF</button>
    </div>
  `;
  ligarRelVendidos();
}

function ligarRelVendidos(){
  const box = document.getElementById("relContent");
  box.querySelector("#relFechar").onclick = fecharRelatorio;
  box.querySelectorAll("[data-per]").forEach(b => b.onclick = () => {
    const [a, c] = PERIODOS[b.dataset.per].fn();
    relDe = a; relAte = c;
    renderRelVendidos();
  });
  box.querySelector("#relDe").onchange = e => { relDe = e.target.value; renderRelVendidos(); };
  box.querySelector("#relAte").onchange = e => { relAte = e.target.value; renderRelVendidos(); };
  box.querySelector("#rvNaoVend").onchange = e => { relVendNaoVendidos = e.target.checked; renderRelVendidos(); };
  box.querySelector("#rvFora").onchange = e => { relVendForaCadastro = e.target.checked; renderRelVendidos(); };
  box.querySelector("#relPrint").onclick = () => imprimirFolha("relOverlay", { titulo: `produtos-vendidos-${relDe || "inicio"}_a_${relAte || "hoje"}` });
  box.querySelector("#relXlsx").onclick = exportarRelVendidos;
}

function exportarRelVendidos(){
  const r = produtosVendidos(relDe, relAte);
  const lista = [...(relVendNaoVendidos ? r.cadastro : r.cadastro.filter(a => a.vendeu))
                   .map(a => ({ ...a, grupo: [a.linha, a.sub].filter(Boolean).join(" › ") || "Sem linha" })),
                 ...(relVendForaCadastro ? r.fora.map(a => ({ ...a, grupo: "Fora do cadastro" })) : [])];
  if(!lista.length){ toast("Nenhum produto vendido no período.", "err"); return; }
  const cab = ["Produto", "Linha / Sublinha", "Quantidade", "Preço médio", "Maior preço", "Menor preço", "Total vendido", "Pedidos", "Clientes"];
  const corpo = lista.map(a => [a.nome, a.grupo, a.qtd, a.medio || "", a.maior || "", a.menor || "", a.total, a.nPedidos, a.nClientes]);
  const todos = [...r.cadastro.filter(a => a.vendeu), ...r.fora];
  corpo.push([]);
  corpo.push(["TOTAIS", "", todos.reduce((s, a) => s + a.qtd, 0), "", "", "", todos.reduce((s, a) => s + a.total, 0), r.pedidos, r.clientes]);
  const ws = montarAba(cab, corpo, {
    z: { 3: "#,##0.00", 4: "#,##0.00", 5: "#,##0.00", 6: "#,##0.00" },
    largura: [40, 26, 12, 14, 14, 14, 16, 10, 10]
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Produtos vendidos");
  XLSX.writeFile(wb, `produtos-vendidos-${relDe || "inicio"}_a_${relAte || "hoje"}.xlsx`);
  toast("Planilha gerada.");
}
