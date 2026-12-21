# Instalação e Publicação

Guia completo para colocar o site no ar, do zero.

---

## 1. Supabase (banco de dados)

1. Crie uma conta em <https://supabase.com> e um projeto novo
   (ex.: **Bellas Cabeleireiros**), região *South America (São Paulo)*.
2. Em **SQL Editor → New query**, cole **todo o conteúdo** de
   `supabase/INSTALAR_TUDO.sql` e clique em **Run**.
   - O script cria as 21 tabelas, as políticas de segurança (RLS), as funções de
     agendamento/pedido, os buckets de imagens e os dados iniciais (categorias de
     serviço, banners, galerias, configurações).
   - Ele é idempotente: pode ser executado de novo sem quebrar nada.
3. Confirme que tudo foi criado: em **Table Editor**, você deve ver
   `configuracoes_empresa`, `categorias_servicos` (10 linhas), `banners` (2),
   `galerias` (2), `categorias_produtos` (7), `configuracoes_site` (6) etc.
4. Em **Settings → API**, anote:
   - **Project URL** → `SUPABASE_URL`
   - **Publishable key** (já está em `assets/js/config.js`)
   - **service_role secret** → só para a Vercel, nunca no navegador.

> Alternativa: em vez do script único, rode as migrations na ordem
> `supabase/migrations/001 … 007`.

---

## 2. Primeiro administrador

Sem um admin você não consegue entrar no painel em `/admin`.

1. No Supabase: **Authentication → Users → Add user** (ou **Invite user**).
   - informe e-mail e senha,
   - marque **Auto Confirm User**.
2. No **SQL Editor**, execute (troque pelo e-mail real):

```sql
select public.promover_para_admin('seu@email.com');
```

3. Abra `https://SEU-DOMINIO.com.br/admin` e entre com essas credenciais.

> O painel valida o papel `admin` na tabela `usuarios_perfis` antes de liberar o acesso.
> Para criar outros usuários depois, use a seção **Usuários do Painel** dentro do próprio painel.

---

## 3. Vercel (hospedagem + funções)

1. Suba o projeto para o GitHub.
2. Em <https://vercel.com> → **Add New → Project** → importe o repositório.
3. **Framework Preset:** *Other* (não há build).
4. Em **Environment Variables**, cadastre:

| Variável | Valor |
|---|---|
| `SUPABASE_URL` | URL do projeto Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | chave `service_role` |
| `SITE_URL` | `https://SEU-DOMINIO.com.br` |
| `WHATSAPP_NUMERO` | `551438158201` |

5. **Deploy.**

> As variáveis são usadas apenas pelas funções em `api/`
> (`/api/orders`, `/api/backup`, `/api/admin-users`).
> O navegador usa somente a chave pública de `assets/js/config.js`.

### Testando as funções localmente

```bash
npm install -g vercel
vercel dev        # roda o site + api/ em http://localhost:3000
```

---

## 4. Domínio

1. Aponte o domínio para a Vercel (Settings → Domains).
2. Troque todas as ocorrências de `SEU-DOMINIO.com.br` pelos valores reais:

```bash
grep -rln "SEU-DOMINIO.com.br" .
```

Arquivos que contêm o placeholder: `sitemap.xml`, `robots.txt`, `index.html`,
`agendar.html`, `carrinho.html`, `politica-de-privacidade.html`, `termos-de-uso.html`.

3. Envie o `sitemap.xml` ao Google Search Console e confira o
   **rich results test** (o JSON-LD `BeautySem` está no `index.html`).

---

## 5. Conteúdo obrigatório (senão o site fica "vazio")

O site **não exibe seções sem dados reais** — essa é uma regra do projeto
(nada de conteúdo de demonstração). Cadastre no painel:

| O que | Onde no painel | Necessário para |
|---|---|---|
| **Serviços** (preço, duração, categoria) | Serviços e equipe → Serviços | etapa 2 do agendamento e seção de serviços |
| **Profissionais** + serviços que atendem | Serviços e equipe → Profissionais | etapa 3 e seção de equipe |
| **Horários de trabalho** | Serviços e equipe → Horários | etapas 4 e 5 (**sem isso não há nenhum horário livre**) |
| **Produtos** | Loja → Produtos | catálogo, carrinho e pedidos |
| **Fotos do espaço/trabalhos** | Galeria e avaliações → Galerias → Imagens | seção de galeria e filtros de trabalhos |
| **Avaliações** (opcional) | Galeria e avaliações → Avaliações | seção de avaliações |

Dica: no **Dashboard** há um bloco "Próximos passos" que mostra o que ainda falta.

---

## 6. Checklist rápido de publicação

- [ ] `INSTALAR_TUDO.sql` executado sem erros
- [ ] Admin criado e `promover_para_admin` executado
- [ ] Variáveis da Vercel preenchidas
- [ ] `SEU-DOMINIO.com.br` substituído
- [ ] Serviços, profissionais e horários cadastrados
- [ ] Produtos cadastrados
- [ ] Teste de agendamento completo (10 etapas)
- [ ] Teste de pedido completo (carrinho → comprovante → WhatsApp)
- [ ] Backup exportado e guardado em local seguro
- [ ] `sitemap.xml` enviado ao Search Console

Veja [TESTES.md](TESTES.md) para a lista completa.
