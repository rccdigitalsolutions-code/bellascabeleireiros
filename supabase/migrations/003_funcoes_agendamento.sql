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
