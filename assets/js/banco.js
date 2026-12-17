/* =========================================================
   banco.js — lê e grava no Supabase.

   Como funciona: ao abrir, carrega tudo para a memória no mesmo
   formato que o sistema já usava (o objeto "dados"). A partir daí
   toda a tela funciona igual. Quando algo muda, comparamos com a
   última foto conhecida e mandamos ao banco só o que mudou.

   Isso mantém o sistema rápido e evita reescrever cada tela.
   ========================================================= */

let funilAtual = null;         // { id, nome, representada_id }
let listaFunis = [];           // todos os funis do usuário
/* mantém a chave antiga para não perder a escolha de quem já usava */
const CHAVE_FUNIL = "crmFunilAtual";
const CHAVE_FUNIL_ANTIGA = "shaliachFunilAtual";
let fotoAnterior = null;       // cópia do estado, para comparar
let sincronizando = false;
let novaSincPendente = false;

/* ---------------- utilidades ---------------- */
const igual = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const porId = arr => { const m = new Map(); (arr||[]).forEach(x => m.set(x.id, x)); return m; };
const dataOuNulo = v => (v && String(v).trim()) ? String(v).slice(0,10) : null;
const horaOuNulo = v => { if(!v) return null; const d = new Date(v); return isNaN(d) ? null : d.toISOString(); };

function erroBanco(e, oque){
  console.error(oque, e);
  const msg = (e && e.message) || String(e);
  if(/JWT|not authenticated|session/i.test(msg)){
    toast("Sua sessão expirou. Entre de novo.", "err");
    setTimeout(() => location.replace("login.html"), 1500);
    return;
  }
  toast("Não consegui salvar no servidor. " + msg, "err");
}

/* =========================================================
   SEGMENTOS — tabelas novas (banco/atualizar-segmentos.sql).
   Enquanto elas não existirem no Supabase, o sistema segue
   funcionando normalmente, só sem gravar segmento na nuvem.
   ========================================================= */
let temSegmentos = true;
let avisouSegmentos = false;

function faltaTabelaSegmentos(e){
  const msg = ((e && e.message) || "") + " " + ((e && e.details) || "") + " " + ((e && e.hint) || "");
  return /segmentos|negocio_segmentos/i.test(msg)
      || (e && (e.code === "42P01" || e.code === "PGRST205" || e.code === "PGRST204"));
}

function avisarSegmentos(){
  if(avisouSegmentos) return;
  avisouSegmentos = true;
  toast("Os segmentos ainda não vão para a nuvem: rode o arquivo banco/atualizar-segmentos.sql no Supabase.", "err");
}

/** Lê a lista do funil e os vínculos. Banco antigo: devolve vazio. */
async function lerSegmentos(funilId){
  try{
    const [s, v] = await Promise.all([
      sb.from("segmentos").select("*").eq("funil_id", funilId).order("posicao"),
      sb.from("negocio_segmentos").select("*")
    ]);
    if(s.error) throw s.error;
    if(v.error) throw v.error;
    return { segmentos: s.data || [], vinculos: v.data || [] };
  }catch(e){
    temSegmentos = false;
    console.warn("segmentos ainda não existem no banco:", (e && e.message) || e);
    return { segmentos: [], vinculos: [] };
  }
}

/* =========================================================
   PRODUTOS — tabelas novas (banco/atualizar-produtos.sql).
   Mesma ideia dos segmentos: sem elas o sistema roda igual,
   só não leva a tabela de preços para a nuvem.
   ========================================================= */
let temProdutos = true;
let avisouProdutos = false;

function faltaTabelaProdutos(e){
  const msg = ((e && e.message) || "") + " " + ((e && e.details) || "") + " " + ((e && e.hint) || "");
  return /linhas_produto|produtos/i.test(msg)
      || (e && (e.code === "42P01" || e.code === "PGRST205" || e.code === "PGRST204"));
}

function avisarProdutos(){
  if(avisouProdutos) return;
  avisouProdutos = true;
  toast("Os produtos ainda não vão para a nuvem: rode o arquivo banco/atualizar-produtos.sql no Supabase.", "err");
}

/** Lê as linhas e os produtos do funil. Banco antigo: devolve vazio. */
async function lerProdutos(funilId){
  try{
    const [l, p] = await Promise.all([
      sb.from("linhas_produto").select("*").eq("funil_id", funilId).order("posicao"),
      sb.from("produtos").select("*").eq("funil_id", funilId).order("posicao")
    ]);
    if(l.error) throw l.error;
    if(p.error) throw p.error;
    return { linhas: l.data || [], produtos: p.data || [] };
  }catch(e){
    temProdutos = false;
    console.warn("produtos ainda não existem no banco:", (e && e.message) || e);
    return { linhas: [], produtos: [] };
  }
}

/* =========================================================
   PREÇOS DO CLIENTE — tabela nova (banco/atualizar-precos-cliente.sql).
   Enquanto ela não existir, o resto do sistema funciona normal; a
   janela "Preços do cliente" avisa e não deixa digitar preço que
   se perderia ao recarregar a página.
   ========================================================= */
let temPrecosCliente = true;
let avisouPrecosCliente = false;

function faltaTabelaPrecosCliente(e){
  const msg = ((e && e.message) || "") + " " + ((e && e.details) || "") + " " + ((e && e.hint) || "");
  return /precos_cliente/i.test(msg)
      || (e && (e.code === "42P01" || e.code === "PGRST205"));
}

function avisarPrecosCliente(){
  if(avisouPrecosCliente) return;
  avisouPrecosCliente = true;
  toast("Os preços do cliente ainda não vão para a nuvem: rode o arquivo banco/atualizar-precos-cliente.sql no Supabase.", "err");
}

/** Lê os preços combinados com os clientes, só deste funil. */
async function lerPrecosCliente(funilId){
  let r;
  try{ r = await lerTudo(() => sb.from("precos_cliente").select("*").eq("funil_id", funilId)); }
  catch(e){ r = { data: null, error: e }; }
  if(r.error){
    // qualquer erro aqui não pode travar o CRM: segue sem os preços
    // do cliente, e a janela deles fica bloqueada (para não digitar
    // preço que não seria salvo)
    temPrecosCliente = false;
    console.warn("preços do cliente não carregaram:", (r.error && r.error.message) || r.error);
    return [];
  }
  return r.data || [];
}

/* =========================================================
   TRANSPORTADORAS e FORMAS DE PAGAMENTO — tabelas novas
   (banco/atualizar-frete-pagamento.sql). Sem elas o CRM segue
   normal: as janelas ficam só para consulta e avisam o SQL.
   ========================================================= */
let temFretePag = true;
let avisouFretePag = false;

function faltaTabelaFretePag(e){
  const msg = ((e && e.message) || "") + " " + ((e && e.details) || "") + " " + ((e && e.hint) || "");
  return /transportadoras|pagamento_opcoes/i.test(msg) || (e && (e.code === "42P01" || e.code === "PGRST205"));
}
function avisarFretePag(){
  if(avisouFretePag) return;
  avisouFretePag = true;
  toast("Transportadoras e formas de pagamento ainda não vão para a nuvem: rode o arquivo banco/atualizar-frete-pagamento.sql no Supabase.", "err");
}

/** Lê transportadoras e opções de pagamento do funil. Nunca derruba o CRM. */
async function lerFretePag(funilId){
  try{
    const [t, o] = await Promise.all([
      lerTudo(() => sb.from("transportadoras").select("*").eq("funil_id", funilId)),
      lerTudo(() => sb.from("pagamento_opcoes").select("*").eq("funil_id", funilId))
    ]);
    if(t.error || o.error) throw (t.error || o.error);
    return { transp: t.data || [], opcoes: o.data || [] };
  }catch(e){
    temFretePag = false;
    console.warn("transportadoras/formas de pagamento não carregaram:", (e && e.message) || e);
    return null;
  }
}

/** No banco, sem as tabelas novas, o que se cadastrasse se perderia. */
function fretePagBloqueado(){
  return typeof modoBanco !== "undefined" && modoBanco && !temFretePag;
}

/* =========================================================
   CARREGAR
   ========================================================= */

/* O Supabase devolve no máximo 1000 linhas por consulta (padrão do
   projeto). Com o tempo, pedidos, itens, atividades e comentários
   passam disso e o que sobrava simplesmente não vinha — e a soma das
   vendas ficaria menor do que a real, sem aviso. Aqui cada consulta
   é lida em páginas de 1000 até acabar. Para as páginas não pularem
   nem repetirem linha, a ordem termina pelo id — menos em pessoas e
   opções, que nunca tiveram ordem e aparecem na ordem do banco (lá o
   desempate mudaria a ordem dos contatos na tela). */
const LINHAS_POR_PAGINA = 1000;
async function lerTudo(montarConsulta, desempatarPorId = true){
  const linhas = [];
  for(let de = 0; ; de += LINHAS_POR_PAGINA){
    let consulta = montarConsulta();
    if(desempatarPorId) consulta = consulta.order("id");
    const r = await consulta.range(de, de + LINHAS_POR_PAGINA - 1);
    if(r.error) return { data: null, error: r.error };
    const pagina = r.data || [];
    linhas.push(...pagina);
    if(pagina.length < LINHAS_POR_PAGINA) return { data: linhas, error: null };
  }
}

async function carregarDoBanco(){
  const { data: { user } } = await sb.auth.getUser();
  if(!user) { location.replace("login.html"); return null; }

  // --- funil (cria um na primeira vez) ---
  let { data: funis, error } = await sb.from("funis")
    .select("id, nome, representada_id").order("criado_em", { ascending:true });
  if(error) throw error;

  if(!funis || !funis.length){
    const { data: rep, error: e1 } = await sb.from("representadas")
      .insert({ nome:"Minha empresa", owner_id:user.id }).select("id").single();
    if(e1) throw e1;
    const { data: f, error: e2 } = await sb.from("funis")
      .insert({ nome:"Meu funil", representada_id:rep.id, owner_id:user.id })
      .select("id, nome, representada_id").single();
    if(e2) throw e2;
    funis = [f];
    const padrao = ["Contato Iniciado","Conversando","Em Negociação","Visita Agendada","Amostra Enviada","Cliente Comprador"];
    await sb.from("etapas").insert(padrao.map((nome,i) => ({
      funil_id: f.id, nome, posicao: i, owner_id: user.id
    })));
  }
  listaFunis = funis;
  // volta para o último funil que o usuário estava usando
  const salvo = localStorage.getItem(CHAVE_FUNIL) || localStorage.getItem(CHAVE_FUNIL_ANTIGA);
  funilAtual = funis.find(f => f.id === salvo) || funis[0];
  localStorage.setItem(CHAVE_FUNIL, funilAtual.id);

  // --- tudo em paralelo ---
  const [etapas, negocios, clientes, pessoas, atividades, pedidos, itens, comentarios, opcoes] =
    await Promise.all([
      lerTudo(() => sb.from("etapas").select("*").eq("funil_id", funilAtual.id).order("posicao")),
      lerTudo(() => sb.from("negocios").select("*").eq("funil_id", funilAtual.id).order("posicao")),
      lerTudo(() => sb.from("clientes").select("*")),
      lerTudo(() => sb.from("pessoas").select("*"), false),
      lerTudo(() => sb.from("atividades").select("*")),
      lerTudo(() => sb.from("pedidos").select("*").order("numero")),
      lerTudo(() => sb.from("pedido_itens").select("*").order("posicao")),
      lerTudo(() => sb.from("comentarios").select("*").order("criado_em")),
      lerTudo(() => sb.from("opcoes").select("*"), false)
    ]);

  for(const r of [etapas, negocios, clientes, pessoas, atividades, pedidos, itens, comentarios, opcoes]){
    if(r.error) throw r.error;
  }

  // --- agrupamentos ---
  const cliPorId = porId(clientes.data);
  const pessoasPorCli = {}, ativPorNeg = {}, pedPorNeg = {}, itensPorPed = {},
        comPorAtiv = {}, comPorPed = {};
  (pessoas.data||[]).forEach(p => (pessoasPorCli[p.cliente_id] ||= []).push(p));
  (atividades.data||[]).forEach(a => (ativPorNeg[a.negocio_id] ||= []).push(a));
  (pedidos.data||[]).forEach(p => (pedPorNeg[p.negocio_id] ||= []).push(p));
  // se já existe pedido, dá para saber se o SQL do frete foi rodado
  if((pedidos.data||[]).length) bancoTemFrete = "frete" in pedidos.data[0];
  (itens.data||[]).forEach(i => (itensPorPed[i.pedido_id] ||= []).push(i));
  (comentarios.data||[]).forEach(c => {
    if(c.atividade_id) (comPorAtiv[c.atividade_id] ||= []).push(c);
    else if(c.pedido_id) (comPorPed[c.pedido_id] ||= []).push(c);
  });

  const listas = { categorias:[], origens:[], setores:[], responsaveis:[], produtos:[] };
  const mapaOp = { categoria:"categorias", origem:"origens", setor:"setores", produto:"produtos" };
  (opcoes.data||[]).forEach(o => { const k = mapaOp[o.tipo]; if(k) listas[k].push(o.valor); });

  const seg = await lerSegmentos(funilAtual.id);
  const segIds = new Set(seg.segmentos.map(s => s.id));
  const segsPorNeg = {};
  seg.vinculos.forEach(v => {
    if(segIds.has(v.segmento_id)) (segsPorNeg[v.negocio_id] ||= []).push(v.segmento_id);
  });

  const prod = await lerProdutos(funilAtual.id);
  const precosCli = temProdutos ? await lerPrecosCliente(funilAtual.id) : [];
  const fretePag = await lerFretePag(funilAtual.id);
  if(!temProdutos) temPrecosCliente = false;

  const perfil = await carregarPerfil();
  const nomeUsuario = (perfil && perfil.nome) || user.email.split("@")[0];
  if(!listas.responsaveis.length) listas.responsaveis = [nomeUsuario];

  // --- monta o objeto que o sistema já entende ---
  const d = {
    boardName: funilAtual.nome,
    seq: (negocios.data||[]).reduce((m,n) => Math.max(m, n.numero||0), 0),
    usuario: nomeUsuario,
    listas,
    columns: (etapas.data||[]).map(e => ({ id:e.id, name:e.nome })),
    segmentos: seg.segmentos.map(s => ({
      id:s.id, nome:s.nome || "", cor:corDeSegmento(s.cor), posicao:Number(s.posicao) || 0
    })),
    linhasProduto: prod.linhas.map(l => ({
      id:l.id, paiId:l.pai_id || null, nome:l.nome || "", posicao:Number(l.posicao) || 0,
      criadoEm:l.criado_em
    })),
    produtos: prod.produtos.map(p => ({
      id:p.id, linhaId:p.linha_id || null, nome:p.nome || "",
      precoMin:Number(p.preco_min) || 0, precoMed:Number(p.preco_med) || 0,
      precoMax:Number(p.preco_max) || 0, observacao:p.observacao || "",
      posicao:Number(p.posicao) || 0,
      criadoEm:p.criado_em, atualizadoEm:p.atualizado_em
    })),
    cards: (negocios.data||[]).map(n => {
      const c = cliPorId.get(n.cliente_id) || {};
      return {
        id: n.id,
        clienteId: n.cliente_id,
        columnId: n.etapa_id,
        numero: n.numero,
        posicao: n.posicao || 0,
        nome: c.nome || "", cnpj: c.cnpj || "", razaoSocial: c.razao_social || "",
        inscricaoEstadual: c.inscricao_estadual || "",
        responsavelEmpresa: c.responsavel_empresa || "",
        banco: c.banco || "", agencia: c.agencia || "",
        contaCorrente: c.conta_corrente || "", contaPoupanca: c.conta_poupanca || "",
        pix: c.pix || "",
        categoria: c.categoria || "", origem: c.origem || "", setor: c.setor || "",
        responsavel: "",
        descricao: n.descricao || c.descricao || "",
        privacidade: "todos", acessos: "",
        email: c.email || "", whatsapp: c.whatsapp || "", telefone: c.telefone || "",
        celular: c.celular || "", fax: c.fax || "", ramal: c.ramal || "", website: c.website || "",
        cep: c.cep || "", pais: c.pais || "Brasil", estado: c.estado || "",
        cidade: c.cidade || "", bairro: c.bairro || "", rua: c.rua || "",
        numero_end: c.numero || "", complemento: c.complemento || "",
        redes: c.redes || { facebook:"",twitter:"",linkedin:"",skype:"",instagram:"" },
        produtos: [],
        segmentos: (segsPorNeg[n.id] || []),
        pessoas: (pessoasPorCli[n.cliente_id]||[]).map(p => ({
          id:p.id, nome:p.nome||"", cargo:p.cargo||"", email:p.email||"",
          celular:p.celular||"", whatsapp:p.whatsapp||"", telefone:p.telefone||""
        })),
        valor: Number(n.valor) || 0,
        status: n.status || "andamento",
        estrelas: n.estrelas || 0,
        motivoPerda: n.motivo_perda || "", descricaoPerda: "",
        dataInicio: n.data_inicio || "", dataConclusao: n.data_conclusao || "",
        agendamentos: (ativPorNeg[n.id]||[])
          .sort((a,b) => new Date(a.criado_em) - new Date(b.criado_em))
          .map(a => ({
            id:a.id, tipo:a.tipo, data: a.prazo ? toInputDT(new Date(a.prazo)) : "",
            nota:a.nota||"", concluido:!!a.concluido,
            criadoEm:a.criado_em, criadoPor:nomeUsuario,
            comentarios: (comPorAtiv[a.id]||[]).map(k => ({
              id:k.id, texto:k.texto, autor:nomeUsuario, criadoEm:k.criado_em
            }))
          })),
        pedidos: (pedPorNeg[n.id]||[]).map(p => ({
          id:p.id, numero:p.numero, data:p.data || "",
          formaPagamento:p.forma_pagamento||"", frete:p.frete||"", comissaoPct:Number(p.comissao_pct)||0,
          pagamento: normalizarPagamento(p.pagamento), freteInfo: normalizarFreteInfo(p.frete_info),
          atual:!!p.atual,
          itens: (itensPorPed[p.id]||[]).map(i => ({
            id:i.id, produto:i.produto||"",
            quantidade:Number(i.quantidade)||0, preco:Number(i.preco)||0
          })),
          comentarios: (comPorPed[p.id]||[]).map(k => ({
            id:k.id, texto:k.texto, autor:nomeUsuario, criadoEm:k.criado_em
          })),
          criadoEm:p.criado_em, criadoPor:nomeUsuario, atualizadoEm:p.atualizado_em
        })),
        codigo: n.codigo || "",
        criadoEm: n.criado_em, criadoPor: nomeUsuario,
        atualizadoEm: n.atualizado_em, etapaEm: n.etapa_em
      };
    })
  };

  // preço que aponta para cliente ou produto que não está aqui fica de fora
  d.precosCliente = limparPrecosCliente(precosCli.map(r => ({
    id: r.id, clienteId: r.cliente_id, produtoId: r.produto_id, preco: Number(r.preco) || 0
  })), d);

  // transportadoras, chaves PIX e prazos de boleto do funil
  const fp = fretePag || { transp: [], opcoes: [] };
  const porPos = (a, b) => (a.posicao || 0) - (b.posicao || 0);
  d.transportadoras = fp.transp.slice().sort(porPos).map(t => normalizarTransportadora({ ...t, observacao: t.observacao })).filter(t => t.nome);
  d.pixes = fp.opcoes.filter(o => o.tipo === "pix").sort(porPos).map(o => normalizarPix(o)).filter(x => x.chave);
  d.prazosBoleto = fp.opcoes.filter(o => o.tipo === "boleto").sort(porPos)
    .map(o => ({ id: o.id, prazo: normalizarPrazo(o.prazo) })).filter(x => x.prazo);

  fotoAnterior = JSON.parse(JSON.stringify(d));

  // funil sem nenhuma opção de pagamento: começa com os prazos padrão
  // (entram depois da foto, para irem ao banco no próximo salvamento)
  if(fretePag && !fp.opcoes.length) d.prazosBoleto = PRAZOS_PADRAO.map(prazo => ({ id: uid(), prazo }));
  return d;
}

/* =========================================================
   GRAVAR — compara com a foto anterior e manda só a diferença
   ========================================================= */
/* Enquanto o banco não tiver as colunas novas (arquivo
   banco/atualizar-campos.sql), grava sem elas para o sistema
   continuar funcionando em vez de dar erro. */
let clienteTemCamposNovos = true;

function paraCliente(c, ownerId){
  const linha = {
    id: c.clienteId || c.id, owner_id: ownerId,
    nome: c.nome || "", cnpj: c.cnpj || "", razao_social: c.razaoSocial || "",
    categoria: c.categoria || "", origem: c.origem || "", setor: c.setor || "",
    descricao: c.descricao || "",
    email: c.email || "", whatsapp: c.whatsapp || "", telefone: c.telefone || "",
    celular: c.celular || "", fax: c.fax || "", ramal: c.ramal || "", website: c.website || "",
    cep: c.cep || "", pais: c.pais || "Brasil", estado: c.estado || "",
    cidade: c.cidade || "", bairro: c.bairro || "", rua: c.rua || "",
    numero: c.numero_end || "", complemento: c.complemento || "",
    redes: c.redes || {},
    atualizado_em: new Date().toISOString()
  };
  if(clienteTemCamposNovos){
    linha.inscricao_estadual  = c.inscricaoEstadual || "";
    linha.responsavel_empresa = c.responsavelEmpresa || "";
    linha.banco               = c.banco || "";
    linha.agencia             = c.agencia || "";
    linha.conta_corrente      = c.contaCorrente || "";
    linha.conta_poupanca      = c.contaPoupanca || "";
    linha.pix                 = c.pix || "";
  }
  return linha;
}

/** O banco reclama de coluna que não existe? É porque falta rodar o SQL. */
function faltaColunaNova(e){
  const msg = ((e && e.message) || "") + " " + ((e && e.details) || "");
  return /inscricao_estadual|responsavel_empresa|conta_corrente|conta_poupanca|'banco'|'agencia'|'pix'/i.test(msg)
      || (e && e.code === "PGRST204");
}

const CAMPOS_NOVOS_CLIENTE = ["inscricao_estadual","responsavel_empresa",
  "banco","agencia","conta_corrente","conta_poupanca","pix"];

let avisouCamposNovos = false;

/** Grava os clientes; se as colunas novas ainda não existem, grava sem elas. */
async function gravarClientes(linhas){
  let { error } = await sb.from("clientes").upsert(linhas);
  if(error && faltaColunaNova(error)){
    clienteTemCamposNovos = false;
    const simples = linhas.map(l => {
      const x = { ...l };
      CAMPOS_NOVOS_CLIENTE.forEach(k => delete x[k]);
      return x;
    });
    ({ error } = await sb.from("clientes").upsert(simples));
    if(!error && !avisouCamposNovos){
      avisouCamposNovos = true;
      toast("Cliente salvo, mas a inscrição estadual e os dados bancários não vão para a nuvem ainda: rode o arquivo banco/atualizar-campos.sql no Supabase.", "err");
    }
  }
  if(error) throw error;
}

function paraNegocio(c, ownerId, funilId){
  return {
    id: c.id, owner_id: ownerId, funil_id: funilId,
    etapa_id: c.columnId, cliente_id: c.clienteId || c.id,
    numero: c.numero || 1, codigo: c.codigo || "",
    valor: Number(c.valor) || 0, status: c.status || "andamento",
    estrelas: Number(c.estrelas) || 0, posicao: Number(c.posicao) || 0,
    data_inicio: dataOuNulo(c.dataInicio), data_conclusao: dataOuNulo(c.dataConclusao),
    descricao: c.descricao || "", motivo_perda: c.motivoPerda || "",
    criado_em: horaOuNulo(c.criadoEm) || new Date().toISOString(),
    etapa_em: horaOuNulo(c.etapaEm) || new Date().toISOString(),
    atualizado_em: new Date().toISOString()
  };
}

/* Campos que mudam sozinhos a cada gravação: não contam como alteração. */
const CAMPOS_VOLATEIS = ["atualizado_em"];
function semVolateis(linha){
  const c = { ...linha };
  CAMPOS_VOLATEIS.forEach(k => delete c[k]);
  return c;
}

/**
 * Compara as linhas JÁ TRADUZIDAS para o formato do banco.
 * É isso que faz mexer no valor do negócio não marcar o cliente
 * como alterado — cada tabela só enxerga os campos que são dela.
 */
function diferenca(antes, agora, mapear){
  const mAntes = new Map();
  (antes || []).forEach(x => { const l = mapear(x); mAntes.set(l.id, l); });

  const gravar = [], apagar = [], vistos = new Set();
  (agora || []).forEach(x => {
    const linha = mapear(x);
    vistos.add(linha.id);
    const velha = mAntes.get(linha.id);
    if(!velha || !igual(semVolateis(velha), semVolateis(linha))) gravar.push(linha);
  });
  mAntes.forEach((_, id) => { if(!vistos.has(id)) apagar.push(id); });
  return { gravar, apagar };
}

/** Achata os filhos de todos os cartões numa lista só. */
function achatar(cards, extrair){
  const out = [];
  (cards||[]).forEach(c => extrair(c, out));
  return out;
}

/* ---------------------------------------------------------
   Coluna "frete" dos pedidos (banco/atualizar-frete.sql)
   Se o SQL ainda não foi rodado no Supabase, o banco recusa o
   pedido inteiro por causa da coluna que não existe. Para não
   travar nada: grava sem o frete e avisa uma vez o que falta.
   --------------------------------------------------------- */
let bancoTemFrete = null;       // null = ainda não sabe; true/false
let avisouSemFrete = false;
let avisouSemPagFrete = false;
const pedidoSemColunas = new Set();   // colunas que o banco ainda não tem

/** Qual coluna opcional do pedido o erro diz que falta ("frete_info" antes de "frete"). */
function colunaPedidoQueFalta(error){
  const t = ((error && (error.message || "")) + " " + (error && (error.details || ""))).toLowerCase();
  const ehColuna = t.includes("column") || t.includes("coluna") || (error && (error.code === "PGRST204" || error.code === "42703"));
  if(!ehColuna) return "";
  return ["frete_info", "pagamento", "frete"].find(c => new RegExp("\\b" + c + "\\b").test(t)) || "";
}
function erroColunaFrete(error){ return colunaPedidoQueFalta(error) === "frete"; }

async function gravarPedidos(linhas){
  for(let tentativa = 0; tentativa < 4; tentativa++){
    const envio = linhas.map(l => { const o = { ...l }; pedidoSemColunas.forEach(c => delete o[c]); return o; });
    const { error } = await sb.from("pedidos").upsert(envio);
    if(!error){
      bancoTemFrete = !pedidoSemColunas.has("frete");
      if(pedidoSemColunas.has("frete") && !avisouSemFrete && linhas.some(l => l.frete)){
        avisouSemFrete = true;
        toast("O frete não foi salvo no banco: falta rodar o SQL banco/atualizar-frete.sql no Supabase (o resto do pedido foi salvo).", "err");
      }
      if((pedidoSemColunas.has("pagamento") || pedidoSemColunas.has("frete_info")) && !avisouSemPagFrete
         && linhas.some(l => l.pagamento || l.frete_info)){
        avisouSemPagFrete = true;
        toast("A forma de pagamento e o frete detalhados foram salvos só como texto: falta rodar o SQL banco/atualizar-frete-pagamento.sql no Supabase.", "err");
      }
      return;
    }
    const col = colunaPedidoQueFalta(error);
    if(!col || pedidoSemColunas.has(col)) throw error;
    pedidoSemColunas.add(col);
    if(col === "frete") bancoTemFrete = false;
  }
}

async function sincronizar(){
  if(!sb || !funilAtual || !dados) return;
  if(sincronizando){ novaSincPendente = true; return; }
  sincronizando = true;

  try{
    const { data: { user } } = await sb.auth.getUser();
    if(!user) throw new Error("Sessão expirada");
    const own = user.id, fid = funilAtual.id;
    const antes = fotoAnterior || { columns:[], cards:[], boardName:"", listas:{} };
    const agora = JSON.parse(JSON.stringify(dados));
    const ops = [];

    /* nome do funil */
    if(antes.boardName !== agora.boardName){
      ops.push(sb.from("funis").update({ nome: agora.boardName }).eq("id", fid));
    }

    /* etapas */
    const etAntes = (antes.columns||[]).map((c,i) => ({ id:c.id, name:c.name, i }));
    const etAgora = (agora.columns||[]).map((c,i) => ({ id:c.id, name:c.name, i }));
    const dEt = diferenca(etAntes, etAgora, e => ({
      id:e.id, owner_id:own, funil_id:fid, nome:e.name, posicao:e.i
    }));
    if(dEt.gravar.length) ops.push(sb.from("etapas").upsert(dEt.gravar));

    /* clientes e negócios */
    const dCli = diferenca(antes.cards||[], agora.cards||[], c => paraCliente(c, own));
    if(dCli.gravar.length) await gravarClientes(dCli.gravar);

    const dNeg = diferenca(antes.cards||[], agora.cards||[], c => paraNegocio(c, own, fid));
    if(dNeg.gravar.length) ops.push(sb.from("negocios").upsert(dNeg.gravar));

    /* pessoas */
    const pesA = achatar(antes.cards, (c,o) => (c.pessoas||[]).forEach(p => o.push({ ...p, _cli: c.clienteId || c.id })));
    const pesB = achatar(agora.cards, (c,o) => (c.pessoas||[]).forEach(p => o.push({ ...p, _cli: c.clienteId || c.id })));
    const dPes = diferenca(pesA, pesB, p => ({
      id:p.id, owner_id:own, cliente_id:p._cli,
      nome:p.nome||"", cargo:p.cargo||"", email:p.email||"",
      whatsapp:p.whatsapp||"", celular:p.celular||"", telefone:p.telefone||""
    }));
    if(dPes.gravar.length) ops.push(sb.from("pessoas").upsert(dPes.gravar));
    if(dPes.apagar.length) ops.push(sb.from("pessoas").delete().in("id", dPes.apagar));

    /* atividades */
    const atA = achatar(antes.cards, (c,o) => (c.agendamentos||[]).forEach(a => o.push({ ...a, _neg:c.id })));
    const atB = achatar(agora.cards, (c,o) => (c.agendamentos||[]).forEach(a => o.push({ ...a, _neg:c.id })));
    const dAt = diferenca(atA, atB, a => ({
      id:a.id, owner_id:own, negocio_id:a._neg,
      tipo:a.tipo || "nota", prazo: horaOuNulo(a.data),
      nota:a.nota||"", concluido:!!a.concluido,
      criado_em: horaOuNulo(a.criadoEm) || new Date().toISOString()
    }));
    if(dAt.gravar.length) ops.push(sb.from("atividades").upsert(dAt.gravar));
    if(dAt.apagar.length) ops.push(sb.from("atividades").delete().in("id", dAt.apagar));

    /* pedidos */
    const pdA = achatar(antes.cards, (c,o) => (c.pedidos||[]).forEach(p => o.push({ ...p, _neg:c.id })));
    const pdB = achatar(agora.cards, (c,o) => (c.pedidos||[]).forEach(p => o.push({ ...p, _neg:c.id })));
    const dPd = diferenca(pdA, pdB, p => ({
      id:p.id, owner_id:own, negocio_id:p._neg,
      numero:p.numero || 1, data: dataOuNulo(p.data),
      forma_pagamento:p.formaPagamento||"", comissao_pct:Number(p.comissaoPct)||0,
      frete:p.frete||"",
      pagamento: p.pagamento || null,
      frete_info: p.freteInfo || null,
      atual: !!p.atual,
      criado_em: horaOuNulo(p.criadoEm) || new Date().toISOString(),
      atualizado_em: new Date().toISOString()
    }));
    // apagar antes de gravar: o banco só aceita um pedido "atual" por negócio
    if(dPd.apagar.length) ops.push(sb.from("pedidos").delete().in("id", dPd.apagar));

    /* itens do pedido */
    const itA = achatar(antes.cards, (c,o) => (c.pedidos||[]).forEach(p => (p.itens||[]).forEach((i,ix) => o.push({ ...i, _ped:p.id, _ix:ix }))));
    const itB = achatar(agora.cards, (c,o) => (c.pedidos||[]).forEach(p => (p.itens||[]).forEach((i,ix) => o.push({ ...i, _ped:p.id, _ix:ix }))));
    const dIt = diferenca(itA, itB, i => ({
      id:i.id, owner_id:own, pedido_id:i._ped,
      produto:i.produto||"", quantidade:Number(i.quantidade)||0,
      preco:Number(i.preco)||0, posicao:i._ix
    }));

    /* comentários (de atividade e de pedido) */
    const comA = [], comB = [];
    const juntarCom = (cards, alvo) => (cards||[]).forEach(c => {
      (c.agendamentos||[]).forEach(a => (a.comentarios||[]).forEach(k => alvo.push({ ...k, _ativ:a.id, _ped:null })));
      (c.pedidos||[]).forEach(p => (p.comentarios||[]).forEach(k => alvo.push({ ...k, _ativ:null, _ped:p.id })));
    });
    juntarCom(antes.cards, comA);
    juntarCom(agora.cards, comB);
    const dCom = diferenca(comA, comB, k => ({
      id:k.id, owner_id:own, atividade_id:k._ativ, pedido_id:k._ped,
      texto:k.texto || "", criado_em: horaOuNulo(k.criadoEm) || new Date().toISOString()
    }));

    /* opções novas (categorias, produtos...) */
    const opNovas = [];
    const mapaOp = { categorias:"categoria", origens:"origem", setores:"setor", produtos:"produto" };
    Object.entries(mapaOp).forEach(([chave, tipo]) => {
      const velhas = new Set(((antes.listas||{})[chave]) || []);
      (((agora.listas||{})[chave]) || []).forEach(v => {
        if(v && !velhas.has(v)) opNovas.push({ owner_id:own, tipo, valor:v });
      });
    });

    /* ---- executa na ordem certa (pais antes dos filhos) ---- */
    for(const op of ops){ const { error } = await op; if(error) throw error; }

    if(dPd.gravar.length){
      await gravarPedidos(dPd.gravar);
    }
    if(dIt.apagar.length){
      const { error } = await sb.from("pedido_itens").delete().in("id", dIt.apagar);
      if(error) throw error;
    }
    if(dIt.gravar.length){
      const { error } = await sb.from("pedido_itens").upsert(dIt.gravar);
      if(error) throw error;
    }
    if(dCom.apagar.length){
      const { error } = await sb.from("comentarios").delete().in("id", dCom.apagar);
      if(error) throw error;
    }
    if(dCom.gravar.length){
      const { error } = await sb.from("comentarios").upsert(dCom.gravar);
      if(error) throw error;
    }
    if(opNovas.length){
      await sb.from("opcoes").upsert(opNovas, { onConflict:"owner_id,tipo,valor", ignoreDuplicates:true });
    }
    /* segmentos: só aqui, depois que os negócios novos já existem no banco
       (o vínculo aponta para o negócio, então o pai tem que vir antes) */
    await gravarSegmentos(antes, agora, own, fid);

    /* tabela de preços do funil (linhas, sublinhas e produtos) */
    await gravarProdutos(antes, agora, own, fid);

    /* preços do cliente: depois dos produtos e dos clientes novos
       (o preço aponta para os dois) e antes dos excluídos */
    await gravarPrecosCliente(antes, agora, own, fid);

    /* transportadoras, chaves PIX e prazos de boleto do funil */
    await gravarFretePag(antes, agora, own, fid);
    // negócios e clientes excluídos: por último, para não derrubar filhos antes
    if(dNeg.apagar.length){
      const { error } = await sb.from("negocios").delete().in("id", dNeg.apagar);
      if(error) throw error;
      await sb.from("clientes").delete().in("id",
        (antes.cards||[]).filter(c => dNeg.apagar.includes(c.id)).map(c => c.clienteId || c.id));
    }
    if(dEt.apagar.length){
      const { error } = await sb.from("etapas").delete().in("id", dEt.apagar);
      if(error) throw error;
    }

    fotoAnterior = agora;
    marcarSalvo(true);
  }catch(e){
    marcarSalvo(false);
    erroBanco(e, "sincronizar");
  }finally{
    sincronizando = false;
    if(novaSincPendente){ novaSincPendente = false; setTimeout(sincronizar, 200); }
  }
}

/**
 * Grava a lista de segmentos do funil e, para cada negócio que
 * mudou, refaz os vínculos (apaga os dele e regrava). É simples e
 * não deixa sobra, já que a tabela não tem id próprio.
 */
async function gravarSegmentos(antes, agora, own, fid){
  const dSeg = diferenca(antes.segmentos || [], agora.segmentos || [], s => ({
    id: s.id, owner_id: own, funil_id: fid,
    nome: s.nome || "", cor: s.cor || "", posicao: Number(s.posicao) || 0
  }));
  const chave = c => (c.segmentos || []).slice().sort().join(",");
  const mapaAntes = new Map((antes.cards || []).map(c => [c.id, chave(c)]));
  const mudaram = (agora.cards || []).filter(c => (mapaAntes.get(c.id) || "") !== chave(c));

  // nada de segmento mudou: não custa nada e não avisa à toa
  if(!dSeg.gravar.length && !dSeg.apagar.length && !mudaram.length) return;

  // o SQL novo ainda não foi rodado: avisa uma vez e segue a vida
  if(!temSegmentos){ avisarSegmentos(); return; }

  try{
    if(dSeg.gravar.length){
      const { error } = await sb.from("segmentos").upsert(dSeg.gravar);
      if(error) throw error;
    }

    for(const c of mudaram){
      const { error: e1 } = await sb.from("negocio_segmentos").delete().eq("negocio_id", c.id);
      if(e1) throw e1;
      const linhas = (c.segmentos || []).map(sid => ({
        negocio_id: c.id, segmento_id: sid, owner_id: own
      }));
      if(linhas.length){
        const { error: e2 } = await sb.from("negocio_segmentos").upsert(linhas);
        if(e2) throw e2;
      }
    }

    // excluídos por último: o vínculo cai junto (on delete cascade)
    if(dSeg.apagar.length){
      const { error } = await sb.from("segmentos").delete().in("id", dSeg.apagar);
      if(error) throw error;
    }
  }catch(e){
    if(faltaTabelaSegmentos(e)){ temSegmentos = false; avisarSegmentos(); return; }
    throw e;
  }
}

/**
 * Grava a tabela de preços: linhas (e sublinhas) primeiro, porque o
 * produto aponta para elas; as exclusões ficam para o fim.
 */
async function gravarProdutos(antes, agora, own, fid){
  const dLin = diferenca(antes.linhasProduto || [], agora.linhasProduto || [], l => ({
    id: l.id, owner_id: own, funil_id: fid, pai_id: l.paiId || null,
    nome: l.nome || "", posicao: Number(l.posicao) || 0
  }));
  const dPro = diferenca(antes.produtos || [], agora.produtos || [], p => ({
    id: p.id, owner_id: own, funil_id: fid, linha_id: p.linhaId || null,
    nome: p.nome || "",
    preco_min: Number(p.precoMin) || 0,
    preco_med: Number(p.precoMed) || 0,
    preco_max: Number(p.precoMax) || 0,
    observacao: p.observacao || "",
    posicao: Number(p.posicao) || 0,
    atualizado_em: new Date().toISOString()
  }));

  const mexeu = dLin.gravar.length || dLin.apagar.length || dPro.gravar.length || dPro.apagar.length;
  if(!mexeu) return;
  if(!temProdutos){ avisarProdutos(); return; }

  try{
    // pai antes do filho: a linha tem que existir para o produto apontar
    if(dLin.gravar.length){
      const semPai = dLin.gravar.filter(l => !l.pai_id);
      const comPai = dLin.gravar.filter(l => l.pai_id);
      for(const lote of [semPai, comPai]){
        if(!lote.length) continue;
        const { error } = await sb.from("linhas_produto").upsert(lote);
        if(error) throw error;
      }
    }
    if(dPro.gravar.length){
      const { error } = await sb.from("produtos").upsert(dPro.gravar);
      if(error) throw error;
    }
    if(dPro.apagar.length){
      const { error } = await sb.from("produtos").delete().in("id", dPro.apagar);
      if(error) throw error;
    }
    if(dLin.apagar.length){
      const { error } = await sb.from("linhas_produto").delete().in("id", dLin.apagar);
      if(error) throw error;
    }
  }catch(e){
    if(faltaTabelaProdutos(e)){ temProdutos = false; avisarProdutos(); return; }
    throw e;
  }
}

async function gravarPrecosCliente(antes, agora, own, fid){
  const mapear = x => ({
    id: x.id, owner_id: own, funil_id: fid,
    cliente_id: x.clienteId, produto_id: x.produtoId,
    preco: Math.round((Number(x.preco) || 0) * 100) / 100,
    atualizado_em: new Date().toISOString()
  });
  const dPc = diferenca(antes.precosCliente || [], agora.precosCliente || [], mapear);
  if(!dPc.gravar.length && !dPc.apagar.length) return;
  if(!temPrecosCliente){ avisarPrecosCliente(); return; }

  try{
    // apagar antes de gravar: o banco só aceita um preço por cliente+produto
    if(dPc.apagar.length){
      const { error } = await sb.from("precos_cliente").delete().in("id", dPc.apagar);
      if(error) throw error;
    }
    if(dPc.gravar.length){
      const { error } = await sb.from("precos_cliente").upsert(dPc.gravar);
      if(error) throw error;
    }
  }catch(e){
    if(faltaTabelaPrecosCliente(e)){ temPrecosCliente = false; avisarPrecosCliente(); return; }
    throw e;
  }
}

async function gravarFretePag(antes, agora, own, fid){
  const agoraIso = new Date().toISOString();
  const dT = diferenca(antes.transportadoras || [], agora.transportadoras || [], (t, i) => ({
    id: t.id, owner_id: own, funil_id: fid, nome: t.nome || "", cnpj: t.cnpj || "", telefone: t.telefone || "",
    whatsapp: t.whatsapp || "", email: t.email || "", site: t.site || "", contato: t.contato || "",
    cidade: t.cidade || "", estado: t.estado || "", observacao: t.observacao || "", posicao: i || 0,
    atualizado_em: agoraIso
  }));
  const opcoes = d => [
    ...(d.pixes || []).map((x, i) => ({ ...x, _tipo: "pix", _pos: i })),
    ...(d.prazosBoleto || []).map((x, i) => ({ ...x, _tipo: "boleto", _pos: i }))
  ];
  const dO = diferenca(opcoes(antes), opcoes(agora), o => ({
    id: o.id, owner_id: own, funil_id: fid, tipo: o._tipo,
    chave: o.chave || "", banco: o.banco || "", nome: o.nome || "", prazo: o.prazo || "",
    posicao: o._pos || 0, atualizado_em: agoraIso
  }));
  const nada = !dT.gravar.length && !dT.apagar.length && !dO.gravar.length && !dO.apagar.length;
  if(nada) return;
  if(!temFretePag){ avisarFretePag(); return; }
  try{
    if(dT.apagar.length){ const { error } = await sb.from("transportadoras").delete().in("id", dT.apagar); if(error) throw error; }
    if(dO.apagar.length){ const { error } = await sb.from("pagamento_opcoes").delete().in("id", dO.apagar); if(error) throw error; }
    if(dT.gravar.length){ const { error } = await sb.from("transportadoras").upsert(dT.gravar); if(error) throw error; }
    if(dO.gravar.length){ const { error } = await sb.from("pagamento_opcoes").upsert(dO.gravar); if(error) throw error; }
  }catch(e){
    if(faltaTabelaFretePag(e)){ temFretePag = false; avisarFretePag(); return; }
    throw e;
  }
}

/* ---------------- indicador "salvando / salvo" ---------------- */
function marcarSalvo(ok){
  const chip = document.getElementById("syncChip");
  if(!chip) return;
  chip.className = "sync-chip " + (ok ? "ok" : "erro");
  chip.innerHTML = ok
    ? `<i class="dot"></i><span>Salvo na nuvem</span>`
    : `<i class="dot"></i><span>Erro ao salvar</span>`;
}
function marcarSalvando(){
  const chip = document.getElementById("syncChip");
  if(!chip) return;
  chip.className = "sync-chip salvando";
  chip.innerHTML = `<i class="dot"></i><span>Salvando...</span>`;
}


/* =========================================================
   Vários funis — um para cada empresa representada
   ========================================================= */
async function criarFunil(nome){
  const { data:{ user } } = await sb.auth.getUser();
  if(!user) throw new Error("Sessão expirada");

  const { data: rep, error: e1 } = await sb.from("representadas")
    .insert({ nome, owner_id:user.id }).select("id").single();
  if(e1) throw e1;

  const { data: f, error: e2 } = await sb.from("funis")
    .insert({ nome, representada_id:rep.id, owner_id:user.id })
    .select("id, nome, representada_id").single();
  if(e2) throw e2;

  const padrao = ["Contato Iniciado","Conversando","Em Negociação","Visita Agendada","Amostra Enviada","Cliente Comprador"];
  const { error: e3 } = await sb.from("etapas").insert(padrao.map((n,i) => ({
    funil_id: f.id, nome: n, posicao: i, owner_id: user.id
  })));
  if(e3) throw e3;

  return f;
}

async function trocarFunil(id){
  if(funilAtual && funilAtual.id === id) return;
  localStorage.setItem(CHAVE_FUNIL, id);
  marcarSalvando();
  try{
    // grava o que estiver pendente antes de sair
    clearTimeout(saveTimer);
    await sincronizar();
  }catch(e){}
  location.reload();
}

async function renomearFunilAtual(nome){
  const { error } = await sb.from("funis").update({ nome }).eq("id", funilAtual.id);
  if(error) throw error;
  funilAtual.nome = nome;
  dados.boardName = nome;
  if(fotoAnterior) fotoAnterior.boardName = nome;
  const f = listaFunis.find(x => x.id === funilAtual.id);
  if(f) f.nome = nome;
}
