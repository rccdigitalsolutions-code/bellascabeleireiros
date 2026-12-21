-- ============================================================================
-- BELLA'S CABELEIREIROS - MIGRATION 007 - RESTAURACAO COMPATIVEL COM SAFEUPDATE
-- ----------------------------------------------------------------------------
-- O Supabase ativa o pg-safeupdate na Data API: qualquer DELETE sem clausula
-- WHERE e recusado (erro 21000 "DELETE requires a WHERE clause"), inclusive
-- dentro de funcoes SQL. A versao anterior de restaurar_backup apagava as
-- tabelas com "delete from public.X" puro e falhava no meio da restauracao
-- (a transacao desfazia tudo, entao nenhum dado foi perdido - mas o backup
-- nao restaurava).
--
-- Correcao: "delete from public.X where true" (a propria dica do Postgres:
-- 'To delete all rows, use "WHERE true" or similar').
-- Validacao das tabelas continua ANTES de qualquer delecao, e tudo continua
-- transacional: ou restaura inteiro, ou nao restaura nada.
-- ============================================================================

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

  -- apaga na ordem inversa das dependencias.
  -- "where true" e obrigatorio: o pg-safeupdate do Supabase recusa DELETE
  -- sem WHERE (erro 21000), mesmo dentro de funcoes SQL.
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
revoke all on function public.restaurar_backup(jsonb) from public, anon, authenticated;
grant execute on function public.restaurar_backup(jsonb) to service_role;

-- ============================================================================
-- FIM DA MIGRATION 007
-- ============================================================================
