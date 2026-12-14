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
