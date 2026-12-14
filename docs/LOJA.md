# Loja — Carrinho, Pedido e Comprovante

Fluxo de vendas pelo site, com finalização via **WhatsApp** (sem pagamento online).

---

## Como funciona

```
Catálogo (home)  →  Carrinho  →  Checkout  →  POST /api/orders  →  Comprovante  →  WhatsApp
     │                  │            │                │                  │
 produtos ativos   localStorage   validação     função SQL           imprime / PNG
   do Supabase      bella_cart     campos       criar_pedido         envia mensagem
```

### 1. Catálogo (`index.html` + `content.js`)

- Lista apenas `produtos` com `ativo = true`.
- Filtra por categoria (`categorias_produtos`).
- Mostra preço promocional quando `preco_promocional < preco` (com o antigo riscado).
- Botão **"Adicionar ao carrinho"**; produtos `esgotado` não podem ser adicionados.

### 2. Carrinho (`carrinho.html` + `cart.js`)

- Guardado em `localStorage` na chave **`bella_cart`** — persiste entre visitas,
  sem cadastro.
- Permite alterar quantidade, remover item e limpar o carrinho.
- Subtotal e total recalculados em tempo real (sem frete: valores são combinados
  na confirmação pelo salão).

### 3. Checkout (`checkout.js`)

Campos validados antes do envio (mensagens em português e destaque no campo):

| Campo | Regra |
|---|---|
| Nome | obrigatório |
| Telefone | obrigatório, formato com DDD |
| E-mail | opcional, formato válido se preenchido |
| Pagamento | PIX, dinheiro, débito ou crédito (radio) |
| Troco | aparece só quando o pagamento é **dinheiro**; valor > 0 |
| Recebimento | **Retirada no salão** ou **Entrega** |
| Observação | opcional (referência do endereço, horário preferido…) |
| Consentimento LGPD | obrigatório |

### 4. Envio (`POST /api/orders`)

Função serverless em `api/orders.js`:

1. valida método, corpo e presença da `SUPABASE_SERVICE_ROLE_KEY`;
2. chama a RPC **`criar_pedido`** no banco;
3. **os preços e a disponibilidade são lidos no banco**, nunca enviados pelo
   navegador — o total calculado pelo cliente é apenas informativo;
4. devolve o pedido completo com os itens para o comprovante.

O pedido nasce com **status `recebido`** e número sequencial (`numero_pedido`).

### 5. Comprovante (`receipt.js`)

Após o sucesso:

- exibe o comprovante na tela (número, data, itens, forma de pagamento, entrega e total);
- botão **Imprimir** (CSS `@media print` isola só o comprovante);
- botão **Baixar PNG** (desenha o comprovante em um `<canvas>`);
- botão **Enviar por WhatsApp** com a mensagem pronta
  (`configuracoes_whatsapp.mensagem_pedido`);
- esvazia o carrinho somente depois do pedido confirmado.

### 6. Acompanhamento

- O cliente é avisado pelo WhatsApp e o salão altera o status na seção
  **Pedidos** do painel: `recebido → em_preparacao → entregue` (ou `cancelado`).
- O pedido também aparece no **Dashboard** do painel.

---

## Pagamentos

**Não há pagamento online.** O site apenas registra a forma escolhida e o valor de
troco; o pagamento acontece no salão, na entrega ou na retirada, conforme combinado.
Isso evita tratar dados de cartão e simplifica a operação.

---

## Onde alterar

| O que | Onde |
|---|---|
| Formas de pagamento exibidas | `carrinho.html` (radios `name="pagamento"`) |
| Mensagem do WhatsApp do pedido | Painel → **WhatsApp** |
| Entrega/retirada | `carrinho.html` (radios `name="entrega"`) |
| Número do pedido / regras | função SQL `criar_pedido` (migration 003) |
