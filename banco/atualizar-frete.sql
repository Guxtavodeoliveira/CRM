-- =========================================================
-- Frete no pedido (CIF, FOB, retira na fábrica, transportadora...)
--
-- Como rodar: Supabase → SQL Editor → New query → cole tudo
-- isto → Run. Pode rodar de novo sem medo: não apaga nada.
-- =========================================================

alter table pedidos add column if not exists frete text default '';

-- faz a API do Supabase enxergar a coluna nova na hora
notify pgrst, 'reload schema';
