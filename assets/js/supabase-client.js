/* ============================================================================
   BELLA'S CABELEIREIROS - CONEXAO COM O SUPABASE (FRONTEND)
   ----------------------------------------------------------------------------
   Usa somente a chave PUBLICA (publishable). Todo o acesso a dados
   administrativos passa pelas politicas RLS definidas no banco.
   ========================================================================== */

(function () {
  const cfg = window.BELLA_CONFIG || {};

  if (!window.supabase) {
    console.error('[Bella] Biblioteca supabase-js nao carregada.');
    window.SB = null;
    return;
  }

  if (!cfg.SUPABASE_URL || !cfg.SUPABASE_PUBLISHABLE_KEY) {
    console.error('[Bella] Configure assets/js/config.js antes de usar o site.');
    window.SB = null;
    return;
  }

  window.SB = window.supabase.createClient(
    cfg.SUPABASE_URL,
    cfg.SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      },
      global: {
        headers: { 'x-application-name': 'bellas-cabeleireiros' }
      }
    }
  );
})();

/* ---------------------------------------------------------------------------
   WHATSAPP OFICIAL (carregado do banco em todas as paginas)
   ----------------------------------------------------------------------------
   Fonte de verdade: secao "WhatsApp" do painel (configuracoes_whatsapp).
   Se estiver desativada ou vazia, usa o campo WhatsApp das Configuracoes da
   Empresa. So em ultimo caso cai para o valor fixo de config.js.
   ------------------------------------------------------------------------- */
window.BELLA_ZAP = { numero: null, msgAgendamento: '', msgPedido: '' };

window.bellaZapPronto = (async function () {
  if (!window.SB) return null;
  try {
    const [zap, empresa] = await Promise.all([
      window.SB.from('configuracoes_whatsapp')
        .select('numero, ativo, mensagem_agendamento, mensagem_pedido').limit(1),
      window.SB.from('configuracoes_empresa').select('whatsapp, telefone').limit(1)
    ]);

    const cfgZap = zap.data && zap.data[0];
    const cfgEmpresa = empresa.data && empresa.data[0];

    let numero = '';
    if (cfgZap && cfgZap.ativo && cfgZap.numero) numero = cfgZap.numero;
    else if (cfgEmpresa && cfgEmpresa.whatsapp) numero = cfgEmpresa.whatsapp;

    const digitos = String(numero || '').replace(/\D/g, '');
    if (!digitos) return null;

    window.BELLA_ZAP.numero = digitos.startsWith('55') ? digitos : `55${digitos}`;
    window.BELLA_ZAP.telefone = (cfgEmpresa && cfgEmpresa.telefone) || null;
    window.BELLA_ZAP.msgAgendamento = (cfgZap && cfgZap.mensagem_agendamento) || '';
    window.BELLA_ZAP.msgPedido = (cfgZap && cfgZap.mensagem_pedido) || '';

    // aplica nos botoes da pagina (main.js pode ainda nao ter carregado)
    window.BellaZap?.(window.BELLA_ZAP.numero, window.BELLA_ZAP.telefone);
    return window.BELLA_ZAP.numero;
  } catch (e) {
    console.warn('[Bella] Nao foi possivel ler o numero de WhatsApp:', e?.message || e);
    return null;
  }
})();

/* ---------------------------------------------------------------------------
   Helpers compartilhados do site
   ------------------------------------------------------------------------- */
window.bellaUtil = {

  /* Consulta simples com filtros opcionais */
  async select(tabela, colunas, opcoes) {
    if (!window.SB) throw new Error('Supabase nao configurado');
    opcoes = opcoes || {};
    let q = window.SB.from(tabela).select(colunas || '*');

    if (opcoes.igual) {
      for (const [campo, valor] of Object.entries(opcoes.igual)) q = q.eq(campo, valor);
    }
    if (opcoes.igualEm) {
      for (const [campo, valores] of Object.entries(opcoes.igualEm)) q = q.in(campo, valores);
    }
    if (opcoes.nulo !== undefined) {
      for (const campo of [].concat(opcoes.nulo)) q = q.is(campo, null);
    }
    if (opcoes.ordenar) {
      const [campo, direcao] = opcoes.ordenar.split(':');
      q = q.order(campo, { ascending: direcao !== 'desc' });
    }
    if (opcoes.limite) q = q.limit(opcoes.limite);

    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },

  /* Chamada a funcoes do banco */
  async rpc(nome, params) {
    if (!window.SB) throw new Error('Supabase nao configurado');
    const { data, error } = await window.SB.rpc(nome, params || {});
    if (error) throw error;
    return data;
  },

  /* Sessao atual (usada pelo painel administrativo) */
  async sessao() {
    if (!window.SB) return null;
    const { data } = await window.SB.auth.getSession();
    return data ? data.session : null;
  },

  /* Upload de imagem no Supabase Storage */
  async enviarImagem(bucket, arquivo, nomePasta) {
    if (!window.SB) throw new Error('Supabase nao configurado');
    const extensao = (arquivo.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const nome = `${nomePasta || 'img'}/${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${extensao}`;
    const { error } = await window.SB.storage.from(bucket).upload(nome, arquivo, {
      cacheControl: '3600',
      upsert: false,
      contentType: arquivo.type || undefined
    });
    if (error) throw error;
    const { data } = window.SB.storage.from(bucket).getPublicUrl(nome);
    return { caminho: nome, url: data.publicUrl };
  },

  /* Remove imagem do Storage a partir da URL publica */
  async removerImagem(bucket, url) {
    if (!window.SB || !url) return;
    const marcador = `/storage/v1/object/public/${bucket}/`;
    const i = url.indexOf(marcador);
    if (i === -1) return;
    const caminho = decodeURIComponent(url.slice(i + marcador.length));
    await window.SB.storage.from(bucket).remove([caminho]);
  },

  /* ---------------------------------------------------------- FORMATTOS */

  moeda(valor) {
    const n = Number(valor);
    if (!isFinite(n)) return '—';
    return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  },

  /* Formata a linha de preco conforme o tipo cadastrado */
  linhaPreco(preco, precoTipo) {
    if (precoTipo === 'sob_consulta' || preco === null || preco === undefined) {
      return { principal: 'Sob consulta', rotulo: 'Preço' };
    }
    if (precoTipo === 'a_partir') {
      return { principal: this.moeda(preco), rotulo: 'A partir de' };
    }
    return { principal: this.moeda(preco), rotulo: 'Preço' };
  },

  dataBR(dataISO) {
    if (!dataISO) return '';
    const [ano, mes, dia] = String(dataISO).slice(0, 10).split('-').map(Number);
    if (!ano || !mes || !dia) return '';
    return `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`;
  },

  dataExtenso(dataISO) {
    if (!dataISO) return '';
    const d = new Date(`${String(dataISO).slice(0, 10)}T12:00:00`);
    if (isNaN(d)) return '';
    return d.toLocaleDateString('pt-BR', {
      weekday: 'long', day: '2-digit', month: 'long', year: 'numeric'
    });
  },

  horaBR(hora) {
    if (!hora) return '';
    return String(hora).slice(0, 5);
  },

  dataHoraBR(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  },

  /* Remove tudo que nao for digito */
  digitos(valor) {
    return String(valor || '').replace(/\D/g, '');
  },

  /* Monta o link wa.me com mensagem preenchida */
  linkWhatsApp(numero, mensagem) {
    const alvo = window.bellaUtil.digitos(numero)
      || (window.BELLA_ZAP || {}).numero
      || window.bellaUtil.digitos(
        (window.BELLA_CONFIG || {}).WHATSAPP_NUMERO
      );
    const base = alvo.startsWith('55') ? alvo : `55${alvo}`;
    const texto = encodeURIComponent(mensagem || '');
    return `https://wa.me/${base}${texto ? `?text=${texto}` : ''}`;
  },

  /* Preenche os marcadores {chave} de uma mensagem template.
     Retorna string vazia se nao houver template (o chamador usa o texto padrao). */
  preencher(modelo, valores) {
    const tpl = String(modelo || '').trim();
    if (!tpl) return '';
    return tpl.replace(/\{(\w+)\}/g, (marca, chave) => {
      const v = valores && valores[chave];
      return v === undefined || v === null || v === '' ? marca : String(v);
    });
  },

  /* Escapa HTML para exibir dados vindos do banco com seguranca */
  escapar(valor) {
    return String(valor == null ? '' : valor)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  /* Renderiza estrelas de nota (1 a 5) */
  estrelas(nota) {
    const n = Math.max(0, Math.min(5, Math.round(Number(nota) || 0)));
    let html = '';
    for (let i = 1; i <= 5; i++) {
      html += i <= n
        ? '<svg class="estrela" aria-hidden="true"><use href="#i-estrela"></use></svg>'
        : '<svg class="estrela vazia" aria-hidden="true"><use href="#i-estrela-vazia"></use></svg>';
    }
    return html;
  },

  /* Contagem do carrinho (localStorage permitido para carrinho) */
  contarCarrinho() {
    try {
      const itens = JSON.parse(localStorage.getItem('bella_cart') || '[]');
      return itens.reduce((soma, i) => soma + (Number(i.quantidade) || 0), 0);
    } catch { return 0; }
  },

  atualizarBadgeCarrinho() {
    const n = window.bellaUtil.contarCarrinho();
    const novo = n > 0 ? `(${n})` : '';
    // Fase 5: pop de feedback so quando o numero muda (transform, 200ms)
    const aplicar = (el, valor) => {
      if (!el || el.textContent === valor) return;
      el.textContent = valor;
      if (!valor) return;
      el.classList.remove('badge-pop');
      void el.offsetWidth; // reinicia a animacao
      el.classList.add('badge-pop');
    };
    document.querySelectorAll('[data-carrinho-badge]').forEach(el => aplicar(el, novo));
    aplicar(document.getElementById('carrinho-contagem-topo'), novo);
  }
};

/* Atualiza o ano do rodape automaticamente */
document.addEventListener('DOMContentLoaded', () => {
  const ano = document.getElementById('ano-atual');
  if (ano) ano.textContent = String(new Date().getFullYear());
  window.bellaUtil.atualizarBadgeCarrinho();
});
