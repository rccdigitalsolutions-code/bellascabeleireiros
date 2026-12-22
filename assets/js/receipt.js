/* ============================================================================ */
/*  BELLA'S CABELEIREIROS - COMPROVANTE DE VENDA                                */
/*  ----------------------------------------------------------------------------
/*  Exibe o comprovante, gera a mensagem para o WhatsApp, imprime e desenha
/*  uma versao em PNG no canvas para download.
/* ========================================================================== */

(function () {
  'use strict';

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const U = window.bellaUtil;

  const FORMAS = {
    pix: 'PIX',
    dinheiro: 'Dinheiro',
    debito: 'Cartão de débito',
    credito: 'Cartão de crédito'
  };
  const ENTREGAS = {
    retirada: 'Retirada no salão',
    entrega: 'Entrega (combinada pelo WhatsApp)'
  };

  let dadosAtuais = null;

  /* ------------------------------------------------------- MONTAGEM */
  function mostrar(contexto) {
    dadosAtuais = contexto;
    const { pedido, itens } = contexto;

    const linhas = itens.map(i => `
      <tr>
        <td>${U.escapar(i.nome_produto)}<br><small style="color:#756B6E">${U.moeda(i.preco_unitario)} × ${i.quantidade}</small></td>
        <td class="num">${U.moeda(i.subtotal)}</td>
      </tr>`).join('');

    const info = [
      ['Número do pedido', pedido.numero_pedido],
      ['Data', U.dataHoraBR(pedido.criado_em)],
      ['Cliente', pedido.cliente_nome],
      ['Telefone', pedido.cliente_telefone]
    ];
    if (pedido.cliente_email) info.push(['E-mail', pedido.cliente_email]);
    info.push(['Pagamento', FORMAS[pedido.forma_pagamento] || pedido.forma_pagamento]);
    if (pedido.forma_pagamento === 'dinheiro' && pedido.troco_para) {
      info.push(['Troco para', U.moeda(pedido.troco_para)]);
    }
    info.push(['Recebimento', ENTREGAS[pedido.modalidade_entrega] || pedido.modalidade_entrega]);
    info.push(['Status', 'Recebido - aguardando confirmação']);
    if (pedido.observacao) info.push(['Observação', pedido.observacao]);

    $('#comprovante-corpo').innerHTML = `
      <table class="comprovante-tabela">
        <thead><tr><th>Produto</th><th class="num">Valor</th></tr></thead>
        <tbody>${linhas}</tbody>
      </table>

      <div class="comprovante-info">
        ${info.map(([r, v]) => `<div><span>${U.escapar(r)}</span><b>${U.escapar(v)}</b></div>`).join('')}
      </div>

      <div class="comprovante-total">
        <span>Total do pedido</span>
        <b>${U.moeda(pedido.total)}</b>
      </div>`;

    // link do WhatsApp com o pedido pronto
    $('#comprovante-zap').href = montarMensagemZap(contexto);

    // alterna a visao
    $('#painel-carrinho').hidden = true;
    $('#painel-comprovante').hidden = false;
    // Fase 5: entrada do comprovante (reinicia a animacao se reabrir)
    const caixa = document.querySelector('#painel-comprovante .comprovante-caixa');
    if (caixa) {
      caixa.classList.remove('entra-painel');
      void caixa.offsetWidth;
      caixa.classList.add('entra-painel');
    }
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  function montarMensagemZap(c) {
    const { pedido, itens } = c;
    const linhas = itens.map(i => `• ${i.nome_produto} — ${i.quantidade}x ${U.moeda(i.preco_unitario)} = ${U.moeda(i.subtotal)}`);

    const pagamento = (FORMAS[pedido.forma_pagamento] || pedido.forma_pagamento) +
      (pedido.forma_pagamento === 'dinheiro' && pedido.troco_para ? ` (troco para ${U.moeda(pedido.troco_para)})` : '');
    const entrega = ENTREGAS[pedido.modalidade_entrega] || pedido.modalidade_entrega;

    // usa a mensagem personalizada do painel (secao WhatsApp) quando existir
    const modeloZap = U.preencher(window.BELLA_ZAP?.msgPedido, {
      numero: pedido.numero_pedido,
      nome: pedido.cliente_nome,
      telefone: pedido.cliente_telefone,
      itens: linhas.join('\n'),
      total: U.moeda(pedido.total),
      pagamento,
      entrega,
      observacao: pedido.observacao || ''
    });

    const texto = modeloZap || [
      'Olá! Gostaria de fazer este pedido pela Bella\'s Cabeleireiros:',
      '',
      `Pedido: ${pedido.numero_pedido}`,
      ...linhas,
      '',
      `Total: ${U.moeda(pedido.total)}`,
      `Pagamento: ${pagamento}`,
      `Recebimento: ${entrega}`,
      '',
      `Nome: ${pedido.cliente_nome}`,
      `Telefone: ${pedido.cliente_telefone}`,
      pedido.observacao ? `Observação: ${pedido.observacao}` : ''
    ].filter(Boolean).join('\n');

    return U.linkWhatsApp(null, texto);
  }

  /* ------------------------------------------------------- ACOES */
  $('#comprovante-imprimir')?.addEventListener('click', () => window.print());

  $('#comprovante-novo')?.addEventListener('click', () => {
    dadosAtuais = null;
    $('#painel-comprovante').hidden = true;
    $('#painel-carrinho').hidden = false;
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });

  $('#comprovante-zap')?.addEventListener('click', () => {
    window.bellaToast('Abrindo o WhatsApp com os dados do pedido...', 'sucesso');
  });

  $('#comprovante-png')?.addEventListener('click', () => {
    if (!dadosAtuais) return;
    try {
      const canvas = desenharComprovante(dadosAtuais);
      canvas.toBlob(blob => {
        if (!blob) { window.bellaToast('Não foi possível gerar o PNG.', 'erro'); return; }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `comprovante-${dadosAtuais.pedido.numero_pedido}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        window.bellaToast('Comprovante baixado.', 'sucesso');
      }, 'image/png');
    } catch (e) {
      console.error('[Bella] PNG:', e);
      window.bellaToast('Não foi possível gerar o PNG.', 'erro');
    }
  });

  /* ------------------------------------------------------- CANVAS */
  function desenharComprovante(c) {
    const { pedido, itens } = c;
    const LARGURA = 640;
    const MARGEM = 40;
    const escala = 2; // alta definicao

    // mede a altura necessaria
    const altura = 250 + itens.length * 46 + 330;

    const canvas = document.createElement('canvas');
    canvas.width = LARGURA * escala;
    canvas.height = altura * escala;
    const g = canvas.getContext('2d');
    g.scale(escala, escala);

    const titulo = 'Playfair Display, Georgia, serif';
    const texto = 'Montserrat, Arial, sans-serif';

    // fundo
    g.fillStyle = '#FFF9FA';
    g.fillRect(0, 0, LARGURA, altura);

    // cabecalho
    g.fillStyle = '#211719';
    g.fillRect(0, 0, LARGURA, 120);
    g.fillStyle = '#D5B16D';
    g.font = `600 12px ${texto}`;
    g.fillText('COMPROVANTE DE PEDIDO', MARGEM, 44);
    g.fillStyle = '#FFFFFF';
    g.font = `700 26px ${titulo}`;
    g.fillText("Bella's Cabeleireiros", MARGEM, 78);
    g.fillStyle = '#F8E3E7';
    g.font = `400 13px ${texto}`;
    g.fillText('Botucatu/SP · (14) 3815-8201', MARGEM, 102);

    let y = 160;

    // dados do pedido
    g.fillStyle = '#211719';
    g.font = `700 13px ${texto}`;
    g.fillText(`Pedido ${pedido.numero_pedido}`, MARGEM, y);
    g.fillStyle = '#756B6E';
    g.font = `400 12px ${texto}`;
    g.fillText(U.dataHoraBR(pedido.criado_em), MARGEM + 240, y);
    y += 30;

    // itens
    g.strokeStyle = 'rgba(33,23,25,.15)';
    g.beginPath(); g.moveTo(MARGEM, y - 14); g.lineTo(LARGURA - MARGEM, y - 14); g.stroke();

    itens.forEach(item => {
      g.fillStyle = '#211719';
      g.font = `600 13px ${texto}`;
      g.fillText(item.nome_produto.slice(0, 34), MARGEM, y);
      g.fillStyle = '#756B6E';
      g.font = `400 11px ${texto}`;
      g.fillText(`${U.moeda(item.preco_unitario)} x ${item.quantidade}`, MARGEM, y + 17);
      g.fillStyle = '#211719';
      g.font = `600 13px ${texto}`;
      g.textAlign = 'right';
      g.fillText(U.moeda(item.subtotal), LARGURA - MARGEM, y);
      g.textAlign = 'left';
      y += 46;
    });

    // linha do total
    g.strokeStyle = '#211719';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(MARGEM, y - 6); g.lineTo(LARGURA - MARGEM, y - 6); g.stroke();
    g.lineWidth = 1;
    y += 24;

    g.fillStyle = '#211719';
    g.font = `700 13px ${texto}`;
    g.fillText('TOTAL', MARGEM, y);
    g.fillStyle = '#A83D60';
    g.font = `700 26px ${titulo}`;
    g.textAlign = 'right';
    g.fillText(U.moeda(pedido.total), LARGURA - MARGEM, y + 6);
    g.textAlign = 'left';
    y += 40;

    // informacoes
    const info = [
      ['Cliente', pedido.cliente_nome],
      ['Telefone', pedido.cliente_telefone],
      ['Pagamento', FORMAS[pedido.forma_pagamento] || pedido.forma_pagamento]
    ];
    if (pedido.forma_pagamento === 'dinheiro' && pedido.troco_para) {
      info.push(['Troco para', U.moeda(pedido.troco_para)]);
    }
    info.push(['Recebimento', ENTREGAS[pedido.modalidade_entrega] || pedido.modalidade_entrega]);
    info.push(['Status', 'Recebido - aguardando confirmação']);
    if (pedido.observacao) info.push(['Observação', pedido.observacao]);

    info.forEach(([rotulo, valor]) => {
      g.fillStyle = '#756B6E';
      g.font = `400 12px ${texto}`;
      g.fillText(rotulo, MARGEM, y);
      g.fillStyle = '#211719';
      g.font = `600 12px ${texto}`;
      g.textAlign = 'right';
      g.fillText(String(valor).slice(0, 46), LARGURA - MARGEM, y);
      g.textAlign = 'left';
      y += 26;
    });

    // rodape
    y += 16;
    g.fillStyle = '#F8E3E7';
    g.fillRect(0, y, LARGURA, altura - y);
    g.fillStyle = '#756B6E';
    g.font = `400 11px ${texto}`;
    g.fillText('Este comprovante registra um pedido enviado ao salão.', MARGEM, y + 30);
    g.fillText('Pagamento e entrega são combinados com a equipe Bella\'s.', MARGEM, y + 48);

    return canvas;
  }

  /* ------------------------------------------------------- API */
  window.BellaComprovante = { mostrar };
})();
