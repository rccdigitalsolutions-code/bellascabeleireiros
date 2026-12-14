-- ============================================================================
-- BELLA'S CABELEIREIROS - MIGRATION 002 - SEGURANCA (RLS) E PERFIS
-- ----------------------------------------------------------------------------
-- Habilita Row Level Security em todas as tabelas e cria as politicas.
-- Visitantes: apenas leitura de conteudo publico e ativo.
-- Administradores: acesso total (validado pelo Supabase Auth + usuarios_perfis).
-- Profissionais: acesso apenas a propria agenda.
-- Escritas administrativas sao feitas pelo painel autenticado ou pelas
-- funcoes serverless em /api (service_role), nunca pelo visitante.
-- ============================================================================

-- ============================================================================
-- FUNCOES AUXILIARES DE SESSAO
-- ============================================================================

-- Retorna TRUE quando o usuario autenticado e administrador ativo
create or replace function public.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from usuarios_perfis
    where id = auth.uid() and role = 'admin' and ativo = true
  );
$$;

-- Retorna o funcionario vinculado ao usuario autenticado
create or replace function public.meu_funcionario_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select funcionario_id from usuarios_perfis
  where id = auth.uid() and ativo = true;
$$;

-- Permite ao usuario ver a propria agenda?
create or replace function public.ve_agenda_propria(p_funcionario_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.eh_admin()
      or (p_funcionario_id is not null and p_funcionario_id = public.meu_funcionario_id());
$$;

grant execute on function public.eh_admin() to authenticated, anon;
grant execute on function public.meu_funcionario_id() to authenticated, anon;
grant execute on function public.ve_agenda_propria(uuid) to authenticated, anon;

-- ============================================================================
-- CRIACAO AUTOMATICA DE PERFIS APOS SIGN-UP
-- ============================================================================

create or replace function public.handle_novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.usuarios_perfis (id, nome, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nome', split_part(coalesce(new.email,''),'@',1)),
    new.email,
    coalesce(new.raw_user_meta_data ->> 'role', 'profissional')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_novo_usuario();

-- Promove um usuario existente para administrador
-- Uso: select public.promover_para_admin('email@exemplo.com');
create or replace function public.promover_para_admin(p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update usuarios_perfis set role = 'admin', ativo = true where email = lower(p_email);
  if not found then
    raise exception 'Usuario com email % nao encontrado. Crie-o em Authentication > Users antes.', p_email;
  end if;
end;
$$;

-- ============================================================================
-- HABILITAR RLS EM TODAS AS TABELAS
-- ============================================================================

do $$
declare
  t text;
begin
  foreach t in array array[
    'configuracoes_empresa','configuracoes_site','configuracoes_whatsapp',
    'usuarios_perfis','banners','categorias_servicos','servicos',
    'funcionarios','funcionarios_servicos','horarios_funcionarios',
    'bloqueios_agenda','clientes','agendamentos','galerias','imagens_galeria',
    'avaliacoes','categorias_produtos','produtos','pedidos','itens_pedidos',
    'backups_historico'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ============================================================================
-- POLICAS: CONFIGURACOES
-- ============================================================================

drop policy if exists cfg_empresa_leitura on configuracoes_empresa;
create policy cfg_empresa_leitura on configuracoes_empresa
  for select using (true);

drop policy if exists cfg_empresa_admin on configuracoes_empresa;
create policy cfg_empresa_admin on configuracoes_empresa
  for all using (public.eh_admin()) with check (public.eh_admin());

drop policy if exists cfg_site_leitura on configuracoes_site;
create policy cfg_site_leitura on configuracoes_site
  for select using (true);

drop policy if exists cfg_site_admin on configuracoes_site;
create policy cfg_site_admin on configuracoes_site
  for all using (public.eh_admin()) with check (public.eh_admin());

drop policy if exists cfg_whatsapp_admin on configuracoes_whatsapp;
create policy cfg_whatsapp_admin on configuracoes_whatsapp
  for all using (public.eh_admin()) with check (public.eh_admin());

-- ============================================================================
-- POLICAS: USUARIOS / PERFIS
-- ============================================================================

drop policy if exists perfis_leitura on usuarios_perfis;
create policy perfis_leitura on usuarios_perfis
  for select using (id = auth.uid() or public.eh_admin());

drop policy if exists perfis_update_proprio on usuarios_perfis;
create policy perfis_update_proprio on usuarios_perfis
  for update using (id = auth.uid() or public.eh_admin())
  with check (id = auth.uid() or public.eh_admin());

drop policy if exists perfis_admin_all on usuarios_perfis;
create policy perfis_admin_all on usuarios_perfis
  for all using (public.eh_admin()) with check (public.eh_admin());

-- ============================================================================
-- POLICAS: BANNERS
-- ============================================================================

drop policy if exists banners_leitura on banners;
create policy banners_leitura on banners
  for select using (ativo = true or public.eh_admin());

drop policy if exists banners_admin on banners;
create policy banners_admin on banners
  for all using (public.eh_admin()) with check (public.eh_admin());

-- ============================================================================
-- POLICAS: SERVICOS
-- ============================================================================

drop policy if exists cats_servicos_leitura on categorias_servicos;
create policy cats_servicos_leitura on categorias_servicos
  for select using (ativo = true or public.eh_admin());

drop policy if exists cats_servicos_admin on categorias_servicos;
create policy cats_servicos_admin on categorias_servicos
  for all using (public.eh_admin()) with check (public.eh_admin());

drop policy if exists servicos_leitura on servicos;
create policy servicos_leitura on servicos
  for select using (ativo = true or public.eh_admin());

drop policy if exists servicos_admin on servicos;
create policy servicos_admin on servicos
  for all using (public.eh_admin()) with check (public.eh_admin());

-- ============================================================================
-- POLICAS: FUNCIONARIOS
-- ============================================================================

drop policy if exists funcionarios_leitura on funcionarios;
create policy funcionarios_leitura on funcionarios
  for select using (disponivel = true or public.eh_admin());

drop policy if exists funcionarios_admin on funcionarios;
create policy funcionarios_admin on funcionarios
  for all using (public.eh_admin()) with check (public.eh_admin());

drop policy if exists func_servicos_leitura on funcionarios_servicos;
create policy func_servicos_leitura on funcionarios_servicos
  for select using (true);

drop policy if exists func_servicos_admin on funcionarios_servicos;
create policy func_servicos_admin on funcionarios_servicos
  for all using (public.eh_admin()) with check (public.eh_admin());

-- Horarios: administrador ve tudo; profissional ve os proprios
drop policy if exists horarios_leitura on horarios_funcionarios;
create policy horarios_leitura on horarios_funcionarios
  for select using (public.eh_admin() or funcionario_id = public.meu_funcionario_id());

drop policy if exists horarios_admin on horarios_funcionarios;
create policy horarios_admin on horarios_funcionarios
  for all using (public.eh_admin()) with check (public.eh_admin());

-- Bloqueios: administrador ve tudo; profissional ve os proprios
drop policy if exists bloqueios_leitura on bloqueios_agenda;
create policy bloqueios_leitura on bloqueios_agenda
  for select using (public.eh_admin() or funcionario_id = public.meu_funcionario_id());

drop policy if exists bloqueios_admin on bloqueios_agenda;
create policy bloqueios_admin on bloqueios_agenda
  for all using (public.eh_admin()) with check (public.eh_admin());

-- ============================================================================
-- POLICAS: CLIENTES E AGENDAMENTOS
-- ----------------------------------------------------------------------------
-- ATENCAO: visitantes NAO possuem permissao de INSERT direto.
-- A criacao de agendamentos e feita pelo backend (/api/bookings), que valida
-- disponibilidade, duracao, folgas e horarios de funcionamento antes de gravar.
-- ============================================================================

drop policy if exists clientes_admin on clientes;
create policy clientes_admin on clientes
  for all using (public.eh_admin()) with check (public.eh_admin());

-- Leitura: administrador ve tudo; profissional ve os proprios agendamentos
drop policy if exists agendamentos_leitura on agendamentos;
create policy agendamentos_leitura on agendamentos
  for select using (public.ve_agenda_propria(funcionario_id));

-- Atualizacao: administrador ou o profissional dono do agendamento
drop policy if exists agendamentos_update on agendamentos;
create policy agendamentos_update on agendamentos
  for update using (public.ve_agenda_propria(funcionario_id))
  with check (public.ve_agenda_propria(funcionario_id));

-- Inclusao/exclusao: somente administrador (ou backend service_role)
drop policy if exists agendamentos_admin_insert on agendamentos;
create policy agendamentos_admin_insert on agendamentos
  for insert with check (public.eh_admin());

drop policy if exists agendamentos_admin_delete on agendamentos;
create policy agendamentos_admin_delete on agendamentos
  for delete using (public.eh_admin());

-- ============================================================================
-- POLICAS: GALERIAS
-- ============================================================================

drop policy if exists galerias_leitura on galerias;
create policy galerias_leitura on galerias
  for select using (ativo = true or public.eh_admin());

drop policy if exists galerias_admin on galerias;
create policy galerias_admin on galerias
  for all using (public.eh_admin()) with check (public.eh_admin());

drop policy if exists imagens_galeria_leitura on imagens_galeria;
create policy imagens_galeria_leitura on imagens_galeria
  for select using (ativo = true or public.eh_admin());

drop policy if exists imagens_galeria_admin on imagens_galeria;
create policy imagens_galeria_admin on imagens_galeria
  for all using (public.eh_admin()) with check (public.eh_admin());

-- ============================================================================
-- POLICAS: AVALIACOES
-- ============================================================================

drop policy if exists avaliacoes_leitura on avaliacoes;
create policy avaliacoes_leitura on avaliacoes
  for select using (ativo = true or public.eh_admin());

drop policy if exists avaliacoes_admin on avaliacoes;
create policy avaliacoes_admin on avaliacoes
  for all using (public.eh_admin()) with check (public.eh_admin());

-- ============================================================================
-- POLICAS: PRODUTOS E PEDIDOS
-- ============================================================================

drop policy if exists cats_produtos_leitura on categorias_produtos;
create policy cats_produtos_leitura on categorias_produtos
  for select using (ativo = true or public.eh_admin());

drop policy if exists cats_produtos_admin on categorias_produtos;
create policy cats_produtos_admin on categorias_produtos
  for all using (public.eh_admin()) with check (public.eh_admin());

drop policy if exists produtos_leitura on produtos;
create policy produtos_leitura on produtos
  for select using (ativo = true or public.eh_admin());

drop policy if exists produtos_admin on produtos;
create policy produtos_admin on produtos
  for all using (public.eh_admin()) with check (public.eh_admin());

-- Pedidos: somente administrador (ou backend service_role)
drop policy if exists pedidos_admin on pedidos;
create policy pedidos_admin on pedidos
  for all using (public.eh_admin()) with check (public.eh_admin());

drop policy if exists itens_pedidos_admin on itens_pedidos;
create policy itens_pedidos_admin on itens_pedidos
  for all using (public.eh_admin()) with check (public.eh_admin());

-- ============================================================================
-- POLICAS: HISTORICO DE BACKUPS
-- ============================================================================

drop policy if exists backups_admin on backups_historico;
create policy backups_admin on backups_historico
  for all using (public.eh_admin()) with check (public.eh_admin());

-- ============================================================================
-- FIM DA MIGRATION 002
-- ============================================================================
