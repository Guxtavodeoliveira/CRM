/* =========================================================
   pdf-pedido.js — o PDF da ficha do pedido, gerado aqui mesmo
   no navegador, e o envio do pedido efetivado pelo WhatsApp.

   POR QUE GERAR AQUI
   A impressão do navegador não deixa escolher o nome do arquivo:
   com "Microsoft Print to PDF" a janela de salvar do Windows vem
   vazia. Gerando o PDF aqui, ele baixa direto já com o nome
   "<razão social> <AAAAMMDD>" — e o mesmo arquivo serve para o
   WhatsApp. É PDF de texto de verdade (dá para copiar e buscar),
   montado com a pdf-lib (assets/js/vendor/pdf-lib.min.js, MIT),
   que só é carregada no primeiro clique.

   As duas vias seguem as mesmas regras da ficha na tela
   (pedidos.js): a do cliente não leva logo, representante, funil,
   comissão, linha do produto, dados bancários nem autor de
   comentário — e o arquivo também não leva nada disso escondido
   (autor, programa).

   EFETIVAR PEDIDO
   1. gera a VIA DO FORNECEDOR e baixa o PDF;
   2. abre o WhatsApp (WHATSAPP_PEDIDOS, em config.js) numa nova
      aba com a mensagem pronta;
   3. Gustavo arrasta o PDF para a conversa e aperta Enter.
   O WhatsApp não aceita anexo por link, por isso o passo 3 é à mão.
   No celular (ou pelo botão "PDF + texto juntos") usa o
   compartilhar do sistema, que manda o arquivo e o texto juntos.
   ========================================================= */

const PDF_COR = {
  ink:   [0x22, 0x21, 0x1F], ink2:  [0x46, 0x42, 0x3B],
  muted: [0x6E, 0x6A, 0x62], muted2:[0x76, 0x70, 0x61],
  line:  [0xE4, 0xDF, 0xD3], line2: [0xEF, 0xEB, 0xE2],
  thFundo:[0xFA, 0xF8, 0xF3], barra: [0xEF, 0xE4, 0xCC],
  destaque:[0xEF, 0xED, 0xFD], destaqueBorda:[0xD9, 0xD4, 0xF5],
  verde: [0x0F, 0x7A, 0x54], verdeFundo:[0xE6, 0xF7, 0xF0], verdeBorda:[0xBF, 0xE8, 0xD7]
};

/* ---------------- carregar a pdf-lib só quando precisar ---------------- */
let _pdfLibPromessa = null;
function carregarPdfLib(){
  if(window.PDFLib) return Promise.resolve(window.PDFLib);
  if(!_pdfLibPromessa){
    _pdfLibPromessa = new Promise((ok, falha) => {
      const s = document.createElement("script");
      s.src = "assets/js/vendor/pdf-lib.min.js";
      s.onload = () => window.PDFLib ? ok(window.PDFLib) : falha(new Error("O gerador de PDF não carregou."));
      s.onerror = () => { _pdfLibPromessa = null; falha(new Error("Não consegui carregar o gerador de PDF. Confira a internet e tente de novo.")); };
      document.head.appendChild(s);
    });
  }
  return _pdfLibPromessa;
}

/* logo da via do fornecedor: o SVG do site vira PNG uma vez só */
let _logoPng;
async function logoParaPdf(){
  if(_logoPng !== undefined) return _logoPng;
  try{
    const img = new Image();
    img.src = "img/logo.svg";
    await img.decode();
    const w = 1180;
    const h = Math.round(w * (img.naturalHeight || 187.4) / (img.naturalWidth || 590.2));
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d").drawImage(img, 0, 0, w, h);
    const blob = await new Promise(r => c.toBlob(r, "image/png"));
    _logoPng = { bytes: new Uint8Array(await blob.arrayBuffer()), razao: w / h };
  }catch(e){
    _logoPng = null;          // sem logo, o PDF sai mesmo assim
  }
  return _logoPng;
}

/* ---------------- o PDF ----------------
   op = { via: "fornecedor" | "cliente", comissao: bool, comentarios: bool } */
async function gerarPdfPedido(card, p, op){
  const { PDFDocument, StandardFonts, rgb } = await carregarPdfLib();
  const ehCliente = op.via === "cliente";
  const nome = nomeArquivoPedido(card);

  const doc = await PDFDocument.create();
  doc.setTitle(nome);
  doc.setCreator("");
  doc.setProducer("");
  doc.setAuthor("");
  const F  = await doc.embedFont(StandardFonts.Helvetica);
  const FB = await doc.embedFont(StandardFonts.HelveticaBold);

  /* texto: só o que a fonte padrão do PDF sabe escrever (acentos ok) */
  const temLetra = new Set(F.getCharacterSet());
  const limpo = s => String(s == null ? "" : s)
    .replace(/[   ]/g, " ")
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/\t/g, " ")
    .split("").map(ch => {
      if(temLetra.has(ch.codePointAt(0))) return ch;
      const base = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
      return base && [...base].every(c => temLetra.has(c.codePointAt(0))) ? base : "";
    }).join("");
  const cor = a => rgb(a[0] / 255, a[1] / 255, a[2] / 255);
  const larg = (s, f, t) => f.widthOfTextAtSize(limpo(s), t);

  /** quebra o texto em linhas que cabem em "max" pontos */
  function quebrar(s, f, t, max){
    const saida = [];
    String(s == null ? "" : s).split(/\r?\n/).forEach(par => {
      const palavras = limpo(par).split(" ");
      let linha = "";
      palavras.forEach(pal => {
        let tentativa = linha ? linha + " " + pal : pal;
        if(f.widthOfTextAtSize(tentativa, t) <= max){ linha = tentativa; return; }
        if(linha) saida.push(linha);
        // palavra maior que a linha: corta no meio
        while(f.widthOfTextAtSize(pal, t) > max){
          let i = pal.length;
          while(i > 1 && f.widthOfTextAtSize(pal.slice(0, i), t) > max) i--;
          saida.push(pal.slice(0, i));
          pal = pal.slice(i);
        }
        linha = pal;
      });
      saida.push(linha);
    });
    return saida;
  }

  /* página A4, margens de ~14 mm, rodapé reservado embaixo */
  const A4 = [595.28, 841.89], M = 40;
  const L = M, R = A4[0] - M, W = R - L;
  const TOPO = A4[1] - M, CHAO = M + 26;
  let pg, y;
  const novaPagina = () => { pg = doc.addPage(A4); y = TOPO; };
  const cabe = h => { if(y - h < CHAO){ novaPagina(); return false; } return true; };

  const escrever = (s, x, yy, o = {}) => {
    const f = o.f || F, t = o.t || 10, txt = limpo(s);
    let xx = x;
    if(o.alinhar === "dir") xx = x - f.widthOfTextAtSize(txt, t);
    if(o.alinhar === "meio") xx = x - f.widthOfTextAtSize(txt, t) / 2;
    pg.drawText(txt, { x: xx, y: yy, size: t, font: f, color: cor(o.c || PDF_COR.ink) });
  };
  const traco = (x1, y1, x2, y2, c = PDF_COR.line, esp = 0.7) =>
    pg.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: esp, color: cor(c) });
  const caixa = (x, yy, w, h, fundo, borda) =>
    pg.drawRectangle({ x, y: yy, width: w, height: h,
      color: fundo ? cor(fundo) : undefined,
      borderColor: borda ? cor(borda) : undefined, borderWidth: borda ? 0.8 : 0 });
  /** "Rótulo: valor" com o valor em negrito */
  const rotValor = (rot, val, x, yy, t) => {
    escrever(rot, x, yy, { t, c: PDF_COR.muted });
    escrever(val, x + larg(rot, F, t), yy, { f: FB, t, c: PDF_COR.ink });
  };

  novaPagina();

  /* ---- topo ---- */
  const logo = ehCliente ? null : await logoParaPdf();
  let xInfo = L;
  const hTopo = 46;
  if(logo){
    const img = await doc.embedPng(logo.bytes);
    const hL = 46, wL = hL * logo.razao;
    pg.drawImage(img, { x: L, y: y - hL, width: wL, height: hL });
    xInfo = L + wL + 18;
  }
  escrever(`Pedido nº ${p.numero}`, xInfo, y - 15, { f: FB, t: 15 });
  rotValor("Data do pedido: ", fmtData(p.data) || "—", xInfo, y - 30, 9.5);
  if(!ehCliente){
    const rep = (dados.usuario || "—") + (dados.boardName ? " · " + dados.boardName : "");
    rotValor("Representante: ", rep, xInfo, y - 43, 9.5);
  }
  y -= (ehCliente ? 38 : hTopo) + 10;
  traco(L, y, R, y, PDF_COR.ink, 1.6);
  y -= 8;

  /* ---- pedaços ---- */
  function secao(titulo, minimo){
    cabe(30 + (minimo || 24));
    y -= 16;
    escrever(String(titulo).toUpperCase(), L, y, { f: FB, t: 8.5, c: PDF_COR.ink });
    y -= 6;
    traco(L, y, R, y);
    y -= 4;
  }

  /** pares rótulo/valor em duas colunas, como a .fi-grade */
  function grade(pares){
    pares = pares.filter(([, v]) => v);
    const gap = 22, colW = (W - gap) / 2, t = 9.5;
    for(let i = 0; i < pares.length; i += 2){
      const linha = pares.slice(i, i + 2).map(([r, v]) => {
        const wR = larg(r, F, t) + 10;
        return { r, linhas: quebrar(v, FB, t, Math.max(40, colW - wR)) };
      });
      const h = Math.max(...linha.map(c => c.linhas.length)) * 12 + 7;
      cabe(h);
      linha.forEach((c, j) => {
        const x = L + j * (colW + gap);
        escrever(c.r, x, y - 11, { t, c: PDF_COR.muted });
        c.linhas.forEach((ln, k) => escrever(ln, x + colW, y - 11 - k * 12, { f: FB, t, alinhar: "dir" }));
        traco(x, y - h + 1, x + colW, y - h + 1, PDF_COR.line2, 0.5);
      });
      y -= h;
    }
  }

  function paragrafo(texto, o = {}){
    const t = o.t || 10, ent = o.entrelinha || 14;
    quebrar(texto, F, t, W - (o.recuo || 0)).forEach(ln => {
      cabe(ent);
      escrever(ln, L + (o.recuo || 0), y - t - 1, { t, c: o.c || PDF_COR.ink2 });
      y -= ent;
    });
  }

  /* ---- dados do cliente ---- */
  secao("Dados do cliente");
  grade([
    ["Nome fantasia", card.nome], ["Razão social", card.razaoSocial],
    ["CNPJ", card.cnpj], ["Inscrição estadual", card.inscricaoEstadual],
    ["Responsável", card.responsavelEmpresa]
  ]);

  if(!ehCliente && (card.banco || card.agencia || card.contaCorrente || card.contaPoupanca || card.pix)){
    secao("Dados bancários");
    grade([
      ["Banco", card.banco], ["Agência", card.agencia],
      ["Conta corrente", card.contaCorrente], ["Conta poupança", card.contaPoupanca],
      ["Pix", card.pix]
    ]);
  }

  secao("Contato");
  grade([
    ["E-mail", card.email], ["WhatsApp", card.whatsapp], ["Telefone", card.telefone],
    ["Celular", card.celular], ["Fax", card.fax], ["Ramal", card.ramal], ["Website", card.website]
  ]);

  secao("Endereço de faturamento");
  y -= 2;
  const end = fichaEndereco(card);
  paragrafo(end || "Endereço não cadastrado.", { c: end ? PDF_COR.ink2 : PDF_COR.muted2 });

  /* ---- itens ---- */
  secao("Itens do pedido", 60);
  // colunas: # | produto | qtd | preço unit. | subtotal (x = borda direita de cada número)
  const cQ = 50, cP = 80, cS = 84, cN = 22;
  const xN = L, xP = L + cN, xS = R, xU = R - cS, xQ = xU - cP;
  const wProd = xQ - cQ - xP - 8;
  const cabecalhoTabela = () => {
    caixa(L, y - 18, W, 18, PDF_COR.thFundo);
    traco(L, y - 18, R, y - 18);
    [["#", xN + 4, "esq"], ["PRODUTO", xP + 4, "esq"], ["QTD", xQ - 4, "dir"],
     ["PREÇO UNIT.", xU - 4, "dir"], ["SUBTOTAL", xS - 4, "dir"]]
      .forEach(([tx, x, al]) => escrever(tx, x, y - 12.5, { f: FB, t: 7.5, c: PDF_COR.muted, alinhar: al === "dir" ? "dir" : undefined }));
    y -= 18;
  };
  cabecalhoTabela();
  (p.itens || []).forEach((it, i) => {
    const linhas = quebrar(it.produto || "—", FB, 9.5, wProd);
    let cam = "";
    if(!ehCliente && typeof produtoPorNome === "function"){
      const prod = produtoPorNome(it.produto);
      cam = prod ? caminhoProduto(prod) : "";
    }
    const h = linhas.length * 12 + (cam ? 11 : 0) + 10;
    if(!cabe(h)) cabecalhoTabela();
    const yt = y - 13;
    escrever(String(i + 1), xN + 4, yt, { t: 9.5, c: PDF_COR.ink2 });
    linhas.forEach((ln, k) => escrever(ln, xP + 4, yt - k * 12, { f: FB, t: 9.5 }));
    if(cam) escrever(cam, xP + 4, yt - linhas.length * 12 + 1, { t: 7.8, c: PDF_COR.muted });
    escrever((Number(it.quantidade) || 0).toLocaleString("pt-BR"), xQ - 4, yt, { t: 9.5, c: PDF_COR.ink2, alinhar: "dir" });
    escrever(moeda(it.preco), xU - 4, yt, { t: 9.5, c: PDF_COR.ink2, alinhar: "dir" });
    escrever(moeda(subtotalItem(it)), xS - 4, yt, { f: FB, t: 9.5, alinhar: "dir" });
    y -= h;
    traco(L, y, R, y, PDF_COR.line2, 0.6);
  });

  /* ---- totais ---- */
  const pecas = (p.itens || []).reduce((s, it) => s + (Number(it.quantidade) || 0), 0);
  cabe(58);
  y -= 12;
  // frete FOB soma no que o cliente paga (nunca nas vendas/comissão)
  const caixasT = freteCobrado(p) > 0
    ? [["ITENS", String((p.itens || []).length), false], ["TOTAL DO PEDIDO", moeda(totalPedido(p)), false],
       ["FRETE (FOB)", moeda(freteCobrado(p)), false], ["TOTAL A PAGAR COM FRETE", moeda(totalAPagar(p)), true]]
    : [["ITENS", String((p.itens || []).length), false],
       ["QUANTIDADE TOTAL", pecas.toLocaleString("pt-BR") + " un.", false],
       ["TOTAL A PAGAR", moeda(totalPedido(p)), true]];
  const gapT = 8, wT = (W - (caixasT.length - 1) * gapT) / caixasT.length, hT = 40;
  caixasT.forEach(([rot, val, dest], j) => {
    const x = L + j * (wT + gapT);
    caixa(x, y - hT, wT, hT, dest ? PDF_COR.destaque : null, dest ? PDF_COR.destaqueBorda : PDF_COR.line);
    escrever(rot, x + 10, y - 13, { f: FB, t: 7, c: PDF_COR.muted });
    escrever(val, x + 10, y - 31, { f: FB, t: dest ? 15 : 13 });
  });
  y -= hT;

  if(!ehCliente && op.comissao && p.comissaoPct){
    cabe(34);
    y -= 10;
    caixa(L, y - 22, W, 22, PDF_COR.verdeFundo, PDF_COR.verdeBorda);
    escrever(`Comissão do representante: ${fmtPct(p.comissaoPct)} · ${moeda(comissaoPedido(p))}`, L + 10, y - 14.5, { t: 9.5, c: PDF_COR.verde });
    y -= 22;
  }

  /* ---- pagamento e frete ---- */
  secao("Pagamento e frete");
  grade([...paresPagamento(p), ["Frete", textoFrete(p, ehCliente) || "Não informado"],
         ["Transportadora", textoTransportadora(p, ehCliente)]]);

  /* ---- comentários ---- */
  if(!ehCliente || op.comentarios){
    secao("Comentários");
    const lista = (p.comentarios || []).filter(k => String(k.texto || "").trim());
    if(!lista.length){
      y -= 2;
      paragrafo("Nenhum comentário neste pedido.", { c: PDF_COR.muted2 });
    }
    lista.forEach(k => {
      y -= 4;
      const yIni = y;
      if(!ehCliente){
        cabe(30);
        escrever(`${k.autor || ""} · ${fmtLongo(k.criadoEm)}`, L + 10, y - 9, { t: 8, c: PDF_COR.muted });
        y -= 12;
      }
      const antes = pg;
      paragrafo(k.texto, { t: 9.5, entrelinha: 13, recuo: 10 });
      if(pg === antes) traco(L + 1, yIni - 1, L + 1, y + 2, PDF_COR.barra, 1.6);
    });
  }

  /* ---- assinaturas ---- */
  cabe(58);
  y -= 42;
  const wA = (W - 40) / 2;
  ["Conferido por", "Aprovado por"].forEach((rot, j) => {
    const x = L + j * (wA + 40);
    traco(x, y, x + wA, y, PDF_COR.ink2, 0.8);
    escrever(rot, x + wA / 2, y - 12, { t: 8.5, c: PDF_COR.muted, alinhar: "meio" });
  });

  /* ---- rodapé em todas as páginas ---- */
  const paginas = doc.getPages();
  const rodape = `Emitido em ${fmtLongo(new Date().toISOString())} · Pedido #${p.numero} · ${card.nome || ""}`;
  paginas.forEach((pag, i) => {
    pg = pag;
    traco(L, M + 12, R, M + 12, PDF_COR.line2, 0.6);
    escrever(rodape, A4[0] / 2, M, { t: 7.8, c: PDF_COR.muted2, alinhar: "meio" });
    if(paginas.length > 1) escrever(`${i + 1}/${paginas.length}`, R, M, { t: 7.8, c: PDF_COR.muted2, alinhar: "dir" });
  });

  const bytes = await doc.save();
  return { nome, bytes, blob: new Blob([bytes], { type: "application/pdf" }) };
}

/* ---------------- baixar ---------------- */
function baixarBlob(blob, nomeArquivo){
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function opcoesDaFicha(via){
  return { via, comissao: fichaComissao, comentarios: fichaComentCliente };
}

async function baixarPdfFicha(card, p){
  const btn = document.getElementById("fichaBaixar");
  const antes = btn ? btn.innerHTML : "";
  if(btn){ btn.disabled = true; btn.textContent = "Gerando PDF…"; }
  try{
    const pdf = await gerarPdfPedido(card, p, opcoesDaFicha(fichaVia));
    baixarBlob(pdf.blob, pdf.nome + ".pdf");
    toast(`PDF baixado: ${pdf.nome}.pdf`);
  }catch(e){
    console.error(e);
    toast("Não consegui gerar o PDF: " + (e.message || e), "err");
  }finally{
    if(btn){ btn.disabled = false; btn.innerHTML = antes; }
  }
}

/* ---------------- efetivar pedido ---------------- */

/** A mensagem que vai junto do PDF. Os * deixam em negrito no WhatsApp. */
function mensagemPedidoEfetivado(card, p, nomePdf){
  const email = String(card.email || "").trim();
  const obs = (p.comentarios || []).map(k => String(k.texto || "").trim()).filter(Boolean);
  const emailNf = email
    ? `${email} (com cópia para ${EMAIL_COPIA_NF})`
    : `${EMAIL_COPIA_NF} (o cliente não tem e-mail cadastrado)`;
  return [
    "*🤑NOVO PEDIDO EFETIVADO🤑*",
    `*Pedido:* ${nomePdf}`,
    `*Pagamento:* ${textoPagamentoCompleto(p) || "não informado"}`,
    ...linhasFreteFornecedor(p),
    `*E-mail para envio da NF e/ou boletos:* ${emailNf}`,
    `*Observações:* ${obs.length ? obs.join("\n") : "—"}`
  ].join("\n");
}

function telefoneLegivel(n){
  const d = String(n).replace(/\D/g, "");
  const m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(d);
  return m ? `+55 ${m[1]} ${m[2]}-${m[3]}` : "+" + d;
}

const ehCelular = () => window.matchMedia && matchMedia("(pointer: coarse)").matches;

/** Link que abre a conversa com o texto já escrito. No computador vai
    direto para o WhatsApp Web; no celular, para o aplicativo. */
function linkWhatsApp(texto, telefone = WHATSAPP_PEDIDOS){
  const t = encodeURIComponent(texto);
  const tel = String(telefone || "").replace(/\D/g, "");
  if(ehCelular()) return tel ? `https://wa.me/${tel}?text=${t}` : `https://wa.me/?text=${t}`;
  return tel ? `https://web.whatsapp.com/send?phone=${tel}&text=${t}` : `https://web.whatsapp.com/send?text=${t}`;
}

/* o último envio preparado, para o painel continuar aparecendo na ficha */
let envioPedido = null;   // { pedidoId, nome, blob, texto, abriu }

async function efetivarPedido(card, p){
  // avisa do que está faltando antes de mandar para o fornecedor
  const falta = [];
  if(!textoPagamento(p)) falta.push("forma de pagamento");
  if(!p.freteInfo && !String(p.frete || "").trim()) falta.push("frete");
  if(p.freteInfo && p.freteInfo.tipo === "FOB" && !(p.freteInfo.valor > 0)) falta.push("valor do frete (FOB)");
  if(!String(card.email || "").trim()) falta.push("e-mail do cliente");
  if(falta.length){
    const ok = await confirmar(
      `Está faltando: ${falta.join(", ")}.\n\nPara preencher, feche a ficha e edite o pedido (ou o cadastro do cliente). Quer mandar assim mesmo?`,
      { titulo: "Pedido incompleto", ok: "Mandar assim mesmo" });
    if(!ok) return;
  }
  await prepararEnvio(card, p, {
    via: "fornecedor", botao: "fichaEfetivar", telefone: WHATSAPP_PEDIDOS,
    titulo: `Pedido pronto para o fornecedor · ${telefoneLegivel(WHATSAPP_PEDIDOS)}`,
    texto: nome => mensagemPedidoEfetivado(card, p, nome)
  });
}

/** Botão Orçamento (via do cliente): PDF do cliente + mensagem para o WhatsApp DO CLIENTE. */
async function enviarOrcamento(card, p){
  const tel = telefoneWhatsCliente(card);
  if(!tel){
    const ok = await confirmar(
      "Este cliente não tem WhatsApp, celular nem telefone no cadastro. O WhatsApp vai abrir para você escolher o contato.",
      { titulo: "Sem telefone do cliente", ok: "Abrir assim mesmo" });
    if(!ok) return;
  }
  await prepararEnvio(card, p, {
    via: "cliente", botao: "fichaOrcamento", telefone: tel,
    titulo: tel ? `Orçamento pronto para o cliente · ${telefoneLegivel(tel)}` : "Orçamento pronto para o cliente",
    texto: () => mensagemOrcamento(card, p)
  });
}

/** Gera o PDF da via, baixa (ou compartilha no celular) e abre a conversa com o texto. */
async function prepararEnvio(card, p, destino){
  // a aba do WhatsApp abre já no clique — depois o navegador bloquearia
  const celular = ehCelular();
  const aba = celular ? null : window.open("about:blank", "_blank");

  const btn = document.getElementById(destino.botao);
  const antes = btn ? btn.innerHTML : "";
  if(btn){ btn.disabled = true; btn.textContent = "Preparando…"; }
  try{
    const pdf = await gerarPdfPedido(card, p, opcoesDaFicha(destino.via));
    const texto = destino.texto(pdf.nome);
    envioPedido = { pedidoId: p.id, via: destino.via, nome: pdf.nome, blob: pdf.blob, texto, abriu: false,
                    telefone: destino.telefone, titulo: destino.titulo };

    if(celular && await compartilharPdfETexto(false)){
      envioPedido.compartilhou = true;
    } else {
      baixarBlob(pdf.blob, pdf.nome + ".pdf");
      const url = linkWhatsApp(texto, destino.telefone);
      if(aba && !aba.closed){
        aba.opener = null;
        aba.location.href = url;
        envioPedido.abriu = true;
      } else {
        envioPedido.abriu = !!window.open(url, "_blank");
      }
    }
    mostrarPainelEnvio(card, p);
  }catch(e){
    if(aba && !aba.closed) aba.close();
    console.error(e);
    toast("Não consegui preparar o envio: " + (e.message || e), "err");
  }finally{
    if(btn){ btn.disabled = false; btn.innerHTML = antes; }
  }
}

/** Compartilhar do sistema (celular; no Windows, o app do WhatsApp):
    manda o PDF e o texto juntos, na mesma mensagem. */
async function compartilharPdfETexto(avisar = true){
  if(!envioPedido) return false;
  const arquivo = new File([envioPedido.blob], envioPedido.nome + ".pdf", { type: "application/pdf" });
  if(!(navigator.canShare && navigator.canShare({ files: [arquivo] }))){
    if(avisar) toast("Este navegador não sabe compartilhar arquivos. Use o WhatsApp Web e arraste o PDF.", "err");
    return false;
  }
  try{
    await navigator.share({ files: [arquivo], text: envioPedido.texto, title: envioPedido.nome });
    return true;
  }catch(e){
    return e && e.name === "AbortError";   // cancelou: não abre outro caminho
  }
}

function mostrarPainelEnvio(card, p){
  const box = document.getElementById("fichaEnvio");
  if(!box) return;
  if(!envioPedido || envioPedido.pedidoId !== p.id || (envioPedido.via && envioPedido.via !== fichaVia)){ box.innerHTML = ""; return; }
  const e = envioPedido;
  const podeCompartilhar = !!(navigator.canShare &&
    navigator.canShare({ files: [new File([""], "x.pdf", { type: "application/pdf" })] }));
  box.innerHTML = `
    <div class="fi-envio">
      <div class="fi-envio-tit">${esc(e.titulo || ("Pedido pronto para o fornecedor · " + telefoneLegivel(WHATSAPP_PEDIDOS)))}</div>
      ${e.compartilhou ? `<p>PDF e mensagem enviados pelo compartilhar do celular.</p>` : `
      <ol>
        <li>O PDF <b>${esc(e.nome)}.pdf</b> foi baixado (via do ${e.via === "cliente" ? "cliente" : "fornecedor"}).</li>
        <li>${e.abriu
          ? "O WhatsApp abriu numa nova aba com a mensagem já escrita."
          : "<b>O navegador bloqueou a nova aba</b> — clique em <i>Abrir WhatsApp</i> aqui embaixo."}</li>
        <li>Arraste o PDF para a conversa e aperte <b>Enter</b>.</li>
      </ol>`}
      <div class="fi-envio-acoes">
        <button type="button" class="btn btn-sm" id="envAbrir">Abrir WhatsApp</button>
        <button type="button" class="btn btn-sm" id="envBaixar">Baixar o PDF de novo</button>
        <button type="button" class="btn btn-sm" id="envCopiar">Copiar mensagem</button>
        ${podeCompartilhar ? `<button type="button" class="btn btn-sm" id="envJuntos" title="Abre o compartilhar do sistema: escolha o WhatsApp e o contato">PDF + texto juntos</button>` : ""}
      </div>
      <details class="fi-envio-msg"><summary>Ver a mensagem</summary><pre>${esc(e.texto)}</pre></details>
    </div>`;
  box.querySelector("#envAbrir").onclick = () => window.open(linkWhatsApp(e.texto, e.telefone == null ? WHATSAPP_PEDIDOS : e.telefone), "_blank", "noopener");
  box.querySelector("#envBaixar").onclick = () => baixarBlob(e.blob, e.nome + ".pdf");
  box.querySelector("#envCopiar").onclick = async () => {
    try{ await navigator.clipboard.writeText(e.texto); toast("Mensagem copiada."); }
    catch(err){ toast("Não consegui copiar. Abra 'Ver a mensagem' e copie de lá.", "err"); }
  };
  const bj = box.querySelector("#envJuntos");
  if(bj) bj.onclick = () => compartilharPdfETexto(true);
}
