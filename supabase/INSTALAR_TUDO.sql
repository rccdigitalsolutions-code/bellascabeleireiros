-- ============================================================================
-- BELLA'S CABELEIREIROS - MIGRATION 001 - ESQUEMA DO BANCO
-- ----------------------------------------------------------------------------
-- Execute este arquivo no SQL Editor do Supabase (New query > Run).
-- Compativel com PostgreSQL 15+ (Supabase).
-- ============================================================================

-- Extensao para geracao de UUIDs
create extension if not exists pgcrypto;

-- ============================================================================
-- 1. CONFIGURACOES
-- ============================================================================

-- Informacoes comerciais da empresa (linha unica)
create table if not exists configuracoes_empresa (
  id                        uuid primary key default gen_random_uuid(),
  nome                      text not null default 'Bella''s Cabeleireiros',
  slogan                    text,
  endereco                  text,
  numero                    text,
  bairro                    text,
  cidade                    text not null default 'Botucatu',
  uf                        text not null default 'SP',
  cep                       text,
  telefone                  text,
  whatsapp                  text,
  email                     text,
  instagram_url             text,
  facebook_url              text,
  google_maps_url           text,
  google_avaliacoes_url     text,
  horarios                  jsonb not null default '[]'::jsonb,
  sobre_titulo              text,
  sobre_texto               text,
  sobre_imagem_1            text,
  sobre_imagem_2            text,
  sobre_diferenciais        jsonb not null default '[]'::jsonb,
  logo_url                  text,
  logo_alternativo_url      text,
  meta_title                text,
  meta_description          text,
  tempo_entre_atendimentos_min int not null default 10 check (tempo_entre_atendimentos_min between 0 and 120),
  antecedencia_min_horas    int not null default 2 check (antecedencia_min_horas between 0 and 720),
  antecedencia_max_dias     int not null default 60 check (antecedencia_max_dias between 1 and 365),
  intervalo_slots_min       int not null default 30 check (intervalo_slots_min between 5 and 240),
  atualizado_em             timestamptz not null default now()
);

-- Configuracoes gerais de apresentacao do site (chave/valor)
create table if not exists configuracoes_site (
  chave       text primary key,
  valor       jsonb not null,
  atualizado_em timestamptz not null default now()
);

-- Configuracoes do WhatsApp (templates de mensagem)
create table if not exists configuracoes_whatsapp (
  id                   uuid primary key default gen_random_uuid(),
  ativo                boolean not null default true,
  numero               text,
  mensagem_agendamento text,
  mensagem_pedido      text,
  atualizado_em        timestamptz not null default now()
);

-- ============================================================================
-- 2. USUARIOS E PERFIS (Supabase Auth)
-- ============================================================================

-- Funcionarios (profissionais do salao) - criados antes dos perfis
create table if not exists funcionarios (
  id                       uuid primary key default gen_random_uuid(),
  nome                     text not null,
  cargo                    text,
  bio                      text,
  foto_url                 text,
  experiencia              text,
  intervalo_atendimento_min int check (intervalo_atendimento_min between 0 and 120),
  disponivel               boolean not null default true,
  ordem                    int not null default 0,
  criado_em                timestamptz not null default now(),
  atualizado_em            timestamptz not null default now()
);

-- Perfis de usuarios do sistema (administradores e profissionais)
create table if not exists usuarios_perfis (
  id             uuid primary key references auth.users(id) on delete cascade,
  nome           text,
  email          text,
  role           text not null default 'profissional' check (role in ('admin','profissional')),
  funcionario_id uuid references funcionarios(id) on delete set null,
  ativo          boolean not null default true,
  criado_em      timestamptz not null default now()
);

create index if not exists idx_usuarios_perfis_funcionario on usuarios_perfis(funcionario_id);
create index if not exists idx_usuarios_perfis_role on usuarios_perfis(role);

-- ============================================================================
-- 3. BANNERS
-- ============================================================================

create table if not exists banners (
  id             uuid primary key default gen_random_uuid(),
  tipo           text not null default 'hero' check (tipo in ('hero','promocional')),
  titulo         text,
  subtitulo      text,
  texto          text,
  texto_botao    text,
  link_botao     text,
  texto_botao_sec text,
  link_botao_sec text,
  imagem_url     text,
  imagem_alt     text,
  cor_fundo      text,
  cor_texto      text,
  cor_botao      text,
  ativo          boolean not null default true,
  ordem          int not null default 0,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);

create index if not exists idx_banners_tipo_ordem on banners(tipo, ordem);

-- ============================================================================
-- 4. SERVICOS
-- ============================================================================

create table if not exists categorias_servicos (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null,
  slug        text not null unique,
  descricao   text,
  ordem       int not null default 0,
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now()
);

create table if not exists servicos (
  id            uuid primary key default gen_random_uuid(),
  categoria_id  uuid references categorias_servicos(id) on delete set null,
  nome          text not null,
  slug          text not null unique,
  descricao     text,
  imagem_url    text,
  preco         numeric(10,2) check (preco is null or preco >= 0),
  preco_tipo    text not null default 'fixo' check (preco_tipo in ('fixo','a_partir','sob_consulta')),
  duracao_min   int not null default 60 check (duracao_min between 5 and 720),
  ativo         boolean not null default true,
  ordem         int not null default 0,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_servicos_categoria on servicos(categoria_id);
create index if not exists idx_servicos_ativo on servicos(ativo);

-- ============================================================================
-- 5. FUNCIONARIOS x SERVICOS / HORARIOS / BLOQUEIOS
-- ============================================================================

create table if not exists funcionarios_servicos (
  funcionario_id uuid not null references funcionarios(id) on delete cascade,
  servico_id     uuid not null references servicos(id) on delete cascade,
  primary key (funcionario_id, servico_id)
);

create index if not exists idx_funcionarios_servicos_servico on funcionarios_servicos(servico_id);

-- Horarios de trabalho individuais de cada profissional
create table if not exists horarios_funcionarios (
  id              uuid primary key default gen_random_uuid(),
  funcionario_id  uuid not null references funcionarios(id) on delete cascade,
  dia_semana      smallint not null check (dia_semana between 0 and 6), -- 0 = domingo
  hora_inicio     time not null,
  hora_fim        time not null,
  intervalo_inicio time,
  intervalo_fim   time,
  ativo           boolean not null default true,
  criado_em       timestamptz not null default now(),
  constraint chk_hora_fim check (hora_fim > hora_inicio),
  constraint chk_intervalo check (
    (intervalo_inicio is null and intervalo_fim is null)
    or (intervalo_inicio is not null and intervalo_fim is not null
        and intervalo_fim > intervalo_inicio
        and intervalo_inicio >= hora_inicio
        and intervalo_fim <= hora_fim)
  ),
  unique (funcionario_id, dia_semana, hora_inicio)
);

create index if not exists idx_horarios_funcionario on horarios_funcionarios(funcionario_id, dia_semana);

-- Folgas, ferias, bloqueios e intervalos da agenda
create table if not exists bloqueios_agenda (
  id             uuid primary key default gen_random_uuid(),
  funcionario_id uuid not null references funcionarios(id) on delete cascade,
  data_inicio    date not null,
  data_fim       date not null,
  hora_inicio    time,
  hora_fim       time,
  motivo         text,
  tipo           text not null default 'bloqueio' check (tipo in ('folga','ferias','bloqueio','intervalo')),
  criado_em      timestamptz not null default now(),
  constraint chk_bloqueio_periodo check (data_fim >= data_inicio),
  constraint chk_bloqueio_hora check (
    (hora_inicio is null and hora_fim is null)
    or (hora_inicio is not null and hora_fim is not null and hora_fim > hora_inicio)
  )
);

create index if not exists idx_bloqueios_funcionario_data on bloqueios_agenda(funcionario_id, data_inicio, data_fim);

-- ============================================================================
-- 6. CLIENTES E AGENDAMENTOS
-- ============================================================================

create table if not exists clientes (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null,
  telefone    text not null,
  email       text,
  criado_em   timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_clientes_telefone on clientes(telefone);

create table if not exists agendamentos (
  id                  uuid primary key default gen_random_uuid(),
  cliente_id          uuid references clientes(id) on delete set null,
  nome_cliente        text not null,
  telefone            text not null,
  email               text,
  servico_id          uuid references servicos(id) on delete set null,
  servico_nome        text not null,
  servico_duracao_min int not null default 60,
  funcionario_id      uuid references funcionarios(id) on delete set null,
  funcionario_nome    text,
  data                date not null,
  horario             time not null,
  duracao_min         int not null default 60 check (duracao_min > 0),
  valor               numeric(10,2),
  preco_tipo          text default 'fixo' check (preco_tipo in ('fixo','a_partir','sob_consulta')),
  status              text not null default 'pendente' check (status in ('pendente','confirmado','cancelado','concluido')),
  observacao          text,
  motivo_cancelamento text,
  origem              text not null default 'site',
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now(),
  confirmado_em       timestamptz,
  concluido_em        timestamptz
);

-- Impede duas reservas no MESMO horario do MESMO profissional
-- (protecao adicional em banco; a validacao de sobreposicao e feita na funcao)
create unique index if not exists uniq_agendamento_slot
  on agendamentos(funcionario_id, data, horario)
  where status <> 'cancelado' and funcionario_id is not null;

create index if not exists idx_agendamentos_data on agendamentos(data);
create index if not exists idx_agendamentos_funcionario_data on agendamentos(funcionario_id, data);
create index if not exists idx_agendamentos_status_data on agendamentos(status, data);
create index if not exists idx_agendamentos_telefone on agendamentos(telefone);
create index if not exists idx_agendamentos_criado on agendamentos(criado_em);

-- ============================================================================
-- 7. GALERIAS
-- ============================================================================

create table if not exists galerias (
  id          uuid primary key default gen_random_uuid(),
  titulo      text not null,
  slug        text not null unique,
  tipo        text not null default 'espaco' check (tipo in ('espaco','trabalhos')),
  descricao   text,
  ordem       int not null default 0,
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now()
);

create table if not exists imagens_galeria (
  id           uuid primary key default gen_random_uuid(),
  galeria_id   uuid not null references galerias(id) on delete cascade,
  titulo       text not null,
  descricao    text,
  categoria    text,
  imagem_url   text not null,
  ordem        int not null default 0,
  ativo        boolean not null default true,
  criado_em    timestamptz not null default now()
);

create index if not exists idx_imagens_galeria_galeria on imagens_galeria(galeria_id, ordem);
create index if not exists idx_imagens_galeria_categoria on imagens_galeria(categoria);

-- ============================================================================
-- 8. AVALIACOES
-- ============================================================================

create table if not exists avaliacoes (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null,
  nota           int not null check (nota between 1 and 5),
  comentario     text not null,
  data_avaliacao date,
  foto_url       text,
  origem         text not null default 'manual' check (origem in ('google','manual')),
  link_perfil    text,
  ativo          boolean not null default true,
  ordem          int not null default 0,
  criado_em      timestamptz not null default now()
);

-- ============================================================================
-- 9. PRODUTOS E PEDIDOS
-- ============================================================================

create table if not exists categorias_produtos (
  id        uuid primary key default gen_random_uuid(),
  nome      text not null,
  slug      text not null unique,
  ordem     int not null default 0,
  ativo     boolean not null default true,
  criado_em timestamptz not null default now()
);

create table if not exists produtos (
  id                 uuid primary key default gen_random_uuid(),
  categoria_id       uuid references categorias_produtos(id) on delete set null,
  nome               text not null,
  slug               text not null unique,
  descricao          text,
  imagem_url         text,
  preco              numeric(10,2) not null check (preco >= 0),
  preco_promocional  numeric(10,2) check (preco_promocional is null or preco_promocional >= 0),
  disponibilidade    text not null default 'estoque' check (disponibilidade in ('estoque','sob_encomenda','esgotado')),
  ativo              boolean not null default true,
  ordem              int not null default 0,
  criado_em          timestamptz not null default now(),
  atualizado_em      timestamptz not null default now()
);

create index if not exists idx_produtos_categoria on produtos(categoria_id);
create index if not exists idx_produtos_ativo on produtos(ativo);

create table if not exists pedidos (
  id                 uuid primary key default gen_random_uuid(),
  numero_pedido      text not null unique,
  cliente_nome       text not null,
  cliente_telefone   text not null,
  cliente_email      text,
  forma_pagamento    text not null default 'pix' check (forma_pagamento in ('pix','dinheiro','debito','credito')),
  troco_para         numeric(10,2) check (troco_para is null or troco_para >= 0),
  modalidade_entrega text not null default 'retirada' check (modalidade_entrega in ('retirada','entrega')),
  observacao         text,
  subtotal           numeric(10,2) not null default 0,
  total              numeric(10,2) not null default 0,
  status             text not null default 'recebido' check (status in ('recebido','em_preparacao','entregue','cancelado')),
  criado_em          timestamptz not null default now(),
  atualizado_em      timestamptz not null default now()
);

create index if not exists idx_pedidos_criado on pedidos(criado_em);
create index if not exists idx_pedidos_status on pedidos(status);

create table if not exists itens_pedidos (
  id             uuid primary key default gen_random_uuid(),
  pedido_id      uuid not null references pedidos(id) on delete cascade,
  produto_id     uuid references produtos(id) on delete set null,
  nome_produto   text not null,
  quantidade     int not null check (quantidade > 0),
  preco_unitario numeric(10,2) not null check (preco_unitario >= 0),
  subtotal       numeric(10,2) not null default 0
);

create index if not exists idx_itens_pedidos_pedido on itens_pedidos(pedido_id);

-- ============================================================================
-- 10. HISTORICO DE BACKUPS
-- ============================================================================

create table if not exists backups_historico (
  id            uuid primary key default gen_random_uuid(),
  usuario_id    uuid,
  usuario_email text,
  tipo          text not null default 'export' check (tipo in ('export','import')),
  arquivo_nome  text,
  registros     jsonb,
  tamanho_bytes bigint,
  criado_em     timestamptz not null default now()
);

-- ============================================================================
-- 11. TRIGGERS DE atualizado_em
-- ============================================================================

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'configuracoes_empresa','configuracoes_site','configuracoes_whatsapp',
    'banners','servicos','funcionarios','agendamentos','clientes',
    'produtos','pedidos'
  ]
  loop
    execute format('drop trigger if exists trg_%I_touch on %I', t, t);
    execute format(
      'create trigger trg_%I_touch before update on %I
       for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- Garante apenas UMA linha nas configuracoes de perfil unico
create or replace function public.somente_uma_linha()
returns trigger
language plpgsql
as $$
begin
  if (select count(*) from configuracoes_empresa) >= 1 and tg_table_name = 'configuracoes_empresa' then
    raise exception 'configuracoes_empresa permite apenas uma linha';
  end if;
  if (select count(*) from configuracoes_whatsapp) >= 1 and tg_table_name = 'configuracoes_whatsapp' then
    raise exception 'configuracoes_whatsapp permite apenas uma linha';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_config_empresa_uma_linha on configuracoes_empresa;
create trigger trg_config_empresa_uma_linha
  before insert on configuracoes_empresa
  for each row execute function public.somente_uma_linha();

drop trigger if exists trg_config_whatsapp_uma_linha on configuracoes_whatsapp;
create trigger trg_config_whatsapp_uma_linha
  before insert on configuracoes_whatsapp
  for each row execute function public.somente_uma_linha();

-- ============================================================================
-- FIM DA MIGRATION 001
-- ============================================================================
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
-- ============================================================================
-- BELLA'S CABELEIREIROS - MIGRATION 003 - FUNCOES DE AGENDAMENTO E PEDIDOS
-- ----------------------------------------------------------------------------
-- Esta e a camada de BACKEND do sistema. Todas as regras de disponibilidade
-- sao validadas DENTRO do banco, em uma unica transacao:
--   * horarios de funcionamento da empresa
--   * horarios individuais do profissional
--   * intervalos (almoco/pausa)
--   * folgas, ferias e bloqueios
--   * duracao do servico + tempo entre atendimentos
--   * agendamentos ja confirmados
--   * trava de concorrencia (advisory lock) para impedir reservas simultaneas
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. DISPONIBILIDADE: lista os horarios livres de um profissional em uma data
-- ----------------------------------------------------------------------------
create or replace function public.obter_horarios_disponiveis(
  p_funcionario_id uuid,
  p_servico_id uuid,
  p_data date,
  p_duracao_min int default null,
  p_excluir_agendamento_id uuid default null
)
returns table (horario time)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_duracao      int;
  v_gap          int := 10;
  v_slot         int := 30;
  v_ant_min_h    int := 2;
  v_ant_max_d    int := 60;
  v_dow          int;
  v_abre         boolean := false;
  v_abre_as      time;
  v_fecha_as     time;
  v_agora_local  timestamp;
  v_limite       timestamp;
  v_disponivel   boolean;
  v_resultado    time[] := '{}';
  v_blk_inicio   timestamp[] := '{}';
  v_blk_fim      timestamp[] := '{}';
  v_ag_inicio    timestamp[] := '{}';
  v_ag_fim       timestamp[] := '{}';
  janela         record;
  bl             record;
  ag             record;
  v_t            timestamp;
  v_fim_slot     timestamp;
  v_lim_janela   timestamp;
  v_inicio_j     time;
  v_fim_j        time;
  v_choque       boolean;
  i              int;
begin
  -- hora local do salao (Botucatu/SP)
  v_agora_local := timezone('America/Sao_Paulo', now())::timestamp;

  if p_funcionario_id is null or p_data is null then
    return;
  end if;

  -- datas invalidas
  if p_data < v_agora_local::date then
    return;
  end if;

  -- duracao do atendimento
  if p_duracao_min is not null and p_duracao_min > 0 then
    v_duracao := p_duracao_min;
  elsif p_servico_id is not null then
    select s.duracao_min into v_duracao from servicos s
     where s.id = p_servico_id and s.ativo = true;
  end if;
  if v_duracao is null or v_duracao <= 0 then
    return;
  end if;

  -- configuracoes gerais (tolerancia a ausencia de linha)
  select coalesce(func.intervalo_atendimento_min, e.tempo_entre_atendimentos_min),
         e.intervalo_slots_min,
         e.antecedencia_min_horas,
         e.antecedencia_max_dias
    into v_gap, v_slot, v_ant_min_h, v_ant_max_d
    from configuracoes_empresa e
    left join funcionarios func on func.id = p_funcionario_id
   limit 1;

  v_gap       := coalesce(v_gap, 10);
  v_slot      := coalesce(v_slot, 30);
  v_ant_min_h := coalesce(v_ant_min_h, 2);
  v_ant_max_d := coalesce(v_ant_max_d, 60);

  if p_data > v_agora_local::date + v_ant_max_d then
    return;
  end if;

  -- profissional precisa estar ativo
  select f.disponivel into v_disponivel from funcionarios f where f.id = p_funcionario_id;
  if v_disponivel is distinct from true then
    return;
  end if;

  v_dow := extract(dow from p_data)::int;

  -- horario de funcionamento da empresa nesse dia da semana
  select (h ->> 'abre')::boolean, (h ->> 'abre_as')::time, (h ->> 'fecha_as')::time
    into v_abre, v_abre_as, v_fecha_as
    from configuracoes_empresa e,
         jsonb_array_elements(e.horarios) h
   where (h ->> 'dia')::int = v_dow
   limit 1;

  if v_abre is distinct from true or v_abre_as is null or v_fecha_as is null then
    return; -- fechado nesse dia
  end if;

  -- antecedencia minima (aplica apenas para hoje)
  if p_data = v_agora_local::date then
    v_limite := v_agora_local + make_interval(hours => v_ant_min_h);
  else
    v_limite := p_data::timestamp;
  end if;

  -- bloqueios / folgas / ferias do dia
  for bl in
    select * from bloqueios_agenda b
     where b.funcionario_id = p_funcionario_id
       and b.data_inicio <= p_data
       and b.data_fim >= p_data
  loop
    if bl.hora_inicio is null then
      return; -- folga cobre o dia inteiro
    end if;
    v_blk_inicio := v_blk_inicio || (p_data::timestamp + bl.hora_inicio::interval);
    v_blk_fim    := v_blk_fim    || (p_data::timestamp + bl.hora_fim::interval);
  end loop;

  -- agendamentos existentes (com intervalo de descanso apos cada atendimento)
  for ag in
    select a.id, a.horario, a.duracao_min
      from agendamentos a
     where a.funcionario_id = p_funcionario_id
       and a.data = p_data
       and a.status in ('pendente','confirmado','concluido')
       and (p_excluir_agendamento_id is null or a.id <> p_excluir_agendamento_id)
  loop
    v_t := p_data::timestamp + ag.horario::interval;
    v_ag_inicio := v_ag_inicio || v_t;
    v_ag_fim    := v_ag_fim    || (v_t + make_interval(mins => ag.duracao_min));
  end loop;

  -- janelas de trabalho do profissional
  for janela in
    select h.hora_inicio, h.hora_fim, h.intervalo_inicio, h.intervalo_fim
      from horarios_funcionarios h
     where h.funcionario_id = p_funcionario_id
       and h.dia_semana = v_dow
       and h.ativo = true
     order by h.hora_inicio
  loop
    v_inicio_j := greatest(janela.hora_inicio, v_abre_as);
    v_fim_j    := least(janela.hora_fim, v_fecha_as);
    if v_fim_j <= v_inicio_j then
      continue;
    end if;

    v_t          := p_data::timestamp + v_inicio_j::interval;
    v_lim_janela := p_data::timestamp + v_fim_j::interval;

    while v_t + make_interval(mins => v_duracao) <= v_lim_janela loop
      v_fim_slot := v_t + make_interval(mins => v_duracao);

      -- antecedencia minima
      if v_t < v_limite then
        v_t := v_t + make_interval(mins => v_slot);
        continue;
      end if;

      -- intervalo / pausa do dia
      if janela.intervalo_inicio is not null
         and v_t < (p_data::timestamp + janela.intervalo_fim::interval)
         and v_fim_slot > (p_data::timestamp + janela.intervalo_inicio::interval) then
        v_t := v_t + make_interval(mins => v_slot);
        continue;
      end if;

      -- bloqueios e folgas
      v_choque := false;
      for i in 1 .. coalesce(array_length(v_blk_inicio, 1), 0) loop
        if v_t < v_blk_fim[i] and v_fim_slot > v_blk_inicio[i] then
          v_choque := true;
          exit;
        end if;
      end loop;
      if v_choque then
        v_t := v_t + make_interval(mins => v_slot);
        continue;
      end if;

      -- agendamentos existentes (respeitando o tempo entre atendimentos)
      v_choque := false;
      for i in 1 .. coalesce(array_length(v_ag_inicio, 1), 0) loop
        if v_t < (v_ag_fim[i] + make_interval(mins => v_gap))
           and (v_fim_slot + make_interval(mins => v_gap)) > v_ag_inicio[i] then
          v_choque := true;
          exit;
        end if;
      end loop;
      if v_choque then
        v_t := v_t + make_interval(mins => v_slot);
        continue;
      end if;

      v_resultado := v_resultado || v_t::time;
      v_t := v_t + make_interval(mins => v_slot);
    end loop;
  end loop;

  return query select distinct x from unnest(v_resultado) as x order by x;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. DIAS DISPONIVEIS em um mes (usado pelo calendario do agendamento)
-- ----------------------------------------------------------------------------
create or replace function public.obter_dias_disponiveis(
  p_funcionario_id uuid,
  p_servico_id uuid,
  p_ano int,
  p_mes int,
  p_duracao_min int default null
)
returns table (data_disponivel date, total_slots int)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_d date;
  v_fim date;
  v_total int;
begin
  if p_funcionario_id is null or p_ano is null or p_mes is null then
    return;
  end if;

  v_d := make_date(p_ano, p_mes, 1);
  v_fim := (v_d + interval '1 month')::date - 1;

  while v_d <= v_fim loop
    select count(*)::int into v_total
      from obter_horarios_disponiveis(p_funcionario_id, p_servico_id, v_d, p_duracao_min, null);
    if v_total > 0 then
      data_disponivel := v_d;
      total_slots := v_total;
      return next;
    end if;
    v_d := v_d + 1;
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------
-- 3. CRIAR AGENDAMENTO (validado e serializado no banco)
-- ----------------------------------------------------------------------------
create or replace function public.criar_agendamento(
  p_funcionario_id uuid,
  p_servico_id uuid,
  p_data date,
  p_horario time,
  p_nome text,
  p_telefone text,
  p_email text default null,
  p_observacao text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_servico   record;
  v_func      record;
  v_cliente_id uuid;
  v_ag_id     uuid;
  v_limpo_tel text;
begin
  if p_funcionario_id is null or p_servico_id is null or p_data is null or p_horario is null then
    return jsonb_build_object('ok', false, 'erro', 'Dados incompletos para o agendamento.');
  end if;

  if p_nome is null or length(trim(p_nome)) < 2 then
    return jsonb_build_object('ok', false, 'erro', 'Informe seu nome completo.');
  end if;

  v_limpo_tel := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  if length(v_limpo_tel) < 10 then
    return jsonb_build_object('ok', false, 'erro', 'Informe um telefone valido com DDD.');
  end if;

  -- TRAVA de concorrencia: dois pedidos simultaneos para o mesmo profissional
  -- e dia aguardam uns aos outros aqui (o segundo revalida apos o primeiro commitar)
  perform pg_advisory_xact_lock(
    hashtextextended('agendamento:' || p_funcionario_id::text || ':' || p_data::text, 0)
  );

  select s.id, s.nome, s.duracao_min, s.preco, s.preco_tipo, s.ativo
    into v_servico
    from servicos s
   where s.id = p_servico_id;

  if v_servico.id is null or v_servico.ativo is not true then
    return jsonb_build_object('ok', false, 'erro', 'Servico indisponivel no momento.');
  end if;

  select f.id, f.nome, f.disponivel
    into v_func
    from funcionarios f
   where f.id = p_funcionario_id;

  if v_func.id is null or v_func.disponivel is not true then
    return jsonb_build_object('ok', false, 'erro', 'Profissional indisponivel no momento.');
  end if;

  if not exists (
    select 1 from funcionarios_servicos fs
     where fs.funcionario_id = p_funcionario_id
       and fs.servico_id = p_servico_id
  ) then
    return jsonb_build_object('ok', false, 'erro', 'Este profissional nao executa o servico escolhido.');
  end if;

  -- REVALIDA a disponibilidade real do horario dentro da transacao travada
  if not exists (
    select 1
      from obter_horarios_disponiveis(p_funcionario_id, p_servico_id, p_data, null, null) h
     where h.horario = p_horario
  ) then
    return jsonb_build_object(
      'ok', false,
      'erro', 'Este horario nao esta mais disponivel. Atualize a pagina e escolha outra opcao.'
    );
  end if;

  -- cliente (reutiliza pelo telefone)
  select c.id into v_cliente_id
    from clientes c
   where regexp_replace(c.telefone, '\D', '', 'g') = v_limpo_tel
   order by c.criado_em
   limit 1;

  if v_cliente_id is null then
    insert into clientes (nome, telefone, email)
    values (trim(p_nome), trim(p_telefone), nullif(trim(coalesce(p_email, '')), ''))
    returning id into v_cliente_id;
  else
    update clientes
       set nome = trim(p_nome),
           email = coalesce(nullif(trim(coalesce(p_email, '')), ''), email)
     where id = v_cliente_id;
  end if;

  insert into agendamentos (
    cliente_id, nome_cliente, telefone, email,
    servico_id, servico_nome, servico_duracao_min,
    funcionario_id, funcionario_nome,
    data, horario, duracao_min, valor, preco_tipo,
    status, observacao, origem
  ) values (
    v_cliente_id, trim(p_nome), trim(p_telefone),
    nullif(trim(coalesce(p_email, '')), ''),
    v_servico.id, v_servico.nome, v_servico.duracao_min,
    v_func.id, v_func.nome,
    p_data, p_horario, v_servico.duracao_min, v_servico.preco, v_servico.preco_tipo,
    'pendente', nullif(trim(coalesce(p_observacao, '')), ''), 'site'
  )
  returning id into v_ag_id;

  return jsonb_build_object(
    'ok', true,
    'id', v_ag_id,
    'servico', v_servico.nome,
    'profissional', v_func.nome,
    'data', to_char(p_data, 'YYYY-MM-DD'),
    'horario', to_char(p_horario, 'HH24:MI'),
    'duracao_min', v_servico.duracao_min,
    'valor', v_servico.preco,
    'preco_tipo', v_servico.preco_tipo,
    'status', 'pendente'
  );

exception
  when unique_violation then
    return jsonb_build_object(
      'ok', false,
      'erro', 'Esse horario acabou de ser reservado por outra pessoa. Escolha outro horario.'
    );
  when others then
    return jsonb_build_object(
      'ok', false,
      'erro', 'Nao foi possivel concluir o agendamento. Tente novamente em instantes.'
    );
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. REAGENDAR (mantem a mesma validacao de disponibilidade)
-- ----------------------------------------------------------------------------
create or replace function public.reagendar_agendamento(
  p_agendamento_id uuid,
  p_data date,
  p_horario time
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  ag record;
begin
  if p_agendamento_id is null or p_data is null or p_horario is null then
    return jsonb_build_object('ok', false, 'erro', 'Dados incompletos para o reagendamento.');
  end if;

  select * into ag from agendamentos a where a.id = p_agendamento_id;
  if ag.id is null then
    return jsonb_build_object('ok', false, 'erro', 'Agendamento nao encontrado.');
  end if;

  -- apenas administrador ou o proprio profissional
  if not (public.eh_admin() or ag.funcionario_id = public.meu_funcionario_id()) then
    return jsonb_build_object('ok', false, 'erro', 'Sem permissao para reagendar.');
  end if;

  if ag.status in ('cancelado', 'concluido') then
    return jsonb_build_object('ok', false, 'erro', 'Este agendamento nao pode ser reagendado.');
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('agendamento:' || coalesce(ag.funcionario_id::text, 'sem') || ':' || p_data::text, 0)
  );

  if ag.funcionario_id is null then
    return jsonb_build_object('ok', false, 'erro', 'Profissional do agendamento nao identificado.');
  end if;

  if not exists (
    select 1
      from obter_horarios_disponiveis(
             ag.funcionario_id, ag.servico_id, p_data, ag.duracao_min, ag.id
           ) h
     where h.horario = p_horario
  ) then
    return jsonb_build_object('ok', false, 'erro', 'O novo horario escolhido nao esta disponivel.');
  end if;

  update agendamentos
     set data = p_data,
         horario = p_horario,
         status = case when status = 'pendente' then 'pendente' else 'confirmado' end,
         atualizado_em = now()
   where id = p_agendamento_id;

  return jsonb_build_object(
    'ok', true,
    'id', p_agendamento_id,
    'data', to_char(p_data, 'YYYY-MM-DD'),
    'horario', to_char(p_horario, 'HH24:MI')
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. CRIAR PEDIDO (precos lidos do banco, nunca do navegador)
-- ----------------------------------------------------------------------------
create or replace function public.criar_pedido(
  p_cliente_nome text,
  p_cliente_telefone text,
  p_cliente_email text default null,
  p_forma_pagamento text default 'pix',
  p_troco_para numeric default null,
  p_modalidade_entrega text default 'retirada',
  p_observacao text default null,
  p_itens jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_subtotal numeric(10,2) := 0;
  v_total numeric(10,2) := 0;
  v_pedido_id uuid;
  v_numero text;
  item jsonb;
  p record;
  v_qtd int;
  v_preco numeric(10,2);
  v_erro text;
  v_itens_gravados int := 0;
begin
  if p_cliente_nome is null or length(trim(p_cliente_nome)) < 2 then
    return jsonb_build_object('ok', false, 'erro', 'Informe seu nome.');
  end if;
  if length(regexp_replace(coalesce(p_cliente_telefone,''), '\D', '', 'g')) < 10 then
    return jsonb_build_object('ok', false, 'erro', 'Informe um telefone valido com DDD.');
  end if;
  if p_forma_pagamento not in ('pix','dinheiro','debito','credito') then
    return jsonb_build_object('ok', false, 'erro', 'Forma de pagamento invalida.');
  end if;
  if p_modalidade_entrega not in ('retirada','entrega') then
    return jsonb_build_object('ok', false, 'erro', 'Modalidade de entrega invalida.');
  end if;
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then
    return jsonb_build_object('ok', false, 'erro', 'O carrinho esta vazio.');
  end if;

  -- valida cada item e calcula os valores com base no banco
  for item in select * from jsonb_array_elements(p_itens) loop
    v_qtd := nullif(item ->> 'quantidade', '')::int;
    if v_qtd is null or v_qtd < 1 or v_qtd > 999 then
      return jsonb_build_object('ok', false, 'erro', 'Quantidade invalida para um dos produtos.');
    end if;

    select pr.id, pr.nome,
           case when pr.preco_promocional is not null then pr.preco_promocional else pr.preco end,
           pr.ativo, pr.disponibilidade
      into p
      from produtos pr
     where pr.id = (item ->> 'produto_id')::uuid;

    if p.id is null or p.ativo is not true then
      return jsonb_build_object('ok', false, 'erro', 'Um dos produtos nao esta mais disponivel.');
    end if;
    if p.disponibilidade = 'esgotado' then
      return jsonb_build_object('ok', false, 'erro', 'O produto "' || p.nome || '" esta esgotado.');
    end if;

    v_preco := p.preco;
    v_subtotal := v_subtotal + (v_preco * v_qtd);
  end loop;

  v_total := v_subtotal;

  v_numero := 'BLL-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into pedidos (
    numero_pedido, cliente_nome, cliente_telefone, cliente_email,
    forma_pagamento, troco_para, modalidade_entrega, observacao,
    subtotal, total, status
  ) values (
    v_numero, trim(p_cliente_nome), trim(p_cliente_telefone),
    nullif(trim(coalesce(p_cliente_email, '')), ''),
    p_forma_pagamento,
    case when p_forma_pagamento = 'dinheiro' and p_troco_para is not null and p_troco_para > 0
         then p_troco_para else null end,
    p_modalidade_entrega,
    nullif(trim(coalesce(p_observacao, '')), ''),
    v_subtotal, v_total, 'recebido'
  )
  returning id into v_pedido_id;

  for item in select * from jsonb_array_elements(p_itens) loop
    v_qtd := (item ->> 'quantidade')::int;
    select pr.id, pr.nome,
           case when pr.preco_promocional is not null then pr.preco_promocional else pr.preco end
      into p
      from produtos pr
     where pr.id = (item ->> 'produto_id')::uuid;

    v_preco := p.preco;
    insert into itens_pedidos (pedido_id, produto_id, nome_produto, quantidade, preco_unitario, subtotal)
    values (v_pedido_id, p.id, p.nome, v_qtd, v_preco, v_preco * v_qtd);
    v_itens_gravados := v_itens_gravados + 1;
  end loop;

  return jsonb_build_object(
    'ok', true,
    'id', v_pedido_id,
    'numero_pedido', v_numero,
    'subtotal', v_subtotal,
    'total', v_total,
    'itens', v_itens_gravados
  );

exception
  when others then
    return jsonb_build_object('ok', false, 'erro', 'Nao foi possivel registrar o pedido. Tente novamente.');
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. PERMISSOES DE EXECUCAO DAS FUNCOES
-- ----------------------------------------------------------------------------
-- Leitura de disponibilidade e criacao de agendamento: liberadas (validadas).
-- Reagendar: somente administrador/profissional (verificado dentro da funcao).
-- Pedido/backup/promocao: somente service_role (usado pelas funcoes /api).
revoke all on function public.reagendar_agendamento(uuid, date, time) from public, anon;
grant execute on function public.reagendar_agendamento(uuid, date, time) to authenticated, service_role;

revoke all on function public.criar_pedido(text, text, text, text, numeric, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.criar_pedido(text, text, text, text, numeric, text, text, jsonb) to service_role;

revoke all on function public.promover_para_admin(text) from public, anon, authenticated;
grant execute on function public.promover_para_admin(text) to service_role;

-- ============================================================================
-- FIM DA MIGRATION 003
-- ============================================================================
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
-- ============================================================================
-- BELLA'S CABELEIREIROS - MIGRATION 005 - BACKUP E RESTAURACAO JSON
-- ----------------------------------------------------------------------------
-- Exporta todo o conteudo cadastrado do site em JSON e restaura de forma
-- TRANSACIONAL (ou tudo e aplicado, ou nada e aplicado).
--
-- ATENCAO: as imagens do Supabase Storage NAO entram neste JSON.
-- O backup preserva apenas as URLs de referencia. Uma copia integral das
-- midias exige backup separado do bucket (Storage > Backup / rclone).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- EXPORTACAO
-- ----------------------------------------------------------------------------
create or replace function public.exportar_backup()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v jsonb := '{}'::jsonb;
begin
  v := v || jsonb_build_object(
    'configuracoes_empresa', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from configuracoes_empresa t),
    'configuracoes_site',    (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from configuracoes_site t),
    'configuracoes_whatsapp',(select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from configuracoes_whatsapp t),
    'banners',               (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from banners t),
    'categorias_servicos',   (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from categorias_servicos t),
    'servicos',              (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from servicos t),
    'funcionarios',          (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from funcionarios t),
    'funcionarios_servicos', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from funcionarios_servicos t),
    'horarios_funcionarios', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from horarios_funcionarios t),
    'bloqueios_agenda',      (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from bloqueios_agenda t),
    'clientes',              (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from clientes t),
    'agendamentos',          (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from agendamentos t),
    'galerias',              (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from galerias t),
    'imagens_galeria',       (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from imagens_galeria t),
    'avaliacoes',            (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from avaliacoes t),
    'categorias_produtos',   (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from categorias_produtos t),
    'produtos',              (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from produtos t),
    'pedidos',               (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from pedidos t),
    'itens_pedidos',         (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from itens_pedidos t)
  );
  return v;
end;
$$;

-- ----------------------------------------------------------------------------
-- RESTAURACAO TRANSACIONAL
-- ----------------------------------------------------------------------------
-- Recebe a chave "dados" do arquivo de backup. Apaga o conteudo atual e
-- regrava a partir do arquivo. Qualquer erro desfaz TUDO (rollback).
-- ----------------------------------------------------------------------------
create or replace function public.restaurar_backup(p_dados jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tabelas text[] := array[
    'banners','itens_pedidos','pedidos','imagens_galeria','galerias',
    'agendamentos','clientes','bloqueios_agenda','horarios_funcionarios',
    'funcionarios_servicos','servicos','categorias_servicos','funcionarios',
    'produtos','categorias_produtos','avaliacoes',
    'configuracoes_whatsapp','configuracoes_site','configuracoes_empresa'
  ];
  v_insert text[] := array[
    'configuracoes_empresa','configuracoes_site','configuracoes_whatsapp',
    'categorias_servicos','servicos','funcionarios','funcionarios_servicos',
    'horarios_funcionarios','bloqueios_agenda','clientes','agendamentos',
    'galerias','imagens_galeria','avaliacoes','categorias_produtos','produtos',
    'pedidos','itens_pedidos','banners'
  ];
  v_t text;
  v_restauradas int := 0;
  v_total int := 0;
  v_contagem jsonb := '{}'::jsonb;
  v_obrigatorias text[] := array[
    'configuracoes_empresa','configuracoes_site','configuracoes_whatsapp',
    'banners','categorias_servicos','servicos','funcionarios',
    'funcionarios_servicos','horarios_funcionarios','bloqueios_agenda',
    'clientes','agendamentos','galerias','imagens_galeria','avaliacoes',
    'categorias_produtos','produtos','pedidos','itens_pedidos'
  ];
begin
  if p_dados is null or jsonb_typeof(p_dados) <> 'object' then
    raise exception 'Arquivo de backup invalido: estrutura nao e um objeto JSON.';
  end if;

  -- valida TODAS as tabelas antes de apagar qualquer coisa.
  -- Se algo faltar, a funcao aborta e nada e alterado.
  foreach v_t in array v_obrigatorias loop
    if not (p_dados ? v_t) or jsonb_typeof(p_dados -> v_t) <> 'array' then
      raise exception 'Backup incompleto ou invalido: tabela "%" ausente ou em formato errado.', v_t;
    end if;
  end loop;

  -- apaga na ordem inversa das dependencias
  -- ("where true" e exigido pelo pg-safeupdate do Supabase: DELETE sem WHERE
  --  e recusado com erro 21000 mesmo dentro de funcoes SQL)
  foreach v_t in array v_tabelas loop
    execute format('delete from public.%I where true', v_t);
  end loop;

  -- regrava na ordem correta das dependencias
  foreach v_t in array v_insert loop
    if p_dados ? v_t then
      execute format(
        'insert into public.%I select * from jsonb_populate_recordset(null::public.%I, $1)',
        v_t, v_t
      ) using (p_dados -> v_t);

      get diagnostics v_restauradas = row_count;
      v_total := v_total + v_restauradas;
      v_contagem := v_contagem || jsonb_build_object(v_t, v_restauradas);
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'registros', v_total, 'por_tabela', v_contagem);
end;
$$;

-- ----------------------------------------------------------------------------
-- PERMISSOES: somente o backend (service_role) executa
-- ----------------------------------------------------------------------------
revoke all on function public.exportar_backup() from public, anon, authenticated;
grant execute on function public.exportar_backup() to service_role;

revoke all on function public.restaurar_backup(jsonb) from public, anon, authenticated;
grant execute on function public.restaurar_backup(jsonb) to service_role;

-- ============================================================================
-- FIM DA MIGRATION 005
-- ============================================================================
-- ============================================================================
-- BELLA'S CABELEIREIROS - MIGRATION 006 - DADOS INICIAIS
-- ----------------------------------------------------------------------------
-- Contem APENAS informacoes reais da empresa e as categorias sugeridas no
-- briefing. NAO sao cadastrados servicos, funcionarios, avaliacoes, produtos
-- ou fotos de demonstracao: esses dados devem ser preenchidos pelo
-- administrador no painel, com informacoes verdadeiras do estabelecimento.
-- Seguro para executar mais de uma vez (idempotente).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. INFORMACOES COMERCIAIS
-- ----------------------------------------------------------------------------
insert into configuracoes_empresa (
  nome, slogan,
  endereco, numero, bairro, cidade, uf, cep,
  telefone, whatsapp, email,
  instagram_url, facebook_url, google_maps_url, google_avaliacoes_url,
  horarios,
  sobre_titulo, sobre_texto, sobre_imagem_1, sobre_imagem_2, sobre_diferenciais,
  logo_url, logo_alternativo_url,
  meta_title, meta_description,
  tempo_entre_atendimentos_min, antecedencia_min_horas, antecedencia_max_dias, intervalo_slots_min
)
select
  'Bella''s Cabeleireiros',
  'Tradição, cuidado e beleza em Botucatu/SP',
  'Rua Dr. Júlio Prestes', '251', 'Alto', 'Botucatu', 'SP', '18600-220',
  '(14) 3815-8201', '551438158201', null,
  'https://www.instagram.com/bellas_cabeleireiros/',
  'https://www.facebook.com/bellascabeleireirabtu/?locale=pt_BR',
  'https://maps.app.goo.gl/dSeZUj9n51XQaF5Y6',
  'https://www.google.com/search?q=Bella%27s+Cabeleireiros+Botucatu',
  '[
    {"dia":0,"abre":false},
    {"dia":1,"abre":false},
    {"dia":2,"abre":true,"abre_as":"08:00","fecha_as":"18:00"},
    {"dia":3,"abre":true,"abre_as":"08:00","fecha_as":"18:00"},
    {"dia":4,"abre":true,"abre_as":"08:00","fecha_as":"18:00"},
    {"dia":5,"abre":true,"abre_as":"08:00","fecha_as":"18:00"},
    {"dia":6,"abre":true,"abre_as":"08:00","fecha_as":"18:00"}
  ]'::jsonb,
  'Mais que um Salão de Beleza',
  'Há mais de 50 anos, a Bella''s Cabeleireiros faz parte da história de Botucatu, oferecendo cuidado, dedicação e atenção especial à beleza de cada cliente.

Nossa trajetória é construída com experiência, carinho e compromisso em proporcionar um ambiente acolhedor, onde cada pessoa possa se sentir especial.',
  '/assets/img/sobre-1.jpg',
  '/assets/img/sobre-2.jpg',
  '["Tradição e experiência","Profissionais qualificados","Atendimento personalizado","Ambiente acolhedor","Dedicação à beleza e autoestima"]'::jsonb,
  '/assets/logo-bella-claro.png',
  '/assets/logo-bella-escuro.png',
  'Bella''s Cabeleireiros | Salão de Beleza e Cabeleireiro em Botucatu/SP',
  'Salão de beleza em Botucatu/SP: cortes de cabelo, coloração capilar, mechas, tratamentos, manicure e maquiagem. Mais de 50 anos de tradição. Agende seu horário online!',
  10, 2, 60, 30
where not exists (select 1 from configuracoes_empresa);

-- ----------------------------------------------------------------------------
-- 2. CONFIGURACOES DE APRESENTACAO DO SITE
-- ----------------------------------------------------------------------------
insert into configuracoes_site (chave, valor) values
  ('barra_promocional', '{
     "ativo": true,
     "mensagem": "Agende seu horário online com facilidade — Bella''s Cabeleireiros, Botucatu/SP",
     "link": "/agendar"
   }'::jsonb),
  ('hero_diferenciais', '[
     "Profissionais experientes",
     "Atendimento personalizado",
     "Ambiente acolhedor",
     "Cuidado com cada detalhe"
   ]'::jsonb),
  ('secoes_ativas', '{
     "servicos": true,
     "profissionais": true,
     "sobre": true,
     "galeria": true,
     "trabalhos": true,
     "avaliacoes": true,
     "produtos": false,
     "contato": true
   }'::jsonb),
  ('categorias_trabalhos', '["Cortes","Coloração","Mechas","Penteados","Tratamentos","Outros"]'::jsonb),
  ('whatsapp_flutuante', '{"ativo": true}'::jsonb),
  ('rodape_descricao', '"Mais de 50 anos cuidando da beleza e da autoestima de Botucatu/SP."'::jsonb)
on conflict (chave) do nothing;

-- ----------------------------------------------------------------------------
-- 3. CONFIGURACOES DO WHATSAPP
-- ----------------------------------------------------------------------------
insert into configuracoes_whatsapp (ativo, numero, mensagem_agendamento, mensagem_pedido)
select
  true,
  '551438158201',
  'Olá, Bella''s Cabeleireiros! Acabei de fazer um agendamento pelo site. 📋' || E'\n\n' ||
  '*Cliente:* {nome}' || E'\n' ||
  '*Serviço:* {servico}' || E'\n' ||
  '*Profissional:* {profissional}' || E'\n' ||
  '*Data:* {data}' || E'\n' ||
  '*Horário:* {horario}' || E'\n\n' ||
  'Pode confirmar, por favor?',
  'Olá, Bella''s Cabeleireiros! Fiz um pedido pelo site. 🛍️' || E'\n\n' ||
  '*Pedido:* {numero}' || E'\n' ||
  '*Cliente:* {nome}' || E'\n' ||
  '*Itens:* {itens}' || E'\n' ||
  '*Total:* {total}' || E'\n' ||
  '*Pagamento:* {pagamento}' || E'\n' ||
  '*Entrega:* {entrega}' || E'\n\n' ||
  'O comprovante está anexado a esta conversa.'
where not exists (select 1 from configuracoes_whatsapp);

-- ----------------------------------------------------------------------------
-- 4. BANNERS (textos oficiais do briefing)
-- ----------------------------------------------------------------------------
insert into banners (
  id, tipo, titulo, subtitulo, texto,
  texto_botao, link_botao, texto_botao_sec, link_botao_sec,
  imagem_url, imagem_alt, ativo, ordem
) values
  (
    'b1a00000-0000-4000-8000-000000000001',
    'hero',
    'Realce Sua Beleza',
    'Seu momento de beleza começa aqui!',
    'Na Bella''s Cabeleireiros, tradição, experiência e dedicação se encontram para proporcionar momentos especiais de cuidado, autoestima e beleza.',
    'AGENDAR HORÁRIO', '/agendar',
    'CONHEÇA NOSSOS SERVIÇOS', '/#servicos',
    '/assets/img/hero-salon.jpg',
    'Cliente com cabelos bem cuidados em salão de beleza sofisticado',
    true, 1
  ),
  (
    'b1a00000-0000-4000-8000-000000000002',
    'promocional',
    'Seu Momento de Beleza Merece Atenção Especial!',
    null,
    'Reserve um momento para você e descubra a experiência Bella''s.',
    'AGENDE SEU HORÁRIO', '/agendar',
    null, null,
    '/assets/img/promo-banner.jpg',
    'Ambiente elegante do salão Bella''s Cabeleireiros',
    true, 1
  )
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 5. CATEGORIAS DE SERVICOS (sugestoes do briefing, editaveis)
-- ----------------------------------------------------------------------------
insert into categorias_servicos (id, nome, slug, ordem) values
  ('c5a00000-0000-4000-8000-000000000001', 'Cabelos e Cortes',          'cabelos-e-cortes',            1),
  ('c5a00000-0000-4000-8000-000000000002', 'Escova e Finalização',      'escova-e-finalizacao',        2),
  ('c5a00000-0000-4000-8000-000000000003', 'Coloração e Tintura',       'coloracao-e-tintura',         3),
  ('c5a00000-0000-4000-8000-000000000004', 'Mechas e Luzes',            'mechas-e-luzes',              4),
  ('c5a00000-0000-4000-8000-000000000005', 'Hidratação e Tratamentos',  'hidratacao-e-tratamentos',    5),
  ('c5a00000-0000-4000-8000-000000000006', 'Progressiva e Alisamentos', 'progressiva-e-alisamentos',   6),
  ('c5a00000-0000-4000-8000-000000000007', 'Penteados',                 'penteados',                   7),
  ('c5a00000-0000-4000-8000-000000000008', 'Manicure e Pedicure',       'manicure-e-pedicure',         8),
  ('c5a00000-0000-4000-8000-000000000009', 'Maquiagem',                 'maquiagem',                   9),
  ('c5a00000-0000-4000-8000-000000000010', 'Outros Serviços',           'outros-servicos',            10)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 6. CATEGORIAS DE PRODUTOS (sugestoes do briefing - secao opcional)
-- ----------------------------------------------------------------------------
insert into categorias_produtos (id, nome, slug, ordem) values
  ('d5a00000-0000-4000-8000-000000000001', 'Shampoos',             'shampoos',             1),
  ('d5a00000-0000-4000-8000-000000000002', 'Condicionadores',      'condicionadores',      2),
  ('d5a00000-0000-4000-8000-000000000003', 'Máscaras Capilares',   'mascaras-capilares',   3),
  ('d5a00000-0000-4000-8000-000000000004', 'Finalizadores',        'finalizadores',        4),
  ('d5a00000-0000-4000-8000-000000000005', 'Óleos e Reparadores',  'oleos-e-reparadores',  5),
  ('d5a00000-0000-4000-8000-000000000006', 'Produtos Profissionais','produtos-profissionais', 6),
  ('d5a00000-0000-4000-8000-000000000007', 'Outros',               'outros-produtos',      7)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 7. GALERIAS PADRAO (estrutura vazia, fotos reais sao cadastradas no painel)
-- ----------------------------------------------------------------------------
insert into galerias (id, titulo, slug, tipo, ordem, ativo, descricao) values
  ('e5a00000-0000-4000-8000-000000000001', 'Conheça Nosso Espaço',
   'nosso-espaco', 'espaco', 1, true,
   'Fachada, recepção e todos os ambientes do salão.'),
  ('e5a00000-0000-4000-8000-000000000002', 'Beleza em Cada Detalhe',
   'nossos-trabalhos', 'trabalhos', 2, true,
   'Resultados e transformações realizadas pelas nossas profissionais.')
on conflict (id) do nothing;

-- ============================================================================
-- FIM DA MIGRATION 006
-- ============================================================================
