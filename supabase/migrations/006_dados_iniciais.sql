-- ============================================================================
-- BELLA'S CABELEIREIROS - MIGRATION 006 - DADOS INICIAIS
-- ----------------------------------------------------------------------------
-- Contem APENAS informacoes reais da empresa e as categorias sugeridas no
-- briefing. NAO sao cadastrados servicos, funcionarios, avaliacoes, produtos
-- ou fotos de demonstracao: esses dados devem ser preenchidos pelo
-- administrador no painel, com informacoes verdadeiras do estabelecimento.
-- Seguro para executar mais de uma vez (idempotente).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. INFORMACOES COMERCIAIS
-- ----------------------------------------------------------------------------
insert into configuracoes_empresa (
  nome, slogan,
  endereco, numero, bairro, cidade, uf, cep,
  telefone, whatsapp, email,
  instagram_url, facebook_url, google_maps_url, google_avaliacoes_url,
  horarios,
  sobre_titulo, sobre_texto, sobre_imagem_1, sobre_imagem_2, sobre_diferenciais,
  logo_url, logo_alternativo_url,
  meta_title, meta_description,
  tempo_entre_atendimentos_min, antecedencia_min_horas, antecedencia_max_dias, intervalo_slots_min
)
select
  'Bella''s Cabeleireiros',
  'Tradição, cuidado e beleza em Botucatu/SP',
  'Rua Dr. Júlio Prestes', '251', 'Alto', 'Botucatu', 'SP', '18600-220',
  '(14) 3815-8201', '551438158201', null,
  'https://www.instagram.com/bellas_cabeleireiros/',
  'https://www.facebook.com/bellascabeleireirabtu/?locale=pt_BR',
  'https://maps.app.goo.gl/dSeZUj9n51XQaF5Y6',
  'https://www.google.com/search?q=Bella%27s+Cabeleireiros+Botucatu',
  '[
    {"dia":0,"abre":false},
    {"dia":1,"abre":false},
    {"dia":2,"abre":true,"abre_as":"08:00","fecha_as":"18:00"},
    {"dia":3,"abre":true,"abre_as":"08:00","fecha_as":"18:00"},
    {"dia":4,"abre":true,"abre_as":"08:00","fecha_as":"18:00"},
    {"dia":5,"abre":true,"abre_as":"08:00","fecha_as":"18:00"},
    {"dia":6,"abre":true,"abre_as":"08:00","fecha_as":"18:00"}
  ]'::jsonb,
  'Mais que um Salão de Beleza',
  'Há mais de 50 anos, a Bella''s Cabeleireiros faz parte da história de Botucatu, oferecendo cuidado, dedicação e atenção especial à beleza de cada cliente.

Nossa trajetória é construída com experiência, carinho e compromisso em proporcionar um ambiente acolhedor, onde cada pessoa possa se sentir especial.',
  '/assets/img/sobre-1.jpg',
  '/assets/img/sobre-2.jpg',
  '["Tradição e experiência","Profissionais qualificados","Atendimento personalizado","Ambiente acolhedor","Dedicação à beleza e autoestima"]'::jsonb,
  '/assets/logo-bella-claro.png',
  '/assets/logo-bella-escuro.png',
  'Bella''s Cabeleireiros | Salão de Beleza e Cabeleireiro em Botucatu/SP',
  'Salão de beleza em Botucatu/SP: cortes de cabelo, coloração capilar, mechas, tratamentos, manicure e maquiagem. Mais de 50 anos de tradição. Agende seu horário online!',
  10, 2, 60, 30
where not exists (select 1 from configuracoes_empresa);

-- ----------------------------------------------------------------------------
-- 2. CONFIGURACOES DE APRESENTACAO DO SITE
-- ----------------------------------------------------------------------------
insert into configuracoes_site (chave, valor) values
  ('barra_promocional', '{
     "ativo": true,
     "mensagem": "Agende seu horário online com facilidade — Bella''s Cabeleireiros, Botucatu/SP",
     "link": "/agendar"
   }'::jsonb),
  ('hero_diferenciais', '[
     "Profissionais experientes",
     "Atendimento personalizado",
     "Ambiente acolhedor",
     "Cuidado com cada detalhe"
   ]'::jsonb),
  ('secoes_ativas', '{
     "servicos": true,
     "profissionais": true,
     "sobre": true,
     "galeria": true,
     "trabalhos": true,
     "avaliacoes": true,
     "produtos": false,
     "contato": true
   }'::jsonb),
  ('categorias_trabalhos', '["Cortes","Coloração","Mechas","Penteados","Tratamentos","Outros"]'::jsonb),
  ('whatsapp_flutuante', '{"ativo": true}'::jsonb),
  ('rodape_descricao', '"Mais de 50 anos cuidando da beleza e da autoestima de Botucatu/SP."'::jsonb)
on conflict (chave) do nothing;

-- ----------------------------------------------------------------------------
-- 3. CONFIGURACOES DO WHATSAPP
-- ----------------------------------------------------------------------------
insert into configuracoes_whatsapp (ativo, numero, mensagem_agendamento, mensagem_pedido)
select
  true,
  '551438158201',
  'Olá, Bella''s Cabeleireiros! Acabei de fazer um agendamento pelo site. 📋' || E'\n\n' ||
  '*Cliente:* {nome}' || E'\n' ||
  '*Serviço:* {servico}' || E'\n' ||
  '*Profissional:* {profissional}' || E'\n' ||
  '*Data:* {data}' || E'\n' ||
  '*Horário:* {horario}' || E'\n\n' ||
  'Pode confirmar, por favor?',
  'Olá, Bella''s Cabeleireiros! Fiz um pedido pelo site. 🛍️' || E'\n\n' ||
  '*Pedido:* {numero}' || E'\n' ||
  '*Cliente:* {nome}' || E'\n' ||
  '*Itens:* {itens}' || E'\n' ||
  '*Total:* {total}' || E'\n' ||
  '*Pagamento:* {pagamento}' || E'\n' ||
  '*Entrega:* {entrega}' || E'\n\n' ||
  'O comprovante está anexado a esta conversa.'
where not exists (select 1 from configuracoes_whatsapp);

-- ----------------------------------------------------------------------------
-- 4. BANNERS (textos oficiais do briefing)
-- ----------------------------------------------------------------------------
insert into banners (
  id, tipo, titulo, subtitulo, texto,
  texto_botao, link_botao, texto_botao_sec, link_botao_sec,
  imagem_url, imagem_alt, ativo, ordem
) values
  (
    'b1a00000-0000-4000-8000-000000000001',
    'hero',
    'Realce Sua Beleza',
    'Seu momento de beleza começa aqui!',
    'Na Bella''s Cabeleireiros, tradição, experiência e dedicação se encontram para proporcionar momentos especiais de cuidado, autoestima e beleza.',
    'AGENDAR HORÁRIO', '/agendar',
    'CONHEÇA NOSSOS SERVIÇOS', '/#servicos',
    '/assets/img/hero-salon.jpg',
    'Cliente com cabelos bem cuidados em salão de beleza sofisticado',
    true, 1
  ),
  (
    'b1a00000-0000-4000-8000-000000000002',
    'promocional',
    'Seu Momento de Beleza Merece Atenção Especial!',
    null,
    'Reserve um momento para você e descubra a experiência Bella''s.',
    'AGENDE SEU HORÁRIO', '/agendar',
    null, null,
    '/assets/img/promo-banner.jpg',
    'Ambiente elegante do salão Bella''s Cabeleireiros',
    true, 1
  )
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 5. CATEGORIAS DE SERVICOS (sugestoes do briefing, editaveis)
-- ----------------------------------------------------------------------------
insert into categorias_servicos (id, nome, slug, ordem) values
  ('c5a00000-0000-4000-8000-000000000001', 'Cabelos e Cortes',          'cabelos-e-cortes',            1),
  ('c5a00000-0000-4000-8000-000000000002', 'Escova e Finalização',      'escova-e-finalizacao',        2),
  ('c5a00000-0000-4000-8000-000000000003', 'Coloração e Tintura',       'coloracao-e-tintura',         3),
  ('c5a00000-0000-4000-8000-000000000004', 'Mechas e Luzes',            'mechas-e-luzes',              4),
  ('c5a00000-0000-4000-8000-000000000005', 'Hidratação e Tratamentos',  'hidratacao-e-tratamentos',    5),
  ('c5a00000-0000-4000-8000-000000000006', 'Progressiva e Alisamentos', 'progressiva-e-alisamentos',   6),
  ('c5a00000-0000-4000-8000-000000000007', 'Penteados',                 'penteados',                   7),
  ('c5a00000-0000-4000-8000-000000000008', 'Manicure e Pedicure',       'manicure-e-pedicure',         8),
  ('c5a00000-0000-4000-8000-000000000009', 'Maquiagem',                 'maquiagem',                   9),
  ('c5a00000-0000-4000-8000-000000000010', 'Outros Serviços',           'outros-servicos',            10)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 6. CATEGORIAS DE PRODUTOS (sugestoes do briefing - secao opcional)
-- ----------------------------------------------------------------------------
insert into categorias_produtos (id, nome, slug, ordem) values
  ('d5a00000-0000-4000-8000-000000000001', 'Shampoos',             'shampoos',             1),
  ('d5a00000-0000-4000-8000-000000000002', 'Condicionadores',      'condicionadores',      2),
  ('d5a00000-0000-4000-8000-000000000003', 'Máscaras Capilares',   'mascaras-capilares',   3),
  ('d5a00000-0000-4000-8000-000000000004', 'Finalizadores',        'finalizadores',        4),
  ('d5a00000-0000-4000-8000-000000000005', 'Óleos e Reparadores',  'oleos-e-reparadores',  5),
  ('d5a00000-0000-4000-8000-000000000006', 'Produtos Profissionais','produtos-profissionais', 6),
  ('d5a00000-0000-4000-8000-000000000007', 'Outros',               'outros-produtos',      7)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 7. GALERIAS PADRAO (estrutura vazia, fotos reais sao cadastradas no painel)
-- ----------------------------------------------------------------------------
insert into galerias (id, titulo, slug, tipo, ordem, ativo, descricao) values
  ('e5a00000-0000-4000-8000-000000000001', 'Conheça Nosso Espaço',
   'nosso-espaco', 'espaco', 1, true,
   'Fachada, recepção e todos os ambientes do salão.'),
  ('e5a00000-0000-4000-8000-000000000002', 'Beleza em Cada Detalhe',
   'nossos-trabalhos', 'trabalhos', 2, true,
   'Resultados e transformações realizadas pelas nossas profissionais.')
on conflict (id) do nothing;

-- ============================================================================
-- FIM DA MIGRATION 006
-- ============================================================================
