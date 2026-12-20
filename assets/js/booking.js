/* ============================================================================ */
/*  BELLA'S CABELEIREIROS - SISTEMA DE AGENDAMENTO (10 ETAPAS)                  */
/*  ----------------------------------------------------------------------------
/*  Etapas: 1 Categoria · 2 Serviço · 3 Profissional · 4 Data · 5 Horário ·
/*          6 Dados · 7 Observações · 8 Revisão · 9 Confirmação · 10 Concluído
/*
/*  A disponibilidade é validada SEMPRE no banco (obter_dias_disponiveis /
/*  obter_horarios_disponiveis / criar_agendamento). Este arquivo apenas
/*  conduz o visitante pelas etapas e mostra o que o backend responde.
/* ========================================================================== */

(function () {
  'use strict';

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
  const U = window.bellaUtil;

  /* ---------------------------------------------------------- TOAST */
  window.bellaToast = function (mensagem, tipo) {
    const estante = $('#toasts');
    if (!estante) return;
    const div = document.createElement('div');
    div.className = `toast ${tipo || ''}`;
    div.innerHTML = `<svg aria-hidden="true"><use href="#i-${tipo === 'erro' ? 'x' : 'check-circ'}"></use></svg><span></span>`;
    div.querySelector('span').textContent = mensagem;
    estante.appendChild(div);
    setTimeout(() => {
      div.classList.add('saindo');
      setTimeout(() => div.remove(), 320);
    }, 4200);
  };

  /* ------------------------------------------------------- ESTADO */
  const S = {
    passo: 1,
    categorias: [],
    categoria: null,
    servicos: [],
    servico: null,
    funcionarios: [],
    funcionario: null,
    mes: null,
    data: null,
    horario: null,
    dias: [],
    horarios: [],
    cliente: { nome: '', telefone: '', email: '', observacao: '' },
    resultado: null
  };

  /* =====================================================================
     ETAPAS
     ==================================================================== */
  function mostrarPasso(n) {
    const direcao = n >= S.passo ? 'frente' : 'tras';
    S.passo = n;
    document.querySelector('.agendamento-grade')?.setAttribute('data-direcao', direcao);
    $$('.passo').forEach(p => p.classList.toggle('ativo', p.id === `passo-${n}`));
    $$('.etapa').forEach(li => {
      const num = Number(li.dataset.passo);
      li.classList.toggle('ativa', num === n);
      li.classList.toggle('concluida', num < n);
    });
    // linha de progresso do stepper: do inicio (6%) ate o centro do passo atual
    document.getElementById('etapas')
      ?.style.setProperty('--progresso', (6 + ((n - 0.5) / 10) * 88).toFixed(1));
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const painel = $(`#passo-${n} h2`);
    if (painel) painel.setAttribute('tabindex', '-1'), painel.focus({ preventScroll: true });
  }

  $$('[data-voltar]').forEach(btn => {
    btn.addEventListener('click', () => mostrarPasso(Number(btn.dataset.voltar)));
  });

  /* =====================================================================
     ETAPA 1 - CATEGORIAS
     ==================================================================== */
  async function carregarCategorias() {
    const alvo = $('#lista-categorias');
    try {
      S.categorias = await U.select('categorias_servicos', '*', {
        igual: { ativo: true }, ordenar: 'ordem:asc'
      });
    } catch (e) {
      console.error('[Bella] categorias:', e);
      S.categorias = [];
    }

    if (!S.categorias.length) {
      alvo.innerHTML = `<div class="vazio" style="grid-column:1/-1">
        <strong>Nenhuma categoria disponível no momento</strong>
        Fale conosco pelo WhatsApp para reservar um horário.</div>`;
      return;
    }

    alvo.innerHTML = S.categorias.map(c => `
      <button class="opcao" type="button" data-id="${c.id}">
        <span class="opcao-cargo">Categoria</span>
        <h3>${U.escapar(c.nome)}</h3>
        <span class="opcao-detalhe">${U.escapar(c.descricao || '')}</span>
      </button>`).join('');

    $$('.opcao', alvo).forEach(btn => {
      btn.addEventListener('click', () => escolherCategoria(btn.dataset.id));
    });

    // pre-selecao vinda da pagina inicial (?servico=ID)
    const servicoUrl = new URLSearchParams(location.search).get('servico');
    if (servicoUrl) preSelecionarServico(servicoUrl);
  }

  async function preSelecionarServico(id) {
    try {
      const lista = await U.select('servicos', '*', { igual: { id, ativo: true } });
      if (!lista.length) return;
      const s = lista[0];
      S.categoria = S.categorias.find(c => c.id === s.categoria_id) || null;
      S.servicos = await U.select('servicos', '*', {
        igual: { categoria_id: s.categoria_id, ativo: true }, ordenar: 'ordem:asc'
      });
      S.servico = s;
      marcar('#lista-categorias', s.categoria_id);
      renderizarServicos();
      mostrarPasso(3);
      carregarProfissionais();
    } catch (e) {
      console.error('[Bella] pre-seleção:', e);
    }
  }

  async function escolherCategoria(id) {
    S.categoria = S.categorias.find(c => c.id === id);
    S.servico = null;
    S.funcionario = null;
    S.data = null;
    S.horario = null;
    marcar('#lista-categorias', id);
    atualizarResumo();

    const alvo = $('#lista-servicos');
    alvo.innerHTML = '<div class="carregando">Carregando serviços...</div>';
    mostrarPasso(2);

    try {
      S.servicos = await U.select('servicos', '*', {
        igual: { categoria_id: id, ativo: true }, ordenar: 'ordem:asc'
      });
    } catch (e) {
      console.error('[Bella] serviços:', e);
      S.servicos = [];
    }
    renderizarServicos();
  }

  function renderizarServicos() {
    const alvo = $('#lista-servicos');
    if (!S.servicos.length) {
      alvo.innerHTML = `<div class="vazio" style="grid-column:1/-1">
        <strong>Nenhum serviço nesta categoria</strong>Escolha outra categoria.</div>`;
      return;
    }
    alvo.innerHTML = S.servicos.map(s => {
      const preco = U.linhaPreco(s.preco, s.preco_tipo);
      const dur = s.duracao_min ? `${s.duracao_min} min · ` : '';
      return `
        <button class="opcao${S.servico && S.servico.id === s.id ? ' selecionada' : ''}" type="button" data-id="${s.id}">
          <span class="opcao-cargo">${U.escapar(S.categoria ? S.categoria.nome : 'Serviço')}</span>
          <h3>${U.escapar(s.nome)}</h3>
          <span class="opcao-detalhe">${U.escapar(s.descricao || '')}</span>
          <span class="opcao-preco">${U.escapar(preco.principal)}</span>
          <span class="opcao-detalhe">${U.escapar(dur + preco.rotulo)}</span>
        </button>`;
    }).join('');

    $$('.opcao', alvo).forEach(btn => {
      btn.addEventListener('click', () => escolherServico(btn.dataset.id));
    });
  }

  function escolherServico(id) {
    S.servico = S.servicos.find(s => s.id === id);
    S.funcionario = null;
    S.data = null;
    S.horario = null;
    marcar('#lista-servicos', id);
    atualizarResumo();
    mostrarPasso(3);
    carregarProfissionais();
  }

  function marcar(seletor, id) {
    $$(seletor + ' .opcao').forEach(o => o.classList.toggle('selecionada', o.dataset.id === id));
  }

  /* =====================================================================
     ETAPA 3 - PROFISSIONAIS
     ==================================================================== */
  async function carregarProfissionais() {
    const alvo = $('#lista-profissionais');
    alvo.innerHTML = '<div class="carregando">Carregando profissionais...</div>';
    if (!S.servico) return;

    try {
      const [funcionarios, vinculos] = await Promise.all([
        U.select('funcionarios', '*', { igual: { disponivel: true }, ordenar: 'ordem:asc' }),
        U.select('funcionarios_servicos', 'funcionario_id, servico_id')
      ]);
      const ids = new Set(vinculos.filter(v => v.servico_id === S.servico.id).map(v => v.funcionario_id));
      S.funcionarios = funcionarios.filter(f => ids.has(f.id));
    } catch (e) {
      console.error('[Bella] profissionais:', e);
      S.funcionarios = [];
    }

    if (!S.funcionarios.length) {
      alvo.innerHTML = `<div class="vazio" style="grid-column:1/-1">
        <strong>Nenhuma profissional disponível para este serviço</strong>
        Escolha outro serviço ou fale com o salão pelo WhatsApp.</div>`;
      return;
    }

    alvo.innerHTML = S.funcionarios.map(f => `
      <button class="opcao" type="button" data-id="${f.id}">
        <span class="opcao-foto">
          ${f.foto_url
            ? `<img src="${U.escapar(f.foto_url)}" alt="Foto de ${U.escapar(f.nome)}" loading="lazy">`
            : '<svg style="width:46px;height:46px;color:#C75B7A" aria-hidden="true"><use href="#i-usuarios"></use></svg>'}
        </span>
        <span class="opcao-cargo">${U.escapar(f.cargo || 'Profissional')}</span>
        <h3>${U.escapar(f.nome)}</h3>
        <span class="opcao-detalhe">${U.escapar(f.bio || '')}</span>
      </button>`).join('');

    $$('.opcao', alvo).forEach(btn => {
      btn.addEventListener('click', () => escolherFuncionario(btn.dataset.id));
    });

    const profUrl = new URLSearchParams(location.search).get('profissional');
    if (profUrl && S.funcionarios.some(f => f.id === profUrl)) escolherFuncionario(profUrl);
  }

  function escolherFuncionario(id) {
    S.funcionario = S.funcionarios.find(f => f.id === id);
    S.data = null;
    S.horario = null;
    marcar('#lista-profissionais', id);
    atualizarResumo();
    mostrarPasso(4);
    iniciarCalendario();
  }

  /* =====================================================================
     ETAPA 4 - DATA (calendario)
     ==================================================================== */
  function iniciarCalendario() {
    const hoje = new Date();
    S.mes = { ano: hoje.getFullYear(), mes: hoje.getMonth() + 1 };
    renderizarCalendario();
    carregarDias();
    $('#ir-para-horario').disabled = true;
  }

  function renderizarCalendario() {
    const { ano, mes } = S.mes;
    $('#rotulo-mes').textContent = new Date(ano, mes - 1, 1)
      .toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

    const primeiro = new Date(ano, mes - 1, 1).getDay();
    const totalDias = new Date(ano, mes, 0).getDate();
    const hojeISO = paraISO(new Date());

    let html = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
      .map(d => `<div class="calendario-dia-semana">${d}</div>`).join('');

    for (let i = 0; i < primeiro; i++) html += '<div class="dia vazio"></div>';

    for (let d = 1; d <= totalDias; d++) {
      const iso = `${ano}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const disponivel = S.dias.some(x => x.data_disponivel === iso);
      const passado = iso < hojeISO;
      const classes = [
        'dia',
        disponivel && !passado ? 'disponivel' : '',
        iso === S.data ? 'selecionado' : '',
        iso === hojeISO ? 'hoje' : ''
      ].filter(Boolean).join(' ');

      html += `<button type="button" class="${classes}" data-data="${iso}"
        ${(!disponivel || passado) ? 'disabled' : ''}
        aria-label="${d}/${String(mes).padStart(2, '0')}${disponivel ? ', com horários disponíveis' : ', indisponível'}">${d}</button>`;
    }

    $('#grade-dias').innerHTML = html;
    $$('#grade-dias .dia[data-data]').forEach(btn => {
      btn.addEventListener('click', () => escolherData(btn.dataset.data));
    });

    const agora = new Date();
    $('#mes-anterior').disabled = (S.mes.ano === agora.getFullYear() && S.mes.mes === agora.getMonth() + 1);
  }

  async function carregarDias() {
    if (!S.funcionario || !S.servico) return;
    $('#grade-dias').innerHTML = '<div class="carregando" style="grid-column:1/-1">Carregando calendário...</div>';
    try {
      S.dias = await U.rpc('obter_dias_disponiveis', {
        p_funcionario_id: S.funcionario.id,
        p_servico_id: S.servico.id,
        p_ano: S.mes.ano,
        p_mes: S.mes.mes,
        p_duracao_min: S.servico.duracao_min || null
      }) || [];
    } catch (e) {
      console.error('[Bella] dias disponíveis:', e);
      S.dias = [];
    }
    renderizarCalendario();
    if (!S.dias.length) {
      window.bellaToast('Nenhum dia disponível neste mês para esta profissional.');
    }
  }

  $('#mes-anterior')?.addEventListener('click', () => {
    S.mes = S.mes.mes === 1 ? { ano: S.mes.ano - 1, mes: 12 } : { ...S.mes, mes: S.mes.mes - 1 };
    S.data = null; S.horario = null;
    $('#ir-para-horario').disabled = true;
    atualizarResumo();
    carregarDias();
  });

  $('#mes-proximo')?.addEventListener('click', () => {
    S.mes = S.mes.mes === 12 ? { ano: S.mes.ano + 1, mes: 1 } : { ...S.mes, mes: S.mes.mes + 1 };
    S.data = null; S.horario = null;
    $('#ir-para-horario').disabled = true;
    atualizarResumo();
    carregarDias();
  });

  async function escolherData(iso) {
    S.data = iso;
    S.horario = null;
    renderizarCalendario();
    atualizarResumo();

    $('#horarios-subtitulo').textContent =
      `${U.dataExtenso(iso)} · ${S.funcionario.nome}`;

    const alvo = $('#grade-horarios');
    alvo.innerHTML = '<div class="carregando">Buscando horários disponíveis...</div>';
    $('#ir-para-horario').disabled = true;

    // pré-carrega os horários; a etapa 5 mostra a lista
    try {
      S.horarios = await U.rpc('obter_horarios_disponiveis', {
        p_funcionario_id: S.funcionario.id,
        p_servico_id: S.servico.id,
        p_data: iso,
        p_duracao_min: S.servico.duracao_min || null,
        p_excluir_agendamento_id: null
      }) || [];
    } catch (e) {
      console.error('[Bella] horários:', e);
      S.horarios = [];
    }

    if (!S.horarios.length) {
      alvo.innerHTML = '<div class="vazio" style="grid-column:1/-1"><strong>Nenhum horário livre nesta data</strong>Escolha outro dia.</div>';
      return;
    }

    renderizarHorarios();
    $('#ir-para-horario').disabled = false;
  }

  function renderizarHorarios() {
    const alvo = $('#grade-horarios');
    if (!S.horarios.length) {
      alvo.innerHTML = '<div class="vazio" style="grid-column:1/-1"><strong>Nenhum horário livre</strong>Escolha outra data.</div>';
      return;
    }
    alvo.innerHTML = S.horarios.map(h => {
      const hora = U.horaBR(h.horario);
      return `<button class="horario-chip${S.horario === hora ? ' selecionado' : ''}" type="button" data-hora="${hora}">${hora}</button>`;
    }).join('');

    $$('.horario-chip', alvo).forEach(btn => {
      btn.addEventListener('click', () => {
        $$('.horario-chip', alvo).forEach(b => b.classList.remove('selecionado'));
        btn.classList.add('selecionado');
        S.horario = btn.dataset.hora;
        $('#ir-para-dados').disabled = false;
        atualizarResumo();
      });
    });
  }

  $('#ir-para-horario')?.addEventListener('click', () => {
    if (!S.data) { window.bellaToast('Escolha uma data disponível.', 'erro'); return; }
    mostrarPasso(5);
    renderizarHorarios();
    $('#ir-para-dados').disabled = !S.horario;
  });

  $('#ir-para-dados')?.addEventListener('click', () => {
    if (!S.horario) { window.bellaToast('Escolha um horário disponível.', 'erro'); return; }
    mostrarPasso(6);
  });

  /* =====================================================================
     ETAPA 6 - DADOS PESSOAIS
     ==================================================================== */
  const campoNome = $('#campo-nome');
  const campoTel = $('#campo-telefone');

  campoTel?.addEventListener('input', e => { e.target.value = mascaraTelefone(e.target.value); });

  function mascaraTelefone(v) {
    const d = U.digitos(v).slice(0, 11);
    if (d.length <= 2) return d.length ? `(${d}` : '';
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }

  function erroCampo(input, mensagem) {
    const campo = input.closest('.campo');
    campo.classList.toggle('erro', !!mensagem);
    const alvo = campo.querySelector('.campo-mensagem');
    if (alvo) alvo.textContent = mensagem || '';
    return !mensagem;
  }

  function validarDados() {
    let ok = true;
    ok = erroCampo(campoNome, campoNome.value.trim().length < 3 ? 'Informe seu nome completo.' : '') && ok;
    ok = erroCampo(campoTel, U.digitos(campoTel.value).length < 10 ? 'Informe um telefone válido com DDD.' : '') && ok;

    const email = $('#campo-email');
    if (email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
      ok = erroCampo(email, 'E-mail inválido.') && ok;
    } else {
      erroCampo(email, '');
    }
    return ok;
  }

  $('#ir-para-observacoes')?.addEventListener('click', () => {
    if (!validarDados()) {
      window.bellaToast('Confira os campos destacados.', 'erro');
      return;
    }
    S.cliente.nome = campoNome.value.trim();
    S.cliente.telefone = campoTel.value.trim();
    S.cliente.email = $('#campo-email').value.trim();
    atualizarResumo();
    mostrarPasso(7);
  });

  /* =====================================================================
     ETAPA 7 - OBSERVACOES + CONSENTIMENTO
     ==================================================================== */
  $('#ir-para-revisao')?.addEventListener('click', () => {
    const consentimento = $('#consentimento');
    const msg = $('#erro-consentimento');
    if (!consentimento.checked) {
      msg.textContent = 'É necessário autorizar o uso dos dados para continuar.';
      window.bellaToast('Autorize o uso dos dados para continuar.', 'erro');
      return;
    }
    msg.textContent = '';
    S.cliente.observacao = $('#campo-observacao').value.trim();
    montarResumoCompleto();
    mostrarPasso(8);
  });

  $('#consentimento')?.addEventListener('change', e => {
    if (e.target.checked) $('#erro-consentimento').textContent = '';
  });

  /* =====================================================================
     ETAPA 8 - REVISAO / ETAPA 9 - CONFIRMACAO
     ==================================================================== */
  function montarResumoCompleto() {
    const preco = U.linhaPreco(S.servico.preco, S.servico.preco_tipo);
    const linhas = [
      ['Categoria', S.categoria ? S.categoria.nome : '—'],
      ['Serviço', S.servico.nome],
      ['Profissional', S.funcionario.nome],
      ['Data', U.dataExtenso(S.data)],
      ['Horário', `${S.horario} · ${S.servico.duracao_min || 0} min`],
      ['Cliente', S.cliente.nome],
      ['Telefone', S.cliente.telefone]
    ];
    if (S.cliente.email) linhas.push(['E-mail', S.cliente.email]);
    if (S.cliente.observacao) linhas.push(['Observação', S.cliente.observacao]);
    linhas.push([preco.rotulo, preco.principal]);
    linhas.push(['Status inicial', 'Pendente de confirmação']);

    $('#resumo-completo').innerHTML = linhas.map(([r, v]) =>
      `<div><span>${U.escapar(r)}</span><b>${U.escapar(v)}</b></div>`).join('');
  }

  $('#confirmar-agendamento')?.addEventListener('click', async () => {
    const btn = $('#confirmar-agendamento');
    if (btn.disabled) return;
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    btn.textContent = 'Confirmando...';

    try {
      const resultado = await U.rpc('criar_agendamento', {
        p_funcionario_id: S.funcionario.id,
        p_servico_id: S.servico.id,
        p_data: S.data,
        p_horario: `${S.horario}:00`,
        p_nome: S.cliente.nome,
        p_telefone: S.cliente.telefone,
        p_email: S.cliente.email || null,
        p_observacao: S.cliente.observacao || null
      });

      if (!resultado || resultado.ok !== true) {
        const msg = (resultado && resultado.erro) || 'Não foi possível concluir. Tente novamente.';
        window.bellaToast(msg, 'erro');
        if (/horario/i.test(msg)) {
          // o horário pode ter sido ocupado: volta para escolher outro
          mostrarPasso(4);
          escolherData(S.data);
        }
        return;
      }

      S.resultado = resultado;
      mostrarConfirmacao(resultado);
    } catch (e) {
      console.error('[Bella] criar_agendamento:', e);
      window.bellaToast('Falha de conexão. Verifique sua internet e tente novamente.', 'erro');
    } finally {
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
      btn.textContent = 'Confirmar agendamento';
    }
  });

  function mostrarConfirmacao(r) {
    const preco = U.linhaPreco(r.valor, r.preco_tipo);
    const codigo = String(r.id).slice(0, 8).toUpperCase();
    const linhas = [
      ['Código', codigo],
      ['Serviço', r.servico],
      ['Profissional', r.profissional],
      ['Data', U.dataExtenso(r.data)],
      ['Horário', `${r.horario} · ${r.duracao_min} min`],
      ['Cliente', S.cliente.nome],
      ['Telefone', S.cliente.telefone],
      ['Status', 'Pendente de confirmação'],
      [preco.rotulo, preco.principal]
    ];

    $('#detalhe-sucesso').innerHTML = linhas.map(([rot, val]) =>
      `<div><span>${U.escapar(rot)}</span><b>${U.escapar(val)}</b></div>`).join('');

    // usa a mensagem personalizada do painel (secao WhatsApp) quando existir
    const modeloZap = U.preencher(window.BELLA_ZAP?.msgAgendamento, {
      codigo,
      servico: r.servico,
      profissional: r.profissional,
      data: U.dataExtenso(r.data),
      horario: r.horario,
      nome: S.cliente.nome,
      telefone: S.cliente.telefone,
      observacao: S.cliente.observacao || ''
    });

    const msg = modeloZap || [
      'Olá! Acabei de fazer um agendamento no site da Bella\'s Cabeleireiros:',
      '',
      `Código: ${codigo}`,
      `Serviço: ${r.servico}`,
      `Profissional: ${r.profissional}`,
      `Data: ${U.dataExtenso(r.data)}`,
      `Horário: ${r.horario}`,
      `Cliente: ${S.cliente.nome}`,
      `Telefone: ${S.cliente.telefone}`,
      S.cliente.observacao ? `Observação: ${S.cliente.observacao}` : ''
    ].filter(Boolean).join('\n');

    $('#zap-confirmacao').href = U.linkWhatsApp(null, msg);
    mostrarPasso(9);
    window.bellaToast('Agendamento registrado com sucesso!', 'sucesso');
  }

  $('#ir-para-concluir')?.addEventListener('click', () => mostrarPasso(10));
  $('#novo-agendamento')?.addEventListener('click', () => location.reload());

  /* =====================================================================
     RESUMO LATERAL
     ==================================================================== */
  function atualizarResumo() {
    const alvo = $('#resumo-corpo');
    if (!alvo) return;

    if (!S.categoria && !S.servico) {
      alvo.innerHTML = '<div class="resumo-vazio">Selecione uma categoria para começar.</div>';
      return;
    }

    const linhas = [];
    if (S.categoria) linhas.push(['Categoria', S.categoria.nome]);
    if (S.servico) linhas.push(['Serviço', S.servico.nome]);
    if (S.funcionario) linhas.push(['Profissional', S.funcionario.nome]);
    if (S.data) linhas.push(['Data', U.dataBR(S.data)]);
    if (S.horario) linhas.push(['Horário', S.horario]);

    if (S.servico) {
      const preco = U.linhaPreco(S.servico.preco, S.servico.preco_tipo);
      linhas.push([preco.rotulo, preco.principal]);
    }

    alvo.innerHTML = linhas.map(([r, v]) =>
      `<div class="resumo-linha"><span class="rotulo">${U.escapar(r)}</span><span class="valor">${U.escapar(v)}</span></div>`
    ).join('') + `
      <div class="resumo-dica">
        <strong>Antecedência mínima</strong>
        Reservas de última hora podem não estar disponíveis conforme as regras do salão.
      </div>`;
  }

  /* =====================================================================
     INICIO
     ==================================================================== */
  function paraISO(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  async function iniciar() {
    // linha de progresso do stepper desde o passo 1
    document.getElementById('etapas')
      ?.style.setProperty('--progresso', (6 + ((S.passo - 0.5) / 10) * 88).toFixed(1));
    if (!window.SB) {
      $('#lista-categorias').innerHTML = `<div class="vazio" style="grid-column:1/-1">
        <strong>Sem conexão com o banco</strong>Recarregue a página em alguns instantes.</div>`;
      return;
    }
    atualizarResumo();
    await carregarCategorias();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
