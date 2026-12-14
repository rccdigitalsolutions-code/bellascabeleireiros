/* ============================================================================
   POST /api/orders  -  Registra um pedido de produtos
   ----------------------------------------------------------------------------
   - Valida e limpa os dados recebidos.
   - Chama a funcao criar_pedido (precos lidos SEMPRE no banco).
   - Devolve o pedido completo (itens incluidos) para o comprovante.
   ========================================================================== */

import { adminClient, json, lerCorpo, exigirMetodo, tratarErro } from './_lib.js';

export default async function handler(req, res) {
  if (!exigirMetodo(req, res, 'POST')) return;

  try {
    const corpo = await lerCorpo(req, 5);

    const itens = Array.isArray(corpo.itens) ? corpo.itens : [];
    if (!itens.length) {
      return json(res, 400, { erro: 'O carrinho esta vazio.' });
    }

    const formaPagamento = String(corpo.forma_pagamento || 'pix').toLowerCase();
    if (!['pix', 'dinheiro', 'debito', 'credito'].includes(formaPagamento)) {
      return json(res, 400, { erro: 'Forma de pagamento invalida.' });
    }

    const modalidade = String(corpo.modalidade_entrega || 'retirada').toLowerCase();
    if (!['retirada', 'entrega'].includes(modalidade)) {
      return json(res, 400, { erro: 'Modalidade de entrega invalida.' });
    }

    const troco = corpo.troco_para != null && corpo.troco_para !== ''
      ? Number(String(corpo.troco_para).replace(',', '.'))
      : null;
    if (formaPagamento === 'dinheiro' && (troco === null || !isFinite(troco) || troco <= 0)) {
      return json(res, 400, { erro: 'Informe o valor para troco.' });
    }

    const itensLimpos = itens.map(i => ({
      produto_id: String(i.produto_id || ''),
      quantidade: Number(i.quantidade) || 0
    })).filter(i => i.produto_id && i.quantidade > 0);

    if (!itensLimpos.length) {
      return json(res, 400, { erro: 'Nenhum produto valido no carrinho.' });
    }

    const sb = adminClient();

    const { data: resultado, error } = await sb.rpc('criar_pedido', {
      p_cliente_nome: String(corpo.cliente_nome || '').trim(),
      p_cliente_telefone: String(corpo.cliente_telefone || '').trim(),
      p_cliente_email: corpo.cliente_email ? String(corpo.cliente_email).trim() : null,
      p_forma_pagamento: formaPagamento,
      p_troco_para: formaPagamento === 'dinheiro' ? troco : null,
      p_modalidade_entrega: modalidade,
      p_observacao: corpo.observacao ? String(corpo.observacao).trim() : null,
      p_itens: itensLimpos
    });

    if (error) throw error;
    if (!resultado || resultado.ok !== true) {
      return json(res, 400, { erro: (resultado && resultado.erro) || 'Nao foi possivel registrar o pedido.' });
    }

    // Busca o pedido completo para montar o comprovante no navegador
    const { data: pedido, error: erroPedido } = await sb
      .from('pedidos')
      .select('*')
      .eq('id', resultado.id)
      .single();

    if (erroPedido) throw erroPedido;

    const { data: itensGravados, error: erroItens } = await sb
      .from('itens_pedidos')
      .select('*')
      .eq('pedido_id', resultado.id)
      .order('nome_produto');

    if (erroItens) throw erroItens;

    return json(res, 201, {
      ok: true,
      pedido,
      itens: itensGravados || [],
      resumo: {
        numero_pedido: resultado.numero_pedido,
        subtotal: resultado.subtotal,
        total: resultado.total
      }
    });
  } catch (erro) {
    return tratarErro(res, erro, 'orders');
  }
}
