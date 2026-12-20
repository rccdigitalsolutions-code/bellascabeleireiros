/* ============================================================================ */
/*  BELLA'S CABELEIREIROS - CHECKOUT (finalizar pedido)                        */
/*  ----------------------------------------------------------------------------
/*  Valida os dados no navegador e envia para /api/orders, que registra o
/*  pedido no banco com service_role (precos lidos no servidor).
/* ========================================================================== */

(function () {
  'use strict';

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const U = window.bellaUtil;

  /* ------------------------------------------------------- UI: RADIOS */
  function ligarRadios(grupoId) {
    const grupo = document.getElementById(grupoId);
    if (!grupo) return;
    grupo.querySelectorAll('.radio-cartao').forEach(radio => {
      const input = radio.querySelector('input');
      input.addEventListener('change', () => {
        grupo.querySelectorAll('.radio-cartao').forEach(r => r.classList.remove('selecionado'));
        radio.classList.add('selecionado');
        if (grupoId === 'grupo-pagamento') alternarTroco(input.value);
      });
    });
  }

  function alternarTroco(forma) {
    const campo = $('#campo-troco');
    if (campo) campo.hidden = forma !== 'dinheiro';
  }

  ligarRadios('grupo-pagamento');
  ligarRadios('grupo-entrega');

  /* ------------------------------------------------------- MASCARAS */
  const tel = $('#pedido-telefone');
  tel?.addEventListener('input', e => {
    const d = U.digitos(e.target.value).slice(0, 11);
    if (d.length <= 2) e.target.value = d.length ? `(${d}` : '';
    else if (d.length <= 6) e.target.value = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    else if (d.length <= 10) e.target.value = `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    else e.target.value = `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  });

  const troco = $('#pedido-troco');
  troco?.addEventListener('input', e => {
    e.target.value = e.target.value.replace(/[^\d,\.]/g, '');
  });

  /* ------------------------------------------------------- VALIDACAO */
  function erroCampo(input, mensagem) {
    const campo = input.closest('.campo');
    campo.classList.toggle('erro', !!mensagem);
    const alvo = campo.querySelector('.campo-mensagem');
    if (alvo) alvo.textContent = mensagem || '';
    return !mensagem;
  }

  function validar() {
    let ok = true;
    const nome = $('#pedido-nome');
    const telefone = $('#pedido-telefone');
    const email = $('#pedido-email');
    const consentimento = $('#pedido-consentimento');

    ok = erroCampo(nome, nome.value.trim().length < 3 ? 'Informe seu nome completo.' : '') && ok;
    ok = erroCampo(telefone, U.digitos(telefone.value).length < 10 ? 'Informe um telefone válido com DDD.' : '') && ok;

    if (email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
      ok = erroCampo(email, 'E-mail inválido.') && ok;
    } else erroCampo(email, '');

    const forma = document.querySelector('input[name="pagamento"]:checked')?.value;
    if (forma === 'dinheiro') {
      const valor = Number(String(troco.value).replace(/\./g, '').replace(',', '.'));
      ok = erroCampo(troco, !isFinite(valor) || valor <= 0 ? 'Informe o valor do troco.' : '') && ok;
    }

    const msgConsent = $('#erro-pedido-consentimento');
    if (!consentimento.checked) {
      msgConsent.textContent = 'É necessário autorizar o uso dos dados para continuar.';
      ok = false;
    } else {
      msgConsent.textContent = '';
    }

    return ok;
  }

  /* ------------------------------------------------------- ENVIO */
  const form = $('#form-checkout');

  form?.addEventListener('submit', async e => {
    e.preventDefault();

    const btn = $('#finalizar-pedido');
    const { itens, subtotal } = window.BellaCarrinho.totais();

    if (!itens.length) {
      window.bellaToast('Seu carrinho está vazio.', 'erro');
      return;
    }
    if (!validar()) {
      window.bellaToast('Confira os campos destacados.', 'erro');
      return;
    }
    if (btn.disabled) return;

    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    const textoOriginal = btn.textContent;
    btn.textContent = 'Enviando pedido...';

    const forma = document.querySelector('input[name="pagamento"]:checked').value;
    const entrega = document.querySelector('input[name="entrega"]:checked').value;

    const corpo = {
      cliente_nome: $('#pedido-nome').value.trim(),
      cliente_telefone: $('#pedido-telefone').value.trim(),
      cliente_email: $('#pedido-email').value.trim() || null,
      forma_pagamento: forma,
      troco_para: forma === 'dinheiro'
        ? Number(String(troco.value).replace(/\./g, '').replace(',', '.'))
        : null,
      modalidade_entrega: entrega,
      observacao: $('#pedido-observacao').value.trim() || null,
      itens: itens.map(i => ({ produto_id: i.id, quantidade: i.quantidade }))
    };

    try {
      const resposta = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(corpo)
      });

      const dados = await resposta.json().catch(() => ({}));

      if (!resposta.ok || dados.ok !== true) {
        const detalhe = dados.erro
          || 'O servidor de pedidos está indisponível — a função /api/orders roda na Vercel (ou com `vercel dev`).';
        window.bellaToast(detalhe, 'erro');
        return;
      }

      // sucesso: mostra o comprovante e limpa o carrinho
      window.BellaComprovante?.mostrar({
        pedido: dados.pedido,
        itens: dados.itens,
        subtotal,
        cliente: {
          nome: corpo.cliente_nome,
          telefone: corpo.cliente_telefone,
          email: corpo.cliente_email
        },
        pagamento: forma,
        troco: corpo.troco_para,
        entrega,
        observacao: corpo.observacao
      });

      window.BellaCarrinho.limpar();
      window.bellaToast('Pedido registrado com sucesso!', 'sucesso');
    } catch (erro) {
      console.error('[Bella] /api/orders:', erro);
      window.bellaToast('Falha de conexão. Tente novamente.', 'erro');
    } finally {
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
      btn.textContent = textoOriginal;
    }
  });
})();
