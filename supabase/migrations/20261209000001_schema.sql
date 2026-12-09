-- ARCHIVE LSN · painel administrativo · estrutura do banco

create table public.drops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  code_prefix text not null unique check (code_prefix ~ '^[A-Z]{2,5}$'),
  sort_order int not null default 0
);

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','staff'))
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  category_id uuid not null references public.categories(id),
  drop_id uuid not null references public.drops(id),
  price numeric(10,2) check (price is null or price >= 0),
  description text not null default '',
  tags text[] not null default '{}',
  measurements text[] not null default '{}',
  brand text,
  status text not null default 'available' check (status in ('available','unavailable','hidden','archived')),
  is_featured boolean not null default false,
  sort_order int not null default 0,
  internal_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products(category_id);
create index products_status_idx on public.products(status);
create index products_drop_idx on public.products(drop_id);

create table public.product_sizes (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  size text not null,
  quantity int not null default 1 check (quantity >= 0),
  is_available boolean not null default true,
  unique (product_id, size)
);
create index product_sizes_product_idx on public.product_sizes(product_id);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null,
  alt text,
  sort_order int not null default 0
);
create index product_images_product_idx on public.product_images(product_id, sort_order);

create table public.availability_log (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products(id) on delete cascade,
  size_id uuid references public.product_sizes(id) on delete set null,
  from_value text,
  to_value text,
  note text,
  changed_by uuid,
  changed_at timestamptz not null default now()
);
create index availability_log_product_idx on public.availability_log(product_id, changed_at desc);

-- updated_at automático
create function public.touch_updated_at() returns trigger language plpgsql
set search_path = '' as $$ begin new.updated_at = now(); return new; end $$;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

-- histórico de disponibilidade
create function public.log_status_change() returns trigger language plpgsql
security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    insert into public.availability_log(product_id, from_value, to_value, changed_by)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end $$;
create trigger products_log_status after update on public.products
  for each row execute function public.log_status_change();

create function public.log_size_change() returns trigger language plpgsql
security definer set search_path = '' as $$
begin
  if new.is_available is distinct from old.is_available then
    insert into public.availability_log(product_id, size_id, from_value, to_value, note, changed_by)
    values (new.product_id, new.id, old.is_available::text, new.is_available::text, 'tamanho ' || new.size, auth.uid());
  end if;
  return new;
end $$;
create trigger sizes_log after update on public.product_sizes
  for each row execute function public.log_size_change();

-- quem é administrador
create function public.is_admin() returns boolean language sql stable
security definer set search_path = '' as
$$ select exists (select 1 from public.admin_users where user_id = (select auth.uid())) $$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- próximo código livre da categoria (ex.: VES005)
create function public.next_product_code(p_category uuid) returns text language plpgsql
security definer set search_path = '' as $$
declare pfx text; n int;
begin
  if not public.is_admin() then raise exception 'acesso negado'; end if;
  select code_prefix into pfx from public.categories where id = p_category;
  if pfx is null then raise exception 'categoria inexistente'; end if;
  select coalesce(max((substring(code from length(pfx)+1))::int), 0) + 1 into n
    from public.products where code ~ ('^' || pfx || '[0-9]+$');
  return pfx || lpad(n::text, 3, '0');
end $$;
revoke all on function public.next_product_code(uuid) from public;
grant execute on function public.next_product_code(uuid) to authenticated;

-- RLS
alter table public.drops enable row level security;
alter table public.categories enable row level security;
alter table public.admin_users enable row level security;
alter table public.products enable row level security;
alter table public.product_sizes enable row level security;
alter table public.product_images enable row level security;
alter table public.availability_log enable row level security;

create policy drops_read on public.drops for select using (is_active or public.is_admin());
create policy drops_admin on public.drops for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy categories_read on public.categories for select using (true);
create policy categories_admin on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
-- produtos, tamanhos e imagens: só admin lê direto (o site público usa a view public_products,
-- que não expõe internal_notes)
create policy products_admin on public.products for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy sizes_admin on public.product_sizes for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy images_admin on public.product_images for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy log_admin on public.availability_log for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_users_self on public.admin_users for select to authenticated using (user_id = (select auth.uid()));

-- view pública: só peças visíveis (disponível/indisponível) de drops ativos
create view public.public_products as
select p.id, p.code, p.name, c.name as category, c.slug as category_slug, d.name as drop,
       p.price, p.description, p.tags, p.measurements, p.brand, p.status, p.is_featured, p.sort_order,
       p.created_at,
       coalesce((select jsonb_agg(jsonb_build_object('size', s.size, 'quantity', s.quantity,
                 'available', s.is_available and s.quantity > 0) order by s.size)
                 from public.product_sizes s where s.product_id = p.id), '[]'::jsonb) as sizes,
       coalesce((select jsonb_agg(jsonb_build_object('path', i.storage_path, 'alt', i.alt) order by i.sort_order)
                 from public.product_images i where i.product_id = p.id), '[]'::jsonb) as images
from public.products p
join public.categories c on c.id = p.category_id
join public.drops d on d.id = p.drop_id
where p.status in ('available','unavailable') and d.is_active;
grant select on public.public_products to anon, authenticated;

-- Storage: fotos públicas para leitura, escrita só do admin
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('products','products', true, 10485760, array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do nothing;
create policy products_files_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'products' and public.is_admin());
create policy products_files_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'products' and public.is_admin());
create policy products_files_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'products' and public.is_admin());

-- dados iniciais
insert into public.drops (name, slug, sort_order) values ('Drop 01','drop-01',1);
insert into public.categories (name, slug, code_prefix, sort_order) values
 ('Kimonos','kimonos','KIM',1),('Conjuntos','conjuntos','CON',2),('Vestidos','vestidos','VES',3),
 ('Calças','calcas','CAL',4),('Tops','tops','TOP',5),('Bolsas','bolsas','BOL',6),('Headpieces','headpieces','HEA',7);
