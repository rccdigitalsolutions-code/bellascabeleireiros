# Checklist de Testes (Seção 24)

Lista completa para validar o site antes de publicar e após cada mudança.
Marque cada item; os testes marcados com 🔒 exigem um admin criado.

---

## 1. Instalação e infraestrutura

- [ ] `supabase/INSTALAR_TUDO.sql` executado sem erro no SQL Editor
- [ ] 21 tabelas aparecem no Table Editor
- [ ] Seed presente: 10 categorias de serviço, 2 banners, 2 galerias,
      7 categorias de produto, 6 configurações de site, configurações de empresa
- [ ] Buckets de storage criados (`banners`, `logos`, `funcionarios`, `servicos`,
      `galeria`, `produtos`, `avaliacoes`)
- [ ] Site abre em HTTPS na Vercel sem erro 500
- [ ] `/api/backup` responde 401/403 sem token (não 500)

## 2. Página inicial

- [ ] Sem erros no console (F12 → Console) ao carregar
- [ ] Topbar, menu, hero e rodapé renderizados
- [ ] Seções sem dados ficam **ocultas** (não aparecem nem um placeholder vazio)
- [ ] Seções com dados exibem conteúdo real do banco
- [ ] Slider/banner: troca de slides e botões funcionam
- [ ] Busca do menu abre e filtra corretamente
- [ ] Lightbox da galeria abre/fecha (clique e tecla Esc)
- [ ] Botão flutuante do WhatsApp leva para `wa.me/551438158201`
- [ ] Barra promocional aparece/desaparece conforme configuração
- [ ] Ajuste de fontes e imagens em 360px, 768px e 1440px
- [ ] Schema.org `BeautySem` válido no Rich Results Test (sem nota fictícia)

## 3. Navegação e páginas

- [ ] Âncoras do menu levam às seções certas
- [ ] `/agendar` abre e carrega as 10 etapas
- [ ] `/carrinho` abre (mesmo vazio mostra estado vazio correto)
- [ ] `/politica-de-privacidade.html` e `/termos-de-uso.html` abrem, sem link quebrado
- [ ] Links do rodapé (inclusive legais) respondem 200
- [ ] Menu mobile abre/fecha e fecha ao clicar num link
- [ ] Barra mobile inferior (Agendar/WhatsApp) aparece só no celular

## 4. Agendamento — as 10 etapas

Pré-requisito: ≥1 serviço ativo, ≥1 profissional vinculado, horários de trabalho criados.

- [ ] **1 Categoria** lista apenas categorias ativas
- [ ] **2 Serviço** mostra preço/duração corretos; `sob consulta` não mostra valor
- [ ] **3 Profissional** lista só quem executa o serviço escolhido
- [ ] **4 Data** calendário mostra apenas dias com vagas; dias passados desativados
- [ ] **5 Horário** lista horários livres; sem vaga mostra mensagem clara
- [ ] **6 Dados** bloqueia avanço sem nome/telefone válidos
- [ ] **7 Observações** exige o checkbox de consentimento LGPD
- [ ] **8 Revisão** mostra tudo escolhido sem erro
- [ ] **9 Confirmação** cria o agendamento (status `pendente` no banco)
- [ ] **10 Concluído** mostra protocolo e botão de WhatsApp com a mensagem
- [ ] Voltar entre etapas preserva as escolhas
- [ ] Horário ocupado por outra pessoa → mensagem "não está mais disponível"
- [ ] Mesmo horário enviado 2× em paralelo → só 1 agendamento criado
- [ ] Folga/bloqueio do profissional remove os horários daquele período
- [ ] Serviço de 90 min não aparece em janela de 60 min
- [ ] Horário antes da antecedência mínima (2h) não aparece para hoje
- [ ] Segunda/domingo (fechado) não aparecem no calendário

## 5. Loja

- [ ] Catálogo lista apenas produtos ativos
- [ ] Categoria filtra; produto esgotado não entra no carrinho
- [ ] Adicionar ao carrinho atualiza o ícone/contador
- [ ] Carrinho persiste após recarregar (localStorage)
- [ ] Quantidade e remoção recalculam o total
- [ ] Checkout bloqueia sem nome/telefone/consentimento (mensagens em português)
- [ ] Campo de troco só aparece em "dinheiro" e exige valor > 0
- [ ] Pedido é criado (`POST /api/orders`) e aparece no painel com status `recebido`
- [ ] Comprovante mostra número, itens e total corretos
- [ ] Imprimir isola só o comprovante; PNG baixa corretamente
- [ ] Mensagem de WhatsApp do pedido sai preenchida
- [ ] Carrinho esvazia só após sucesso do pedido

## 6. 🔒 Painel administrativo

- [ ] `/admin` mostra a tela de login (sem vazar conteúdo)
- [ ] Senha errada → "E-mail ou senha incorretos." (sem travar o botão)
- [ ] Usuário sem papel admin é bloqueado mesmo com senha correta
- [ ] "Esqueci minha senha" envia e-mail de redefinição
- [ ] Dashboard carrega métricas e "Próximos passos"
- [ ] Menu lista as **19 seções** e navega por `#/`
- [ ] CRUD genérico: criar, editar e excluir em Banners, Serviços, Produtos, Avaliações…
- [ ] Campos obrigatórios validados no formulário
- [ ] Upload de imagem vai para o bucket correto e aparece no site
- [ ] Slug gerado automaticamente quando em branco
- [ ] **Horários**: criar, excluir e "Gerar horário padrão"
- [ ] **Agenda**: confirmar, concluir, cancelar (com motivo), reagendar e Zap
- [ ] Reagendar mostra horários livres e grava a mudança
- [ ] **Galerias**: criar galeria, adicionar imagem com categoria (aparece no filtro da home)
- [ ] **Pedidos**: trocar status e ver detalhes dos itens
- [ ] **Empresa**: salvar horários da semana e regras de agendamento
- [ ] **Site**: alternar seções ativas → a home muda
- [ ] **WhatsApp**: salvar número/mensagens → botões do site usam o novo valor
- [ ] **Backup**: exportar baixa JSON; restaurar a partir do arquivo funciona
- [ ] Restauração com JSON inválido é recusada **sem** alterar dados
- [ ] 🔒 **Usuários**: criar usuário, trocar papel, desativar/reativar
- [ ] Logout limpa a sessão e volta para a tela de login

## 7. 🔒 Segurança

- [ ] Usuário anônimo **não** consegue: `select * from pedidos`, `clientes`,
      `agendamentos`, `horarios_funcionarios`
- [ ] Usuário anônimo **não** consegue insert/update em `servicos`, `produtos`
- [ ] RPC `restaurar_backup` retorna *permission denied* sem `service_role`
- [ ] RPC `criar_pedido` retorna *permission denied* chamada direto pelo navegador
- [ ] RPC `promover_para_admin` retorna *permission denied* pelo navegador
- [ ] `service_role` não aparece em nenhum arquivo do frontend (busque no repositório)
- [ ] `/api/backup` e `/api/admin-users` sem ou com token inválido → 401/403
- [ ] Headers presentes: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`

## 8. Responsividade e navegadores

- [ ] 360px (celular), 768px (tablet), 1440px (desktop)
- [ ] Chrome, Firefox, Safari e Edge (desktop e Android/iOS)
- [ ] Nenhuma barra de rolagem horizontal
- [ ] Modal/etapas usáveis no celular (sem botão cortado)

## 9. Acessibilidade

- [ ] Navegação por Tab segue a ordem lógica
- [ ] Todos os campos de formulário têm `<label>`
- [ ] Imagens com `alt`; ícones decorativos com `aria-hidden`
- [ ] Contraste legível nos textos principais
- [ ] Foco visível nos botões e links
- [ ] Link "Pular para o conteúdo principal" funciona

## 10. SEO e performance

- [ ] `title` e `meta description` únicos em cada página
- [ ] `sitemap.xml` com o domínio real e páginas legais
- [ ] `robots.txt` liberando o site e bloqueando `/admin`
- [ ] Imagens com tamanho definido (sem layout shift)
- [ ] Página inicial carrega sem requisição quebrada (aba Network)
- [ ] Google Search Console: sitemap aceito, sem erro de cobertura

## 11. Conteúdo (regra: nada de dados falsos)

- [ ] Nenhuma avaliação, promoção, preço ou frete inventado
- [ ] Nenhum botão sem função em todas as páginas
- [ ] Preços e durações exibidos = valores cadastrados no painel
- [ ] Endereço, telefone, horários e redes conferem com a empresa real
- [ ] Nenhuma imagem de demonstração no ar (placeholders removidos)

---

## Registro de execução

| Data | Versão | Testador | Resultado | Observações |
|---|---|---|---|---|
|  |  |  |  |  |
