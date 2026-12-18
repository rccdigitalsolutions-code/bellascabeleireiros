/* ============================================================================
   BELLA'S CABELEIREIROS - PAINEL ADMINISTRATIVO
   ----------------------------------------------------------------------------
   Autenticacao (Supabase Auth), menu com 19 secoes, CRUD generico,
   agenda, horarios, galerias, pedidos, backup e usuarios.
   ========================================================================== */

(function () {
  'use strict';

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
  const U = window.bellaUtil;
  const SECOES = window.ADMIN_SECOES || [];
  const DIAS = window.ADMIN_DIAS || [];

  /* ======================================================================
     TOAST
     ==================================================================== */
  function toast(mensagem, tipo) {
    const estante = $('#toasts');
    if (!estante) return;
    const div = document.createElement('div');
    div.className = `toast ${tipo || ''}`;
    div.innerHTML = `<svg aria-hidden="true"><use href="#i-${tipo === 'erro' ? 'x' : 'check-circ'}"></use></svg><span></span>`;
    div.querySelector('span').textContent = mensagem;
    estante.appendChild(div);
    setTimeout(() => {
      div.style.opacity = '0';
      div.style.transition = 'opacity .4s';
      setTimeout(() => div.remove(), 420);
    }, 3800);
  }

  /* ======================================================================
     CAMPOS DE LINK DE IMAGEM
     - ao focar, seleciona o conteudo todo (evita colar no meio do valor antigo)
     - ao colar, substitui o valor inteiro pelo link copiado
     ==================================================================== */
  document.addEventListener('focusin', e => {
    if (e.target.classList?.contains('link-imagem')) e.target.select();
  });

  document.addEventListener('paste', e => {
    if (!e.target.classList?.contains('link-imagem')) return;
    e.preventDefault();
    e.target.value = (e.clipboardData?.getData('text') || '').trim();
    e.target.dispatchEvent(new Event('change', { bubbles: true }));
  });

  /* Aceita vazio (foto padrao), https://... ou caminho /... sem URL misturada */
  function linkImagemValido(valor) {
    const v = String(valor || '').trim();
    if (!v) return true;
    if (/^https?:\/\/\S+$/.test(v)) return true;
    if (/^\/\S+$/.test(v) && !/https?:/i.test(v)) return true;
    return false;
  }

  /* ======================================================================
     MODAL
     ==================================================================== */
  const modal = $('#admin-modal');

  function abrirModal(titulo, corpoHTML, acoes) {
    $('#admin-modal-titulo').textContent = titulo;
    $('#admin-modal-corpo').innerHTML = corpoHTML;
    const caixaAcoes = $('#admin-modal-acoes');
    caixaAcoes.innerHTML = '';
    (acoes || []).forEach(a => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn ${a.classe || 'btn-contorno'}`;
      btn.textContent = a.rotulo;
      btn.addEventListener('click', a.aoClicar);
      caixaAcoes.appendChild(btn);
    });
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    window.observarReveal?.();
  }

  function fecharModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
  }

  $('#admin-modal-fechar')?.addEventListener('click', fecharModal);
  modal?.addEventListener('click', e => { if (e.target === modal) fecharModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharModal(); });

  function confirmar(titulo, texto, aoConfirmar) {
    abrirModal(titulo, `<p style="font-size:.94rem; line-height:1.7; color:var(--cinza)">${texto}</p>`, [
      { rotulo: 'Cancelar', classe: 'btn-contorno', aoClicar: fecharModal },
      {
        rotulo: 'Confirmar', classe: 'btn btn-primario', aoClicar: async () => {
          const btn = $$('#admin-modal-acoes .btn')[1];
          btn.disabled = true;
          try { await aoConfirmar(); fecharModal(); }
          catch (e) { console.error(e); toast(e.message || 'Erro na operação.', 'erro'); btn.disabled = false; }
        }
      }
    ]);
  }

  /* ======================================================================
     AUTENTICACAO
     ==================================================================== */
  let sessaoAtual = null;

  async function iniciar() {
    if (!window.SB) {
      $('#tela-login').hidden = false;
      $('#login-erro').textContent = 'Supabase não configurado (assets/js/config.js).';
      return;
    }

    const { data } = await window.SB.auth.getSession();
    sessaoAtual = data.session;

    if (sessaoAtual) abrirApp();
    else mostrarLogin();

    window.SB.auth.onAuthStateChange((evento, sessao) => {
      sessaoAtual = sessao;
      if (sessao) abrirApp();
      else mostrarLogin();
    });
  }

  function mostrarLogin() {
    $('#tela-login').hidden = false;
    $('#tela-app').hidden = true;
  }

  async function abrirApp() {
    $('#tela-login').hidden = true;
    $('#tela-app').hidden = false;
    $('#admin-email').textContent = sessaoAtual?.user?.email || '';
    montarMenu();
    navegar(location.hash.replace('#/', '') || 'dashboard');
  }

  $('#form-login')?.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('#botao-entrar');
    const erro = $('#login-erro');
    erro.textContent = '';
    btn.disabled = true;
    btn.textContent = 'Entrando...';

    try {
      const { data, error } = await window.SB.auth.signInWithPassword({
        email: $('#login-email').value.trim(),
        password: $('#login-senha').value
      });
      if (error) throw error;

      // verifica se o usuario e administrador
      const { data: perfil } = await window.SB
        .from('usuarios_perfis')
        .select('role, ativo')
        .eq('id', data.user.id)
        .maybeSingle();

      if (!perfil || perfil.role !== 'admin' || perfil.ativo === false) {
        await window.SB.auth.signOut();
        throw new Error('Este usuário não tem acesso ao painel administrativo.');
      }

      sessaoAtual = data.session;
      abrirApp();
      toast('Bem-vindo(a) de volta!', 'sucesso');
    } catch (e) {
      erro.textContent = traduzirLogin(e.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Entrar';
    }
  });

  function traduzirLogin(msg) {
    const m = String(msg || '').toLowerCase();
    if (m.includes('invalid login')) return 'E-mail ou senha incorretos.';
    if (m.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar.';
    return msg || 'Não foi possível entrar. Tente novamente.';
  }

  $('#botao-esqueci')?.addEventListener('click', async () => {
    const email = $('#login-email').value.trim();
    if (!email) { toast('Informe seu e-mail primeiro.', 'erro'); return; }
    try {
      await window.SB.auth.resetPasswordForEmail(email, {
        redirectTo: `${location.origin}/admin`
      });
      toast('Enviamos um link de redefinição para o seu e-mail.', 'sucesso');
    } catch (e) {
      toast(e.message || 'Não foi possível enviar o e-mail.', 'erro');
    }
  });

  async function sair() {
    await window.SB.auth.signOut();
    sessaoAtual = null;
    mostrarLogin();
  }

  $('#botao-sair')?.addEventListener('click', sair);
  $('#botao-sair-topo')?.addEventListener('click', sair);
  $('#admin-hamburguer')?.addEventListener('click', () => $('#admin-lateral').classList.toggle('aberto'));

  /* ======================================================================
     MENU E NAVEGACAO
     ==================================================================== */
  function montarMenu() {
    const nav = $('#menu-admin');
    let grupoAtual = '';
    nav.innerHTML = SECOES.map(s => {
      let cabecalho = '';
      if (s.grupo !== grupoAtual) {
        grupoAtual = s.grupo;
        cabecalho = `<div class="admin-grupo">${s.grupo}</div>`;
      }
      return `${cabecalho}
        <a class="admin-link" href="#/${s.id}" data-id="${s.id}">
          <svg aria-hidden="true"><use href="#${s.icone}"></use></svg>
          <span>${s.titulo}</span>
        </a>`;
    }).join('');
  }

  function navegar(id) {
    const secao = SECOES.find(s => s.id === id) || SECOES[0];
    location.hash = `#/${secao.id}`;

    $$('.admin-link').forEach(a => a.classList.toggle('ativo', a.dataset.id === secao.id));
    $('#admin-titulo').textContent = secao.titulo;
    $('#admin-subtitulo').textContent = secao.subtitulo || '';
    $('#admin-lateral').classList.remove('aberto');

    const alvo = $('#conteudo-admin');
    alvo.innerHTML = '<div class="admin-carregando">Carregando...</div>';

    try {
      if (secao.especial) {
        const renderizador = window.ADMIN_ESPECIAIS[secao.especial];
        if (renderizador) renderizador(alvo, secao);
        else alvo.innerHTML = '<div class="vazio-admin"><strong>Seção em construção</strong></div>';
      } else {
        renderizarSecaoGenerica(alvo, secao);
      }
    } catch (e) {
      console.error('[Admin] seção:', e);
      alvo.innerHTML = `<div class="vazio-admin"><strong>Não foi possível carregar a seção</strong>${U.escapar(e.message || '')}</div>`;
    }
  }

  window.addEventListener('hashchange', () => {
    const id = location.hash.replace('#/', '');
    if (id && $('#tela-app').hidden === false) navegar(id);
  });

  /* ======================================================================
     UTILITARIOS COMPARTILHADOS
     ==================================================================== */
  const cacheRefs = {};

  async function carregarRef(ref) {
    const chave = `${ref.tabela}|${ref.campo}|${JSON.stringify(ref.condicao || null)}`;
    if (cacheRefs[chave]) return cacheRefs[chave];

    let q = window.SB.from(ref.tabela).select(`id, ${ref.campo}`);
    if (ref.condicao) {
      Object.entries(ref.condicao).forEach(([c, v]) => { q = q.eq(c, v); });
    }
    if (ref.ordem) {
      const [campo, dir] = ref.ordem.split(':');
      q = q.order(campo, { ascending: dir !== 'desc' });
    } else {
      q = q.order(ref.campo);
    }

    const { data, error } = await q;
    if (error) throw error;
    cacheRefs[chave] = data || [];
    return cacheRefs[chave];
  }

  function limparCache() { Object.keys(cacheRefs).forEach(k => delete cacheRefs[k]); }

  function escapar(v) { return U.escapar(v); }

  function valorPadrao(campo) {
    if (campo.padrao !== undefined) return campo.padrao;
    if (campo.tipo === 'check') return false;
    return '';
  }

  /* ======================================================================
     CRUD GENERICO
     ==================================================================== */
  async function renderizarSecaoGenerica(alvo, secao) {
    // carrega opcoes de referencias usadas em colunas e campos
    const refs = [];
    (secao.colunas || []).forEach(c => { if (c.tipo === 'ref') refs.push(c.ref); });
    (secao.campos || []).forEach(c => { if (c.tipo === 'ref') refs.push(c.ref); });

    const mapaRefs = {};
    await Promise.all(refs.map(async ref => {
      mapaRefs[`${ref.tabela}.${ref.campo}`] = await carregarRef(ref);
    }));

    const estado = { busca: '', filtro: 'todos', linhas: [], mapaRefs };

    alvo.innerHTML = `
      <div class="cartao-admin">
        <div class="cartao-topo">
          <div>
            <h3>${escapar(secao.titulo)}</h3>
            <p>${escapar(secao.subtitulo || '')}</p>
          </div>
          <button class="btn btn-primario" type="button" id="btn-novo">+ Novo registro</button>
        </div>
        <div class="barra-tabela">
          <input type="search" id="busca-tabela" placeholder="Pesquisar...">
          <select id="filtro-tabela">
            <option value="todos">Todos</option>
            <option value="ativos">Somente ativos</option>
            <option value="inativos">Somente inativos</option>
          </select>
        </div>
        <div class="tabela-wrap" id="area-tabela"><div class="admin-carregando">Carregando registros...</div></div>
      </div>`;

    async function carregar() {
      let q = window.SB.from(secao.tabela).select('*');
      if (secao.ordem) {
        const [campo, dir] = secao.ordem.split(':');
        q = q.order(campo, { ascending: dir !== 'desc' });
      }
      const { data, error } = await q;
      if (error) throw error;
      estado.linhas = data || [];
      desenhar();
    }

    function desenhar() {
      const area = $('#area-tabela');
      let linhas = estado.linhas.slice();

      if (estado.filtro === 'ativos') linhas = linhas.filter(l => l.ativo === true || l.disponivel === true);
      if (estado.filtro === 'inativos') linhas = linhas.filter(l => l.ativo === false || l.disponivel === false);

      const termo = estado.busca.trim().toLowerCase();
      if (termo) {
        linhas = linhas.filter(l =>
          (secao.busca || ['nome']).some(c => String(l[c] || '').toLowerCase().includes(termo))
        );
      }

      if (!linhas.length) {
        area.innerHTML = `<div class="vazio-admin"><strong>Nenhum registro encontrado</strong>
          ${termo ? 'Ajuste a pesquisa.' : 'Clique em "Novo registro" para cadastrar.'}</div>`;
        return;
      }

      area.innerHTML = `
        <table class="tabela-admin">
          <thead><tr>
            ${secao.colunas.map(c => `<th${c.tipo === 'numero' || c.tipo === 'moeda' ? ' class="num"' : ''}>${escapar(c.rotulo)}</th>`).join('')}
            <th class="acoes">Ações</th>
          </tr></thead>
          <tbody>
            ${linhas.map(l => `
              <tr>
                ${secao.colunas.map(c => `<td${c.tipo === 'numero' || c.tipo === 'moeda' ? ' class="num"' : ''}>${celula(c, l, estado.mapaRefs)}</td>`).join('')}
                <td class="acoes">
                  <button class="btn-mini" data-editar="${l.id}" type="button">Editar</button>
                  <button class="btn-mini perigo" data-excluir="${l.id}" type="button">Excluir</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>`;

      $$('[data-editar]', area).forEach(b =>
        b.addEventListener('click', () => abrirFormulario(secao, linhas.find(l => l.id === b.dataset.editar), carregar)));
      $$('[data-excluir]', area).forEach(b =>
        b.addEventListener('click', () => {
          const linha = linhas.find(l => l.id === b.dataset.excluir);
          confirmar('Excluir registro', `Deseja realmente excluir <b>${escapar(principal(linha, secao))}</b>? Esta ação não pode ser desfeita.`, async () => {
            const { error } = await window.SB.from(secao.tabela).delete().eq('id', linha.id);
            if (error) throw new Error(error.message);
            limparCache();
            toast('Registro excluído.', 'sucesso');
            await carregar();
          });
        }));
    }

    $('#btn-novo')?.addEventListener('click', () => abrirFormulario(secao, null, carregar));
    $('#busca-tabela')?.addEventListener('input', e => { estado.busca = e.target.value; desenhar(); });
    $('#filtro-tabela')?.addEventListener('change', e => { estado.filtro = e.target.value; desenhar(); });

    await carregar();
  }

  function principal(linha, secao) {
    const col = (secao.colunas || []).find(c => c.tipo === 'principal') || secao.colunas[0];
    return linha[col.campo] || linha.nome || 'registro';
  }

  function celula(col, linha, mapaRefs) {
    const valor = linha[col.campo];

    switch (col.tipo) {
      case 'principal': {
        const img = col.imagem
          ? (linha[col.imagem]
            ? `<img class="mini-img" src="${escapar(linha[col.imagem])}" alt="">`
            : `<span class="mini-img"><svg aria-hidden="true"><use href="#i-usuarios"></use></svg></span>`)
          : '';
        const sec = col.secundario && linha[col.secundario]
          ? `<div class="secundario">${escapar(String(linha[col.secundario]).slice(0, 70))}</div>` : '';
        return `<div style="display:flex; gap:10px; align-items:center">${img}<div><div class="principal">${escapar(valor || '—')}</div>${sec}</div></div>`;
      }
      case 'ref': {
        const lista = mapaRefs[`${col.ref.tabela}.${col.ref.campo}`] || [];
        const achado = lista.find(r => r.id === valor);
        return escapar(achado ? achado[col.ref.campo] : '—');
      }
      case 'imagem':
        return valor
          ? `<img class="mini-img" src="${escapar(valor)}" alt="">`
          : '<span class="secundario">—</span>';
      case 'simnao':
        return valor === true || linha.disponivel === true && col.campo === 'disponivel'
          ? '<span class="selo ok">Sim</span>'
          : '<span class="selo off">Não</span>';
      case 'numero':
        return escapar(valor ?? '—');
      case 'duracao':
        return valor ? `${valor} min` : '—';
      case 'moeda':
        if (linha.preco_tipo === 'sob_consulta') return '<span class="selo off">Sob consulta</span>';
        return valor == null ? '—' : U.moeda(valor);
      case 'preco-produto':
        return linha.preco_promocional != null && linha.preco_promocional < linha.preco
          ? `<b>${U.moeda(linha.preco_promocional)}</b> <s class="secundario">${U.moeda(valor)}</s>`
          : U.moeda(valor);
      case 'nota':
        return '★'.repeat(Number(valor) || 0) + '☆'.repeat(5 - (Number(valor) || 0));
      case 'selo-texto': {
        const texto = col.formatacao ? col.formatacao(valor) : valor;
        const classe = ['ok', 'off'].includes(String(valor)) ? '' : '';
        return `<span class="selo ${valor === true ? 'ok' : valor === false ? 'off' : 'pendente'}">${escapar(texto)}</span>`;
      }
      case 'data':
        return valor ? U.dataBR(valor) : '—';
      case 'periodo': {
        const fim = linha.data_fim;
        return `${U.dataBR(valor)}${fim && fim !== valor ? ` → ${U.dataBR(fim)}` : ''}`;
      }
      case 'texto':
        return `<span class="secundario">${escapar(String(valor || '—').slice(0, 60))}</span>`;
      default:
        return escapar(valor ?? '—');
    }
  }

  /* --------------------------------------------------- FORMULARIO CRUD */
  async function abrirFormulario(secao, registro, aoSalvar) {
    const campos = secao.campos || [];

    // carrega refs dos campos
    const mapaRefs = {};
    await Promise.all(campos.filter(c => c.tipo === 'ref').map(async c => {
      mapaRefs[c.campo] = await carregarRef(c.ref);
    }));
    const multiplas = campos.filter(c => c.tipo === 'multipla');
    await Promise.all(multiplas.map(async c => {
      mapaRefs[c.campo] = await carregarRef(c.ref);
    }));

    // vinculos existentes (relacao multipla)
    const vinculos = {};
    if (registro && multiplas.length) {
      for (const c of multiplas) {
        const { data } = await window.SB.from(c.tabelaRelacao || 'funcionarios_servicos')
          .select(c.campoChave || 'servico_id')
          .eq(c.campoEstrangeiro || 'funcionario_id', registro.id);
        vinculos[c.campo] = new Set((data || []).map(d => d[c.campoChave || 'servico_id']));
      }
    }

    const html = `
      <div class="grade-campos">
        ${campos.map(c => campoHTML(c, registro ? registro[c.campo] : undefined, mapaRefs, vinculos)).join('')}
      </div>`;

    abrirModal(
      registro ? `Editar: ${escapar(principal(registro, secao))}` : `Novo registro — ${secao.titulo}`,
      html,
      [
        { rotulo: 'Cancelar', classe: 'btn-contorno', aoClicar: fecharModal },
        {
          rotulo: registro ? 'Salvar alterações' : 'Cadastrar', classe: 'btn btn-primario',
          aoClicar: async () => {
            const botao = $$('#admin-modal-acoes .btn')[1];
            botao.disabled = true;
            try {
              const dados = lerFormulario(campos, registro);
              if (!dados) { botao.disabled = false; return; }

              // valida links de imagem digitados (evita valor colado no meio de outro)
              const linkRuim = campos.filter(x => x.tipo === 'image')
                .map(c => ({ c, v: String(dados[c.campo] ?? '').trim() }))
                .find(x => !linkImagemValido(x.v));
              if (linkRuim) {
                toast(`Link da imagem "${linkRuim.c.rotulo}" inválido. Cole um endereço começando com https:// ou apague o campo.`, 'erro');
                botao.disabled = false;
                return;
              }

              // slug automatico
              if (campos.some(c => c.campo === 'slug') && !dados.slug && dados.nome) {
                dados.slug = slugificar(dados.nome);
              }

              // upload de imagem: arquivo escolhido substitui o link digitado
              for (const c of campos.filter(x => x.tipo === 'image')) {
                const arquivo = $(`[data-upload="${c.campo}"]`)?.files?.[0];
                if (!arquivo) continue;
                try {
                  const r = await U.enviarImagem(c.bucket, arquivo, 'admin');
                  dados[c.campo] = r.url;
                  const campoLink = $(`[data-campo="${c.campo}"]`);
                  if (campoLink) campoLink.value = r.url;
                } catch (erroUpload) {
                  throw new Error(`Não foi possível enviar a imagem: ${erroUpload?.message || erroUpload}. Verifique se o arquivo é PNG/JPG e tente novamente.`);
                }
              }

              let id = registro ? registro.id : null;

              if (registro) {
                const { error } = await window.SB.from(secao.tabela).update(dados).eq('id', registro.id);
                if (error) throw new Error(error.message);
              } else {
                const { data, error } = await window.SB.from(secao.tabela).insert(dados).select('id').single();
                if (error) throw new Error(error.message);
                id = data.id;
              }

              // relacoes multiplas
              for (const c of multiplas) {
                const tabela = c.tabelaRelacao || 'funcionarios_servicos';
                const campoEst = c.campoEstrangeiro || 'funcionario_id';
                const campoRef = c.campoChave || 'servico_id';
                await window.SB.from(tabela).delete().eq(campoEst, id);
                const marcados = $$(`[data-multipla="${c.campo}"]:checked`).map(i => i.value);
                if (marcados.length) {
                  const { error } = await window.SB.from(tabela).insert(
                    marcados.map(v => ({ [campoEst]: id, [campoRef]: v }))
                  );
                  if (error) throw new Error(error.message);
                }
              }

              limparCache();
              toast(registro ? 'Alterações salvas.' : 'Registro criado.', 'sucesso');
              fecharModal();
              await aoSalvar();
            } catch (e) {
              console.error('[Admin] salvar:', e);
              toast(e.message || 'Não foi possível salvar.', 'erro');
              botao.disabled = false;
            }
          }
        }
      ]
    );

    // liga os uploads de imagem (arquivo) e o campo de link
    campos.filter(c => c.tipo === 'image').forEach(c => {
      const input = $(`[data-upload="${c.campo}"]`);
      const previa = $(`[data-previa="${c.campo}"]`);
      const campoLink = $(`[data-campo="${c.campo}"]`);

      input?.addEventListener('change', () => {
        const arquivo = input.files && input.files[0];
        if (!arquivo || !previa) return;
        previa.innerHTML = '';
        const img = document.createElement('img');
        img.src = URL.createObjectURL(arquivo);
        previa.appendChild(img);
      });

      // link digitado: mostra a previa e descarta eventual arquivo escolhido
      campoLink?.addEventListener('change', () => {
        const url = campoLink.value.trim();
        if (input) input.value = '';
        if (!previa) return;
        previa.innerHTML = url
          ? `<img src="${escapar(url)}" alt="">`
          : '<svg aria-hidden="true"><use href="#i-brilho"></use></svg>';
      });
    });
  }

  function slugificar(texto) {
    return String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  function campoHTML(c, valor, mapaRefs, vinculos) {
    const v = valor === undefined || valor === null ? valorPadrao(c) : valor;
    const classes = `admin-campo${c.completo ? ' campo-completo' : ''}`;
    const rotulo = `${escapar(c.rotulo)}${c.obrig ? ' *' : ` <span class="opcional">(opcional)</span>`}`;
    const ajuda = c.ajuda ? `<div class="ajuda">${escapar(c.ajuda)}</div>` : '';

    let controle = '';

    switch (c.tipo) {
      case 'textarea':
        controle = `<textarea data-campo="${c.campo}" rows="4">${escapar(v || '')}</textarea>`;
        break;

      case 'select':
        controle = `<select data-campo="${c.campo}">
          ${(c.opcoes || []).map(o =>
            `<option value="${escapar(o.valor)}"${String(o.valor) === String(v) ? ' selected' : ''}>${escapar(o.rotulo)}</option>`
          ).join('')}
        </select>`;
        break;

      case 'check':
        return `<div class="${classes}">
          <label class="admin-check">
            <input type="checkbox" data-campo="${c.campo}"${v ? ' checked' : ''}> ${escapar(c.rotulo)}
          </label>${ajuda}</div>`;

      case 'ref':
        controle = `<select data-campo="${c.campo}">
          <option value="">— Selecione —</option>
          ${(mapaRefs[c.campo] || []).map(o =>
            `<option value="${o.id}"${o.id === v ? ' selected' : ''}>${escapar(o[c.ref.campo])}</option>`
          ).join('')}
        </select>`;
        break;

      case 'multipla': {
        const marcados = vinculos[c.campo] || new Set();
        return `<div class="${classes} campo-completo">
          <label>${rotulo}</label>
          <div class="lista-checkbox">
            ${(mapaRefs[c.campo] || []).map(o => `
              <label>
                <input type="checkbox" data-multipla="${c.campo}" value="${o.id}"${marcados.has(o.id) ? ' checked' : ''}>
                ${escapar(o[c.ref.campo])}
              </label>`).join('') || '<span class="ajuda">Nenhum registro disponível.</span>'}
          </div>${ajuda}</div>`;
      }

      case 'image':
        return `<div class="${classes} campo-completo">
          <label>${rotulo}</label>
          <div class="upload-imagem">
            <span class="previa" data-previa="${c.campo}">
              ${v ? `<img src="${escapar(v)}" alt="">` : '<svg aria-hidden="true"><use href="#i-brilho"></use></svg>'}
            </span>
            <div class="acoes-upload">
              <label class="btn btn-contorno btn-pequeno" style="cursor:pointer">
                Enviar arquivo
                <input type="file" accept="image/*" data-upload="${c.campo}" style="display:none">
              </label>
              <input type="url" class="link-imagem" data-campo="${c.campo}" value="${escapar(v || '')}"
                placeholder="https://... (ou cole o link da imagem)" spellcheck="false">
              <span class="ajuda">Envie um PNG/JPG <b>ou</b> cole um link da imagem da web. O arquivo enviado substitui o link.</span>
            </div>
          </div>${ajuda}
        </div>`;

      case 'color':
        controle = `<input type="color" data-campo="${c.campo}" value="${escapar(v || '#ffffff')}">`;
        break;

      case 'money':
        controle = `<input type="text" inputmode="decimal" data-campo="${c.campo}" data-tipo="money"
          value="${v === null || v === undefined || v === '' ? '' : String(v).replace('.', ',')}" placeholder="0,00">`;
        break;

      case 'number':
        controle = `<input type="number" data-campo="${c.campo}" data-tipo="number" value="${v ?? ''}">`;
        break;

      case 'date':
        controle = `<input type="date" data-campo="${c.campo}" value="${escapar(v || '')}">`;
        break;

      case 'time':
        controle = `<input type="time" data-campo="${c.campo}" value="${escapar(v || '')}">`;
        break;

      default:
        controle = `<input type="text" data-campo="${c.campo}" value="${escapar(v ?? '')}">`;
    }

    return `<div class="${classes}">
      <label>${rotulo}</label>
      ${controle}${ajuda}
    </div>`;
  }

  function lerFormulario(campos, registro) {
    const dados = {};
    let falhou = false;

    for (const c of campos) {
      if (c.tipo === 'multipla') continue;

      const el = $(`[data-campo="${c.campo}"]`);
      if (!el) continue;

      let valor;
      if (c.tipo === 'check') valor = el.checked;
      else if (c.tipo === 'money') {
        const bruto = String(el.value).replace(/\./g, '').replace(',', '.').trim();
        valor = bruto === '' ? null : Number(bruto);
        if (valor !== null && !isFinite(valor)) valor = null;
      }
      else if (c.tipo === 'number') valor = el.value === '' ? null : Number(el.value);
      else valor = el.value.trim();

      // obrigatorios
      const vazio = valor === '' || valor === null || valor === undefined;
      if (c.obrig && vazio) {
        el.closest('.admin-campo')?.classList.add('erro');
        falhou = true;
      } else {
        el.closest('.admin-campo')?.classList.remove('erro');
      }

      // nao envia campos nao alterados em edicao (evita sobrescrever defaults)
      if (registro && !c.obrig && valor === '' && registro[c.campo] == null) {
        delete dados[c.campo];
        continue;
      }
      dados[c.campo] = valor;
    }

    if (falhou) {
      toast('Preencha os campos obrigatórios.', 'erro');
      return null;
    }
    return dados;
  }

  /* ======================================================================
     ESPECIAIS: registra os renderizadores
     ==================================================================== */
  window.ADMIN_ESPECIAIS = {};
  const E = window.ADMIN_ESPECIAIS;

  /* ------------------------------------------------------------ DASHBOARD */
  E.dashboard = async function (alvo) {
    const hoje = new Date().toISOString().slice(0, 10);

    const consultas = await Promise.allSettled([
      window.SB.from('agendamentos').select('id, status, data').eq('data', hoje),
      window.SB.from('agendamentos').select('id', { count: 'exact', head: true }).eq('status', 'pendente'),
      window.SB.from('agendamentos').select('id, nome_cliente, data, horario, servico_nome, funcionario_nome, status')
        .gte('data', hoje).in('status', ['pendente', 'confirmado']).order('data').order('horario').limit(6),
      window.SB.from('pedidos').select('id, numero_pedido, cliente_nome, total, status, criado_em')
        .order('criado_em', { ascending: false }).limit(5),
      window.SB.from('servicos').select('id', { count: 'exact', head: true }).eq('ativo', true),
      window.SB.from('funcionarios').select('id', { count: 'exact', head: true }).eq('disponivel', true),
      window.SB.from('produtos').select('id', { count: 'exact', head: true }).eq('ativo', true),
      window.SB.from('clientes').select('id', { count: 'exact', head: true })
    ]);

    const valor = i => consultas[i].status === 'fulfilled' ? consultas[i].value : null;
    const hojeAg = valor(0)?.length || 0;
    const pendentes = valor(1)?.count ?? '—';
    const proximos = valor(2)?.data || [];
    const pedidos = valor(3)?.data || [];
    const totalPedidos = pedidos.reduce((s, p) => s + Number(p.total || 0), 0);

    const metricas = [
      { valor: hojeAg, rotulo: 'Agendamentos hoje', extra: 'para hoje', classe: '' },
      { valor: pendentes, rotulo: 'Pendentes', extra: 'aguardando confirmação', classe: 'dourado' },
      { valor: valor(4)?.count ?? '—', rotulo: 'Serviços ativos', extra: 'no site', classe: 'escura' },
      { valor: valor(5)?.count ?? '—', rotulo: 'Profissionais', extra: 'disponíveis', classe: '' },
      { valor: valor(6)?.count ?? '—', rotulo: 'Produtos', extra: 'na loja', classe: 'dourado' },
      { valor: valor(7)?.count ?? '—', rotulo: 'Clientes', extra: 'cadastrados', classe: 'escura' }
    ];

    // checklist do que ainda falta cadastrar
    const faltas = [];
    if (!valor(4)?.count) faltas.push('Cadastre os <b>serviços</b> (Serviços e equipe → Serviços).');
    if (!valor(5)?.count) faltas.push('Cadastre os <b>profissionais</b> e vincule os serviços que cada um atende.');
    if (!proximos.length && !hojeAg) faltas.push('Configure os <b>horários de trabalho</b> dos profissionais para liberar a agenda.');

    alvo.innerHTML = `
      <div class="grade-metricas">
        ${metricas.map(m => `
          <div class="metrica ${m.classe}">
            <span class="valor">${m.valor}</span>
            <span class="rotulo">${m.rotulo}</span>
            <span class="extra">${m.extra}</span>
          </div>`).join('')}
      </div>

      ${faltas.length ? `
      <div class="cartao-admin">
        <div class="cartao-topo"><div><h3>Próximos passos</h3><p>Para o site funcionar por completo</p></div></div>
        <ul style="margin:0; padding-left:20px; line-height:2; font-size:.92rem; color:var(--cinza)">
          ${faltas.map(f => `<li>${f}</li>`).join('')}
        </ul>
      </div>` : ''}

      <div class="grade-dupla" style="margin-top:22px">
        <div class="cartao-admin">
          <div class="cartao-topo">
            <div><h3>Próximos agendamentos</h3><p>Pendentes e confirmados</p></div>
            <a class="btn btn-contorno btn-pequeno" href="#/agenda">Ver agenda</a>
          </div>
          ${proximos.length ? `
            <table class="tabela-admin">
              <thead><tr><th>Data</th><th>Cliente</th><th>Serviço</th><th>Status</th></tr></thead>
              <tbody>
                ${proximos.map(a => `
                  <tr>
                    <td><b>${U.dataBR(a.data)}</b><div class="secundario">${U.horaBR(a.horario)}</div></td>
                    <td>${escapar(a.nome_cliente)}<div class="secundario">${escapar(a.funcionario_nome || '')}</div></td>
                    <td>${escapar(a.servico_nome)}</td>
                    <td><span class="selo ${a.status}">${escapar(a.status)}</span></td>
                  </tr>`).join('')}
              </tbody>
            </table>` : '<div class="vazio-admin"><strong>Nenhum agendamento próximo</strong>Quando alguém agendar pelo site, aparecerá aqui.</div>'}
        </div>

        <div class="cartao-admin">
          <div class="cartao-topo">
            <div><h3>Últimos pedidos</h3><p>Total dos 5 últimos: ${U.moeda(totalPedidos)}</p></div>
            <a class="btn btn-contorno btn-pequeno" href="#/pedidos">Ver pedidos</a>
          </div>
          ${pedidos.length ? `
            <table class="tabela-admin">
              <thead><tr><th>Pedido</th><th>Cliente</th><th class="num">Total</th><th>Status</th></tr></thead>
              <tbody>
                ${pedidos.map(p => `
                  <tr>
                    <td><b>${escapar(p.numero_pedido)}</b><div class="secundario">${U.dataHoraBR(p.criado_em)}</div></td>
                    <td>${escapar(p.cliente_nome)}</td>
                    <td class="num">${U.moeda(p.total)}</td>
                    <td><span class="selo ${p.status}">${escapar(p.status.replace('_', ' '))}</span></td>
                  </tr>`).join('')}
              </tbody>
            </table>` : '<div class="vazio-admin"><strong>Nenhum pedido ainda</strong>Os pedidos feitos no site aparecerão aqui.</div>'}
        </div>
      </div>`;
  };

  /* ------------------------------------------------------------- EMPRESA */
  E.empresa = async function (alvo) {
    alvo.innerHTML = '<div class="cartao-admin"><div class="admin-carregando">Carregando configurações...</div></div>';

    const { data, error } = await window.SB.from('configuracoes_empresa').select('*').limit(1);
    if (error) throw new Error(error.message);
    const cfg = data && data[0];

    if (!cfg) {
      alvo.innerHTML = '<div class="cartao-admin"><div class="vazio-admin"><strong>Nenhuma configuração encontrada</strong>Rode a migration 006_dados_iniciais.sql no Supabase.</div></div>';
      return;
    }

    const horarios = Array.isArray(cfg.horarios) ? cfg.horarios : [];
    const diferenciais = Array.isArray(cfg.sobre_diferenciais) ? cfg.sobre_diferenciais : [];

    /* campo de foto: envia arquivo OU cola um link da web */
    const fotoCampo = (campo, rotulo, ajuda) => `
      <div class="admin-campo">
        <label>${rotulo}</label>
        <div class="upload-imagem">
          <span class="previa" data-previa="${campo}">
            ${cfg[campo] ? `<img src="${escapar(cfg[campo])}" alt="">` : '<svg aria-hidden="true"><use href="#i-brilho"></use></svg>'}
          </span>
          <div class="acoes-upload">
            <label class="btn btn-contorno btn-pequeno" style="cursor:pointer">
              Enviar arquivo
              <input type="file" accept="image/*" data-upload="${campo}" style="display:none">
            </label>
            <input type="url" class="link-imagem" data-c="${campo}" value="${escapar(cfg[campo] || '')}"
              placeholder="https://... (ou cole o link da imagem)" spellcheck="false">
            <span class="ajuda">${ajuda}</span>
          </div>
        </div>
      </div>`;

    alvo.innerHTML = `
      <div class="cartao-admin">
        <div class="cartao-topo">
          <div><h3>Identidade e contato</h3><p>Informações exibidas no site e no rodapé</p></div>
          <button class="btn btn-primario" type="button" id="salvar-empresa">Salvar alterações</button>
        </div>

        <div class="grade-campos">
          <div class="admin-campo"><label>Nome</label><input data-c="nome" value="${escapar(cfg.nome || '')}"></div>
          <div class="admin-campo"><label>Slogan</label><input data-c="slogan" value="${escapar(cfg.slogan || '')}"></div>
          <div class="admin-campo"><label>Endereço</label><input data-c="endereco" value="${escapar(cfg.endereco || '')}"></div>
          <div class="admin-campo"><label>Número</label><input data-c="numero" value="${escapar(cfg.numero || '')}"></div>
          <div class="admin-campo"><label>Bairro</label><input data-c="bairro" value="${escapar(cfg.bairro || '')}"></div>
          <div class="admin-campo"><label>Cidade</label><input data-c="cidade" value="${escapar(cfg.cidade || '')}"></div>
          <div class="admin-campo"><label>UF</label><input data-c="uf" maxlength="2" value="${escapar(cfg.uf || '')}"></div>
          <div class="admin-campo"><label>CEP</label><input data-c="cep" value="${escapar(cfg.cep || '')}"></div>
          <div class="admin-campo"><label>Telefone</label><input data-c="telefone" value="${escapar(cfg.telefone || '')}"></div>
          <div class="admin-campo"><label>WhatsApp</label><input data-c="whatsapp" value="${escapar(cfg.whatsapp || '')}"></div>
          <div class="admin-campo"><label>E-mail</label><input data-c="email" value="${escapar(cfg.email || '')}"></div>
          <div class="admin-campo"><label>Instagram (URL)</label><input data-c="instagram_url" value="${escapar(cfg.instagram_url || '')}"></div>
          <div class="admin-campo"><label>Facebook (URL)</label><input data-c="facebook_url" value="${escapar(cfg.facebook_url || '')}"></div>
          <div class="admin-campo"><label>Google Maps (URL)</label><input data-c="google_maps_url" value="${escapar(cfg.google_maps_url || '')}"></div>
          <div class="admin-campo"><label>Google Avaliações (URL)</label><input data-c="google_avaliacoes_url" value="${escapar(cfg.google_avaliacoes_url || '')}"></div>
          <div class="admin-campo"><label>Título SEO</label><input data-c="meta_title" value="${escapar(cfg.meta_title || '')}"></div>
          <div class="admin-campo campo-completo"><label>Descrição SEO</label><textarea data-c="meta_description" rows="2">${escapar(cfg.meta_description || '')}</textarea></div>

          <div class="admin-campo campo-completo">
            <label>Sobre nós — título</label>
            <input data-c="sobre_titulo" value="${escapar(cfg.sobre_titulo || '')}">
          </div>
          <div class="admin-campo campo-completo">
            <label>Sobre nós — texto</label>
            <textarea data-c="sobre_texto" rows="6">${escapar(cfg.sobre_texto || '')}</textarea>
            <div class="ajuda">Use uma linha em branco para separar parágrafos.</div>
          </div>
          <div class="admin-campo campo-completo">
            <label>Sobre nós — fotos exibidas na seção</label>
            <div class="grade-fotos-empresa">
              ${fotoCampo('sobre_imagem_1', 'Foto 1 (ao lado do texto)', 'PNG/JPG ou link da web. Deixe em branco para usar a foto padrão.')}
              ${fotoCampo('sobre_imagem_2', 'Foto 2 (destaque)', 'PNG/JPG ou link da web. Deixe em branco para usar a foto padrão.')}
            </div>
          </div>
          <div class="admin-campo campo-completo">
            <label>Diferenciais (um por linha)</label>
            <textarea id="cfg-diferenciais" rows="5">${escapar(diferenciais.join('\n'))}</textarea>
          </div>
        </div>
      </div>

      <div class="cartao-admin">
        <div class="cartao-topo">
          <div><h3>Horário de funcionamento</h3><p>Base de cálculo da agenda (o profissional precisa ter horário próprio também)</p></div>
        </div>
        <div class="tabela-wrap">
          <table class="tabela-admin">
            <thead><tr><th>Dia</th><th>Abre?</th><th>Abre às</th><th>Fecha às</th></tr></thead>
            <tbody>
              ${DIAS.map(d => {
                const h = horarios.find(x => Number(x.dia) === d.valor) || {};
                return `<tr>
                  <td class="principal">${d.rotulo}</td>
                  <td><input type="checkbox" data-h-abre="${d.valor}" ${h.abre ? 'checked' : ''} style="width:18px;height:18px;accent-color:#C75B7A"></td>
                  <td><input type="time" data-h-inicio="${d.valor}" value="${escapar(h.abre_as || '')}" ${h.abre ? '' : 'disabled'}></td>
                  <td><input type="time" data-h-fim="${d.valor}" value="${escapar(h.fecha_as || '')}" ${h.abre ? '' : 'disabled'}></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
        <p class="ajuda" style="margin-top:12px">Segunda e domingo costumam ficar desmarcados (fechado).</p>
      </div>

      <div class="cartao-admin">
        <div class="cartao-topo">
          <div><h3>Regras de agendamento</h3><p>Validadas pelo banco de dados em cada reserva</p></div>
        </div>
        <div class="grade-campos">
          <div class="admin-campo"><label>Tempo entre atendimentos (min)</label><input type="number" data-c="tempo_entre_atendimentos_min" value="${cfg.tempo_entre_atendimentos_min}"></div>
          <div class="admin-campo"><label>Antecedência mínima (horas)</label><input type="number" data-c="antecedencia_min_horas" value="${cfg.antecedencia_min_horas}"></div>
          <div class="admin-campo"><label>Antecedência máxima (dias)</label><input type="number" data-c="antecedencia_max_dias" value="${cfg.antecedencia_max_dias}"></div>
          <div class="admin-campo"><label>Intervalo dos horários (min)</label><input type="number" data-c="intervalo_slots_min" value="${cfg.intervalo_slots_min}"></div>
        </div>
      </div>`;

    // habilita/desabilita campos de hora conforme "abre"
    DIAS.forEach(d => {
      const chk = $(`[data-h-abre="${d.valor}"]`);
      chk?.addEventListener('change', () => {
        $(`[data-h-inicio="${d.valor}"]`).disabled = !chk.checked;
        $(`[data-h-fim="${d.valor}"]`).disabled = !chk.checked;
      });
    });

    // previa das fotos: arquivo escolhido ou link digitado
    ['sobre_imagem_1', 'sobre_imagem_2'].forEach(campo => {
      const input = $(`[data-upload="${campo}"]`);
      const previa = $(`[data-previa="${campo}"]`);
      const campoLink = $(`[data-c="${campo}"]`);

      input?.addEventListener('change', () => {
        const arquivo = input.files && input.files[0];
        if (!arquivo || !previa) return;
        previa.innerHTML = '';
        const img = document.createElement('img');
        img.src = URL.createObjectURL(arquivo);
        previa.appendChild(img);
      });

      campoLink?.addEventListener('change', () => {
        const url = campoLink.value.trim();
        if (input) input.value = '';
        if (!previa) return;
        previa.innerHTML = url
          ? `<img src="${escapar(url)}" alt="">`
          : '<svg aria-hidden="true"><use href="#i-brilho"></use></svg>';
      });
    });

    $('#salvar-empresa')?.addEventListener('click', async () => {
      const btn = $('#salvar-empresa');
      btn.disabled = true;

      // valida as fotos antes de salvar
      const fotoRuim = ['sobre_imagem_1', 'sobre_imagem_2']
        .map(c => ({ c, v: ($(`[data-c="${c}"]`)?.value || '').trim() }))
        .find(x => !linkImagemValido(x.v));
      if (fotoRuim) {
        toast('Link de foto inválido. Cole um endereço começando com https:// ou apague o campo para usar a foto padrão.', 'erro');
        btn.disabled = false;
        return;
      }

      const dados = {};
      $$('[data-c]').forEach(el => {
        const c = el.dataset.c;
        dados[c] = el.type === 'number' ? Number(el.value) : el.value.trim();
      });

      const novosHorarios = DIAS.map(d => {
        const abre = $(`[data-h-abre="${d.valor}"]`).checked;
        return {
          dia: d.valor,
          abre,
          abre_as: abre ? ($(`[data-h-inicio="${d.valor}"]`).value || null) : null,
          fecha_as: abre ? ($(`[data-h-fim="${d.valor}"]`).value || null) : null
        };
      });
      dados.horarios = novosHorarios;
      dados.sobre_diferenciais = $('#cfg-diferenciais').value
        .split('\n').map(s => s.trim()).filter(Boolean);

      try {
        // envia as fotos escolhidas (arquivo substitui o link digitado)
        for (const campo of ['sobre_imagem_1', 'sobre_imagem_2']) {
          const arquivo = $(`[data-upload="${campo}"]`)?.files?.[0];
          if (!arquivo) continue;
          try {
            const r = await U.enviarImagem('banners', arquivo, 'sobre');
            dados[campo] = r.url;
            const inp = $(`[data-c="${campo}"]`);
            if (inp) inp.value = r.url;
          } catch (erroUpload) {
            throw new Error(`Não foi possível enviar a foto: ${erroUpload?.message || erroUpload}. Verifique se o arquivo é PNG/JPG.`);
          }
        }

        const { error } = await window.SB.from('configuracoes_empresa').update(dados).eq('id', cfg.id);
        if (error) throw new Error(error.message);
        toast('Configurações salvas.', 'sucesso');
      } catch (e) {
        toast(e.message || 'Não foi possível salvar.', 'erro');
      } finally {
        btn.disabled = false;
      }
    });
  };

  /* --------------------------------------------------------------- SITE */
  E.site = async function (alvo) {
    alvo.innerHTML = '<div class="cartao-admin"><div class="admin-carregando">Carregando configurações...</div></div>';

    const { data, error } = await window.SB.from('configuracoes_site').select('*').order('chave');
    if (error) throw new Error(error.message);
    const linhas = data || [];
    const mapa = {};
    linhas.forEach(l => { mapa[l.chave] = l.valor; });

    const secoesAtivas = mapa.secoes_ativas || {};
    const barra = mapa.barra_promocional || {};
    const zap = mapa.whatsapp_flutuante || {};
    const hero = Array.isArray(mapa.hero_diferenciais) ? mapa.hero_diferenciais : [];
    const catsTrab = Array.isArray(mapa.categorias_trabalhos) ? mapa.categorias_trabalhos : [];

    alvo.innerHTML = `
      <div class="cartao-admin">
        <div class="cartao-topo">
          <div><h3>Seções ativas da página inicial</h3><p>Desmarque para ocultar uma seção do site</p></div>
          <button class="btn btn-primario" type="button" id="salvar-site">Salvar</button>
        </div>
        <div class="lista-checkbox" style="max-height:none">
          ${['servicos', 'profissionais', 'sobre', 'galeria', 'trabalhos', 'avaliacoes', 'produtos', 'contato']
            .map(s => `<label><input type="checkbox" data-secao="${s}" ${secoesAtivas[s] !== false ? 'checked' : ''}> ${s}</label>`)
            .join('')}
        </div>
        <div class="ajuda" style="margin-top:10px">A seção <b>produtos</b> controla a loja: desmarcada, o catálogo fica oculto no site.</div>
      </div>

      <div class="cartao-admin">
        <div class="cartao-topo"><div><h3>Barra promocional (topo do site)</h3><p>Mensagem curta exibida acima do menu</p></div></div>
        <div class="grade-campos">
          <div class="admin-campo"><label>Mensagem</label><input id="barra-mensagem" value="${escapar(barra.mensagem || '')}"></div>
          <div class="admin-campo"><label>Link (opcional)</label><input id="barra-link" value="${escapar(barra.link || '')}" placeholder="/agendar"></div>
          <div class="admin-campo">
            <label>Exibir</label>
            <label class="admin-check"><input type="checkbox" id="barra-ativo" ${barra.ativo !== false ? 'checked' : ''}> Barra visível no site</label>
          </div>
        </div>
      </div>

      <div class="cartao-admin">
        <div class="cartao-topo"><div><h3>Botão flutuante de WhatsApp</h3></div></div>
        <label class="admin-check" style="max-width:340px">
          <input type="checkbox" id="zap-ativo" ${zap.ativo !== false ? 'checked' : ''}> Exibir botão do WhatsApp
        </label>
      </div>

      <div class="cartao-admin">
        <div class="cartao-topo"><div><h3>Diferenciais do hero</h3><p>Um por linha, exibidos sob os botões do banner</p></div></div>
        <textarea id="hero-diferenciais" class="area-codigo" style="min-height:130px">${escapar(hero.join('\n'))}</textarea>
      </div>

      <div class="cartao-admin">
        <div class="cartao-topo"><div><h3>Categorias de trabalhos (filtros da galeria)</h3><p>Uma por linha — ex.: Cabelos, Coloração, Manicure</p></div></div>
        <textarea id="cats-trabalhos" class="area-codigo" style="min-height:130px">${escapar(catsTrab.join('\n'))}</textarea>
      </div>

      <div class="cartao-admin">
        <div class="cartao-topo"><div><h3>Descrição do rodapé</h3></div></div>
        <textarea id="rodape-descricao" rows="3" class="area-codigo" style="min-height:90px">${escapar(mapa.rodape_descricao || '')}</textarea>
      </div>

      ${linhas.filter(l => !['secoes_ativas', 'barra_promocional', 'whatsapp_flutuante', 'hero_diferenciais', 'categorias_trabalhos', 'rodape_descricao'].includes(l.chave)).map(l => `
        <div class="cartao-admin">
          <div class="cartao-topo"><div><h3>${escapar(l.chave)}</h3><p>Valor JSON</p></div></div>
          <textarea class="area-codigo" data-json="${escapar(l.chave)}">${escapar(JSON.stringify(l.valor, null, 2))}</textarea>
        </div>`).join('')}`;

    $('#salvar-site')?.addEventListener('click', async () => {
      const btn = $('#salvar-site');
      btn.disabled = true;

      const secoes = {};
      $$('[data-secao]').forEach(i => { secoes[i.dataset.secao] = i.checked; });

      const atualizacoes = [
        { chave: 'secoes_ativas', valor: secoes },
        { chave: 'barra_promocional', valor: { mensagem: $('#barra-mensagem').value.trim(), link: $('#barra-link').value.trim(), ativo: $('#barra-ativo').checked } },
        { chave: 'whatsapp_flutuante', valor: { ativo: $('#zap-ativo').checked } },
        { chave: 'hero_diferenciais', valor: $('#hero-diferenciais').value.split('\n').map(s => s.trim()).filter(Boolean) },
        { chave: 'categorias_trabalhos', valor: $('#cats-trabalhos').value.split('\n').map(s => s.trim()).filter(Boolean) },
        { chave: 'rodape_descricao', valor: $('#rodape-descricao').value.trim() }
      ];

      // demais campos JSON avulsos
      $$('[data-json]').forEach(ta => {
        try {
          atualizacoes.push({ chave: ta.dataset.json, valor: JSON.parse(ta.value) });
        } catch {
          toast(`JSON inválido em "${ta.dataset.json}".`, 'erro');
        }
      });

      try {
        for (const a of atualizacoes) {
          const { error } = await window.SB.from('configuracoes_site')
            .upsert({ chave: a.chave, valor: a.valor, atualizado_em: new Date().toISOString() });
          if (error) throw new Error(error.message);
        }
        toast('Configurações do site salvas.', 'sucesso');
      } catch (e) {
        toast(e.message || 'Não foi possível salvar.', 'erro');
      } finally {
        btn.disabled = false;
      }
    });
  };

  /* ----------------------------------------------------------- WHATSAPP */
  E.whatsapp = async function (alvo) {
    const { data, error } = await window.SB.from('configuracoes_whatsapp').select('*').limit(1);
    if (error) throw new Error(error.message);
    const cfg = data && data[0];

    if (!cfg) {
      alvo.innerHTML = '<div class="cartao-admin"><div class="vazio-admin"><strong>Nenhuma configuração</strong>Rode a migration 006_dados_iniciais.sql.</div></div>';
      return;
    }

    alvo.innerHTML = `
      <div class="cartao-admin">
        <div class="cartao-topo">
          <div><h3>WhatsApp do salão</h3><p>Mensagens usadas nos botões de contato</p></div>
          <button class="btn btn-primario" type="button" id="salvar-zap">Salvar</button>
        </div>
        <div class="grade-campos">
          <div class="admin-campo"><label>Número (só dígitos, com DDD e 55)</label>
            <input id="zap-numero" value="${escapar(cfg.numero || '')}" placeholder="551438158201"></div>
          <div class="admin-campo">
            <label>Ativo</label>
            <label class="admin-check"><input type="checkbox" id="zap-ativo" ${cfg.ativo ? 'checked' : ''}> Usar este número</label>
          </div>
          <div class="admin-campo campo-completo"><label>Mensagem de agendamento</label>
            <textarea id="zap-msg-ag" rows="4">${escapar(cfg.mensagem_agendamento || '')}</textarea></div>
          <div class="admin-campo campo-completo"><label>Mensagem de pedido</label>
            <textarea id="zap-msg-ped" rows="4">${escapar(cfg.mensagem_pedido || '')}</textarea></div>
        </div>
      </div>`;

    $('#salvar-zap')?.addEventListener('click', async () => {
      const btn = $('#salvar-zap');
      btn.disabled = true;
      try {
        const { error } = await window.SB.from('configuracoes_whatsapp').update({
          numero: $('#zap-numero').value.replace(/\D/g, ''),
          ativo: $('#zap-ativo').checked,
          mensagem_agendamento: $('#zap-msg-ag').value.trim(),
          mensagem_pedido: $('#zap-msg-ped').value.trim()
        }).eq('id', cfg.id);
        if (error) throw new Error(error.message);
        toast('Configurações salvas.', 'sucesso');
      } catch (e) {
        toast(e.message || 'Não foi possível salvar.', 'erro');
      } finally {
        btn.disabled = false;
      }
    });
  };

  /* ------------------------------------------------------------ HORARIOS */
  E.horarios = async function (alvo) {
    alvo.innerHTML = '<div class="cartao-admin"><div class="admin-carregando">Carregando horários...</div></div>';

    const [funcionarios, horarios] = await Promise.all([
      window.SB.from('funcionarios').select('*').order('ordem'),
      window.SB.from('horarios_funcionarios').select('*').order('dia_semana').order('hora_inicio')
    ]);
    if (funcionarios.error) throw new Error(funcionarios.error.message);

    const lista = funcionarios.data || [];
    const todos = horarios.data || [];

    if (!lista.length) {
      alvo.innerHTML = '<div class="cartao-admin"><div class="vazio-admin"><strong>Nenhum profissional cadastrado</strong>Cadastre em "Profissionais" antes de definir horários.</div></div>';
      return;
    }

    function desenhar() {
      alvo.innerHTML = `
        <div class="cartao-admin">
          <div class="cartao-topo">
            <div><h3>Horários de trabalho</h3><p>Cada profissional precisa de janelas de trabalho para liberar horários na agenda</p></div>
            <div style="display:flex; gap:10px; flex-wrap:wrap">
              <button class="btn btn-contorno" type="button" id="gerar-padrao">Gerar horário padrão</button>
              <button class="btn btn-primario" type="button" id="novo-horario">+ Novo horário</button>
            </div>
          </div>

          <div class="grade-horarios-admin">
            ${lista.map(f => {
              const seus = todos.filter(h => h.funcionario_id === f.id);
              return `
                <div class="cartao-horario">
                  <span class="cargo">${escapar(f.cargo || 'Profissional')}</span>
                  <h4>${escapar(f.nome)}</h4>
                  ${seus.length ? seus.map(h => `
                    <div class="linha-horario">
                      <span class="dia">${DIAS.find(d => d.valor === h.dia_semana)?.rotulo || h.dia_semana}</span>
                      <span class="faixa">
                        ${U.horaBR(h.hora_inicio)} – ${U.horaBR(h.hora_fim)}
                        ${h.intervalo_inicio ? `<div class="pausa">Pausa ${U.horaBR(h.intervalo_inicio)}–${U.horaBR(h.intervalo_fim)}</div>` : ''}
                      </span>
                      ${h.ativo === false ? '<span class="selo off">inativo</span>' : ''}
                      <button type="button" data-excluir-h="${h.id}">excluir</button>
                    </div>`).join('') : '<p class="ajuda">Nenhum horário definido — a agenda desta profissional está fechada.</p>'}
                </div>`;
            }).join('')}
          </div>
        </div>`;

      $('#novo-horario')?.addEventListener('click', () => formularioHorario(null, desenhar));
      $('#gerar-padrao')?.addEventListener('click', () => {
        confirmar('Gerar horário padrão',
          'Vai criar <b>terça a sábado, das 08h às 18h</b> com pausa das 12h às 13h para <b>todos os profissionais</b> que ainda não têm horários. Os horários já existentes não serão alterados.',
          async () => {
            const novos = [];
            lista.forEach(f => {
              if (todos.some(h => h.funcionario_id === f.id)) return;
              [2, 3, 4, 5, 6].forEach(d => {
                novos.push({
                  funcionario_id: f.id,
                  dia_semana: d,
                  hora_inicio: '08:00',
                  hora_fim: '18:00',
                  intervalo_inicio: '12:00',
                  intervalo_fim: '13:00',
                  ativo: true
                });
              });
            });
            if (!novos.length) throw new Error('Todos os profissionais já possuem horários.');
            const { error } = await window.SB.from('horarios_funcionarios').insert(novos);
            if (error) throw new Error(error.message);
            toast(`${novos.length} horários criados.`, 'sucesso');
            await E.horarios(alvo);
          });
      });

      $$('[data-excluir-h]').forEach(b => b.addEventListener('click', () => {
        confirmar('Excluir horário', 'Remover este horário de trabalho?', async () => {
          const { error } = await window.SB.from('horarios_funcionarios').delete().eq('id', b.dataset.excluirH);
          if (error) throw new Error(error.message);
          await E.horarios(alvo);
        });
      }));
    }

    function formularioHorario(registro, aoSalvar) {
      const h = registro || { funcionario_id: lista[0].id, dia_semana: 2, hora_inicio: '08:00', hora_fim: '18:00', intervalo_inicio: '', intervalo_fim: '', ativo: true };

      abrirModal(registro ? 'Editar horário' : 'Novo horário', `
        <div class="grade-campos">
          <div class="admin-campo campo-completo">
            <label>Profissional</label>
            <select id="h-funcionario">
              ${lista.map(f => `<option value="${f.id}"${f.id === h.funcionario_id ? ' selected' : ''}>${escapar(f.nome)}</option>`).join('')}
            </select>
          </div>
          <div class="admin-campo">
            <label>Dia da semana</label>
            <select id="h-dia">
              ${DIAS.map(d => `<option value="${d.valor}"${d.valor === Number(h.dia_semana) ? ' selected' : ''}>${d.rotulo}</option>`).join('')}
            </select>
          </div>
          <div class="admin-campo">
            <label>Ativo</label>
            <label class="admin-check"><input type="checkbox" id="h-ativo" ${h.ativo !== false ? 'checked' : ''}> Horário em uso</label>
          </div>
          <div class="admin-campo"><label>Começa às</label><input type="time" id="h-inicio" value="${escapar(U.horaBR(h.hora_inicio))}"></div>
          <div class="admin-campo"><label>Termina às</label><input type="time" id="h-fim" value="${escapar(U.horaBR(h.hora_fim))}"></div>
          <div class="admin-campo"><label>Pausa — começa</label><input type="time" id="h-pausa-inicio" value="${escapar(U.horaBR(h.intervalo_inicio))}"></div>
          <div class="admin-campo"><label>Pausa — termina</label><input type="time" id="h-pausa-fim" value="${escapar(U.horaBR(h.intervalo_fim))}"></div>
        </div>`, [
        { rotulo: 'Cancelar', classe: 'btn-contorno', aoClicar: fecharModal },
        {
          rotulo: 'Salvar', classe: 'btn btn-primario', aoClicar: async () => {
            const dados = {
              funcionario_id: $('#h-funcionario').value,
              dia_semana: Number($('#h-dia').value),
              hora_inicio: $('#h-inicio').value,
              hora_fim: $('#h-fim').value,
              intervalo_inicio: $('#h-pausa-inicio').value || null,
              intervalo_fim: $('#h-pausa-fim').value || null,
              ativo: $('#h-ativo').checked
            };
            if (!dados.hora_inicio || !dados.hora_fim) { toast('Informe início e fim.', 'erro'); return; }
            if (dados.intervalo_inicio && !dados.intervalo_fim) { toast('Complete a pausa ou deixe os dois em branco.', 'erro'); return; }

            try {
              const { error } = registro
                ? await window.SB.from('horarios_funcionarios').update(dados).eq('id', registro.id)
                : await window.SB.from('horarios_funcionarios').insert(dados);
              if (error) throw new Error(error.message);
              toast('Horário salvo.', 'sucesso');
              fecharModal();
              await aoSalvar();
            } catch (e) {
              toast(e.message || 'Não foi possível salvar.', 'erro');
            }
          }
        }
      ]);
    }

    desenhar();
  };

  /* --------------------------------------------------------------- AGENDA */
  E.agenda = async function (alvo, secao) {
    const estado = { status: 'todos', data: '', funcionario: '' };

    alvo.innerHTML = `
      <div class="cartao-admin">
        <div class="cartao-topo">
          <div><h3>Agenda</h3><p>Gerencie os agendamentos recebidos pelo site</p></div>
          <button class="btn btn-contorno" type="button" id="recarregar-agenda">Atualizar</button>
        </div>
        <div class="agenda-filtros">
          <select id="f-status">
            <option value="todos">Todos os status</option>
            <option value="pendente">Pendentes</option>
            <option value="confirmado">Confirmados</option>
            <option value="concluido">Concluídos</option>
            <option value="cancelado">Cancelados</option>
          </select>
          <input type="date" id="f-data" title="Filtrar por data">
          <input type="search" id="f-busca" placeholder="Cliente, telefone ou serviço..." style="min-width:230px">
        </div>
        <div id="area-agenda"><div class="admin-carregando">Carregando agendamentos...</div></div>
      </div>`;

    async function carregar() {
      let q = window.SB.from('agendamentos').select('*').order('data', { ascending: false }).order('horario');
      if (estado.status !== 'todos') q = q.eq('status', estado.status);
      if (estado.data) q = q.eq('data', estado.data);

      const { data, error } = await q;
      if (error) throw new Error(error.message);

      let lista = data || [];
      const termo = estado.busca?.trim().toLowerCase();
      if (termo) {
        lista = lista.filter(a =>
          [a.nome_cliente, a.telefone, a.servico_nome, a.funcionario_nome]
            .some(v => String(v || '').toLowerCase().includes(termo))
        );
      }

      const area = $('#area-agenda');
      if (!lista.length) {
        area.innerHTML = '<div class="vazio-admin"><strong>Nenhum agendamento encontrado</strong>Ajuste os filtros ou aguarde novas reservas.</div>';
        return;
      }

      area.innerHTML = `<div class="grade-agenda">
        ${lista.map(a => `
          <div class="cartao-agenda s-${a.status}">
            <div style="display:flex; justify-content:space-between; align-items:baseline; gap:10px">
              <span class="hora">${U.horaBR(a.horario)}</span>
              <span class="secundario">${U.dataBR(a.data)}</span>
            </div>
            <span class="cliente">${escapar(a.nome_cliente)}</span>
            <span class="detalhe">${escapar(a.servico_nome)} · ${a.duracao_min} min${a.funcionario_nome ? ` · ${escapar(a.funcionario_nome)}` : ''}</span>
            <span class="detalhe">${escapar(a.telefone)}${a.valor != null ? ` · ${U.moeda(a.valor)}` : ''}</span>
            ${a.observacao ? `<span class="detalhe">Obs.: ${escapar(a.observacao)}</span>` : ''}
            ${a.motivo_cancelamento ? `<span class="detalhe">Cancelado: ${escapar(a.motivo_cancelamento)}</span>` : ''}
            <div class="linha-status">
              <span class="selo ${a.status}">${escapar(a.status)}</span>
              <div class="acoes-agenda">
                ${a.status === 'pendente' ? `<button class="btn-mini primario" data-conf="${a.id}">Confirmar</button>` : ''}
                ${['pendente', 'confirmado'].includes(a.status) ? `
                  <button class="btn-mini" data-conc="${a.id}">Concluir</button>
                  <button class="btn-mini" data-reag="${a.id}">Reagendar</button>
                  <button class="btn-mini perigo" data-canc="${a.id}">Cancelar</button>` : ''}
                <a class="btn-mini" target="_blank" rel="noopener" data-zap-cliente
                   href="https://wa.me/55${U.digitos(a.telefone)}?text=${encodeURIComponent(`Olá ${a.nome_cliente}! Sobre seu agendamento na Bella's Cabeleireiros em ${U.dataBR(a.data)} às ${U.horaBR(a.horario)}...`)}">Zap</a>
              </div>
            </div>
          </div>`).join('')}
      </div>`;

      const mudar = async (id, dados, msg) => {
        const { error } = await window.SB.from('agendamentos').update(dados).eq('id', id);
        if (error) { toast(error.message, 'erro'); return; }
        toast(msg, 'sucesso');
        await carregar();
      };

      $$('[data-conf]').forEach(b => b.addEventListener('click', () =>
        mudar(b.dataset.conf, { status: 'confirmado', confirmado_em: new Date().toISOString() }, 'Agendamento confirmado.')));

      $$('[data-conc]').forEach(b => b.addEventListener('click', () =>
        mudar(b.dataset.conc, { status: 'concluido', concluido_em: new Date().toISOString() }, 'Agendamento concluído.')));

      $$('[data-canc]').forEach(b => b.addEventListener('click', () => {
        const ag = lista.find(x => x.id === b.dataset.canc);
        abrirModal('Cancelar agendamento', `
          <p style="font-size:.93rem; color:var(--cinza); line-height:1.7">
            Cancelar o agendamento de <b>${escapar(ag.nome_cliente)}</b> em
            <b>${U.dataBR(ag.data)}</b> às <b>${U.horaBR(ag.horario)}</b>?
          </p>
          <div class="admin-campo" style="margin-top:16px">
            <label>Motivo do cancelamento</label>
            <input id="motivo-cancel" placeholder="Ex.: cliente desistiu">
          </div>`, [
          { rotulo: 'Voltar', classe: 'btn-contorno', aoClicar: fecharModal },
          {
            rotulo: 'Cancelar agendamento', classe: 'btn btn-primario', aoClicar: async () => {
              const motivo = $('#motivo-cancel').value.trim();
              if (!motivo) { toast('Informe o motivo.', 'erro'); return; }
              fecharModal();
              await mudar(ag.id, { status: 'cancelado', motivo_cancelamento: motivo }, 'Agendamento cancelado.');
            }
          }
        ]);
      }));

      $$('[data-reag]').forEach(b => b.addEventListener('click', () => {
        const ag = lista.find(x => x.id === b.dataset.reag);
        abrirModal('Reagendar', `
          <p style="font-size:.93rem; color:var(--cinza); line-height:1.7">
            Escolha uma nova data e horário para <b>${escapar(ag.nome_cliente)}</b>
            (${escapar(ag.servico_nome)}).
          </p>
          <div class="grade-campos" style="margin-top:14px">
            <div class="admin-campo"><label>Nova data</label><input type="date" id="reag-data" min="${new Date().toISOString().slice(0, 10)}"></div>
            <div class="admin-campo"><label>Horário</label>
              <select id="reag-hora"><option value="">Escolha a data primeiro</option></select></div>
          </div>`, [
          { rotulo: 'Cancelar', classe: 'btn-contorno', aoClicar: fecharModal },
          {
            rotulo: 'Reagendar', classe: 'btn btn-primario', aoClicar: async () => {
              const data = $('#reag-data').value;
              const hora = $('#reag-hora').value;
              if (!data || !hora) { toast('Escolha data e horário.', 'erro'); return; }
              const { data: res, error } = await window.SB.rpc('reagendar_agendamento', {
                p_agendamento_id: ag.id,
                p_data: data,
                p_horario: `${hora}:00`
              });
              if (error) { toast(error.message, 'erro'); return; }
              if (!res || res.ok !== true) { toast((res && res.erro) || 'Não foi possível reagendar.', 'erro'); return; }
              fecharModal();
              toast('Agendamento reagendado.', 'sucesso');
              await carregar();
            }
          }
        ]);

        $('#reag-data')?.addEventListener('change', async e => {
          const sel = $('#reag-hora');
          sel.innerHTML = '<option value="">Carregando...</option>';
          try {
            const horarios = await window.SB.rpc('obter_horarios_disponiveis', {
              p_funcionario_id: ag.funcionario_id,
              p_servico_id: ag.servico_id,
              p_data: e.target.value,
              p_duracao_min: ag.duracao_min,
              p_excluir_agendamento_id: ag.id
            });
            const lista2 = horarios.data || [];
            sel.innerHTML = lista2.length
              ? lista2.map(h => `<option value="${U.horaBR(h.horario)}">${U.horaBR(h.horario)}</option>`).join('')
              : '<option value="">Nenhum horário livre nesta data</option>';
          } catch {
            sel.innerHTML = '<option value="">Erro ao carregar horários</option>';
          }
        });
      }));
    }

    $('#recarregar-agenda')?.addEventListener('click', carregar);
    $('#f-status')?.addEventListener('change', e => { estado.status = e.target.value; carregar(); });
    $('#f-data')?.addEventListener('change', e => { estado.data = e.target.value; carregar(); });
    $('#f-busca')?.addEventListener('input', e => { estado.busca = e.target.value; carregar(); });

    await carregar();
  };

  /* -------------------------------------------------------------- GALERIAS */
  E.galerias = async function (alvo) {
    let galeriaAtiva = null;

    async function listar() {
      const { data, error } = await window.SB.from('galerias').select('*').order('ordem');
      if (error) throw new Error(error.message);
      const lista = data || [];

      alvo.innerHTML = `
        <div class="cartao-admin">
          <div class="cartao-topo">
            <div><h3>Galerias</h3><p>Espaço do salão e trabalhos realizados</p></div>
            <button class="btn btn-primario" type="button" id="nova-galeria">+ Nova galeria</button>
          </div>
          ${lista.length ? `
          <div class="tabela-wrap">
            <table class="tabela-admin">
              <thead><tr><th>Título</th><th>Tipo</th><th>Ordem</th><th>Ativa</th><th class="acoes">Ações</th></tr></thead>
              <tbody>
                ${lista.map(g => `
                  <tr>
                    <td class="principal">${escapar(g.titulo)}<div class="secundario">${escapar(g.slug)}</div></td>
                    <td>${g.tipo === 'espaco' ? 'Espaço do salão' : 'Trabalhos'}</td>
                    <td>${g.ordem}</td>
                    <td>${g.ativo ? '<span class="selo ok">Sim</span>' : '<span class="selo off">Não</span>'}</td>
                    <td class="acoes">
                      <button class="btn-mini primario" data-imagens="${g.id}">Imagens</button>
                      <button class="btn-mini" data-editar-g="${g.id}">Editar</button>
                      <button class="btn-mini perigo" data-excluir-g="${g.id}">Excluir</button>
                    </td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>` : '<div class="vazio-admin"><strong>Nenhuma galeria</strong>Rode a migration 006 para criar as galerias padrão.</div>'}
        </div>
        <div id="area-imagens"></div>`;

      $('#nova-galeria')?.addEventListener('click', () => formularioGaleria(null, listar));
      $$('[data-editar-g]').forEach(b => b.addEventListener('click', () =>
        formularioGaleria(lista.find(g => g.id === b.dataset.editarG), listar)));
      $$('[data-excluir-g]').forEach(b => b.addEventListener('click', () => {
        const g = lista.find(x => x.id === b.dataset.excluirG);
        confirmar('Excluir galeria', `Excluir <b>${escapar(g.titulo)}</b> e todas as imagens?`, async () => {
          const { error } = await window.SB.from('galerias').delete().eq('id', g.id);
          if (error) throw new Error(error.message);
          toast('Galeria excluída.', 'sucesso');
          await listar();
        });
      }));
      $$('[data-imagens]').forEach(b => b.addEventListener('click', () => {
        galeriaAtiva = lista.find(g => g.id === b.dataset.imagens);
        mostrarImagens();
      }));
    }

    function formularioGaleria(registro, aoSalvar) {
      const g = registro || { titulo: '', slug: '', tipo: 'espaco', descricao: '', ordem: 0, ativo: true };
      abrirModal(registro ? 'Editar galeria' : 'Nova galeria', `
        <div class="grade-campos">
          <div class="admin-campo"><label>Título</label><input id="g-titulo" value="${escapar(g.titulo)}"></div>
          <div class="admin-campo"><label>Slug</label><input id="g-slug" value="${escapar(g.slug)}" placeholder="gerado automaticamente"></div>
          <div class="admin-campo"><label>Tipo</label>
            <select id="g-tipo">
              <option value="espaco"${g.tipo === 'espaco' ? ' selected' : ''}>Espaço do salão</option>
              <option value="trabalhos"${g.tipo === 'trabalhos' ? ' selected' : ''}>Trabalhos realizados</option>
            </select></div>
          <div class="admin-campo"><label>Ordem</label><input type="number" id="g-ordem" value="${g.ordem}"></div>
          <div class="admin-campo campo-completo"><label>Descrição</label><textarea id="g-desc" rows="3">${escapar(g.descricao || '')}</textarea></div>
          <div class="admin-campo"><label>Ativa</label>
            <label class="admin-check"><input type="checkbox" id="g-ativo" ${g.ativo ? 'checked' : ''}> Exibir no site</label></div>
        </div>
        <div class="ajuda" style="margin-top:14px">Esta janela cadastra os <b>dados da galeria</b> (título, tipo, ordem).
          Para <b>adicionar as fotos</b>, feche esta janela e clique no botão <b>Imagens</b> na linha da galeria.</div>`, [
        { rotulo: 'Cancelar', classe: 'btn-contorno', aoClicar: fecharModal },
        {
          rotulo: 'Salvar', classe: 'btn btn-primario', aoClicar: async () => {
            const dados = {
              titulo: $('#g-titulo').value.trim(),
              slug: $('#g-slug').value.trim() || slugificar($('#g-titulo').value),
              tipo: $('#g-tipo').value,
              descricao: $('#g-desc').value.trim(),
              ordem: Number($('#g-ordem').value) || 0,
              ativo: $('#g-ativo').checked
            };
            if (!dados.titulo) { toast('Informe o título.', 'erro'); return; }
            try {
              const { error } = registro
                ? await window.SB.from('galerias').update(dados).eq('id', registro.id)
                : await window.SB.from('galerias').insert(dados);
              if (error) throw new Error(error.message);
              toast('Galeria salva.', 'sucesso');
              fecharModal();
              await aoSalvar();
            } catch (e) { toast(e.message, 'erro'); }
          }
        }
      ]);
    }

    async function mostrarImagens() {
      const area = $('#area-imagens');
      area.innerHTML = `
        <div class="cartao-admin">
          <div class="cartao-topo">
            <div><h3>Imagens — ${escapar(galeriaAtiva.titulo)}</h3><p>Fotos exibidas na seção do site</p></div>
            <div style="display:flex; gap:10px">
              <button class="btn btn-contorno" type="button" id="voltar-galerias">Voltar</button>
              <button class="btn btn-primario" type="button" id="nova-imagem">+ Nova imagem</button>
            </div>
          </div>
          <div id="lista-imagens"><div class="admin-carregando">Carregando imagens...</div></div>
        </div>`;

      $('#voltar-galerias')?.addEventListener('click', () => { area.innerHTML = ''; });
      $('#nova-imagem')?.addEventListener('click', () => formularioImagem(null));

      const { data, error } = await window.SB.from('imagens_galeria')
        .select('*').eq('galeria_id', galeriaAtiva.id).order('ordem');
      if (error) throw new Error(error.message);
      const imagens = data || [];

      const listaEl = $('#lista-imagens');
      listaEl.innerHTML = imagens.length ? `
        <div class="tabela-wrap">
          <table class="tabela-admin">
            <thead><tr><th>Imagem</th><th>Título</th><th>Categoria</th><th>Ordem</th><th>Ativa</th><th class="acoes">Ações</th></tr></thead>
            <tbody>
              ${imagens.map(i => `
                <tr>
                  <td><img class="mini-img" src="${escapar(i.imagem_url)}" alt=""></td>
                  <td class="principal">${escapar(i.titulo)}<div class="secundario">${escapar((i.descricao || '').slice(0, 50))}</div></td>
                  <td>${escapar(i.categoria || '—')}</td>
                  <td>${i.ordem}</td>
                  <td>${i.ativo ? '<span class="selo ok">Sim</span>' : '<span class="selo off">Não</span>'}</td>
                  <td class="acoes">
                    <button class="btn-mini" data-editar-i="${i.id}">Editar</button>
                    <button class="btn-mini perigo" data-excluir-i="${i.id}">Excluir</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>` : '<div class="vazio-admin"><strong>Nenhuma imagem</strong>Clique em "Nova imagem" para adicionar fotos.</div>';

      $$('[data-editar-i]').forEach(b => b.addEventListener('click', () =>
        formularioImagem(imagens.find(i => i.id === b.dataset.editarI))));
      $$('[data-excluir-i]').forEach(b => b.addEventListener('click', () => {
        const img = imagens.find(x => x.id === b.dataset.excluirI);
        confirmar('Excluir imagem', `Remover <b>${escapar(img.titulo)}</b>?`, async () => {
          const { error } = await window.SB.from('imagens_galeria').delete().eq('id', img.id);
          if (error) throw new Error(error.message);
          toast('Imagem excluída.', 'sucesso');
          await mostrarImagens();
        });
      }));

      function formularioImagem(registro) {
        const i = registro || { titulo: '', descricao: '', categoria: '', imagem_url: '', ordem: 0, ativo: true };
        abrirModal(registro ? 'Editar imagem' : 'Nova imagem', `
          <div class="grade-campos">
            <div class="admin-campo"><label>Título</label><input id="i-titulo" value="${escapar(i.titulo)}"></div>
            <div class="admin-campo"><label>Categoria (para os filtros)</label><input id="i-categoria" value="${escapar(i.categoria || '')}" placeholder="Ex.: Cabelos"></div>
            <div class="admin-campo campo-completo"><label>Descrição</label><textarea id="i-desc" rows="3">${escapar(i.descricao || '')}</textarea></div>
            <div class="admin-campo campo-completo">
              <label>Imagem *</label>
              <div class="upload-imagem">
                <span class="previa" data-previa="img">${i.imagem_url ? `<img src="${escapar(i.imagem_url)}">` : '<svg aria-hidden="true"><use href="#i-brilho"></use></svg>'}</span>
                <div class="acoes-upload">
                  <label class="btn btn-contorno btn-pequeno" style="cursor:pointer">
                    Enviar arquivo <input type="file" accept="image/*" id="i-arquivo" style="display:none">
                  </label>
                  <input type="url" class="link-imagem" id="i-link" value="${escapar(i.imagem_url || '')}"
                    placeholder="https://... (ou cole o link da imagem)" spellcheck="false">
                  <span class="ajuda">Envie um PNG/JPG <b>ou</b> cole um link da web. O arquivo enviado substitui o link.</span>
                </div>
              </div>
            </div>
            <div class="admin-campo"><label>Ordem</label><input type="number" id="i-ordem" value="${i.ordem}"></div>
            <div class="admin-campo"><label>Ativa</label>
              <label class="admin-check"><input type="checkbox" id="i-ativo" ${i.ativo ? 'checked' : ''}> Exibir no site</label></div>
          </div>`, [
          { rotulo: 'Cancelar', classe: 'btn-contorno', aoClicar: fecharModal },
          {
            rotulo: 'Salvar', classe: 'btn btn-primario', aoClicar: async () => {
              const botao = $$('#admin-modal-acoes .btn')[1];
              botao.disabled = true;
              try {
                const link = $('#i-link').value.trim();
                if (!linkImagemValido(link)) {
                  toast('Link da imagem inválido. Cole um endereço começando com https:// ou apague o campo.', 'erro');
                  botao.disabled = false;
                  return;
                }

                const arquivo = $('#i-arquivo').files[0];
                let url = i.imagem_url;
                if (arquivo) {
                  try {
                    const r = await U.enviarImagem('galeria', arquivo, galeriaAtiva.slug || 'galeria');
                    url = r.url;
                    $('#i-link').value = r.url;
                  } catch (erroUpload) {
                    throw new Error(`Não foi possível enviar a imagem: ${erroUpload?.message || erroUpload}. Verifique se o arquivo é PNG/JPG.`);
                  }
                } else if (link) {
                  url = link;
                }
                const dados = {
                  galeria_id: galeriaAtiva.id,
                  titulo: $('#i-titulo').value.trim(),
                  descricao: $('#i-desc').value.trim(),
                  categoria: $('#i-categoria').value.trim() || null,
                  imagem_url: url,
                  ordem: Number($('#i-ordem').value) || 0,
                  ativo: $('#i-ativo').checked
                };
                if (!dados.titulo || !dados.imagem_url) { toast('Título e imagem são obrigatórios.', 'erro'); botao.disabled = false; return; }

                const { error } = registro
                  ? await window.SB.from('imagens_galeria').update(dados).eq('id', registro.id)
                  : await window.SB.from('imagens_galeria').insert(dados);
                if (error) throw new Error(error.message);
                toast('Imagem salva.', 'sucesso');
                fecharModal();
                await mostrarImagens();
              } catch (e) {
                toast(e.message || 'Não foi possível salvar.', 'erro');
                botao.disabled = false;
              }
            }
          }
        ]);

        $('#i-arquivo')?.addEventListener('change', e => {
          const arquivo = e.target.files[0];
          if (!arquivo) return;
          const previa = $('[data-previa="img"]');
          previa.innerHTML = '';
          const img = document.createElement('img');
          img.src = URL.createObjectURL(arquivo);
          previa.appendChild(img);
        });

        // link digitado: mostra a previa e descarta eventual arquivo escolhido
        $('#i-link')?.addEventListener('change', e => {
          const url = e.target.value.trim();
          $('#i-arquivo').value = '';
          const previa = $('[data-previa="img"]');
          if (!previa) return;
          previa.innerHTML = url
            ? `<img src="${escapar(url)}" alt="">`
            : '<svg aria-hidden="true"><use href="#i-brilho"></use></svg>';
        });
      }
    }

    await listar();
  };

  /* --------------------------------------------------------------- PEDIDOS */
  E.pedidos = async function (alvo) {
    alvo.innerHTML = `
      <div class="cartao-admin">
        <div class="cartao-topo">
          <div><h3>Pedidos</h3><p>Pedidos recebidos pelo site</p></div>
          <button class="btn btn-contorno" type="button" id="recarregar-pedidos">Atualizar</button>
        </div>
        <div id="area-pedidos"><div class="admin-carregando">Carregando pedidos...</div></div>
      </div>`;

    async function carregar() {
      const { data, error } = await window.SB.from('pedidos')
        .select('*').order('criado_em', { ascending: false });
      if (error) throw new Error(error.message);
      const pedidos = data || [];
      const area = $('#area-pedidos');

      if (!pedidos.length) {
        area.innerHTML = '<div class="vazio-admin"><strong>Nenhum pedido recebido</strong>Os pedidos feitos no carrinho do site aparecerão aqui.</div>';
        return;
      }

      area.innerHTML = `
        <div class="tabela-wrap">
          <table class="tabela-admin">
            <thead><tr><th>Pedido</th><th>Cliente</th><th>Pagamento</th><th>Recebimento</th><th class="num">Total</th><th>Status</th><th class="acoes">Ações</th></tr></thead>
            <tbody>
              ${pedidos.map(p => `
                <tr>
                  <td class="principal">${escapar(p.numero_pedido)}<div class="secundario">${U.dataHoraBR(p.criado_em)}</div></td>
                  <td>${escapar(p.cliente_nome)}<div class="secundario">${escapar(p.cliente_telefone)}</div></td>
                  <td>${escapar({ pix: 'PIX', dinheiro: 'Dinheiro', debito: 'Débito', credito: 'Crédito' }[p.forma_pagamento] || p.forma_pagamento)}${p.troco_para ? `<div class="secundario">troco p/ ${U.moeda(p.troco_para)}</div>` : ''}</td>
                  <td>${p.modalidade_entrega === 'entrega' ? 'Entrega' : 'Retirada'}</td>
                  <td class="num"><b>${U.moeda(p.total)}</b></td>
                  <td>
                    <select data-status-pedido="${p.id}" style="padding:7px 10px; border-radius:9px; border:1.5px solid rgba(33,23,25,.14); font-family:inherit; font-size:.8rem">
                      ${['recebido', 'em_preparacao', 'entregue', 'cancelado'].map(s =>
                        `<option value="${s}"${p.status === s ? ' selected' : ''}>${s.replace('_', ' ')}</option>`).join('')}
                    </select>
                  </td>
                  <td class="acoes"><button class="btn-mini" data-ver="${p.id}">Detalhes</button></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`;

      $$('[data-status-pedido]').forEach(sel => sel.addEventListener('change', async () => {
        const { error } = await window.SB.from('pedidos')
          .update({ status: sel.value }).eq('id', sel.dataset.statusPedido);
        if (error) { toast(error.message, 'erro'); return; }
        toast('Status atualizado.', 'sucesso');
      }));

      $$('[data-ver]').forEach(b => b.addEventListener('click', async () => {
        const pedido = pedidos.find(p => p.id === b.dataset.ver);
        const { data: itens } = await window.SB.from('itens_pedidos')
          .select('*').eq('pedido_id', pedido.id).order('nome_produto');

        abrirModal(`Pedido ${pedido.numero_pedido}`, `
          <div class="grade-campos">
            <div class="admin-campo"><label>Cliente</label><div>${escapar(pedido.cliente_nome)}</div></div>
            <div class="admin-campo"><label>Telefone</label><div>${escapar(pedido.cliente_telefone)}</div></div>
            ${pedido.cliente_email ? `<div class="admin-campo"><label>E-mail</label><div>${escapar(pedido.cliente_email)}</div></div>` : ''}
            <div class="admin-campo"><label>Recebimento</label><div>${pedido.modalidade_entrega === 'entrega' ? 'Entrega' : 'Retirada no salão'}</div></div>
            <div class="admin-campo campo-completo"><label>Observação</label><div>${escapar(pedido.observacao || '—')}</div></div>
          </div>
          <table class="tabela-admin" style="margin-top:18px">
            <thead><tr><th>Produto</th><th class="num">Qtd</th><th class="num">Unitário</th><th class="num">Subtotal</th></tr></thead>
            <tbody>
              ${(itens || []).map(i => `
                <tr>
                  <td>${escapar(i.nome_produto)}</td>
                  <td class="num">${i.quantidade}</td>
                  <td class="num">${U.moeda(i.preco_unitario)}</td>
                  <td class="num">${U.moeda(i.subtotal)}</td>
                </tr>`).join('')}
              <tr><td colspan="3" class="num"><b>Total</b></td><td class="num"><b>${U.moeda(pedido.total)}</b></td></tr>
            </tbody>
          </table>`, [
          { rotulo: 'Fechar', classe: 'btn-contorno', aoClicar: fecharModal }
        ]);
      }));
    }

    $('#recarregar-pedidos')?.addEventListener('click', carregar);
    await carregar();
  };

  /* --------------------------------------------------------------- BACKUP */
  E.backup = async function (alvo) {
    alvo.innerHTML = `
      <div class="cartao-admin">
        <div class="cartao-topo">
          <div><h3>Exportar backup</h3><p>Gerar um arquivo JSON com todos os dados do site</p></div>
        </div>
        <div class="backup-acoes">
          <button class="btn btn-primario" type="button" id="btn-exportar">Gerar e baixar backup</button>
          <button class="btn btn-contorno" type="button" id="btn-ver-json">Ver conteúdo na tela</button>
        </div>
        <textarea class="area-codigo" id="json-backup" placeholder="O conteúdo do backup aparece aqui — ou cole um backup para restaurar." style="min-height:260px"></textarea>
      </div>

      <div class="cartao-admin">
        <div class="cartao-topo">
          <div><h3>Restaurar backup</h3><p>Substitui os dados atuais pelos do arquivo colado</p></div>
        </div>
        <div class="backup-acoes">
          <label class="btn btn-contorno" style="cursor:pointer">
            Carregar arquivo .json
            <input type="file" accept="application/json" id="arquivo-backup" style="display:none">
          </label>
          <button class="btn btn-primario" type="button" id="btn-restaurar">Restaurar backup</button>
        </div>
        <div class="aviso-perigo">
          <strong>Atenção</strong>
          A restauração valida todas as tabelas ANTES de alterar qualquer coisa e
          roda de forma transacional: ou aplica tudo, ou não aplica nada.
          Recomendamos exportar um backup antes de restaurar outro.
        </div>
      </div>

      <div class="cartao-admin">
        <div class="cartao-topo"><div><h3>Histórico de backups</h3></div></div>
        <div id="historico-backup"><div class="admin-carregando">Carregando histórico...</div></div>
      </div>`;

    async function token() {
      const { data } = await window.SB.auth.getSession();
      return data.session?.access_token;
    }

    async function gerar() {
      const resposta = await fetch('/api/backup', {
        headers: { Authorization: `Bearer ${await token()}` }
      });
      const dados = await resposta.json().catch(() => ({}));
      if (!resposta.ok) {
        throw new Error(dados.erro
          || (resposta.status === 404
            ? 'Endpoint /api/backup indisponível — as funções rodam apenas na Vercel (ou com `vercel dev`).'
            : `Falha ao exportar (HTTP ${resposta.status}).`));
      }
      return dados;
    }

    $('#btn-exportar')?.addEventListener('click', async () => {
      const btn = $('#btn-exportar');
      btn.disabled = true;
      btn.textContent = 'Gerando...';
      try {
        const dados = await gerar();
        $('#json-backup').value = JSON.stringify(dados.dados, null, 2);
        const blob = new Blob([JSON.stringify(dados.dados, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = dados.arquivo;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        toast('Backup gerado e baixado.', 'sucesso');
        await carregarHistorico();
      } catch (e) {
        toast(e.message, 'erro');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Gerar e baixar backup';
      }
    });

    $('#btn-ver-json')?.addEventListener('click', async () => {
      try {
        const dados = await gerar();
        $('#json-backup').value = JSON.stringify(dados.dados, null, 2);
        toast('Conteúdo carregado na tela.', 'sucesso');
      } catch (e) { toast(e.message, 'erro'); }
    });

    $('#arquivo-backup')?.addEventListener('change', e => {
      const arquivo = e.target.files[0];
      if (!arquivo) return;
      const leitor = new FileReader();
      leitor.onload = () => { $('#json-backup').value = leitor.result; };
      leitor.readAsText(arquivo);
    });

    $('#btn-restaurar')?.addEventListener('click', () => {
      let dados;
      try {
        dados = JSON.parse($('#json-backup').value);
      } catch {
        toast('O conteúdo do campo não é um JSON válido.', 'erro');
        return;
      }
      confirmar('Restaurar backup',
        'Isto vai <b>substituir os dados atuais</b> pelos dados do arquivo. Deseja continuar?',
        async () => {
          const resposta = await fetch('/api/backup', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${await token()}`
            },
            body: JSON.stringify({ dados })
          });
          const res = await resposta.json().catch(() => ({}));
          if (!resposta.ok) {
            throw new Error(res.erro
              || (resposta.status === 404
                ? 'Endpoint /api/backup indisponível — as funções rodam apenas na Vercel (ou com `vercel dev`).'
                : `Falha ao restaurar (HTTP ${resposta.status}).`));
          }
          toast('Backup restaurado com sucesso!', 'sucesso');
          await carregarHistorico();
        });
    });

    async function carregarHistorico() {
      const { data, error } = await window.SB.from('backups_historico')
        .select('id, tipo, arquivo_nome, criado_em, tamanho_bytes')
        .order('criado_em', { ascending: false }).limit(12);
      const area = $('#historico-backup');
      if (error) {
        area.innerHTML = '<div class="vazio-admin"><strong>Sem histórico disponível</strong></div>';
        return;
      }
      const lista = data || [];
      area.innerHTML = lista.length ? `
        <table class="tabela-admin">
          <thead><tr><th>Data</th><th>Tipo</th><th>Arquivo</th><th class="num">Tamanho</th></tr></thead>
          <tbody>
            ${lista.map(h => `
              <tr>
                <td>${U.dataHoraBR(h.criado_em)}</td>
                <td><span class="selo ${h.tipo === 'export' ? 'ok' : 'pendente'}">${h.tipo === 'export' ? 'Exportação' : 'Restauração'}</span></td>
                <td>${escapar(h.arquivo_nome || '—')}</td>
                <td class="num">${h.tamanho_bytes ? `${Math.round(h.tamanho_bytes / 1024)} KB` : '—'}</td>
              </tr>`).join('')}
          </tbody>
        </table>` : '<div class="vazio-admin"><strong>Nenhum backup registrado</strong>Exporte seu primeiro backup.</div>';
    }

    await carregarHistorico();
  };

  /* -------------------------------------------------------------- USUARIOS */
  E.usuarios = async function (alvo) {
    alvo.innerHTML = `
      <div class="cartao-admin">
        <div class="cartao-topo">
          <div><h3>Usuários do painel</h3><p>Administradores gerenciam tudo; profissionais veem apenas a própria agenda</p></div>
          <button class="btn btn-primario" type="button" id="novo-usuario">+ Novo usuário</button>
        </div>
        <div class="lista-usuarios" id="lista-usuarios"><div class="admin-carregando">Carregando usuários...</div></div>
      </div>`;

    async function carregar() {
      const token = (await window.SB.auth.getSession()).data.session?.access_token;
      const area = $('#lista-usuarios');

      let resposta;
      try {
        resposta = await fetch('/api/admin-users', { headers: { Authorization: `Bearer ${token}` } });
      } catch {
        area.innerHTML = `<div class="vazio-admin"><strong>API indisponível</strong>
          As funções em <code>/api</code> rodam apenas na Vercel (ou com <code>vercel dev</code>).
          Localmente elas não existem.</div>`;
        return;
      }

      const dados = await resposta.json().catch(() => ({}));

      if (!resposta.ok) {
        const detalhe = dados.erro
          || (resposta.status === 404
            ? 'Endpoint não encontrado — as funções em /api rodam apenas na Vercel (ou com `vercel dev`).'
            : `HTTP ${resposta.status}`);
        area.innerHTML = `<div class="vazio-admin"><strong>Não foi possível listar</strong>${escapar(detalhe)}</div>`;
        return;
      }

      const usuarios = dados.usuarios || [];
      area.innerHTML = usuarios.length ? usuarios.map(u => {
        const iniciais = (u.nome || u.email || '?').slice(0, 2).toUpperCase();
        return `
          <div class="usuario-linha">
            <span class="usuario-avatar">${escapar(iniciais)}</span>
            <span class="usuario-info">
              <b>${escapar(u.nome || '(sem nome)')}</b>
              <span>${escapar(u.email)} · último acesso: ${u.ultimo_acesso ? U.dataHoraBR(u.ultimo_acesso) : 'nunca'}</span>
            </span>
            <span class="selo ${u.papel === 'admin' ? 'ok' : 'off'}">${u.papel === 'admin' ? 'Administrador' : 'Profissional'}</span>
            <span class="selo ${u.ativo ? 'ok' : 'cancelado'}">${u.ativo ? 'Ativo' : 'Desativado'}</span>
            <span style="display:flex; gap:8px">
              <button class="btn-mini" data-papel="${u.id}" data-valor="${u.papel}">${u.papel === 'admin' ? 'Rebaixar' : 'Tornar admin'}</button>
              <button class="btn-mini perigo" data-desativar="${u.id}" data-valor="${u.ativo}">${u.ativo ? 'Desativar' : 'Reativar'}</button>
            </span>
          </div>`;
      }).join('') : '<div class="vazio-admin"><strong>Nenhum usuário</strong></div>';

      $$('[data-papel]').forEach(b => b.addEventListener('click', async () => {
        const novo = b.dataset.valor === 'admin' ? 'profissional' : 'admin';
        const r = await enviarPATCH({ id: b.dataset.papel, papel: novo });
        if (r.ok) { toast('Papel atualizado.', 'sucesso'); await carregar(); }
        else toast(r.erro, 'erro');
      }));

      $$('[data-desativar]').forEach(b => b.addEventListener('click', async () => {
        const desativar = b.dataset.valor === 'true';
        const r = await enviarPATCH({ id: b.dataset.desativar, ativo: !desativar, desativado: desativar });
        if (r.ok) { toast(desativar ? 'Usuário desativado.' : 'Usuário reativado.', 'sucesso'); await carregar(); }
        else toast(r.erro, 'erro');
      }));
    }

    async function enviarPATCH(corpo) {
      const token = (await window.SB.auth.getSession()).data.session?.access_token;
      const resposta = await fetch('/api/admin-users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(corpo)
      });
      return resposta.json().catch(() => ({ ok: false, erro: 'Erro na requisição.' }));
    }

    $('#novo-usuario')?.addEventListener('click', () => {
      abrirModal('Novo usuário do painel', `
        <div class="grade-campos">
          <div class="admin-campo campo-completo"><label>Nome</label><input id="u-nome" placeholder="Nome completo"></div>
          <div class="admin-campo"><label>E-mail</label><input type="email" id="u-email" placeholder="seu@email.com"></div>
          <div class="admin-campo"><label>Senha</label><input type="password" id="u-senha" placeholder="mínimo 8 caracteres"></div>
          <div class="admin-campo"><label>Papel</label>
            <select id="u-papel">
              <option value="admin">Administrador</option>
              <option value="profissional">Profissional</option>
            </select></div>
        </div>`, [
        { rotulo: 'Cancelar', classe: 'btn-contorno', aoClicar: fecharModal },
        {
          rotulo: 'Criar usuário', classe: 'btn btn-primario', aoClicar: async () => {
            const token = (await window.SB.auth.getSession()).data.session?.access_token;
            const resposta = await fetch('/api/admin-users', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({
                nome: $('#u-nome').value.trim(),
                email: $('#u-email').value.trim(),
                senha: $('#u-senha').value,
                papel: $('#u-papel').value
              })
            });
            const dados = await resposta.json().catch(() => ({}));
            if (!resposta.ok) { toast(dados.erro || 'Não foi possível criar.', 'erro'); return; }
            toast('Usuário criado.', 'sucesso');
            fecharModal();
            await carregar();
          }
        }
      ]);
    });

    await carregar();
  };

  /* ======================================================================
     INICIO
     ==================================================================== */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
