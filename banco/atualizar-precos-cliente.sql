-- =========================================================
-- PREÇOS DO CLIENTE  —  rode UMA vez, no Supabase
-- =========================================================
--
-- Para que serve: o produto não tem preço fixo. Você tem um
-- mínimo e um máximo, e com cada cliente negocia um valor
-- dentro disso. Esta tabela guarda o preço que você combinou
-- com CADA cliente, produto por produto. Na hora do pedido, ao
-- escolher o produto, o preço daquele cliente já vem preenchido.
--
-- Uma tabela nova:
--   precos_cliente = cliente + produto + preço combinado
--
-- Cuidados que o próprio banco garante:
--   - cada cliente tem no máximo UM preço por produto
--     (não existe "dois preços" para o mesmo produto);
--   - o preço aponta para o cliente e para o produto pela
--     identidade (id), nunca pelo nome: nome parecido ou produto
--     renomeado não confunde nada;
--   - excluiu o cliente ou o produto? os preços dele somem juntos;
--   - pedido já lançado NÃO muda: o pedido guarda o preço dele.
--
-- Como rodar, em 30 segundos:
--   1. Entre em https://supabase.com e abra o seu projeto.
--   2. No menu da esquerda, clique em "SQL Editor".
--   3. Clique em "New query".
--   4. Copie TUDO deste arquivo e cole na janela.
--   5. Clique em "Run" (ou aperte Ctrl+Enter).
--   6. Tem que aparecer "Success" e, embaixo, o nome
--      precos_cliente. Pronto, acabou.
--
-- Pode rodar mais de uma vez sem medo: se a tabela já existir,
-- ele simplesmente pula. Nada é apagado.
-- =========================================================

create table if not exists precos_cliente (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  funil_id      uuid not null references funis(id) on delete cascade,
  cliente_id    uuid not null references clientes(id) on delete cascade,
  produto_id    uuid not null references produtos(id) on delete cascade,
  preco         numeric(14,2) not null default 0 check (preco >= 0),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (cliente_id, produto_id)
);

create index if not exists ix_precos_cli_funil   on precos_cliente (funil_id);
create index if not exists ix_precos_cli_cliente on precos_cliente (cliente_id);
create index if not exists ix_precos_cli_produto on precos_cliente (produto_id);
create index if not exists ix_precos_cli_owner   on precos_cliente (owner_id);

-- =========================================================
-- SEGURANÇA (RLS) — cada um só vê o que é seu
-- Mesma regra por owner_id que já vale nas outras tabelas.
-- =========================================================
alter table precos_cliente enable row level security;
drop policy if exists p_sel on precos_cliente;
drop policy if exists p_ins on precos_cliente;
drop policy if exists p_upd on precos_cliente;
drop policy if exists p_del on precos_cliente;
create policy p_sel on precos_cliente for select using (owner_id = auth.uid());
create policy p_ins on precos_cliente for insert with check (owner_id = auth.uid());
create policy p_upd on precos_cliente for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy p_del on precos_cliente for delete using (owner_id = auth.uid());

-- Confere o resultado (deve listar a tabela nova)
select table_name
  from information_schema.tables
 where table_schema = 'public'
   and table_name = 'precos_cliente';
