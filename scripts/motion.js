'use strict';

(function () {
  /* ========================================================================
     Setup & State
     ======================================================================== */

  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const MAX = 6;

  const safeGet = (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  };

  const safeSet = (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  };

  const key = 'planoz-ideas-v1';
  let ids = [];

  try {
    const a = JSON.parse(safeGet(key) || '[]');
    if (Array.isArray(a)) {
      ids = [...new Set(a.filter((x) => typeof x === 'string'))].slice(0, MAX);
    }
  } catch {}

  let products = [];
  let themes = [];
  let ready = false;
  let loading = true;
  let quoteIds = [];
  let lastFocus = null;

  /* ========================================================================
     Icons & DOM Helpers
     ======================================================================== */

  const icons = {
    moon: '<path d="M20 15a8 8 0 0 1-11-11 9 9 0 1 0 11 11Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    save: '<path d="M6 4h12v16l-6-4-6 4Z"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  };

  const icon = (n) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[n] + '</svg>';

  const node = (tag, cls, txt) => {
    const n = document.createElement(tag);
    if (cls) {
      n.className = cls;
    }
    if (txt !== undefined) {
      n.textContent = txt;
    }
    return n;
  };

  const button = (cls, txt) => {
    const b = node('button', cls, txt);
    b.type = 'button';
    return b;
  };

  const photo = (v) => {
    if (typeof v !== 'string' || !v.trim()) {
      return '';
    }
    try {
      const u = new URL(v, location.href);
      return u.protocol === 'https:' && (u.origin === location.origin || /^https:\/\//i.test(v))
        ? u.href
        : '';
    } catch {
      return '';
    }
  };

  const selected = () => ids.map((id) => products.find((p) => p.id === id)).filter(Boolean);

  /* ========================================================================
     Screen Reader Live Region & Scroll Progress
     ======================================================================== */

  const live = node('div', 'sr-only');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  document.body.append(live);

  function announce(t) {
    live.textContent = t;
  }

  const progress = node('div');
  progress.id = 'pzScrollProgress';
  progress.className = 'is-loading';
  progress.setAttribute('aria-hidden', 'true');
  progress.append(node('span'));
  document.body.append(progress);

  function updateProgress() {
    if (loading) {
      return;
    }
    const h = document.documentElement.scrollHeight - innerHeight;
    progress.firstChild.style.transform =
      'scaleX(' + Math.min(1, Math.max(0, h > 0 ? scrollY / h : 0)) + ')';
  }

  let raf = 0;
  function schedule() {
    if (!raf) {
      raf = requestAnimationFrame(() => {
        raf = 0;
        updateProgress();
      });
    }
  }

  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);

  /* ========================================================================
     Floating Quick-Action Toolbar & Theme Switcher
     ======================================================================== */

  const toolbar = node('div', 'pz-toolbar');
  toolbar.setAttribute('role', 'group');
  toolbar.setAttribute('aria-label', 'Ações rápidas');

  const themeBtn = button('pz-tool', '');
  const savedBtn = button('pz-tool', '');
  const stack = node('span', 'pz-stack');
  stack.setAttribute('aria-hidden', 'true');
  const num = node('span', 'pz-count', '0');

  savedBtn.append(stack, node('span', '', 'Ideias'), num);
  savedBtn.setAttribute('aria-haspopup', 'dialog');

  const quoteLink = node('a', 'pz-tool pz-tool-primary', 'Orçamento');
  quoteLink.href = '#orcamento';
  quoteLink.insertAdjacentHTML('beforeend', icon('arrow'));

  toolbar.append(themeBtn, savedBtn, quoteLink);
  document.body.append(toolbar);

  function setTheme(v, animate = false) {
    if (animate && !reduce.matches) {
      root.classList.add('pz-theme-change');
      setTimeout(() => root.classList.remove('pz-theme-change'), 400);
    }

    root.dataset.pzTheme = v;
    themeBtn.innerHTML = icon(v === 'dark' ? 'sun' : 'moon');
    themeBtn.setAttribute('aria-label', v === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro');
    themeBtn.setAttribute('title', themeBtn.getAttribute('aria-label'));
    themeBtn.setAttribute('aria-pressed', String(v === 'dark'));

    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', v === 'dark' ? '#0e2033' : '#193b60');
  }

  setTheme(root.dataset.pzTheme === 'dark' ? 'dark' : 'light');

  themeBtn.onclick = () => {
    const v = root.dataset.pzTheme === 'dark' ? 'light' : 'dark';
    safeSet('planoz-theme', v);
    setTheme(v, true);
  };

  /* ========================================================================
     Saved Ideas Dialog & Quote Selection Box
     ======================================================================== */

  const dialog = node('dialog', 'pz-dialog');
  dialog.setAttribute('aria-labelledby', 'pzDialogTitle');

  const head = node('div', 'pz-dialog-head');
  const headText = node('div');
  const title = node('h2', '', 'Minhas ideias');
  title.id = 'pzDialogTitle';
  headText.append(title, node('p', '', 'Guarde até 6 referências para um orçamento.'));

  const close = button('pz-remove', '×');
  close.setAttribute('aria-label', 'Fechar minhas ideias');
  head.append(headText, close);

  const list = node('div', 'pz-list');
  const inner = node('div', 'pz-list-inner');
  list.append(inner);

  const foot = node('div', 'pz-dialog-foot');
  const use = button('btn', 'Usar ideias no orçamento ↗');
  const hold = button('btn outline pz-hold', 'Segure para limpar a lista');
  hold.setAttribute(
    'aria-label',
    'Limpar lista de ideias. Pressione e segure ou use Enter para confirmar.'
  );
  const hint = node(
    'p',
    '',
    'No celular, deslize uma ideia para a esquerda para revelar a remoção.'
  );

  foot.append(use, hold, hint);
  dialog.append(head, list, foot);
  document.body.append(dialog);

  const quoteBox = node('div', 'pz-quote-selection');
  quoteBox.hidden = true;
  const quoteLabel = node('span');
  const editQuote = button('', 'Editar ideias');
  const clearQuote = button('', 'Retirar do orçamento');
  quoteBox.append(quoteLabel, document.createTextNode(' '), editQuote, clearQuote);
  $('quoteForm').querySelector('button[type=submit]').before(quoteBox);

  function open() {
    lastFocus = document.activeElement;
    renderList();

    if (dialog.open) {
      return;
    }

    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }

    close.focus();
  }

  function shut() {
    if (typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
      lastFocus?.focus();
    }
  }

  savedBtn.onclick = open;
  editQuote.onclick = open;
  close.onclick = shut;

  dialog.addEventListener('close', () => lastFocus?.focus());
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
        shut();
      }
    }
  });

  /* ========================================================================
     Ideas Persistence, Stack & Save Interactions
     ======================================================================== */

  function persist() {
    safeSet(key, JSON.stringify(ids));
  }

  function refreshQuote() {
    const previous = quoteLabel.textContent;
    quoteIds = quoteIds.filter((id) => ids.includes(id) && products.some((p) => p.id === id));
    quoteBox.hidden = !quoteIds.length;
    quoteLabel.textContent =
      quoteIds.length +
      ' ' +
      (quoteIds.length === 1 ? 'referência incluída' : 'referências incluídas') +
      ' no orçamento.';

    if (previous !== quoteLabel.textContent) {
      $('quoteForm').dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  clearQuote.onclick = () => {
    quoteIds = [];
    refreshQuote();
    announce('Referências retiradas do orçamento.');
  };

  function syncButtons() {
    document.querySelectorAll('.pz-save').forEach((b) => {
      const yes = ids.includes(b.dataset.id);
      b.setAttribute('aria-pressed', String(yes));
      b.innerHTML =
        icon(yes ? 'check' : 'save') + '<span>' + (yes ? 'Ideia salva' : 'Salvar ideia') + '</span>';
    });
  }

  function renderStack() {
    const a = selected();
    num.textContent = String(a.length);
    savedBtn.setAttribute('aria-label', 'Minhas ideias, ' + a.length + ' salvas');
    stack.replaceChildren();
    stack.hidden = !a.length;

    const recent = a.slice(-3);
    recent.forEach((p, i) => {
      const src = photo(p.photoURL);
      const n = node(src ? 'img' : 'i');

      if (src) {
        n.src = src;
        n.alt = '';
        n.onerror = () => {
          const f = node('i');
          f.style.cssText = n.style.cssText;
          n.replaceWith(f);
        };
      }

      n.style.setProperty('--x', i * 4 - 4 + 'px');
      n.style.setProperty('--y', i * -2 + 2 + 'px');
      n.style.setProperty('--r', i * 10 - 10 + 'deg');
      stack.append(n);
    });

    if (!reduce.matches) {
      num.classList.remove('pz-pop');
      void num.offsetWidth;
      num.classList.add('pz-pop');
    }
  }

  function burst(b) {
    if (reduce.matches) {
      return;
    }
    const r = b.getBoundingClientRect();
    for (let i = 0; i < 8; i++) {
      const p = node('i', 'pz-particle');
      const a = (i * Math.PI) / 4;
      p.style.left = r.left + r.width / 2 + 'px';
      p.style.top = r.top + r.height / 2 + 'px';
      p.style.setProperty('--dx', Math.cos(a) * 42 + 'px');
      p.style.setProperty('--dy', Math.sin(a) * 42 + 'px');
      document.body.append(p);
      setTimeout(() => p.remove(), 550);
    }
  }

  function changed() {
    persist();
    syncButtons();
    renderStack();
    refreshQuote();
    if (dialog.open) {
      renderList();
    }
  }

  function remove(id) {
    ids = ids.filter((x) => x !== id);
    changed();
    announce('Ideia removida.');
  }

  function toggle(p, b) {
    if (ids.includes(p.id)) {
      remove(p.id);
      return;
    }

    if (ids.length >= MAX) {
      announce('Limite de seis ideias. Remova uma para adicionar outra.');
      open();
      return;
    }

    ids.push(p.id);
    changed();
    burst(b);
    announce(p.title + ' salva nas suas ideias.');
  }

  function saveButton(p) {
    const b = button('pz-save', '');
    b.dataset.id = p.id;
    b.setAttribute('aria-pressed', String(ids.includes(p.id)));
    b.innerHTML =
      icon(ids.includes(p.id) ? 'check' : 'save') +
      '<span>' +
      (ids.includes(p.id) ? 'Ideia salva' : 'Salvar ideia') +
      '</span>';
    b.onclick = () => toggle(p, b);
    return b;
  }

  /* ========================================================================
     Saved Ideas List, Swipe & Rubber-Band Gestures
     ======================================================================== */

  function renderList() {
    inner.replaceChildren();
    const a = selected();

    use.disabled = !a.length;
    hold.disabled = !a.length;
    hint.hidden = !a.length;

    if (!a.length) {
      const empty = node('div', 'pz-empty');
      empty.innerHTML =
        icon('save') +
        '<strong>' +
        (ready ? 'Nenhuma ideia salva ainda' : 'Carregando referências...') +
        '</strong>' +
        '<span>Explore os catálogos e salve os modelos que mais gostar.</span>';
      inner.append(empty);
      return;
    }

    a.forEach((p) => {
      const row = node('div', 'pz-swipe');
      const action = button('pz-swipe-action', 'Remover');
      const body = node('div', 'pz-swipe-body');
      const src = photo(p.photoURL);
      const im = node(src ? 'img' : 'span', 'pz-thumb');

      if (src) {
        im.src = src;
        im.alt = '';
        im.onerror = () => im.replaceWith(node('span', 'pz-thumb'));
      }

      const name = node('strong', '', p.title);
      const rm = button('pz-remove', '×');
      rm.setAttribute('aria-label', 'Remover ' + p.title);
      rm.onclick = action.onclick = () => remove(p.id);

      body.append(im, name, rm);
      row.append(action, body);
      inner.append(row);

      let x = 0;
      let y = 0;

      row.addEventListener(
        'touchstart',
        (e) => {
          x = e.touches[0].clientX;
          y = e.touches[0].clientY;
        },
        { passive: true }
      );

      row.addEventListener(
        'touchend',
        (e) => {
          const dx = e.changedTouches[0].clientX - x;
          const dy = e.changedTouches[0].clientY - y;

          if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            inner.querySelectorAll('.pz-swipe').forEach((n) => {
              if (n !== row) {
                n.classList.remove('is-open');
              }
            });
            row.classList.toggle('is-open', dx < 0);
          }
        },
        { passive: true }
      );
    });
  }

  let touchY = 0;

  list.addEventListener(
    'touchstart',
    (e) => {
      touchY = e.touches[0].clientY;
    },
    { passive: true }
  );

  list.addEventListener(
    'touchmove',
    (e) => {
      if (reduce.matches) {
        return;
      }
      const d = e.touches[0].clientY - touchY;
      const edge =
        (d > 0 && list.scrollTop <= 0) ||
        (d < 0 && list.scrollTop + list.clientHeight >= list.scrollHeight - 1);

      inner.style.transition = 'none';
      inner.style.transform = edge
        ? 'translateY(' + Math.max(-18, Math.min(18, d * 0.18)) + 'px)'
        : '';
    },
    { passive: true }
  );

  function rebound() {
    inner.style.transition = '';
    inner.style.transform = '';
  }

  list.addEventListener('touchend', rebound, { passive: true });
  list.addEventListener('touchcancel', rebound, { passive: true });

  /* ========================================================================
     Hold-to-Clear & Use Ideas in Quote
     ======================================================================== */

  let timer = 0;
  let held = false;
  let pointer = false;

  function cancelHold() {
    clearTimeout(timer);
    timer = 0;
    hold.classList.remove('holding');
  }

  function clearAll() {
    ids = [];
    changed();
    announce('Lista de ideias limpa.');
  }

  hold.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || hold.disabled) {
      return;
    }
    pointer = true;
    held = false;
    hold.setPointerCapture?.(e.pointerId);
    hold.classList.add('holding');
    timer = setTimeout(() => {
      held = true;
      cancelHold();
      clearAll();
    }, 850);
  });

  ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave'].forEach((ev) => {
    hold.addEventListener(ev, cancelHold);
  });

  hold.addEventListener('click', (e) => {
    if (held) {
      held = false;
      pointer = false;
      return;
    }

    if (e.detail === 0 || !pointer) {
      if (confirm('Limpar todas as ideias salvas?')) {
        clearAll();
      }
    } else {
      announce('Mantenha pressionado para confirmar.');
    }

    pointer = false;
  });

  use.onclick = () => {
    quoteIds = selected().map((p) => p.id);
    refreshQuote();

    const idea = $('idea');
    if (!idea.value.trim()) {
      idea.value = 'Gostaria de um orçamento para as referências selecionadas.';
    }

    const cats = [...new Set(selected().map((p) => p.theme))];
    if (cats.length === 1) {
      const t = themes.find((t) => t.id === cats[0]);
      if (t) {
        $('category').value = t.name;
      }
    }

    lastFocus = $('name');
    shut();
    $('orcamento').scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth' });
    $('name').focus({ preventScroll: true });
    announce('Ideias incluídas no orçamento. Confira os dados antes de enviar.');
  };

  function quoteReferences() {
    return quoteIds
      .map((id) => products.find((p) => p.id === id))
      .filter(Boolean)
      .map((p) => '- ' + p.title + (p.url ? ' — ' + p.url : ''))
      .join('\n');
  }

  /* ========================================================================
     Catalog Skeletons & Lifecycle Hooks
     ======================================================================== */

  function catalogReady(d) {
    products = d.products;
    themes = d.themes;
    ready = true;
    ids = ids.filter((id) => products.some((p) => p.id === id));
    changed();
    finishLoading();
  }

  function finishLoading() {
    loading = false;
    progress.classList.remove('is-loading');
    schedule();
  }

  const grid = $('cards');
  for (let i = 0; i < 3; i++) {
    const n = node('div', 'pz-skeleton');
    n.setAttribute('aria-hidden', 'true');
    n.append(node('i'), node('b'), node('em'));
    grid.append(n);
  }
  grid.setAttribute('aria-busy', 'true');

  function renderStart() {
    grid.replaceChildren();
    grid.setAttribute('aria-busy', 'false');
  }

  function renderEnd() {
    grid.querySelectorAll('.theme-card, .product, .catalog-empty').forEach((n, i) => {
      n.classList.add('pz-enter');
      n.style.animationDelay = Math.min(i * 35, 140) + 'ms';
    });
    schedule();
  }

  /* ========================================================================
     Inline Form Field Validation Feedback
     ======================================================================== */

  const form = $('quoteForm');

  form.querySelectorAll('.field input, .field textarea, .field select').forEach((f) => {
    const wrap = f.closest('.field');
    const msg = node('span', 'pz-field-feedback');
    msg.id = 'pz-feedback-' + f.id;
    f.setAttribute('aria-describedby', msg.id);
    wrap.append(msg);

    function feedback(force) {
      const value = f.value.trim();
      const phone = f.id === 'phone';
      const valid =
        f.checkValidity() &&
        (!f.required || !!value) &&
        (!phone ||
          (/^[+\d\s().-]+$/.test(value) &&
            value.replace(/\D/g, '').length >= 10 &&
            value.replace(/\D/g, '').length <= 13));

      const show = force || value.length > 0;
      wrap.classList.toggle('pz-valid', show && valid && !!value);
      wrap.classList.toggle('pz-invalid', show && !valid);
      f.setAttribute('aria-invalid', String(show && !valid));

      msg.textContent =
        show && !valid
          ? phone
            ? 'Informe um telefone com DDD válido.'
            : f.validationMessage || 'Preencha este campo.'
          : show && valid && f.required && value
            ? 'Tudo certo.'
            : '';
    }

    f.addEventListener('blur', () => feedback(true));
    f.addEventListener('input', () => feedback(false));
    f.addEventListener('change', () => feedback(false));
    f.addEventListener('invalid', () => feedback(true));
  });

  /* ========================================================================
     Public API
     ======================================================================== */

  window.PZMotion = {
    catalogReady,
    finishLoading,
    renderStart,
    renderEnd,
    saveButton,
    quoteReferences,
  };

  document.body.classList.add('pz-enhanced');
  renderStack();
})();
