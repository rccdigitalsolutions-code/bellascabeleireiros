/* ============================================================================
   BELLA'S CABELEIREIROS - INTERACOES DO SITE
   Cabecalho fixo, menu mobile, busca, animacoes de rolagem, lightbox
   ========================================================================== */

(function () {
  'use strict';

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  /* ------------------------------------------------- CABECALHO FIXO */
  const cabecalho = $('#cabecalho');
  let ultimoY = window.scrollY;
  const aoRolar = () => {
    const y = window.scrollY;
    if (cabecalho) {
      cabecalho.classList.toggle('sombra', y > 12);
      // some descendo, aparece subindo (nunca perto do topo nem com menu aberto)
      if (y > 320 && y > ultimoY + 4 && !menuMobile?.classList.contains('aberto')) {
        cabecalho.classList.add('escondido');
      } else if (y < ultimoY - 4 || y < 320) {
        cabecalho.classList.remove('escondido');
      }
    }
    ultimoY = y;
    destacarMenu();
  };
  window.addEventListener('scroll', aoRolar, { passive: true });

  /* ------------------------------------------- MENU MOBILE */
  const menuMobile = $('#menu-mobile');
  const btnAbrir = $('#abrir-menu');
  const btnFechar = $('#fechar-menu');

  function abrirMenu() {
    cabecalho?.classList.remove('escondido');
    menuMobile.classList.add('aberto');
    btnAbrir.classList.add('aberto');
    btnAbrir.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }
  function fecharMenu() {
    menuMobile.classList.remove('aberto');
    btnAbrir.classList.remove('aberto');
    btnAbrir.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  if (btnAbrir) btnAbrir.addEventListener('click', abrirMenu);
  if (btnFechar) btnFechar.addEventListener('click', fecharMenu);
  if (menuMobile) {
    menuMobile.addEventListener('click', e => {
      if (e.target === menuMobile || e.target.closest('nav a')) fecharMenu();
    });
  }

  /* ------------------------------------------- BUSCA */
  const overlayBusca = $('#busca-overlay');
  const inputBusca = $('#busca-input');
  const resultadosBusca = $('#busca-resultados');

  function abrirBusca() {
    overlayBusca.classList.add('aberto');
    document.body.style.overflow = 'hidden';
    setTimeout(() => inputBusca && inputBusca.focus(), 80);
  }
  function fecharBusca() {
    overlayBusca.classList.remove('aberto');
    document.body.style.overflow = '';
  }

  $('#abrir-busca')?.addEventListener('click', abrirBusca);
  $('#fechar-busca')?.addEventListener('click', fecharBusca);
  overlayBusca?.addEventListener('click', e => {
    if (e.target === overlayBusca) fecharBusca();
  });

  const ICONES = {
    servico: '#i-tesoura',
    profissional: '#i-usuarios',
    produto: '#i-sacola',
    pagina: '#i-seta-dir'
  };

  function executarBusca(termo) {
    const t = termo.trim().toLowerCase();
    if (t.length < 2) {
      resultadosBusca.innerHTML = '<div class="busca-vazio">Digite para pesquisar em serviços, profissionais e produtos.</div>';
      return;
    }

    const dados = window.bellaDados || {};
    const achados = [];

    (dados.servicos || []).forEach(s => {
      const alvo = `${s.nome} ${s.descricao || ''} ${s.categoria_nome || ''}`.toLowerCase();
      if (alvo.includes(t)) {
        achados.push({
          tipo: 'servico', titulo: s.nome,
          sub: s.categoria_nome ? `Serviço · ${s.categoria_nome}` : 'Serviço',
          href: '#servicos'
        });
      }
    });

    (dados.profissionais || []).forEach(f => {
      const alvo = `${f.nome} ${f.cargo || ''} ${f.bio || ''}`.toLowerCase();
      if (alvo.includes(t)) {
        achados.push({
          tipo: 'profissional', titulo: f.nome,
          sub: f.cargo ? `Profissional · ${f.cargo}` : 'Profissional',
          href: '#profissionais'
        });
      }
    });

    (dados.produtos || []).forEach(p => {
      const alvo = `${p.nome} ${p.descricao || ''} ${p.categoria_nome || ''}`.toLowerCase();
      if (alvo.includes(t)) {
        achados.push({
          tipo: 'produto', titulo: p.nome,
          sub: p.categoria_nome ? `Produto · ${p.categoria_nome}` : 'Produto',
          href: '#produtos'
        });
      }
    });

    const paginas = [
      { titulo: 'Agendar Horário', sub: 'Página', href: '/agendar' },
      { titulo: 'Nossos Serviços', sub: 'Seção', href: '#servicos' },
      { titulo: 'Conheça Nosso Espaço', sub: 'Seção', href: '#galeria' },
      { titulo: 'Contato e Localização', sub: 'Seção', href: '#contato' },
      { titulo: 'O Que Nossas Clientes Dizem', sub: 'Seção', href: '#avaliacoes' }
    ];
    paginas.forEach(p => {
      if (`${p.titulo} ${p.sub}`.toLowerCase().includes(t)) achados.push({ tipo: 'pagina', ...p });
    });

    if (!achados.length) {
      resultadosBusca.innerHTML = `<div class="busca-vazio">Nada encontrado para “${window.bellaUtil.escapar(termo)}”.</div>`;
      return;
    }

    resultadosBusca.innerHTML = achados.slice(0, 12).map(a => `
      <a class="busca-resultado" href="${a.href}" role="option">
        <span class="busca-resultado-icone"><svg aria-hidden="true"><use href="${ICONES[a.tipo] || '#i-seta-dir'}"></use></svg></span>
        <span>
          <b>${window.bellaUtil.escapar(a.titulo)}</b>
          <span>${window.bellaUtil.escapar(a.sub)}</span>
        </span>
      </a>
    `).join('');

    $$('.busca-resultado', resultadosBusca).forEach(el => {
      el.addEventListener('click', () => setTimeout(fecharBusca, 60));
    });
  }

  let timerBusca;
  inputBusca?.addEventListener('input', e => {
    clearTimeout(timerBusca);
    timerBusca = setTimeout(() => executarBusca(e.target.value), 220);
  });

  /* ------------------------------------------------- TECLAS (ESC) */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      fecharBusca();
      fecharMenu();
      fecharLightbox();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      abrirBusca();
    }
  });

  /* ------------------------------------------- ANIMACAO AO ROLAR */
  const observador = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visivel');
        observador.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  function observarReveal() {
    $$('.reveal:not(.visivel)').forEach(el => observador.observe(el));
  }
  window.observarReveal = observarReveal;
  document.addEventListener('DOMContentLoaded', observarReveal);

  /* ------------------------------------------- MENU ATIVO */
  const secoes = $$('main section[id]');
  const linksMenu = $$('.menu a[href^="#"]');

  function destacarMenu() {
    let atual = 'inicio';
    const limite = window.scrollY + 160;
    secoes.forEach(sec => {
      // secao oculta (hidden) tem offsetTop 0 e sequestrava o destaque
      if (sec.hidden || !sec.getClientRects().length) return;
      if (sec.offsetTop <= limite) atual = sec.id;
    });
    linksMenu.forEach(a => {
      a.classList.toggle('ativo', a.getAttribute('href') === `#${atual}`);
    });
  }

  /* ------------------------------------------- LIGHTBOX */
  const lightbox = $('#lightbox');
  const lbImg = $('#lightbox-img');
  const lbLegenda = $('#lightbox-legenda');
  let lbItens = [];
  let lbIndice = 0;

  function abrirLightbox(itens, indice) {
    lbItens = itens;
    lbIndice = indice;
    mostrarLightbox();
    lightbox.classList.add('aberto');
    document.body.style.overflow = 'hidden';
  }
  function mostrarLightbox() {
    const item = lbItens[lbIndice];
    if (!item) return;
    lbImg.src = item.url;
    lbImg.alt = item.alt || item.titulo || 'Imagem do salão';
    lbLegenda.innerHTML = item.titulo
      ? `<b>${window.bellaUtil.escapar(item.titulo)}</b>${item.descricao ? `<span>${window.bellaUtil.escapar(item.descricao)}</span>` : ''}`
      : '';
  }
  function fecharLightbox() {
    if (!lightbox || !lightbox.classList.contains('aberto')) return;
    lightbox.classList.remove('aberto');
    document.body.style.overflow = '';
  }
  function navegarLightbox(passo) {
    if (!lbItens.length) return;
    lbIndice = (lbIndice + passo + lbItens.length) % lbItens.length;
    mostrarLightbox();
  }

  window.BellaLightbox = { abrir: abrirLightbox };

  $('#lightbox-fechar')?.addEventListener('click', fecharLightbox);
  $('#lightbox-anterior')?.addEventListener('click', () => navegarLightbox(-1));
  $('#lightbox-proximo')?.addEventListener('click', () => navegarLightbox(1));
  lightbox?.addEventListener('click', e => {
    if (e.target === lightbox) fecharLightbox();
  });

  /* swipe no celular: arrastar para a esquerda/direita troca a foto */
  let lbToqueX = null;
  lightbox?.addEventListener('touchstart', e => {
    lbToqueX = e.changedTouches[0].clientX;
  }, { passive: true });
  lightbox?.addEventListener('touchend', e => {
    if (lbToqueX == null) return;
    const dx = e.changedTouches[0].clientX - lbToqueX;
    lbToqueX = null;
    if (Math.abs(dx) > 50) navegarLightbox(dx < 0 ? 1 : -1);
  }, { passive: true });

  /* ------------------------------------------- SLIDER DO HERO */
  const btnAnterior = $('#hero-anterior');
  const btnProximo = $('#hero-proximo');

  btnAnterior?.addEventListener('click', () => window.BellaHero?.anterior());
  btnProximo?.addEventListener('click', () => window.BellaHero?.proximo());

  /* ------------------------------------------- LINKS DE WHATSAPP */
  /* Aplica o WhatsApp oficial em TODOS os botoes wa.me da pagina,
     preservando a mensagem (?text=) ja montada. O telefone para LIGAR
     (tel:) usa o fixo da empresa, que e o numero exibido no site. */
  function aplicarLinksZap(numero, telefone) {
    const alvo = window.bellaUtil.digitos(numero) || '';
    if (alvo) {
      const normalizado = alvo.startsWith('55') ? alvo : `55${alvo}`;
      const url = `https://wa.me/${normalizado}`;
      $$('a[href*="wa.me"]:not([data-zap-cliente])').forEach(a => {
        const href = a.getAttribute('href') || '';
        const q = href.indexOf('?') >= 0 ? href.slice(href.indexOf('?')) : '';
        a.href = url + q;
      });
      const zapMobile = document.getElementById('zap-mobile');
      if (zapMobile && !zapMobile.href.includes('?text=')) {
        zapMobile.href = `${url}?text=${encodeURIComponent('Olá! Vim pelo site da Bella\'s Cabeleireiros e gostaria de mais informações.')}`;
      }
    }

    const telDigitos = window.bellaUtil.digitos(telefone);
    if (telDigitos) {
      const tel = `+${telDigitos.startsWith('55') ? telDigitos : `55${telDigitos}`}`;
      $$('a[href^="tel:"]').forEach(a => { a.href = `tel:${tel}`; });
    }
  }
  window.BellaZap = aplicarLinksZap;

  /* ja aplica se o numero ja veio do banco e aplica quando ele chegar */
  if (window.BELLA_ZAP && window.BELLA_ZAP.numero) {
    aplicarLinksZap(window.BELLA_ZAP.numero, window.BELLA_ZAP.telefone);
  }
  window.bellaZapPronto?.then(n => {
    if (n) aplicarLinksZap(n, window.BELLA_ZAP.telefone);
  });

  /* ------------------------------------------- ROLAGEM SUAVE */
  const semMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    const href = link.getAttribute('href');
    if (!href || href === '#' || href.length < 2) return; // evita querySelector('#') lancar erro
    const alvo = document.querySelector(href);
    if (!alvo) return;
    e.preventDefault();
    alvo.scrollIntoView({ behavior: semMovimento() ? 'auto' : 'smooth', block: 'start' });
    // a URL permanece limpa: sem gravar o # da secao, um reload volta ao topo
  });

  /* ------------------------------------------- FACHADA DO MAPA */
  /* O iframe do Google Maps so e criado no clique: na carga inicial a pagina
     nao puxa o JS pesado do Maps (economia de main-thread e de dados). */
  document.getElementById('mapa-facade')?.addEventListener('click', function () {
    const iframe = document.createElement('iframe');
    iframe.id = 'mapa-frame';
    iframe.src = 'https://www.google.com/maps?q=Rua%20Dr.%20J%C3%BAlio%20Prestes%2C%20251%20-%20Alto%2C%20Botucatu%20-%20SP%2C%2018600-220&output=embed';
    iframe.title = "Localização do Bella's Cabeleireiros no Google Maps";
    iframe.loading = 'lazy';
    iframe.referrerPolicy = 'no-referrer-when-downgrade';
    iframe.allowFullscreen = true;
    this.replaceWith(iframe);
  });
})();
