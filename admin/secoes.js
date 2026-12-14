/* ============================================================================
   BELLA'S CABELEIREIROS - DEFINICAO DAS 19 SECOES DO PAINEL
   ----------------------------------------------------------------------------
   Cada secao pode ser:
     * generica  -> { tabela, colunas, campos }   (CRUD automatico)
     * especial -> { especial: 'nome' }           (renderizador proprio em
                   window.ADMIN_ESPECIAIS, definido em admin.js)
   ========================================================================== */

(function () {
  'use strict';

  const DIAS = [
    { valor: 0, rotulo: 'Domingo' },
    { valor: 1, rotulo: 'Segunda-feira' },
    { valor: 2, rotulo: 'Terça-feira' },
    { valor: 3, rotulo: 'Quarta-feira' },
    { valor: 4, rotulo: 'Quinta-feira' },
    { valor: 5, rotulo: 'Sexta-feira' },
    { valor: 6, rotulo: 'Sábado' }
  ];

  window.ADMIN_DIAS = DIAS;

  window.ADMIN_SECOES = [

    /* ------------------------------------------------------- VISAO GERAL */
    {
      id: 'dashboard',
      titulo: 'Dashboard',
      subtitulo: 'Visão geral do salão',
      grupo: 'Visão geral',
      icone: 'i-premio',
      especial: 'dashboard'
    },

    /* ------------------------------------------------------- CONTEUDO */
    {
      id: 'empresa',
      titulo: 'Configurações da Empresa',
      subtitulo: 'Identidade, contato, horários e regras de agendamento',
      grupo: 'Conteúdo do site',
      icone: 'i-local',
      especial: 'empresa'
    },
    {
      id: 'site',
      titulo: 'Configurações do Site',
      subtitulo: 'Barra promocional, seções ativas e textos do rodapé',
      grupo: 'Conteúdo do site',
      icone: 'i-brilho',
      especial: 'site'
    },
    {
      id: 'banners',
      titulo: 'Banners',
      subtitulo: 'Slides do hero e banner promocional',
      grupo: 'Conteúdo do site',
      icone: 'i-notificacao',
      tabela: 'banners',
      ordem: 'ordem:asc',
      busca: ['titulo', 'subtitulo'],
      colunas: [
        { campo: 'titulo', rotulo: 'Título', tipo: 'principal', secundario: 'subtitulo' },
        { campo: 'tipo', rotulo: 'Tipo', tipo: 'selo-texto', formatacao: v => v === 'hero' ? 'Hero (topo)' : 'Promocional' },
        { campo: 'imagem_url', rotulo: 'Imagem', tipo: 'imagem' },
        { campo: 'ordem', rotulo: 'Ordem', tipo: 'numero' },
        { campo: 'ativo', rotulo: 'Ativo', tipo: 'simnao' }
      ],
      campos: [
        { campo: 'tipo', rotulo: 'Tipo de banner', tipo: 'select', obrig: true, padrao: 'hero', opcoes: [
          { valor: 'hero', rotulo: 'Hero (topo do site)' },
          { valor: 'promocional', rotulo: 'Banner promocional (meio da página)' }
        ]},
        { campo: 'titulo', rotulo: 'Título', tipo: 'text', obrig: true },
        { campo: 'subtitulo', rotulo: 'Subtítulo', tipo: 'text' },
        { campo: 'texto', rotulo: 'Texto', tipo: 'textarea', completo: true },
        { campo: 'texto_botao', rotulo: 'Texto do botão principal', tipo: 'text' },
        { campo: 'link_botao', rotulo: 'Link do botão principal', tipo: 'text', ajuda: 'Ex.: /agendar ou #servicos' },
        { campo: 'texto_botao_sec', rotulo: 'Texto do botão secundário', tipo: 'text' },
        { campo: 'link_botao_sec', rotulo: 'Link do botão secundário', tipo: 'text' },
        { campo: 'imagem_url', rotulo: 'Imagem', tipo: 'image', bucket: 'banners', completo: true },
        { campo: 'imagem_alt', rotulo: 'Texto alternativo da imagem (acessibilidade)', tipo: 'text', completo: true },
        { campo: 'cor_fundo', rotulo: 'Cor de fundo', tipo: 'color' },
        { campo: 'cor_texto', rotulo: 'Cor do texto', tipo: 'color' },
        { campo: 'cor_botao', rotulo: 'Cor do botão', tipo: 'color' },
        { campo: 'ordem', rotulo: 'Ordem de exibição', tipo: 'number', padrao: 0 },
        { campo: 'ativo', rotulo: 'Banner ativo', tipo: 'check', padrao: true }
      ]
    },
    {
      id: 'whatsapp',
      titulo: 'WhatsApp',
      subtitulo: 'Número e mensagens padrão de atendimento',
      grupo: 'Conteúdo do site',
      icone: 'i-whatsapp',
      especial: 'whatsapp'
    },

    /* ------------------------------------------------------- SERVICOS */
    {
      id: 'categorias-servicos',
      titulo: 'Categorias de Serviço',
      subtitulo: 'As 10 categorias exibidas na etapa 1 do agendamento',
      grupo: 'Serviços e equipe',
      icone: 'i-tesoura',
      tabela: 'categorias_servicos',
      ordem: 'ordem:asc',
      busca: ['nome'],
      colunas: [
        { campo: 'nome', rotulo: 'Categoria', tipo: 'principal', secundario: 'slug' },
        { campo: 'descricao', rotulo: 'Descrição', tipo: 'texto' },
        { campo: 'ordem', rotulo: 'Ordem', tipo: 'numero' },
        { campo: 'ativo', rotulo: 'Ativa', tipo: 'simnao' }
      ],
      campos: [
        { campo: 'nome', rotulo: 'Nome da categoria', tipo: 'text', obrig: true },
        { campo: 'slug', rotulo: 'Slug', tipo: 'text', ajuda: 'Gerado automaticamente se deixado em branco.' },
        { campo: 'descricao', rotulo: 'Descrição', tipo: 'textarea', completo: true },
        { campo: 'ordem', rotulo: 'Ordem', tipo: 'number', padrao: 0 },
        { campo: 'ativo', rotulo: 'Categoria ativa', tipo: 'check', padrao: true }
      ]
    },
    {
      id: 'servicos',
      titulo: 'Serviços',
      subtitulo: 'Preço, duração e categoria de cada serviço',
      grupo: 'Serviços e equipe',
      icone: 'i-tesoura',
      tabela: 'servicos',
      ordem: 'ordem:asc',
      busca: ['nome', 'descricao'],
      colunas: [
        { campo: 'nome', rotulo: 'Serviço', tipo: 'principal', secundario: 'descricao' },
        { campo: 'categoria_id', rotulo: 'Categoria', tipo: 'ref', ref: { tabela: 'categorias_servicos', campo: 'nome' } },
        { campo: 'preco', rotulo: 'Preço', tipo: 'moeda', preco_tipo: true },
        { campo: 'duracao_min', rotulo: 'Duração', tipo: 'duracao' },
        { campo: 'ativo', rotulo: 'Ativo', tipo: 'simnao' }
      ],
      campos: [
        { campo: 'nome', rotulo: 'Nome do serviço', tipo: 'text', obrig: true },
        { campo: 'slug', rotulo: 'Slug', tipo: 'text', ajuda: 'Gerado automaticamente se deixado em branco.' },
        { campo: 'categoria_id', rotulo: 'Categoria', tipo: 'ref', ref: { tabela: 'categorias_servicos', campo: 'nome', ordem: 'ordem:asc' } },
        { campo: 'descricao', rotulo: 'Descrição', tipo: 'textarea', completo: true },
        { campo: 'imagem_url', rotulo: 'Imagem', tipo: 'image', bucket: 'servicos' },
        { campo: 'preco', rotulo: 'Preço (R$)', tipo: 'money' },
        { campo: 'preco_tipo', rotulo: 'Tipo de preço', tipo: 'select', padrao: 'fixo', opcoes: [
          { valor: 'fixo', rotulo: 'Preço fixo' },
          { valor: 'a_partir', rotulo: 'A partir de' },
          { valor: 'sob_consulta', rotulo: 'Sob consulta' }
        ]},
        { campo: 'duracao_min', rotulo: 'Duração (minutos)', tipo: 'number', padrao: 60, obrig: true, ajuda: 'Usada pelo sistema para calcular os horários disponíveis.' },
        { campo: 'ordem', rotulo: 'Ordem', tipo: 'number', padrao: 0 },
        { campo: 'ativo', rotulo: 'Serviço ativo', tipo: 'check', padrao: true }
      ]
    },
    {
      id: 'funcionarios',
      titulo: 'Profissionais',
      subtitulo: 'Equipe, bio e serviços que cada profissional atende',
      grupo: 'Serviços e equipe',
      icone: 'i-usuarios',
      tabela: 'funcionarios',
      ordem: 'ordem:asc',
      busca: ['nome', 'cargo'],
      colunas: [
        { campo: 'nome', rotulo: 'Profissional', tipo: 'principal', secundario: 'cargo', imagem: 'foto_url' },
        { campo: 'bio', rotulo: 'Bio', tipo: 'texto' },
        { campo: 'experiencia', rotulo: 'Experiência', tipo: 'texto' },
        { campo: 'ordem', rotulo: 'Ordem', tipo: 'numero' },
        { campo: 'disponivel', rotulo: 'Disponível', tipo: 'simnao' }
      ],
      campos: [
        { campo: 'nome', rotulo: 'Nome', tipo: 'text', obrig: true },
        { campo: 'cargo', rotulo: 'Cargo / função', tipo: 'text', ajuda: 'Ex.: Cabeleireira, Manicure, Maquiadora' },
        { campo: 'bio', rotulo: 'Biografia', tipo: 'textarea', completo: true },
        { campo: 'foto_url', rotulo: 'Foto', tipo: 'image', bucket: 'funcionarios' },
        { campo: 'experiencia', rotulo: 'Experiência (destaque)', tipo: 'text', ajuda: 'Ex.: "8 anos de experiência"' },
        { campo: 'intervalo_atendimento_min', rotulo: 'Intervalo entre atendimentos (min)', tipo: 'number', ajuda: 'Opcional. Sobrescreve o valor padrão do salão.' },
        {
          campo: 'servicos_ids', rotulo: 'Serviços que esta profissional atende', tipo: 'multipla',
          ref: { tabela: 'servicos', campo: 'nome', ordem: 'ordem:asc', condicao: { ativo: true } },
          ajuda: 'O agendamento só permite escolher esta profissional para os serviços marcados.',
          completo: true
        },
        { campo: 'ordem', rotulo: 'Ordem', tipo: 'number', padrao: 0 },
        { campo: 'disponivel', rotulo: 'Disponível para agendamento', tipo: 'check', padrao: true }
      ]
    },
    {
      id: 'horarios',
      titulo: 'Horários dos Profissionais',
      subtitulo: 'Janelas de trabalho, pausas e folgas fixas',
      grupo: 'Serviços e equipe',
      icone: 'i-relogio',
      especial: 'horarios'
    },
    {
      id: 'bloqueios',
      titulo: 'Bloqueios e Folgas',
      subtitulo: 'Férias, faltas e intervalos pontuais da agenda',
      grupo: 'Serviços e equipe',
      icone: 'i-calendario',
      tabela: 'bloqueios_agenda',
      ordem: 'data_inicio:desc',
      busca: ['motivo'],
      colunas: [
        { campo: 'funcionario_id', rotulo: 'Profissional', tipo: 'ref', ref: { tabela: 'funcionarios', campo: 'nome' }, principal: true },
        { campo: 'data_inicio', rotulo: 'Início', tipo: 'periodo' },
        { campo: 'tipo', rotulo: 'Tipo', tipo: 'selo-texto' },
        { campo: 'motivo', rotulo: 'Motivo', tipo: 'texto' }
      ],
      campos: [
        { campo: 'funcionario_id', rotulo: 'Profissional', tipo: 'ref', obrig: true, ref: { tabela: 'funcionarios', campo: 'nome', ordem: 'nome:asc' } },
        { campo: 'tipo', rotulo: 'Tipo', tipo: 'select', padrao: 'folga', obrig: true, opcoes: [
          { valor: 'folga', rotulo: 'Folga (dia inteiro)' },
          { valor: 'ferias', rotulo: 'Férias' },
          { valor: 'bloqueio', rotulo: 'Bloqueio' },
          { valor: 'intervalo', rotulo: 'Intervalo no dia' }
        ]},
        { campo: 'data_inicio', rotulo: 'Data inicial', tipo: 'date', obrig: true },
        { campo: 'data_fim', rotulo: 'Data final', tipo: 'date', obrig: true },
        { campo: 'hora_inicio', rotulo: 'Hora inicial', tipo: 'time', ajuda: 'Deixe em branco para bloquear o dia inteiro.' },
        { campo: 'hora_fim', rotulo: 'Hora final', tipo: 'time' },
        { campo: 'motivo', rotulo: 'Motivo', tipo: 'text', completo: true }
      ]
    },

    /* ------------------------------------------------------- AGENDA */
    {
      id: 'agenda',
      titulo: 'Agenda',
      subtitulo: 'Agendamentos: confirmar, concluir, cancelar e reagendar',
      grupo: 'Agenda e clientes',
      icone: 'i-calendario',
      especial: 'agenda'
    },
    {
      id: 'clientes',
      titulo: 'Clientes',
      subtitulo: 'Cadastro de clientes do salão',
      grupo: 'Agenda e clientes',
      icone: 'i-coracao',
      tabela: 'clientes',
      ordem: 'criado_em:desc',
      busca: ['nome', 'telefone', 'email'],
      colunas: [
        { campo: 'nome', rotulo: 'Cliente', tipo: 'principal', secundario: 'email' },
        { campo: 'telefone', rotulo: 'Telefone', tipo: 'texto' },
        { campo: 'criado_em', rotulo: 'Cadastrado em', tipo: 'data' }
      ],
      campos: [
        { campo: 'nome', rotulo: 'Nome', tipo: 'text', obrig: true },
        { campo: 'telefone', rotulo: 'Telefone', tipo: 'text', obrig: true },
        { campo: 'email', rotulo: 'E-mail', tipo: 'text' }
      ]
    },

    /* ------------------------------------------------------- GALERIA */
    {
      id: 'galerias',
      titulo: 'Galerias',
      subtitulo: 'Espaço do salão e trabalhos realizados',
      grupo: 'Galeria e avaliações',
      icone: 'i-brilho',
      especial: 'galerias'
    },
    {
      id: 'avaliacoes',
      titulo: 'Avaliações',
      subtitulo: 'Depoimentos exibidos no site',
      grupo: 'Galeria e avaliações',
      icone: 'i-estrela',
      tabela: 'avaliacoes',
      ordem: 'ordem:asc',
      busca: ['nome', 'comentario'],
      colunas: [
        { campo: 'nome', rotulo: 'Cliente', tipo: 'principal', secundario: 'comentario' },
        { campo: 'nota', rotulo: 'Nota', tipo: 'nota' },
        { campo: 'origem', rotulo: 'Origem', tipo: 'selo-texto', formatacao: v => v === 'google' ? 'Google' : 'Manual' },
        { campo: 'data_avaliacao', rotulo: 'Data', tipo: 'data' },
        { campo: 'ativo', rotulo: 'Ativa', tipo: 'simnao' }
      ],
      campos: [
        { campo: 'nome', rotulo: 'Nome da cliente', tipo: 'text', obrig: true },
        { campo: 'nota', rotulo: 'Nota (1 a 5)', tipo: 'select', obrig: true, padrao: 5, opcoes: [
          { valor: 1, rotulo: '1 estrela' }, { valor: 2, rotulo: '2 estrelas' },
          { valor: 3, rotulo: '3 estrelas' }, { valor: 4, rotulo: '4 estrelas' },
          { valor: 5, rotulo: '5 estrelas' }
        ]},
        { campo: 'comentario', rotulo: 'Comentário', tipo: 'textarea', obrig: true, completo: true },
        { campo: 'data_avaliacao', rotulo: 'Data da avaliação', tipo: 'date' },
        { campo: 'origem', rotulo: 'Origem', tipo: 'select', padrao: 'manual', opcoes: [
          { valor: 'manual', rotulo: 'Digitada no painel' },
          { valor: 'google', rotulo: 'Copiada do Google' }
        ]},
        { campo: 'link_perfil', rotulo: 'Link do perfil (opcional)', tipo: 'text' },
        { campo: 'foto_url', rotulo: 'Foto da cliente', tipo: 'image', bucket: 'avaliacoes' },
        { campo: 'ordem', rotulo: 'Ordem', tipo: 'number', padrao: 0 },
        { campo: 'ativo', rotulo: 'Avaliação ativa', tipo: 'check', padrao: true }
      ]
    },

    /* ------------------------------------------------------- LOJA */
    {
      id: 'categorias-produtos',
      titulo: 'Categorias de Produto',
      subtitulo: 'Organização do catálogo da loja',
      grupo: 'Loja',
      icone: 'i-sacola',
      tabela: 'categorias_produtos',
      ordem: 'ordem:asc',
      busca: ['nome'],
      colunas: [
        { campo: 'nome', rotulo: 'Categoria', tipo: 'principal', secundario: 'slug' },
        { campo: 'ordem', rotulo: 'Ordem', tipo: 'numero' },
        { campo: 'ativo', rotulo: 'Ativa', tipo: 'simnao' }
      ],
      campos: [
        { campo: 'nome', rotulo: 'Nome', tipo: 'text', obrig: true },
        { campo: 'slug', rotulo: 'Slug', tipo: 'text' },
        { campo: 'ordem', rotulo: 'Ordem', tipo: 'number', padrao: 0 },
        { campo: 'ativo', rotulo: 'Ativa', tipo: 'check', padrao: true }
      ]
    },
    {
      id: 'produtos',
      titulo: 'Produtos',
      subtitulo: 'Preços, promoções e disponibilidade',
      grupo: 'Loja',
      icone: 'i-sacola',
      tabela: 'produtos',
      ordem: 'ordem:asc',
      busca: ['nome', 'descricao'],
      colunas: [
        { campo: 'nome', rotulo: 'Produto', tipo: 'principal', secundario: 'descricao', imagem: 'imagem_url' },
        { campo: 'categoria_id', rotulo: 'Categoria', tipo: 'ref', ref: { tabela: 'categorias_produtos', campo: 'nome' } },
        { campo: 'preco', rotulo: 'Preço', tipo: 'preco-produto' },
        { campo: 'disponibilidade', rotulo: 'Disponibilidade', tipo: 'selo-texto', formatacao: v => ({ estoque: 'Em estoque', sob_encomenda: 'Sob encomenda', esgotado: 'Esgotado' }[v] || v) },
        { campo: 'ativo', rotulo: 'Ativo', tipo: 'simnao' }
      ],
      campos: [
        { campo: 'nome', rotulo: 'Nome do produto', tipo: 'text', obrig: true },
        { campo: 'slug', rotulo: 'Slug', tipo: 'text' },
        { campo: 'categoria_id', rotulo: 'Categoria', tipo: 'ref', ref: { tabela: 'categorias_produtos', campo: 'nome', ordem: 'ordem:asc' } },
        { campo: 'descricao', rotulo: 'Descrição', tipo: 'textarea', completo: true },
        { campo: 'imagem_url', rotulo: 'Imagem', tipo: 'image', bucket: 'produtos' },
        { campo: 'preco', rotulo: 'Preço (R$)', tipo: 'money', obrig: true },
        { campo: 'preco_promocional', rotulo: 'Preço promocional (R$)', tipo: 'money', ajuda: 'Deixe em branco se não houver promoção.' },
        { campo: 'disponibilidade', rotulo: 'Disponibilidade', tipo: 'select', padrao: 'estoque', opcoes: [
          { valor: 'estoque', rotulo: 'Em estoque' },
          { valor: 'sob_encomenda', rotulo: 'Sob encomenda' },
          { valor: 'esgotado', rotulo: 'Esgotado' }
        ]},
        { campo: 'ordem', rotulo: 'Ordem', tipo: 'number', padrao: 0 },
        { campo: 'ativo', rotulo: 'Produto ativo', tipo: 'check', padrao: true }
      ]
    },
    {
      id: 'pedidos',
      titulo: 'Pedidos',
      subtitulo: 'Pedidos recebidos pelo site',
      grupo: 'Loja',
      icone: 'i-sacola',
      especial: 'pedidos'
    },

    /* ------------------------------------------------------- SISTEMA */
    {
      id: 'backup',
      titulo: 'Backup e Restauração',
      subtitulo: 'Exportar ou restaurar todos os dados em JSON',
      grupo: 'Sistema',
      icone: 'i-baixar',
      especial: 'backup'
    },
    {
      id: 'usuarios',
      titulo: 'Usuários do Painel',
      subtitulo: 'Administradores e profissionais com acesso',
      grupo: 'Sistema',
      icone: 'i-usuarios',
      especial: 'usuarios'
    }
  ];
})();
