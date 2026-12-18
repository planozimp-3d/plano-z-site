'use strict';

(async function () {
  /* ========================================================================
     DOM References & Helpers
     ======================================================================== */

  const $ = (id) => document.getElementById(id);
  const grid = $('cards');
  const filters = $('filters');
  const search = $('catalogSearch');
  const heading = $('catalogHeading');
  const lead = $('catalogLead');
  const back = $('catalogBack');
  const count = $('catalogCount');
  const category = $('category');

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) {
      n.className = cls;
    }
    if (text !== undefined) {
      n.textContent = text;
    }
    return n;
  };

  const urlOK = (v) => {
    try {
      const u = new URL(v);
      return u.protocol === 'https:' ? u.href : '';
    } catch {
      return '';
    }
  };

  const photoOK = (v) =>
    urlOK(v) || (/^imagens\/[a-zA-Z0-9_./-]+$/.test(v || '') && !v.includes('..') ? v : '');

  function link(text, href, cls, external = false) {
    const a = el('a', cls, text);
    a.href = href;
    if (external) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    return a;
  }

  function picture(parent, src, alt) {
    const u = photoOK(src);
    const fallback = el('span', 'catalog-placeholder', 'Imagem de referência indisponível');

    if (!u) {
      parent.append(fallback);
      return;
    }

    parent.classList.add('pz-photo-loading');

    const img = el('img', 'model-photo');
    img.alt = alt;
    img.loading = 'lazy';
    img.decoding = 'async';

    img.addEventListener('load', () => {
      parent.classList.add('loaded');
      parent.classList.remove('pz-photo-loading');
    });

    img.addEventListener(
      'error',
      () => {
        img.remove();
        parent.classList.remove('pz-photo-loading');
        parent.append(fallback);
      },
      { once: true }
    );

    img.src = u;
    parent.append(img);
  }

  const normalize = (s) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  function selectModel(p, t) {
    category.value = t.name;

    if (p) {
      const idea = $('idea');
      const text = 'Gostaria de uma peça inspirada em: ' + p.title + '.';

      if (!idea.value.trim()) {
        idea.value = text;
      } else if (!idea.value.includes(p.title)) {
        idea.value =
          idea.value.slice(0, Math.max(0, 1200 - text.length - 2)) + '\n\n' + text;
      }

      $('ref').value = p.url || '';
    } else if (!$('idea').value.trim()) {
      $('idea').value = 'Gostaria de um projeto na categoria ' + t.name + '.';
    }

    $('orcamento').scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
    $('name').focus({ preventScroll: true });
  }

  /* ========================================================================
     Load Catalog Data & Render
     ======================================================================== */

  try {
    const res = await fetch('data/catalogo.json', { cache: 'no-cache' });
    if (!res.ok) {
      throw Error('HTTP ' + res.status);
    }

    const data = await res.json();
    if (!Array.isArray(data.themes) || !Array.isArray(data.products)) {
      throw Error('Formato inválido');
    }

    const themes = data.themes;
    const products = data.products;

    window.PZMotion?.renderStart();
    window.PZMotion?.catalogReady(data);

    category.replaceChildren(
      new Option('Selecione se desejar', ''),
      ...themes.map((t) => new Option(t.name, t.name)),
      new Option('Outro projeto', 'Outro projeto')
    );

    const selected = new URLSearchParams(location.search).get('tema');
    const theme = themes.find((t) => t.id === selected);

    // Overview: thematic catalogs grid
    if (!theme) {
      heading.textContent = 'Explore as possibilidades.';
      lead.textContent =
        'Escolha um universo e descubra ideias de impressão 3D. Cada tema tem seu próprio catálogo de referências.';
      search.hidden = true;
      filters.hidden = true;
      count.textContent = themes.length + ' universos para explorar';
      grid.classList.add('theme-grid');

      themes.forEach((t, i) => {
        const items = products.filter((p) => p.theme === t.id);
        const a = link('', '?tema=' + encodeURIComponent(t.id) + '#possibilidades', 'theme-card');
        const visual = el('div', 'theme-visual');
        const cover = t.cover || items.find((p) => photoOK(p.photoURL))?.photoURL;

        if (cover) {
          picture(visual, cover, t.name);
        } else {
          visual.classList.add('theme-empty');
          visual.append(
            el('span', 'theme-index', String(i + 1).padStart(2, '0')),
            el('span', 'theme-mark', 'Z / LAB')
          );
        }

        const info = el('div', 'theme-info');
        info.append(
          el(
            'small',
            'theme-meta',
            items.length
              ? items.length + ' ' + (items.length === 1 ? 'referência' : 'referências')
              : 'Projetos personalizados'
          ),
          el('h3', '', t.name),
          el('p', '', t.desc),
          el('span', 'theme-cta', 'Explorar catálogo ↗')
        );

        a.append(visual, info);
        grid.append(a);
      });

      if (selected) {
        count.textContent = 'Tema não encontrado. Escolha um dos catálogos abaixo.';
      }

      window.PZMotion?.renderEnd();
      return;
    }

    // Theme detail view
    document.title = theme.name + ' | Plano Z';
    document.body.classList.add('theme-page');
    back.hidden = false;
    heading.textContent = theme.name;
    lead.textContent = theme.desc;
    search.hidden = false;
    filters.hidden = false;
    category.value = theme.name;

    document
      .querySelectorAll(
        'a[href="#inicio"], a[href="#processo"], a[href="#projetos"], a[href="#duvidas"], a[href="#possibilidades"]'
      )
      .forEach((a) => a.setAttribute('href', './' + a.getAttribute('href')));

    const items = products.filter((p) => p.theme === theme.id);
    const subcats = [...new Set(items.map((p) => p.subcategory).filter(Boolean))];
    let active = '';

    function render() {
      grid.replaceChildren();
      const q = normalize(search.value);
      const visible = items.filter(
        (p) =>
          (!active || p.subcategory === active) &&
          normalize([p.title, p.desc, p.subcategory].join(' ')).includes(q)
      );

      count.textContent = visible.length + ' de ' + items.length + ' referências';

      if (!visible.length) {
        const empty = el('div', 'catalog-empty');
        empty.append(
          el('h3', '', items.length ? 'Nenhum resultado encontrado' : 'Novas ideias em breve'),
          el(
            'p',
            '',
            items.length
              ? 'Tente outra pesquisa ou filtro.'
              : 'Já podemos avaliar uma ideia personalizada neste tema.'
          )
        );

        const b = el('button', 'btn', 'Solicitar projeto neste tema ↗');
        b.type = 'button';
        b.onclick = () => selectModel(null, theme);
        empty.append(b);
        grid.append(empty);

        window.PZMotion?.renderEnd();
        return;
      }

      visible.forEach((p) => {
        const article = el('article', 'product');
        const href = urlOK(p.url);
        const visual = href
          ? link('', href, 'product-visual photo-link', true)
          : el('div', 'product-visual');

        picture(visual, p.photoURL, p.title + ' — referência');
        visual.append(el('span', 'visual-tag', 'REFERÊNCIA'));

        const info = el('div', 'product-info');
        info.append(
          el('h3', '', p.title),
          el('p', '', p.desc),
          el('p', 'credit', 'Referência: ' + (p.author || 'Criador não informado'))
        );

        const actions = el('div', 'model-actions');
        if (href) {
          actions.append(link('Ver modelo e fotos ↗', href, 'btn outline', true));
        }

        const b = el('button', 'btn', 'Quero algo parecido ↗');
        b.type = 'button';
        b.onclick = () => selectModel(p, theme);
        actions.append(b);

        info.append(actions);
        if (window.PZMotion) {
          info.append(window.PZMotion.saveButton(p));
        }

        article.append(visual, info);
        grid.append(article);
      });

      window.PZMotion?.renderEnd();
    }

    ['', ...subcats].forEach((c) => {
      const b = el('button', 'filter', c || 'Todos');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(c === active));
      b.onclick = () => {
        active = c;
        [...filters.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        render();
      };
      filters.append(b);
    });

    search.addEventListener('input', render);
    render();
  } catch (err) {
    window.PZMotion?.renderStart();
    window.PZMotion?.finishLoading();
    count.textContent =
      'Não foi possível carregar os catálogos. Atualize a página ou solicite um orçamento pelo WhatsApp.';
    console.error(err);
  }
})();
