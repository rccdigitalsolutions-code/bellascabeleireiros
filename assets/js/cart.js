/* ============================================================================ */
/*  BELLA'S CABELEIREIROS - CARRINHO DE COMPRAS                                */
/*  ----------------------------------------------------------------------------
/*  O carrinho fica no localStorage (permitido para preferencias do visitante).
/*  Os PRECOS exibidos aqui sao apenas de exibicao: no pedido final o servidor
/*  recalcula tudo direto no banco (funcao criar_pedido).
/* ========================================================================== */

(function () {
  'use strict';

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const U = window.bellaUtil;
  const CHAVE = 'bella_cart';

  /* ------------------------------------------------------- TOAST */
  if (!window.bellaToast) {
    window.bellaToast = function (mensagem, tipo) {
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
      }, 3600);
    };
  }

  /* ------------------------------------------------------- DADOS */
  function ler() {
    try {
      const itens = JSON.parse(localStorage.getItem(CHAVE) || '[]');
      return Array.isArray(itens) ? itens : [];
    } catch { return []; }
  }

  function salvar(itens) {
    localStorage.setItem(CHAVE, JSON.stringify(itens));
    window.bellaUtil.atualizarBadgeCarrinho();
  }

  function precoUnitario(item) {
    const promo = item.preco_promocional;
    return promo != null && Number(promo) < Number(item.preco) ? Number(promo) : Number(item.preco);
  }

  function totais() {
    const itens = ler();
    const subtotal = itens.reduce((s, i) => s + precoUnitario(i) * (Number(i.quantidade) || 0), 0);
    return { itens, subtotal, quantidade: itens.reduce((s, i) => s + (Number(i.quantidade) || 0), 0) };
  }

  /* ------------------------------------------------------- ACOES */

  function adicionar(produto, botao) {
    const itens = ler();
    const existente = itens.find(i => i.id === produto.id);

    if (existente) {
      existente.quantidade = Math.min(999, (Number(existente.quantidade) || 0) + 1);
    } else {
      itens.push({
        id: produto.id,
        nome: produto.nome,
        preco: Number(produto.preco),
        preco_promocional: produto.preco_promocional != null ? Number(produto.preco_promocional) : null,
        imagem_url: produto.imagem_url || null,
        quantidade: 1
      });
    }

    salvar(itens);
    window.bellaToast(`"${produto.nome}" adicionado ao carrinho.`, 'sucesso');

    if (botao) {
      const textoOriginal = botao.textContent;
      botao.textContent = 'Adicionado ✓';
      botao.disabled = true;
      setTimeout(() => {
        botao.textContent = textoOriginal;
        botao.disabled = false;
      }, 1200);
    }
  }

  function remover(id) {
    salvar(ler().filter(i => i.id !== id));
    renderizar();
  }

  function definirQuantidade(id, quantidade) {
    const itens = ler();
    const item = itens.find(i => i.id === id);
    if (!item) return;
    const q = Math.max(0, Math.min(999, Number(quantidade) || 0));
    if (q === 0) {
      remover(id);
      return;
    }
    item.quantidade = q;
    salvar(itens);
    renderizar();
  }

  function limpar() {
    salvar([]);
    renderizar();
  }

  /* ------------------------------------------------------- RENDER */

  function renderizar() {
    const alvo = $('#lista-itens');
    const resumo = $('#totais');
    if (!alvo || !resumo) return;

    const { itens, subtotal, quantidade } = totais();

    window.bellaUtil.atualizarBadgeCarrinho();

    if (!itens.length) {
      alvo.innerHTML = `
        <div class="vazio">
          <strong>Seu carrinho está vazio</strong>
          Conheça os produtos disponíveis na loja do salão.
          <a class="btn btn-primario btn-pequeno" href="/#produtos" style="margin-top:16px">Ver produtos</a>
        </div>`;
      resumo.innerHTML = `
        <div class="total-linha"><span>Nenhum item</span><span>—</span></div>
        <div class="total-linha grande"><span>Total</span><b>${U.moeda(0)}</b></div>`;
      const btn = $('#finalizar-pedido');
      if (btn) btn.disabled = true;
      return;
    }

    const btn = $('#finalizar-pedido');
    if (btn) btn.disabled = false;

    alvo.innerHTML = itens.map(item => {
      const unitario = precoUnitario(item);
      const emPromo = item.preco_promocional != null && Number(item.preco_promocional) < Number(item.preco);
      const imagem = item.imagem_url
        ? `<img src="${U.escapar(item.imagem_url)}" alt="${U.escapar(item.nome)}" loading="lazy">`
        : '<svg aria-hidden="true"><use href="#i-sacola"></use></svg>';

      return `
        <div class="item-carrinho" data-id="${item.id}">
          <div class="item-carrinho-imagem">${imagem}</div>
          <div>
            <h3>${U.escapar(item.nome)}</h3>
            <span class="unitario">${U.moeda(unitario)} cada${emPromo ? ` · <s>${U.moeda(item.preco)}</s>` : ''}</span>
          </div>
          <div class="item-carrinho-dir">
            <span class="item-carrinho-total">${U.moeda(unitario * item.quantidade)}</span>
            <div class="quantidade">
              <button type="button" data-acao="menos" aria-label="Diminuir quantidade de ${U.escapar(item.nome)}"><svg aria-hidden="true"><use href="#i-menos"></use></svg></button>
              <input type="number" min="1" max="999" value="${item.quantidade}" data-acao="campo" aria-label="Quantidade de ${U.escapar(item.nome)}">
              <button type="button" data-acao="mais" aria-label="Aumentar quantidade de ${U.escapar(item.nome)}"><svg aria-hidden="true"><use href="#i-mais"></use></svg></button>
            </div>
            <button class="btn-remover" type="button" data-acao="remover"><svg aria-hidden="true"><use href="#i-lixo"></use></svg> Remover</button>
          </div>
        </div>`;
    }).join('');

    // eventos por item
    alvo.querySelectorAll('.item-carrinho').forEach(linha => {
      const id = linha.dataset.id;
      const item = ler().find(i => i.id === id);
      linha.querySelector('[data-acao="menos"]').addEventListener('click', () => definirQuantidade(id, item.quantidade - 1));
      linha.querySelector('[data-acao="mais"]').addEventListener('click', () => definirQuantidade(id, item.quantidade + 1));
      linha.querySelector('[data-acao="remover"]').addEventListener('click', () => remover(id));
      linha.querySelector('[data-acao="campo"]').addEventListener('change', e => definirQuantidade(id, e.target.value));
    });

    resumo.innerHTML = `
      <div class="total-linha"><span>Subtotal (${quantidade} ${quantidade === 1 ? 'item' : 'itens'})</span><span>${U.moeda(subtotal)}</span></div>
      <div class="total-linha"><span>Frete</span><span>A combinar</span></div>
      <div class="total-linha grande"><span>Total</span><b>${U.moeda(subtotal)}</b></div>
      <div class="resumo-dica">
        <strong>Pagamento</strong>
        PIX, dinheiro, débito ou crédito — as condições são combinadas com a equipe do salão.
      </div>`;
  }

  /* ------------------------------------------------------- API PAGINA */
  window.BellaCarrinho = {
    ler, salvar, adicionar, remover, definirQuantidade, limpar,
    totais, precoUnitario, renderizar
  };

  document.addEventListener('DOMContentLoaded', renderizar);
  if (document.readyState !== 'loading') renderizar();
})();
