# Bella's Cabeleireiros — Site Oficial

Site institucional one-page + catálogo de produtos + agendamento online em **10 etapas** +
vendas pelo WhatsApp, para o salão **Bella's Cabeleireiros** (Botucatu/SP).

Tecnologias: **HTML5 + CSS3 + JavaScript puro** (sem frameworks), **Supabase**
(banco de dados, autenticação e armazenamento de imagens) e **Vercel** (hospedagem +
funções serverless).

---

## 📁 Estrutura do projeto

```
/
├── index.html                    # Página inicial (hero, serviços, equipe, sobre,
│                                 # galeria, banner, trabalhos, avaliações, produtos,
│                                 # contato + Schema.org BeautySem)
├── agendar.html                  # Agendamento online em 10 etapas
├── carrinho.html                 # Carrinho + checkout + comprovante
├── politica-de-privacidade.html  # LGPD
├── termos-de-uso.html            # Termos de uso
├── admin/                        # Painel administrativo (19 seções)
│   ├── index.html                #   login + shell do painel
│   ├── admin.css                 #   estilos do painel
│   ├── secoes.js                 #   definição das 19 seções
│   └── admin.js                  #   CRUD genérico, agenda, horários, backup...
├── api/                          # Funções serverless da Vercel
│   ├── _lib.js                   #   helpers (auth admin, JSON, erros)
│   ├── orders.js                 #   POST  /api/orders       → cria pedido
│   ├── backup.js                 #   GET   /api/backup       → exporta
│   │                             #   POST  /api/backup       → restaura
│   └── admin-users.js            #   GET/POST/PATCH /api/admin-users
├── assets/
│   ├── css/style.css             # Design system do site
│   ├── css/pages.css             # Páginas internas, etapas, loja, legais
│   ├── js/config.js              # URL e chave pública do Supabase
│   ├── js/supabase-client.js     # Cliente + utilitários (bellaUtil)
│   ├── js/icones.js              # Sprite de ícones SVG
│   ├── js/main.js                # Menu, busca, lightbox, reveal, slider
│   ├── js/content.js             # Renderiza conteúdo do banco na home
│   ├── js/booking.js             # Fluxo de agendamento (10 etapas)
│   ├── js/cart.js                # Carrinho (localStorage)
│   ├── js/checkout.js            # Validação e envio do pedido
│   └── js/receipt.js             # Comprovante (HTML, impressão, PNG)
├── supabase/
│   ├── INSTALAR_TUDO.sql         # Script único (executado no Supabase)
│   └── migrations/               # 001 a 006, caso prefira rodar uma a uma
├── scripts/preparar_assets.py    # Gera logos, favicon e placeholders
├── vercel.json                   # cleanUrls, rewrites e headers
├── .env.example                  # Variáveis de ambiente
├── robots.txt / sitemap.xml
└── docs/                         # Documentação completa
```

---

## ⚡ Rodando localmente

```bash
# 1. Instale a dependência (usada apenas pelas APIs na Vercel)
npm install

# 2. Serva os arquivos estáticos
npx serve .            # ou: python3 -m http.server 8080

# 3. Abra http://localhost:8080
```

> As funções em `api/` só rodam na Vercel (`vercel dev` para testar localmente).
> O site, o agendamento e a loja funcionam em qualquer servidor estático, porque as
> escritas do público passam pelas RPCs do Supabase.

---

## 🚀 Publicando (resumo)

1. **Supabase** — crie o projeto e rode `supabase/INSTALAR_TUDO.sql` no SQL Editor.
2. **Vercel** — importe o repositório (preset *Other*) e configure as variáveis:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` (só aqui, nunca no navegador)
   - `SUPABASE_ANON_KEY` (opcional, a pública já está em `assets/js/config.js`)
3. **Domínio** — troque `SEU-DOMINIO.com.br` em `sitemap.xml`, `robots.txt`,
   `index.html`, `agendar.html`, `carrinho.html` e nas páginas legais.
4. **Admin inicial** — veja [docs/INSTALACAO.md](docs/INSTALACAO.md).

Passo a passo detalhado: **[docs/INSTALACAO.md](docs/INSTALACAO.md)**

---

## 📚 Documentação

| Documento | Conteúdo |
|---|---|
| [docs/INSTALACAO.md](docs/INSTALACAO.md) | Supabase, Vercel, domínio, primeiro admin |
| [docs/ADMIN.md](docs/ADMIN.md) | Painel: as 19 seções e o que cada uma faz |
| [docs/AGENDAMENTO.md](docs/AGENDAMENTO.md) | As 10 etapas e as regras de disponibilidade |
| [docs/LOJA.md](docs/LOJA.md) | Carrinho, pedidos, comprovante e WhatsApp |
| [docs/SEGURANCA.md](docs/SEGURANCA.md) | RLS, papéis, chaves e funções serverless |
| [docs/TESTES.md](docs/TESTES.md) | Checklist de testes (checklist 24) |

---

## 🔑 Regras importantes do projeto

- **Sem dados de demonstração:** serviços, profissionais, produtos e avaliações são
  cadastrados apenas pelo painel — nada é inventado no código.
- **Sem botões decorativos:** todo botão do site tem função (ou é um link real).
- **Persistência real:** banco Supabase; `localStorage` só para carrinho e preferências.
- **Agendamento validado no servidor:** nenhum horário é liberado sem passar pelas
  funções SQL (`obter_dias_disponiveis`, `obter_horarios_disponiveis`, `criar_agendamento`).
- **Chave `service_role`** existe apenas nas variáveis da Vercel.

---

## 📞 Contato do projeto

Salão Bella's Cabeleireiros — Rua Dr. Júlio Prestes, 251 - Alto, Botucatu/SP
— (14) 3815-8201 — terça a sábado, das 08h às 18h.
