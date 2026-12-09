-- gatilhos não precisam ser chamáveis pela API
revoke execute on function public.log_size_change() from public, anon, authenticated;
revoke execute on function public.log_status_change() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.is_admin() from anon;
revoke execute on function public.next_product_code(uuid) from anon;

-- drops: o público só lê os ativos
drop policy drops_read on public.drops;
create policy drops_read on public.drops for select using (is_active);

-- leitura pública por colunas (sem internal_notes) e só de peças visíveis;
-- a view passa a respeitar as regras de quem consulta (security_invoker)
revoke select on public.products from anon;
grant select (id, code, name, category_id, drop_id, price, description, tags, measurements, brand,
              status, is_featured, sort_order, created_at, updated_at) on public.products to anon;
create policy products_public_read on public.products for select to anon
  using (status in ('available','unavailable')
         and exists (select 1 from public.drops d where d.id = drop_id and d.is_active));
create policy sizes_public_read on public.product_sizes for select to anon
  using (exists (select 1 from public.products p where p.id = product_id
                 and p.status in ('available','unavailable')));
create policy images_public_read on public.product_images for select to anon
  using (exists (select 1 from public.products p where p.id = product_id
                 and p.status in ('available','unavailable')));
alter view public.public_products set (security_invoker = on);
