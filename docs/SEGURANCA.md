# Segurança

Resumo de como os dados e o painel são protegidos.

---

## 1. Chaves

| Chave | Onde vive | O que permite |
|---|---|---|
| **Publishable (anon)** | `assets/js/config.js` (navegador) | Apenas leitura de conteúdo público, porque todas as tabelas têm RLS. |
| **service_role** | Variáveis da Vercel (`api/*`) | Acesso total ao banco. **Nunca** no HTML/JS do site. |
| **Senha do admin** | Supabase Auth | Login no painel `/admin`. |

`.env.example` documenta as variáveis. A `service_role` é lida apenas em
`api/_lib.js` (`process.env.SUPABASE_SERVICE_ROLE_KEY`).

---

## 2. Row Level Security (RLS)

RLS habilitado nas 21 tabelas (`002_seguranca_rls.sql`). Resumo:

| Tabela | Visitante (anon) | Autenticado |
|---|---|---|
| `configuracoes_*`, `banners`, `categorias_*`, `servicos`, `galerias`, `imagens_galeria`, `avaliacoes`, `produtos` | lê só o que está **ativo** | admin edita tudo |
| `funcionarios` | lê só os **disponíveis** | admin edita |
| `funcionarios_servicos` | leitura livre | admin edita |
| `horarios_funcionarios`, `bloqueios_agenda` | **sem acesso** | admin ou o próprio profissional |
| `clientes` | **sem acesso** | admin |
| `agendamentos` | **sem acesso** | admin ou o próprio profissional (`ve_agenda_propria`) |
| `pedidos`, `itens_pedidos` | **sem acesso** | admin (escrita via API) |
| `backups_historico` | **sem acesso** | admin |
| `usuarios_perfis` | lê apenas o **próprio perfil** | admin lê/edita todos |

Funções auxiliares:
- `eh_admin()` — papel `admin` ativo no perfil do usuário logado;
- `meu_funcionario_id()` — profissional vinculado ao usuário logado;
- `ve_agenda_propria(funcionario_id)` — admin ou dono do horário.

---

## 3. Permissões de função SQL (GRANT/REVOKE)

Mesmo com RLS, as funções `security definer` têm permissão explícita:

| Função | Quem pode chamar |
|---|---|
| `obter_horarios_disponiveis`, `obter_dias_disponiveis`, `criar_agendamento` | público (necessário para o agendamento) — mas **revalidam tudo dentro da transação** |
| `reagendar_agendamento` | `authenticated` + `service_role` (e dentro: admin ou o próprio profissional) |
| `criar_pedido` | **somente `service_role`** (API `/api/orders`) |
| `promover_para_admin` | **somente `service_role`** (uso no SQL Editor pelo dono do projeto) |
| `exportar_backup`, `restaurar_backup` | **somente `service_role`** (API `/api/backup`) |

> Ou seja: um visitante não consegue restaurar backup, promover-se a admin nem
> criar pedido direto no banco.

---

## 4. Funções serverless (`api/`)

| Endpoint | Método | Exige | Proteção |
|---|---|---|---|
| `/api/orders` | POST | — | valida corpo; preços lidos no banco pela RPC `criar_pedido` |
| `/api/backup` | GET/POST | `Authorization: Bearer <access_token>` | `exigirAdmin()` verifica o token no Supabase Auth **e** o papel `admin` |
| `/api/admin-users` | GET/POST/PATCH | `Authorization: Bearer <access_token>` | idem |

`exigirAdmin` em `api/_lib.js`:
1. lê o token do header `Authorization`;
2. valida com `auth.getUser()` (revogação/invalidação detectada na hora);
3. consulta `usuarios_perfis` e exige `role = 'admin'` e `ativo = true`.

---

## 5. Painel `/admin`

- Login via Supabase Auth (e-mail/senha) + **validação extra do papel** antes de abrir o app.
- Conteúdo protegido por `hidden` + CSS; o painel só renderiza as seções após autenticação.
- `meta robots: noindex, nofollow` no `admin/index.html`.
- Ações destrutivas passam por modal de confirmação.
- Criação de usuários exige sessão de admin (endpoint `api/admin-users`).

---

## 6. Transporte e cabeçalhos (`vercel.json`)

- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `X-Frame-Options: SAMEORIGIN` (evita clickjacking)
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- Cache de `assets/` com `stale-while-revalidate`
- Todo o site roda em **HTTPS** (padrão da Vercel)

---

## 7. Privacidade e LGPD

- Checkbox de consentimento obrigatório em agendamento **e** pedido.
- `localStorage` usado apenas para o carrinho (`bella_cart`).
- Sem cookies de rastreamento, sem pixels publicitários.
- Página de política em [`/politica-de-privacidade.html`](../politica-de-privacidade.html).

---

## 8. Boas práticas ao publicar

- [ ] Trocar a senha da conta `postgres` do Supabase (se reutilizada).
- [ ] Conferir se `service_role` **não** está em nenhum arquivo do repositório.
- [ ] Ativar MFA na conta da Vercel e do Supabase.
- [ ] Revisar em **Authentication → Providers → Email** se o auto-confirm está
      desejado (para convites de admin, marque para não travar o acesso).
- [ ] Exportar um backup após cada mudança relevante (seção **Backup** do painel).
