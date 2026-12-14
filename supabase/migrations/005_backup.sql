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
  foreach v_t in array v_tabelas loop
    execute format('delete from public.%I', v_t);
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
