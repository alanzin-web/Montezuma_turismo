-- Execute no SQL Editor do projeto Supabase.
create table if not exists public.site_content (
  id integer primary key check (id = 1),
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.site_content enable row level security;
drop policy if exists "Conteúdo público pode ser lido" on public.site_content;
create policy "Conteúdo público pode ser lido" on public.site_content
  for select to anon, authenticated using (true);
drop policy if exists "Administradores autenticados podem publicar" on public.site_content;
create policy "Administradores autenticados podem publicar" on public.site_content
  for insert to authenticated with check (true);
drop policy if exists "Administradores autenticados podem atualizar" on public.site_content;
create policy "Administradores autenticados podem atualizar" on public.site_content
  for update to authenticated using (true) with check (true);
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media','site-media',true,15728640,array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public=true, file_size_limit=15728640;
drop policy if exists "Fotos públicas do portal" on storage.objects;
create policy "Fotos públicas do portal" on storage.objects
  for select to public using (bucket_id='site-media');
drop policy if exists "Administradores enviam fotos" on storage.objects;
create policy "Administradores enviam fotos" on storage.objects
  for insert to authenticated with check (bucket_id='site-media');
drop policy if exists "Administradores atualizam fotos" on storage.objects;
create policy "Administradores atualizam fotos" on storage.objects
  for update to authenticated using (bucket_id='site-media') with check (bucket_id='site-media');
