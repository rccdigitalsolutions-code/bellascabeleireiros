# Painel Administrativo

Acesso: `https://SEU-DOMINIO.com.br/admin`

Requer uma conta com papel **admin** em `usuarios_perfis` (veja
[INSTALACAO.md](INSTALACAO.md#2-primeiro-administrador)).

O painel é um aplicativo de página única: o menu usa âncoras `#/secao`
(`/admin/#/agenda`), então você pode guardar ou compartilhar links diretos.

---

## Estrutura

- **Login** — e-mail + senha (Supabase Auth), botão "Esqueci minha senha"
  envia link de redefinição, e validação extra do papel `admin` antes de liberar.
- **Menu lateral** — as 19 seções agrupadas em: Visão geral · Conteúdo do site ·
  Serviços e equipe · Agenda e clientes · Galeria e avaliações · Loja · Sistema.
- **Modal** — usado para criar/editar registros e confirmações destrutivas.
- **Toasts** — feedback de cada operação (sucesso/erro).

---

## As 19 seções

### Visão geral

| # | Seção | O que faz |
|---|---|---|
| 1 | **Dashboard** | Métricas (agendamentos de hoje, pendentes, serviços, profissionais, produtos, clientes), "Próximos passos" do que ainda falta cadastrar, próximos agendamentos e últimos pedidos. |

### Conteúdo do site

| # | Seção | O que faz |
|---|---|---|
| 2 | **Configurações da Empresa** | Identidade, endereço, contatos, redes, SEO, texto "Sobre nós", diferenciais, **horário de funcionamento da semana** e **regras de agendamento** (intervalo entre atendimentos, antecedência mínima/máxima, intervalo dos slots). |
| 3 | **Configurações do Site** | Seções ativas da home, barra promocional, botão flutuante de WhatsApp, diferenciais do hero, categorias de trabalhos (filtros da galeria), descrição do rodapé e demais chaves JSON. |
| 4 | **Banners** | Slides do hero e banner promocional: texto, botões, imagem, cores, ordem e ativo. |
| 5 | **WhatsApp** | Número e mensagens padrão de agendamento/pedido. |

### Serviços e equipe

| # | Seção | O que faz |
|---|---|---|
| 6 | **Categorias de Serviço** | As 10 categorias da etapa 1 do agendamento. |
| 7 | **Serviços** | Nome, categoria, descrição, imagem, **preço** (fixo / a partir de / sob consulta), **duração em minutos** (base dos horários), ordem e ativo. |
| 8 | **Profissionais** | Nome, cargo, bio, foto, experiência, intervalo próprio, **serviços que atende** (vinculação múltipla) e disponibilidade. |
| 9 | **Horários dos Profissionais** | Janelas de trabalho por dia da semana com pausa. Botão **"Gerar horário padrão"** cria terça→sábado 08h–18h com pausa 12h–13h para quem ainda não tem horário. **Sem horários não há slots na agenda.** |
| 10 | **Bloqueios e Folgas** | Férias, folgas e bloqueios pontuais por profissional (dia inteiro ou intervalo), com motivo. |

### Agenda e clientes

| # | Seção | O que faz |
|---|---|---|
| 11 | **Agenda** | Cartões de agendamento com filtros por status/data/busca. Ações: **Confirmar**, **Concluir**, **Cancelar** (com motivo), **Reagendar** (escolhe nova data e horário validado pelo backend) e botão **Zap** que abre o WhatsApp com a mensagem pronta. |
| 12 | **Clientes** | Cadastro manual de clientes (nome, telefone, e-mail). |

### Galeria e avaliações

| # | Seção | O que faz |
|---|---|---|
| 13 | **Galerias** | Lista as galerias (Espaço do salão / Trabalhos) e gerencia as **imagens** de cada uma: upload para o bucket `galeria`, título, categoria (usada nos filtros do site), ordem e ativo. |
| 14 | **Avaliações** | Depoimentos exibidos no site: nome, nota, comentário, data, origem (manual/Google), link, foto, ordem e ativo. |

### Loja

| # | Seção | O que faz |
|---|---|---|
| 15 | **Categorias de Produto** | Organização do catálogo. |
| 16 | **Produtos** | Nome, categoria, descrição, imagem, preço e preço promocional, disponibilidade (estoque / sob encomenda / esgotado), ordem e ativo. |
| 17 | **Pedidos** | Lista de pedidos com pagamento, entrega/retirada, total e **seletor de status** (`recebido → em_preparacao → entregue`, ou `cancelado`). "Detalhes" abre os itens do pedido. |

### Sistema

| # | Seção | O que faz |
|---|---|---|
| 18 | **Backup e Restauração** | Exporta um JSON com todas as tabelas (download ou visualização), restaura a partir de arquivo/JSON colado e mostra o histórico em `backups_historico`. A restauração é transacional: valida tudo antes e aplica tudo ou nada. |
| 19 | **Usuários do Painel** | Lista contas do Supabase Auth com papel e status, cria novos usuários (admin/profissional), troca papel e ativa/desativa. |

---

## Como funciona o CRUD genérico

As seções 4, 6, 7, 8, 10, 12, 14, 15 e 16 são declaradas em `admin/secoes.js`
(`tabela`, `colunas`, `campos`) e renderizadas automaticamente por `admin/admin.js`:

- **Tipos de campo:** `text`, `textarea`, `number`, `money`, `date`, `time`,
  `select`, `check`, `ref` (chave estrangeira), `multipla` (vários-vários),
  `image` (upload no bucket), `color`.
- Ao salvar, `slug` é gerado automaticamente quando o campo existe e está vazio,
  e imagens pendentes são enviadas ao Storage antes do registro ser gravado.
- Campos obrigatórios são validados antes do envio.

Para criar uma nova seção, basta acrescentar um objeto em `window.ADMIN_SECOES`
ou apontar `especial: 'nome'` para um renderizador próprio em `window.ADMIN_ESPECIAIS`.

---

## Permissões

- **Admin:** todas as 19 seções.
- **Profissional:** o painel bloqueia o acesso (o papel é verificado no login).
  O RLS do banco ainda permite ao profissional ver apenas a própria agenda.
