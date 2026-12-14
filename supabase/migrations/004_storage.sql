-- ============================================================================
-- BELLA'S CABELEIREIROS - MIGRATION 004 - SUPABASE STORAGE
-- ----------------------------------------------------------------------------
-- Cria os buckets de imagens e as politicas de acesso:
--   * Leitura publica (o site exibe as imagens para todos)
--   * Escrita somente para administradores autenticados
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('banners',     'banners',     true, 10485760, array['image/jpeg','image/png','image/webp','image/avif','image/svg+xml']),
  ('logos',       'logos',       true, 5242880,  array['image/jpeg','image/png','image/webp','image/svg+xml']),
  ('funcionarios','funcionarios',true, 5242880,  array['image/jpeg','image/png','image/webp','image/avif']),
  ('servicos',    'servicos',    true, 10485760, array['image/jpeg','image/png','image/webp','image/avif']),
  ('galeria',     'galeria',     true, 10485760, array['image/jpeg','image/png','image/webp','image/avif']),
  ('produtos',    'produtos',    true, 10485760, array['image/jpeg','image/png','image/webp','image/avif']),
  ('avaliacoes',  'avaliacoes',  true, 5242880,  array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- POLITICAS DE ARQUIVOS
-- ----------------------------------------------------------------------------

-- Leitura publica das imagens dos buckets do site
drop policy if exists "bellas_leitura_publica" on storage.objects;
create policy "bellas_leitura_publica"
  on storage.objects for select
  using (
    bucket_id in ('banners','logos','funcionarios','servicos','galeria','produtos','avaliacoes')
  );

-- Upload: somente administrador autenticado
drop policy if exists "bellas_upload_admin" on storage.objects;
create policy "bellas_upload_admin"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('banners','logos','funcionarios','servicos','galeria','produtos','avaliacoes')
    and public.eh_admin()
  );

-- Atualizacao: somente administrador autenticado
drop policy if exists "bellas_update_admin" on storage.objects;
create policy "bellas_update_admin"
  on storage.objects for update to authenticated
  using (
    bucket_id in ('banners','logos','funcionarios','servicos','galeria','produtos','avaliacoes')
    and public.eh_admin()
  )
  with check (
    bucket_id in ('banners','logos','funcionarios','servicos','galeria','produtos','avaliacoes')
    and public.eh_admin()
  );

-- Exclusao: somente administrador autenticado
drop policy if exists "bellas_delete_admin" on storage.objects;
create policy "bellas_delete_admin"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('banners','logos','funcionarios','servicos','galeria','produtos','avaliacoes')
    and public.eh_admin()
  );

-- ============================================================================
-- FIM DA MIGRATION 004
-- ============================================================================
