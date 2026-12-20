/* ============================================================================
   BELLA'S CABELEIREIROS - CONTEUDO DINAMICO DA PAGINA INICIAL
   ----------------------------------------------------------------------------
   Carrega banners, servicos, profissionais, galerias, avaliacoes e produtos
   diretamente do Supabase e renderiza cada secao. Secoes sem conteudo
   cadastrado ficam ocultas (sem espacos vazios na pagina).
   ========================================================================== */

(function () {
  'use strict';

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
  const U = window.bellaUtil;

  const DADOS = {
    servicos: [],
    profissionais: [],
    produtos: [],
    categorias: [],
    empresa: {},
    site: {}
  };
  window.bellaDados = DADOS;

  const vazio = (titulo, texto) => `
    <div class="vazio" style="grid-column:1/-1">
      <strong>${U.escapar(titulo)}</strong>${U.escapar(texto || '')}
    </div>`;

  /* Onda de entrada dos cards: atraso 0 / 60 / 120 / 180ms (stagger do design system) */
  const onda = i => ['', ' atraso-1', ' atraso-2', ' atraso-3'][i % 4];

  const ocultar = id => {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
    // evita ancora morta: some tambem com os links que apontam para a secao
    document.querySelectorAll(`a[href="#${id}"]`).forEach(a => {
      const item = a.closest('.menu li') || a.closest('.rodape-lista li') || a;
      item.hidden = true;
    });
  };

  /* ======================================================================
     1. CONFIGURACOES DA EMPRESA E DO SITE
     ====================================================================== */
  async function carregarConfiguracoes() {
    const [empresa, site] = await Promise.all([
      U.select('configuracoes_empresa', '*', { limite: 1 }),
      U.select('configuracoes_site', 'chave, valor')
    ]);

    const cfg = empresa[0] || {};
    const mapa = {};
    (site || []).forEach(l => { mapa[l.chave] = l.valor; });

    DADOS.empresa = cfg;
    DADOS.site = mapa;

    // Barra promocional
    const barra = mapa.barra_promocional;
    if (barra) {
      const texto = $('#barra-promo-texto');
      const caixa = $('#barra-promo');
      if (!barra.ativo && caixa) caixa.style.display = 'none';
      if (texto && barra.mensagem) {
        texto.innerHTML = barra.link
          ? `<a href="${U.escapar(barra.link)}">${U.escapar(barra.mensagem)}</a>`
          : U.escapar(barra.mensagem);
      }
    }

    // Telefone e redes sociais
    if (cfg.telefone) {
      const tel = $('#barra-telefone span');
      if (tel) tel.textContent = cfg.telefone;
      const cont = $('#contato-telefone');
      if (cont) cont.textContent = cfg.telefone;
      const rodape = $('#rodape-telefone');
      if (rodape) rodape.textContent = cfg.telefone;
    }
    if (cfg.whatsapp) window.BellaZap?.(cfg.whatsapp, cfg.telefone);

    if (cfg.instagram_url || cfg.facebook_url) {
      const montarRedes = (alvo, classe) => {
        const caixa = document.getElementById(alvo);
        if (!caixa) return;
        caixa.innerHTML = '';
        if (cfg.instagram_url) {
          caixa.insertAdjacentHTML('beforeend',
            `<a href="${U.escapar(cfg.instagram_url)}" target="_blank" rel="noopener noreferrer" aria-label="Instagram"><svg aria-hidden="true"><use href="#i-instagram"></use></svg></a>`);
        }
        if (cfg.facebook_url) {
          caixa.insertAdjacentHTML('beforeend',
            `<a href="${U.escapar(cfg.facebook_url)}" target="_blank" rel="noopener noreferrer" aria-label="Facebook"><svg aria-hidden="true"><use href="#i-facebook"></use></svg></a>`);
        }
        if (cfg.whatsapp) {
          caixa.insertAdjacentHTML('beforeend',
            `<a href="${U.linkWhatsApp(cfg.whatsapp)}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><svg aria-hidden="true"><use href="#i-whatsapp"></use></svg></a>`);
        }
      };
      montarRedes('barra-redes');
      montarRedes('menu-mobile-redes');
      montarRedes('rodape-redes');
    }

    // Endereco / horarios
    const endereco = [cfg.endereco, cfg.numero].filter(Boolean).join(', ');
    const linhaEndereco = [endereco, `${cfg.bairro || ''}`.trim(), `${cfg.cidade || ''}${cfg.uf ? '/' + cfg.uf : ''} - CEP ${cfg.cep || ''}`]
      .filter(Boolean).join('<br>');
    if (endereco) {
      const alvo = $('#contato-endereco');
      if (alvo) alvo.innerHTML = linhaEndereco;
      const rodape = $('#rodape-endereco');
      if (rodape) rodape.innerHTML = linhaEndereco;
    }

    if (Array.isArray(cfg.horarios) && cfg.horarios.length) {
      const abertos = cfg.horarios.filter(h => h.abre);
      const dias = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
      const grupos = {};
      abertos.forEach(h => {
        const chave = `${h.abre_as}-${h.fecha_as}`;
        (grupos[chave] = grupos[chave] || []).push(dias[h.dia]);
      });
      const partes = Object.entries(grupos).map(([chave, ds]) => {
        const [ini, fim] = chave.split('-');
        const formato = t => {
          const [h, m] = t.split(':');
          return `${h}h${m !== '00' ? m : ''}`;
        };
        return `<strong>${ds.join(', ').replace(/, ([^,]*)$/, ' e $1')}</strong>, das ${formato(ini)} às ${formato(fim)}`;
      });
      const fechados = cfg.horarios.filter(h => !h.abre).map(h => dias[h.dia]);
      let html = partes.join('<br>');
      if (fechados.length) {
        html += `<br>${fechados.join(' e ').replace(/, ([^,]*)$/, ' e $1')}: fechado`;
      }
      const alvo = $('#contato-horarios');
      if (alvo) alvo.innerHTML = html;
      const rodape = $('#rodape-horarios');
      if (rodape) rodape.innerHTML = html;
    }

    // Sobre
    if (cfg.sobre_titulo) $('#sobre-titulo').textContent = cfg.sobre_titulo;
    if (cfg.sobre_texto) {
      $('#sobre-texto').innerHTML = String(cfg.sobre_texto)
        .split(/\n{2,}/)
        .map(p => `<p>${U.escapar(p).replace(/\n/g, '<br>')}</p>`)
        .join('');
    }
    if (cfg.sobre_imagem_1) $('#sobre-img-1').src = cfg.sobre_imagem_1;
    if (cfg.sobre_imagem_2) $('#sobre-img-2').src = cfg.sobre_imagem_2;
    if (Array.isArray(cfg.sobre_diferenciais) && cfg.sobre_diferenciais.length) {
      $('#sobre-diferenciais').innerHTML = cfg.sobre_diferenciais.map(d => `
        <li><svg aria-hidden="true"><use href="#i-check-circ"></use></svg>${U.escapar(d)}</li>`).join('');
    }

    // Diferenciais do hero
    if (Array.isArray(mapa.hero_diferenciais)) {
      DADOS.heroDiferenciais = mapa.hero_diferenciais;
    }

    // Rodape
    if (mapa.rodape_descricao) {
      $('#rodape-descricao').textContent = String(mapa.rodape_descricao);
    }

    // Identidade visual / SEO
    if (cfg.logo_url) {
      const logo = $('#logo-cabecalho');
      if (logo) logo.src = cfg.logo_url;
      const logoRodape = $('.rodape-logo');
      if (logoRodape) logoRodape.src = cfg.logo_url;
    }
    if (cfg.meta_title) document.title = cfg.meta_title;
    if (cfg.meta_description) {
      const meta = document.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute('content', cfg.meta_description);
    }

    // Visibilidade das secoes
    const secoes = mapa.secoes_ativas || {};
    Object.entries(secoes).forEach(([chave, ativo]) => {
      if (!ativo) {
        const mapaId = {
          servicos: 'servicos', profissionais: 'profissionais', sobre: 'sobre',
          galeria: 'galeria', trabalhos: 'trabalhos', avaliacoes: 'avaliacoes',
          produtos: 'produtos', contato: 'contato'
        };
        if (mapaId[chave]) ocultar(mapaId[chave]);
      }
    });

    // WhatsApp flutuante
    if (mapa.whatsapp_flutuante && mapa.whatsapp_flutuante.ativo === false) {
      const zap = $('#zap-flutuante');
      if (zap) zap.style.display = 'none';
    }

    return { cfg, mapa };
  }

  /* ======================================================================
     2. BANNERS DO HERO (slider)
     ====================================================================== */
  function montarSlide(b) {
    const diferencias = (DADOS.heroDiferenciais || []).map(d => `
      <span class="hero-diferencial"><svg aria-hidden="true"><use href="#i-check"></use></svg>${U.escapar(d)}</span>`).join('');

    const botoes = [];
    if (b.texto_botao) {
      botoes.push(`<a class="btn btn-primario" href="${U.escapar(b.link_botao || '/agendar')}">${U.escapar(b.texto_botao)}</a>`);
    }
    if (b.texto_botao_sec) {
      botoes.push(`<a class="btn btn-contorno-claro" href="${U.escapar(b.link_botao_sec || '#servicos')}">${U.escapar(b.texto_botao_sec)}</a>`);
    }

    const estilo = b.cor_fundo ? ` style="background:${U.escapar(b.cor_fundo)}"` : '';

    return `
      <div class="hero-slide"${estilo}>
        ${b.imagem_url ? `<img src="${U.escapar(b.imagem_url)}" alt="${U.escapar(b.imagem_alt || b.titulo || 'Bella\'s Cabeleireiros')}" loading="${b.ordem === 1 ? 'eager' : 'lazy'}">` : ''}
        <div class="container">
          <div class="hero-conteudo">
            <span class="hero-olho">Bella's Cabeleireiros · Botucatu/SP</span>
            <h1>${destacarTitulo(b.titulo || 'Realce Sua Beleza')}</h1>
            ${b.subtitulo ? `<p class="hero-subtitulo">${U.escapar(b.subtitulo)}</p>` : ''}
            ${b.texto ? `<p class="hero-texto">${U.escapar(b.texto)}</p>` : ''}
            <div class="hero-botoes">${botoes.join('')}</div>
            <div class="hero-diferenciais">${diferencias}</div>
          </div>
        </div>
      </div>`;
  }

  /* Destaca a ultima palavra do titulo com efeito dourado */
  function destacarTitulo(titulo) {
    const partes = U.escapar(titulo).split(' ');
    if (partes.length === 1) return `<em>${partes[0]}</em>`;
    const ultimo = partes.pop();
    return `${partes.join(' ')} <em>${ultimo}</em>`;
  }

  async function carregarHero() {
    const banners = await U.select('banners', '*', {
      igual: { tipo: 'hero', ativo: true },
      ordenar: 'ordem:asc'
    });

    if (!banners.length) return; // mantem o slide estatico de reserva

    const alvo = $('#hero-slides');
    alvo.innerHTML = banners.map(montarSlide).join('');

    const pontos = $('#hero-pontos');
    pontos.innerHTML = banners.map((_, i) =>
      `<button class="hero-ponto${i === 0 ? ' ativo' : ''}" data-indice="${i}" role="tab" aria-label="Ir para o banner ${i + 1}"></button>`
    ).join('');

    let indice = 0;
    let timer = null;

    function mostrar(i) {
      indice = (i + banners.length) % banners.length;
      $$('.hero-slide', alvo).forEach((el, k) => el.classList.toggle('ativo', k === indice));
      $$('.hero-ponto', pontos).forEach((el, k) => el.classList.toggle('ativo', k === indice));
    }
    function proximo() { mostrar(indice + 1); reiniciar(); }
    function anterior() { mostrar(indice - 1); reiniciar(); }
    function reiniciar() {
      clearInterval(timer);
      // quem prefere menos movimento nao recebe troca automatica de banner
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      timer = setInterval(() => mostrar(indice + 1), 7000);
    }

    $$('.hero-ponto', pontos).forEach(p =>
      p.addEventListener('click', () => { mostrar(Number(p.dataset.indice)); reiniciar(); })
    );

    const hero = $('.hero');
    hero?.addEventListener('mouseenter', () => clearInterval(timer));
    hero?.addEventListener('mouseleave', reiniciar);

    window.BellaHero = { proximo, anterior };
    reiniciar();
  }

  /* ======================================================================
     3. SERVICOS
     ====================================================================== */
  async function carregarServicos() {
    const [servicos, categorias] = await Promise.all([
      U.select('servicos', '*', { igual: { ativo: true }, ordenar: 'ordem:asc' }),
      U.select('categorias_servicos', '*', { igual: { ativo: true }, ordenar: 'ordem:asc' })
    ]);

    DADOS.categorias = categorias;
    DADOS.servicos = servicos.map(s => {
      const cat = categorias.find(c => c.id === s.categoria_id);
      return { ...s, categoria_nome: cat ? cat.nome : null };
    });

    const grade = $('#grade-servicos');
    if (!grade) return;

    if (!DADOS.servicos.length) {
      document.getElementById('servicos')?.setAttribute('hidden', '');
      return;
    }

    grade.innerHTML = DADOS.servicos.map((s, i) => {
      const preco = U.linhaPreco(s.preco, s.preco_tipo);
      const duracao = s.duracao_min
        ? `<span class="card-duracao"><svg aria-hidden="true"><use href="#i-relogio"></use></svg>${s.duracao_min} min</span>` : '';
      const imagem = s.imagem_url
        ? `<img src="${U.escapar(s.imagem_url)}" alt="${U.escapar(s.nome)}" loading="lazy">`
        : `<div style="width:100%;height:100%;display:grid;place-items:center;color:#C75B7A"><svg style="width:54px;height:54px" aria-hidden="true"><use href="#i-tesoura"></use></svg></div>`;

      return `
        <article class="card-servico reveal${onda(i)}">
          <div class="card-servico-imagem">
            ${imagem}
            ${s.categoria_nome ? `<span class="badge">${U.escapar(s.categoria_nome)}</span>` : ''}
          </div>
          <div class="card-servico-corpo">
            <h3>${U.escapar(s.nome)}</h3>
            <p>${U.escapar(s.descricao || '')}</p>
            <div class="card-servico-meta">
              <span class="card-preco">${U.escapar(preco.principal)}<small>${U.escapar(preco.rotulo)}</small></span>
              ${duracao}
            </div>
            <a class="btn btn-primario btn-pequeno btn-bloco" href="/agendar?servico=${encodeURIComponent(s.id)}">Agendar</a>
          </div>
        </article>`;
    }).join('');

    // Rodape: lista de categorias de servicos
    const rodapeServicos = $('#rodape-servicos');
    if (rodapeServicos && categorias.length) {
      rodapeServicos.innerHTML = categorias.slice(0, 5).map(c =>
        `<li><a href="#servicos">${U.escapar(c.nome)}</a></li>`).join('');
    }
  }

  /* ======================================================================
     4. PROFISSIONAIS
     ====================================================================== */
  async function carregarProfissionais() {
    const [funcionarios, vinculos] = await Promise.all([
      U.select('funcionarios', '*', { igual: { disponivel: true }, ordenar: 'ordem:asc' }),
      U.select('funcionarios_servicos', 'funcionario_id, servico_id')
    ]);

    if (!funcionarios.length) {
      document.getElementById('profissionais')?.setAttribute('hidden', '');
      return;
    }

    const servicosPorFunc = {};
    vinculos.forEach(v => {
      (servicosPorFunc[v.funcionario_id] = servicosPorFunc[v.funcionario_id] || []).push(v.servico_id);
    });

    DADOS.profissionais = funcionarios.map(f => ({
      ...f,
      servico_ids: servicosPorFunc[f.id] || []
    }));

    const grade = $('#grade-profissionais');
    if (!grade) return;

    grade.innerHTML = DADOS.profissionais.map((f, i) => {
      const nomes = (f.servico_ids || [])
        .map(id => (DADOS.servicos.find(s => s.id === id) || {}).nome)
        .filter(Boolean);

      const foto = f.foto_url
        ? `<img src="${U.escapar(f.foto_url)}" alt="Foto de ${U.escapar(f.nome)}" loading="lazy">`
        : `<div style="width:100%;height:100%;display:grid;place-items:center;color:#C75B7A"><svg style="width:64px;height:64px" aria-hidden="true"><use href="#i-usuarios"></use></svg></div>`;

      return `
        <article class="card-profissional reveal${onda(i)}">
          <div class="card-profissional-foto">
            ${foto}
            <span class="card-profissional-status${f.disponivel ? '' : ' indisponivel'}"><i></i>${f.disponivel ? 'Disponível' : 'Indisponível'}</span>
          </div>
          <h3>${U.escapar(f.nome)}</h3>
          ${f.cargo ? `<span class="card-profissional-cargo">${U.escapar(f.cargo)}</span>` : ''}
          <p>${U.escapar(f.bio || '')}</p>
          ${f.experiencia ? `<span class="card-profissional-exp"><svg aria-hidden="true"><use href="#i-premio"></use></svg>${U.escapar(f.experiencia)}</span>` : ''}
          ${nomes.length ? `<p style="font-size:.8rem;color:#756B6E;padding-inline:24px"><strong>Serviços:</strong> ${U.escapar(nomes.slice(0, 4).join(' · '))}${nomes.length > 4 ? '...' : ''}</p>` : ''}
          <a class="btn btn-contorno btn-pequeno" href="/agendar?profissional=${encodeURIComponent(f.id)}">Agendar com ${U.escapar(f.nome.split(' ')[0])}</a>
        </article>`;
    }).join('');
  }

  /* ======================================================================
     5. GALERIA DO ESPACO
     ====================================================================== */
  async function carregarGaleriaEspaco() {
    const imagens = await U.select(
      'imagens_galeria',
      '*, galerias!inner(tipo)',
      { igual: { ativo: true, 'galerias.tipo': 'espaco' }, ordenar: 'ordem:asc' }
    ).catch(() => []);

    const grade = $('#grade-galeria');
    if (!grade) return;

    if (!imagens.length) {
      document.getElementById('galeria')?.setAttribute('hidden', '');
      return;
    }

    DADOS.galeriaEspaco = imagens;

    grade.innerHTML = imagens.map((img, i) => `
      <button class="item-galeria reveal${onda(i)}" data-indice="${i}" type="button" aria-label="Ampliar: ${U.escapar(img.titulo)}">
        <img src="${U.escapar(img.imagem_url)}" alt="${U.escapar(img.descricao || img.titulo || 'Foto do salão Bella\'s Cabeleireiros')}" loading="lazy">
        <span class="item-galeria-legenda">
          <b>${U.escapar(img.titulo)}</b>
          ${img.categoria ? `<span>${U.escapar(img.categoria)}</span>` : ''}
        </span>
      </button>`).join('');

    $$('.item-galeria', grade).forEach(btn => {
      btn.addEventListener('click', () => {
        window.BellaLightbox.abrir(
          imagens.map(im => ({ url: im.imagem_url, titulo: im.titulo, descricao: im.descricao, alt: im.descricao || im.titulo })),
          Number(btn.dataset.indice)
        );
      });
    });
  }

  /* ======================================================================
     6. BANNER PROMOCIONAL
     ====================================================================== */
  async function carregarBannerPromocional() {
    const banners = await U.select('banners', '*', {
      igual: { tipo: 'promocional', ativo: true },
      ordenar: 'ordem:asc'
    });

    if (!banners.length) {
      document.getElementById('promocao')?.setAttribute('hidden', '');
      return;
    }

    const b = banners[0];
    const alvo = $('#banner-promo');
    if (!alvo) return;

    const estilo = b.cor_fundo ? `style="background:${U.escapar(b.cor_fundo)}"` : '';
    alvo.setAttribute('style', estilo ? `background:${U.escapar(b.cor_fundo)}` : '');

    alvo.innerHTML = `
      ${b.imagem_url ? `<img src="${U.escapar(b.imagem_url)}" alt="${U.escapar(b.imagem_alt || 'Salão Bella\'s Cabeleireiros')}" loading="lazy">` : ''}
      <div class="banner-promo-conteudo">
        <span class="eyebrow">Para você</span>
        <h2>${U.escapar(b.titulo || '')}</h2>
        ${b.texto ? `<p>${U.escapar(b.texto)}</p>` : ''}
        ${b.texto_botao ? `<a class="btn btn-dourado" href="${U.escapar(b.link_botao || '/agendar')}">${U.escapar(b.texto_botao)}</a>` : ''}
      </div>`;

    if (b.cor_texto) alvo.style.color = b.cor_texto;
  }

  /* ======================================================================
     7. TRABALHOS / TRANSFORMACOES (com filtros)
     ====================================================================== */
  async function carregarTrabalhos() {
    const imagens = await U.select(
      'imagens_galeria',
      '*, galerias!inner(tipo)',
      { igual: { ativo: true, 'galerias.tipo': 'trabalhos' }, ordenar: 'ordem:asc' }
    ).catch(() => []);

    const grade = $('#grade-trabalhos');
    if (!grade) return;

    if (!imagens.length) {
      document.getElementById('trabalhos')?.setAttribute('hidden', '');
      return;
    }

    DADOS.trabalhos = imagens;

    // Categorias existentes nas fotos + categorias padrao do site
    const padrao = (DADOS.site.categorias_trabalhos || []);
    const existentes = [...new Set(imagens.map(i => i.categoria).filter(Boolean))];
    const categorias = [...new Set([...padrao, ...existentes])];

    const filtros = $('#filtros-trabalhos');
    filtros.innerHTML = ['Todos', ...categorias].map((c, i) =>
      `<button class="filtro${i === 0 ? ' ativo' : ''}" data-cat="${U.escapar(c)}" type="button">${U.escapar(c)}</button>`
    ).join('');

    function renderizar(categoria) {
      const lista = categoria === 'Todos'
        ? imagens
        : imagens.filter(i => i.categoria === categoria);

      grade.innerHTML = lista.map((img, pos) => {
        const indice = imagens.indexOf(img);
        return `
          <button class="item-galeria reveal${onda(pos)}" data-indice="${indice}" type="button" aria-label="Ampliar: ${U.escapar(img.titulo)}">
            <img src="${U.escapar(img.imagem_url)}" alt="${U.escapar(img.descricao || img.titulo || 'Trabalho realizado no Bella\'s Cabeleireiros')}" loading="lazy">
            <span class="item-galeria-legenda">
              <b>${U.escapar(img.titulo)}</b>
              ${img.categoria ? `<span>${U.escapar(img.categoria)}</span>` : ''}
            </span>
          </button>`;
      }).join('') || vazio('Nenhum trabalho nesta categoria', 'Escolha outra categoria.');

      // os cards recriados no filtro precisam voltar para a fila do reveal
      window.observarReveal?.();

      $$('.item-galeria', grade).forEach(btn => {
        btn.addEventListener('click', () => {
          window.BellaLightbox.abrir(
            lista.map(im => ({ url: im.imagem_url, titulo: im.titulo, descricao: im.descricao, alt: im.descricao || im.titulo })),
            lista.indexOf(imagens[Number(btn.dataset.indice)])
          );
        });
      });
    }

    $$('.filtro', filtros).forEach(btn => {
      btn.addEventListener('click', () => {
        $$('.filtro', filtros).forEach(b => b.classList.remove('ativo'));
        btn.classList.add('ativo');
        renderizar(btn.dataset.cat);
      });
    });

    renderizar('Todos');
  }

  /* ======================================================================
     8. AVALIACOES
     ====================================================================== */
  async function carregarAvaliacoes() {
    const avaliacoes = await U.select('avaliacoes', '*', {
      igual: { ativo: true },
      ordenar: 'ordem:asc'
    });

    const grade = $('#grade-avaliacoes');
    if (!grade) return;

    if (!avaliacoes.length) {
      document.getElementById('avaliacoes')?.setAttribute('hidden', '');
      return;
    }

    // a secao vem com "hidden" no HTML: libera quando ha avaliacoes reais
    document.getElementById('avaliacoes')?.removeAttribute('hidden');

    grade.innerHTML = avaliacoes.map((a, i) => {
      const iniciais = a.nome.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase();
      const avatar = a.foto_url
        ? `<span class="card-avaliacao-avatar"><img src="${U.escapar(a.foto_url)}" alt="Foto de ${U.escapar(a.nome)}" loading="lazy"></span>`
        : `<span class="card-avaliacao-avatar" aria-hidden="true">${U.escapar(iniciais)}</span>`;

      return `
        <article class="card-avaliacao reveal${onda(i)}">
          <div class="card-avaliacao-estrelas" role="img" aria-label="Nota ${a.nota} de 5 estrelas">${U.estrelas(a.nota)}</div>
          <p>${U.escapar(a.comentario)}</p>
          <div class="card-avaliacao-autor">
            ${avatar}
            <span>
              <b>${U.escapar(a.nome)}</b>
              <span>${a.data_avaliacao ? U.dataBR(a.data_avaliacao) : (a.origem === 'google' ? 'Avaliação no Google' : '')}</span>
            </span>
          </div>
        </article>`;
    }).join('');

    const urlGoogle = DADOS.empresa.google_avaliacoes_url;
    const cta = $('#cta-google');
    if (cta && urlGoogle) {
      cta.innerHTML = `<a class="btn btn-contorno" href="${U.escapar(urlGoogle)}" target="_blank" rel="noopener noreferrer">
        <svg aria-hidden="true"><use href="#i-estrela"></use></svg> Ver avaliações no Google
      </a>`;
    }
  }

  /* ======================================================================
     9. PRODUTOS (secao opcional)
     ====================================================================== */
  async function carregarProdutos() {
    const secoes = DADOS.site.secoes_ativas || {};
    const habilitado = secoes.produtos === true;

    if (!habilitado) { ocultar('produtos'); return; }

    const [produtos, categorias] = await Promise.all([
      U.select('produtos', '*', { igual: { ativo: true }, ordenar: 'ordem:asc' }),
      U.select('categorias_produtos', '*', { igual: { ativo: true }, ordenar: 'ordem:asc' })
    ]);

    if (!produtos.length) { ocultar('produtos'); return; }

    // a secao vem com "hidden" no HTML: libera quando ha produtos reais
    const secaoProdutos = document.getElementById('produtos');
    if (secaoProdutos) secaoProdutos.hidden = false;

    DADOS.produtos = produtos.map(p => {
      const cat = categorias.find(c => c.id === p.categoria_id);
      return { ...p, categoria_nome: cat ? cat.nome : null };
    });

    const grade = $('#grade-produtos');
    if (!grade) return;

    grade.innerHTML = DADOS.produtos.map((p, i) => {
      const esgotado = p.disponibilidade === 'esgotado';
      const promocao = p.preco_promocional != null && p.preco_promocional < p.preco;
      const imagem = p.imagem_url
        ? `<img src="${U.escapar(p.imagem_url)}" alt="${U.escapar(p.nome)}" loading="lazy">`
        : `<div style="width:100%;height:100%;display:grid;place-items:center;color:#C75B7A"><svg style="width:54px;height:54px" aria-hidden="true"><use href="#i-sacola"></use></svg></div>`;

      return `
        <article class="card-produto reveal${onda(i)}">
          ${promocao ? '<span class="card-produto-promo">Oferta</span>' : ''}
          <div class="card-produto-imagem">${imagem}</div>
          <div class="card-produto-corpo">
            ${p.categoria_nome ? `<span class="card-produto-categoria">${U.escapar(p.categoria_nome)}</span>` : ''}
            <h3>${U.escapar(p.nome)}</h3>
            <p>${U.escapar(p.descricao || '')}</p>
            <div class="card-produto-preco">
              <b>${U.moeda(promocao ? p.preco_promocional : p.preco)}</b>
              ${promocao ? `<s>${U.moeda(p.preco)}</s>` : ''}
            </div>
            ${esgotado
              ? `<span class="card-produto-esgotado">Indisponível no momento</span>`
              : `<button class="btn btn-primario btn-pequeno btn-bloco" data-produto="${p.id}" type="button">Adicionar ao carrinho</button>`}
          </div>
        </article>`;
    }).join('');

    $$('[data-produto]', grade).forEach(btn => {
      btn.addEventListener('click', () => {
        const produto = DADOS.produtos.find(p => p.id === btn.dataset.produto);
        if (produto) window.BellaCarrinho?.adicionar(produto, btn);
      });
    });

    window.bellaUtil.atualizarBadgeCarrinho();
  }

  /* ======================================================================
     10. CONTATO
     ====================================================================== */
  function carregarContato() {
    const cfg = DADOS.empresa || {};
    if (cfg.google_maps_url) {
      const btn = $('#btn-mapa');
      if (btn) btn.href = cfg.google_maps_url;
    }
    if (cfg.email) {
      const acoes = $('.contato-acoes');
      if (acoes && !$('#btn-email')) {
        acoes.insertAdjacentHTML('beforeend',
          `<a class="btn btn-contorno" id="btn-email" href="mailto:${U.escapar(cfg.email)}"><svg aria-hidden="true"><use href="#i-mail"></use></svg> E-mail</a>`);
      }
    }
  }

  /* ======================================================================
     EXECUCAO
     ====================================================================== */
  async function iniciar() {
    if (!window.SB) {
      mostrarFalha('Não foi possível conectar ao banco de dados. Verifique a configuração em <code>assets/js/config.js</code>.');
      return;
    }

    try {
      await carregarConfiguracoes();
    } catch (erro) {
      console.error('[Bella] Configurações:', erro);
    }

    // Servicos primeiro: os cards de profissionais dependem dos nomes dos servicos
    await Promise.allSettled([carregarServicos()]);

    const tarefas = [
      carregarHero(),
      carregarProfissionais(),
      carregarGaleriaEspaco(),
      carregarBannerPromocional(),
      carregarTrabalhos(),
      carregarAvaliacoes(),
      carregarProdutos()
    ];

    await Promise.allSettled(tarefas);

    try { carregarContato(); } catch (e) { console.error(e); }

    // Ativa as animacoes de entrada para os novos elementos
    window.observarReveal?.();

    // Pagina com nenhuma secao de conteudo (erro de rede) mostra aviso discreto
    const visiveis = $$('main section:not([hidden])').length;
    if (visiveis <= 2) {
      mostrarFalha('Estamos carregando as informações do salão. Atualize a página em alguns instantes.');
    }
  }

  function mostrarFalha(html) {
    const hero = $('#inicio');
    if (!hero) return;
    if ($('.hero-falha')) return;
    hero.insertAdjacentHTML('beforeend',
      `<div class="hero-falha" style="position:relative;z-index:6;background:rgba(33,23,25,.86);color:#F8E3E7;padding:16px 24px;text-align:center;font-size:.9rem">${html}</div>`);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
