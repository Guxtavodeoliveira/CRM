-- =========================================================
-- FRETE E FORMAS DE PAGAMENTO  —  rode UMA vez, no Supabase
-- =========================================================
--
-- O que este arquivo cria:
--
--   transportadoras    = cadastro das transportadoras de cada funil
--                        (nome, CNPJ, telefone, WhatsApp, e-mail...)
--   pagamento_opcoes   = as chaves PIX e os prazos de boleto de cada
--                        funil (dinheiro e cartão não precisam de
--                        cadastro)
--   pedidos.pagamento  = a forma de pagamento escolhida no pedido
--                        (PIX + chave, cartão + parcelas, boleto + prazo)
--   pedidos.frete_info = o frete do pedido (CIF / FOB / retira,
--                        valor e transportadora)
--
-- Os pedidos antigos não mudam: continuam com o texto que já têm.
-- O frete NUNCA entra nas vendas nem na comissão.
--
-- Como rodar, em 30 segundos:
--   1. Entre em https://supabase.com e abra o seu projeto.
--   2. No menu da esquerda, clique em "SQL Editor".
--   3. Clique em "New query".
--   4. Copie TUDO deste arquivo e cole na janela.
--   5. Clique em "Run" (ou aperte Ctrl+Enter).
--   6. Tem que aparecer "Success" e, embaixo, 4 linhas:
--      transportadoras, pagamento_opcoes, pedidos.pagamento e
--      pedidos.frete_info. Pronto, acabou.
--
-- Pode rodar mais de uma vez sem medo: o que já existir é pulado.
-- Nada é apagado.
-- =========================================================

create table if not exists transportadoras (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  funil_id      uuid not null references funis(id) on delete cascade,
  nome          text not null,
  cnpj          text not null default '',
  telefone      text not null default '',
  whatsapp      text not null default '',
  email         text not null default '',
  site          text not null default '',
  contato       text not null default '',
  cidade        text not null default '',
  estado        text not null default '',
  observacao    text not null default '',
  posicao       int  not null default 0,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists pagamento_opcoes (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  funil_id      uuid not null references funis(id) on delete cascade,
  tipo          text not null check (tipo in ('pix','boleto')),
  chave         text not null default '',   -- PIX
  banco         text not null default '',   -- PIX
  nome          text not null default '',   -- PIX: favorecido
  prazo         text not null default '',   -- boleto: "30/45/60"
  posicao       int  not null default 0,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table pedidos add column if not exists pagamento  jsonb;
alter table pedidos add column if not exists frete_info jsonb;

create index if not exists ix_transp_funil  on transportadoras  (funil_id);
create index if not exists ix_transp_owner  on transportadoras  (owner_id);
create index if not exists ix_pagop_funil   on pagamento_opcoes (funil_id);
create index if not exists ix_pagop_owner   on pagamento_opcoes (owner_id);

-- =========================================================
-- SEGURANÇA (RLS) — cada um só vê o que é seu
-- =========================================================
do $$
declare t text;
begin
  foreach t in array array['transportadoras','pagamento_opcoes'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists p_sel on %I', t);
    execute format('drop policy if exists p_ins on %I', t);
    execute format('drop policy if exists p_upd on %I', t);
    execute format('drop policy if exists p_del on %I', t);
    execute format('create policy p_sel on %I for select using (owner_id = auth.uid())', t);
    execute format('create policy p_ins on %I for insert with check (owner_id = auth.uid())', t);
    execute format('create policy p_upd on %I for update using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
    execute format('create policy p_del on %I for delete using (owner_id = auth.uid())', t);
  end loop;
end $$;

-- Confere o resultado (deve listar 4 linhas)
select table_name as criado from information_schema.tables
 where table_schema = 'public' and table_name in ('transportadoras','pagamento_opcoes')
union all
select 'pedidos.' || column_name from information_schema.columns
 where table_schema = 'public' and table_name = 'pedidos' and column_name in ('pagamento','frete_info');
