-- Execute no SQL Editor do projeto Supabase.

create table if not exists public.site_admins (
  email text primary key check (email = lower(trim(email))),
  created_at timestamptz not null default now()
);
alter table public.site_admins enable row level security;
revoke all on table public.site_admins from public, anon, authenticated;

create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.site_admins
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to authenticated;

create table if not exists public.site_content (
  id integer primary key check (id = 1),
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.site_content enable row level security;
revoke all on table public.site_content from public, anon, authenticated;
grant select on table public.site_content to anon, authenticated;
grant insert, update on table public.site_content to authenticated;

drop policy if exists "Conteúdo público pode ser lido" on public.site_content;
drop policy if exists "Anyone can read site content" on public.site_content;
create policy "Conteúdo público pode ser lido" on public.site_content
  for select to anon, authenticated using (true);

-- Remove políticas anteriores que autorizavam qualquer usuário autenticado.
drop policy if exists "Administradores autenticados podem publicar" on public.site_content;
drop policy if exists "Administradores autenticados podem atualizar" on public.site_content;
drop policy if exists "Admins can create site content" on public.site_content;
drop policy if exists "Admins can update site content" on public.site_content;
create policy "Somente administrador pode publicar" on public.site_content
  for insert to authenticated with check (public.is_site_admin());
create policy "Somente administrador pode atualizar" on public.site_content
  for update to authenticated
  using (public.is_site_admin()) with check (public.is_site_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media', 'site-media', true, 15728640, array['image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Fotos públicas do portal" on storage.objects;
create policy "Fotos públicas do portal" on storage.objects
  for select to public using (bucket_id = 'site-media');
drop policy if exists "Administradores enviam fotos" on storage.objects;
drop policy if exists "Administradores atualizam fotos" on storage.objects;
drop policy if exists "Admins can upload site images" on storage.objects;
drop policy if exists "Admins can update site images" on storage.objects;
drop policy if exists "Admins can delete site images" on storage.objects;
create policy "Somente administrador pode enviar fotos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'site-media' and public.is_site_admin());
create policy "Somente administrador pode atualizar fotos" on storage.objects
  for update to authenticated
  using (bucket_id = 'site-media' and public.is_site_admin())
  with check (bucket_id = 'site-media' and public.is_site_admin());
create policy "Somente administrador pode excluir fotos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'site-media' and public.is_site_admin());

