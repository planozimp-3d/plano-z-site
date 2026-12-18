'use strict';

/* ==========================================================================
   Portfolio Grid
   ========================================================================== */

const PHOTOS = [
  'imagens/portfolio-01.webp',
  'imagens/portfolio-02.webp',
  'imagens/portfolio-03.webp',
  'imagens/portfolio-04.webp',
];

const portfolio = [
  ['Porta-copos personalizado', 'Decoração e utilidades', 0],
  ['Enfeite de porta', 'Personalização', 1],
  ['Enfeite para PS5', 'Cultura gamer', 2],
  ['Chaveiros personalizados', 'Presentes e acessórios', 3],
];

portfolio.forEach(([name, tag, i]) => {
  const el = document.createElement('article');
  el.className = 'work';
  el.innerHTML =
    `<img src="${PHOTOS[i]}" loading="lazy" alt="${name} — recorte de material de divulgação">` +
    `<div><h3>${name}</h3><small>${tag} • Arte de divulgação</small></div>`;
  document.getElementById('portfolio').append(el);
});

/* ==========================================================================
   Mobile Navigation Toggle
   ========================================================================== */

const menu = document.getElementById('menu');
const toggle = document.querySelector('.navtoggle');

toggle.addEventListener('click', () => {
  const open = menu.classList.toggle('open');
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
});

menu.querySelectorAll('a').forEach((a) => {
  a.addEventListener('click', () => {
    menu.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Abrir menu');
  });
});

/* ==========================================================================
   Quote Form & WhatsApp Message Builder
   ========================================================================== */

const form = document.getElementById('quoteForm');
const result = document.getElementById('copyResult');
const status = document.getElementById('formStatus');
const sendActions = document.getElementById('sendActions');
const openWhatsapp = document.getElementById('openWhatsapp');

let lastMessage = '';

const val = (id) => document.getElementById(id).value.trim();

async function copyMessage() {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(lastMessage);
    } else {
      const r = document.createRange();
      r.selectNodeContents(result);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      if (!document.execCommand('copy')) {
        throw Error('copy');
      }
      getSelection().removeAllRanges();
    }
    status.textContent = 'Mensagem copiada. Você também pode colá-la no WhatsApp.';
  } catch (e) {
    status.textContent = 'Selecione e copie a mensagem acima manualmente.';
  }
}

form.addEventListener('input', () => {
  result.hidden = true;
  sendActions.hidden = true;
  status.classList.remove('error-text');
  status.textContent = 'Ao clicar, o WhatsApp abrirá com sua mensagem pronta para envio.';
});

form.addEventListener('submit', (e) => {
  e.preventDefault();

  const phone = val('phone');
  const digits = phone.replace(/\D/g, '');

  if (
    !val('name') ||
    !val('idea') ||
    digits.length < 10 ||
    digits.length > 13 ||
    !/^[+\d\s().-]+$/.test(phone)
  ) {
    status.classList.add('error-text');
    status.textContent = 'Informe nome, telefone válido com DDD e a descrição da sua ideia.';
    return;
  }

  status.classList.remove('error-text');

  lastMessage = [
    'Olá, Plano Z! Gostaria de solicitar um orçamento de impressão 3D.',
    '',
    '*Nome:* ' + val('name'),
    '*WhatsApp / telefone:* ' + phone,
    '*Descrição do pedido:* ' + val('idea'),
    '*Quantidade:* ' + val('quantity'),
    val('size') ? '*Tamanho:* ' + val('size') : '',
    val('category') ? '*Categoria:* ' + val('category') : '',
    val('ref') ? '*Referência:* ' + val('ref') : '',
    window.PZMotion?.quoteReferences()
      ? '*Ideias selecionadas:*\n' + window.PZMotion.quoteReferences()
      : '',
  ]
    .filter((x, i) => x || i === 1)
    .join('\n');

  const url = 'https://wa.me/5511926260026?text=' + encodeURIComponent(lastMessage);

  result.textContent = lastMessage;
  result.hidden = false;
  sendActions.hidden = false;
  openWhatsapp.href = url;
  status.textContent = 'Confira a mensagem no WhatsApp e toque em enviar. Se não abriu, use o botão acima.';

  window.open(url, '_blank', 'noopener,noreferrer');
});

document.getElementById('copyAgain').addEventListener('click', copyMessage);

/* ==========================================================================
   Procedural 3D Vessel Simulation & Interactive Layer Cut
   No external assets or libraries.
   ========================================================================== */

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hero = document.getElementById('heroCanvas');
const proc = document.getElementById('processCanvas');

let stage = 0;
let layerCount = 28;

const stageLabels = [
  '01 — MODELO DIGITAL',
  '02 — FATIAMENTO',
  '03 — IMPRESSÃO',
  '04 — PEÇA FINAL',
];

function fit(c) {
  const b = c.getBoundingClientRect();
  const d = Math.min(devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(b.width * d));
  const h = Math.max(1, Math.round(b.height * d));

  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }

  return [w, h];
}

function draw(c, angle, mode, cut = 48) {
  const [w, h] = fit(c);
  if (w < 2 || h < 2) {
    return;
  }

  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const scale = Math.min(w / 4.35, h / 3.65);
  const cx = w * 0.5;
  const cy = h * 0.74;
  const tilt = 0.43;

  const rot = (x, y, z) => {
    const a = x * Math.cos(angle) - z * Math.sin(angle);
    const b = x * Math.sin(angle) + z * Math.cos(angle);
    return [cx + a * scale, cy - y * scale + b * scale * tilt, b];
  };

  const path = (pts, fill, stroke, lw = 1) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();

    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }

    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  };

  // Build plate grid
  const gridColor = '#5e87b83a';
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.38;
    ctx.beginPath();

    let p = rot(a, -0.04, -1.9);
    let q = rot(a, -0.04, 1.9);
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);

    p = rot(-1.9, -0.04, a);
    q = rot(1.9, -0.04, a);
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);

    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Ground shadow
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, 0.32);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, scale * 1.5);
  grad.addColorStop(0, '#020b15aa');
  grad.addColorStop(1, '#020b1500');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, scale * 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Vessel geometry
  const n = 32;
  const rows = 48;
  const H = 2.05;

  function vert(i, j, inside = false) {
    const t = j / rows;
    const a = (i / n) * Math.PI * 2 + t * 0.7;
    const r =
      (0.64 +
        0.31 * Math.sin(Math.PI * t * 0.9) +
        0.1 * t +
        0.07 * Math.cos((i / n) * Math.PI * 8 + t * 2)) *
      (inside ? 0.86 : 1);

    return rot(r * Math.cos(a), t * H, r * Math.sin(a));
  }

  const end = mode === 1 || mode === 2 ? cut : rows;
  const faces = [];

  for (let j = 0; j < end; j++) {
    for (let i = 0; i < n; i++) {
      const a = vert(i, j);
      const b = vert(i + 1, j);
      const d = vert(i, j + 1);
      const e = vert(i + 1, j + 1);

      faces.push({
        p: [a, b, e, d],
        z: (a[2] + b[2] + e[2] + d[2]) / 4,
        i,
        j,
      });
    }
  }

  faces.sort((a, b) => a.z - b.z);

  for (const f of faces) {
    const light =
      (Math.cos(((f.i + 0.5) / n) * 2 * Math.PI + angle + (f.j / rows) * 0.7 - 1.2) + 1) / 2;

    let fill;
    let stroke;

    if (mode === 0) {
      fill = `rgba(36,85,135,${0.11 + light * 0.2})`;
      stroke = '#8eb7e6a0';
    } else if (mode === 1) {
      fill = `rgb(${Math.round(27 + light * 34)},${Math.round(76 + light * 64)},${Math.round(112 + light * 79)})`;
      stroke = '#a9d1f5b0';
    } else {
      fill = `rgb(${Math.round(32 + light * 61)},${Math.round(78 + light * 82)},${Math.round(116 + light * 90)})`;
      stroke = mode === 2 ? '#0f365a70' : '#193b6028';
    }

    path(f.p, fill, stroke, Math.max(0.5, w / 1000));
  }

  // Top rim
  if (end > 0) {
    const ring = [];
    for (let i = 0; i < n; i++) {
      ring.push(vert(i, end));
    }
    path(
      ring,
      mode === 0 ? '#193b603a' : '#132e49',
      mode === 0 ? '#9ac9f4' : '#b9d7f3',
      1.3
    );

    for (let i = 0; i < n; i++) {
      path(
        [vert(i, end), vert(i + 1, end), vert(i + 1, end, true), vert(i, end, true)],
        mode === 0 ? '#193b6066' : '#9cbde0',
        '#c5d0dc70',
        0.7
      );
    }

    const inner = [];
    for (let i = 0; i < n; i++) {
      inner.push(vert(i, end, true));
    }
    path(inner, '#10263c', mode === 0 ? '#5e87b8' : '#264969', 1);
  }

  // Extruder head (printing mode)
  if (mode === 2) {
    const y = cy - (end / rows) * H * scale - 10;
    const xx = cx + Math.sin(angle * 1.8) * scale * 0.4;

    ctx.strokeStyle = '#8bb8e6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - scale * 1.52, y - 45);
    ctx.lineTo(cx + scale * 1.52, y - 45);
    ctx.stroke();

    ctx.fillStyle = '#c5d0dc';
    ctx.fillRect(xx - 15, y - 60, 30, 28);

    path(
      [
        [xx - 10, y - 32],
        [xx + 10, y - 32],
        [xx + 3, y - 18],
        [xx - 3, y - 18],
      ],
      '#9cbde0',
      '#dce8f4',
      1
    );

    ctx.fillStyle = '#b8d9f8';
    ctx.fillRect(xx - 2, y - 18, 4, 13);
  }

  // Slicer cut line
  if (mode === 1) {
    const yy = cy - (end / rows) * H * scale;
    ctx.beginPath();
    ctx.moveTo(cx - scale * 1.62, yy);
    ctx.lineTo(cx + scale * 1.62, yy);
    ctx.strokeStyle = '#b4dbffb0';
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

/* ==========================================================================
   Process Stage Controls & Animation Loop
   ========================================================================== */

const stageButtons = [...document.querySelectorAll('#stages button')];
const layerInput = document.getElementById('layers');
const rangeRow = document.getElementById('rangeRow');
const layerVal = document.getElementById('layerVal');

function setStage(n) {
  stage = n;
  stageButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
  document.querySelectorAll('#stepCards .step').forEach((s, i) => {
    s.classList.toggle('active', i === n);
  });
  document.getElementById('viewerLabel').textContent = stageLabels[n];
  rangeRow.hidden = n !== 1 && n !== 2;
  draw(proc, -0.63, stage, layerCount);
}

stageButtons.forEach((b, i) => {
  b.addEventListener('click', () => setStage(i));
});

layerInput.addEventListener('input', () => {
  layerCount = +layerInput.value;
  layerVal.textContent = layerCount + ' / 48';
  draw(proc, -0.63, stage, layerCount);
});

let visible = true;
const heroObs = new IntersectionObserver((es) => {
  visible = es[0].isIntersecting;
});
heroObs.observe(hero);

let last = 0;
function tick(t) {
  if (!reduced && visible && t - last > 33) {
    draw(hero, t * 0.00025, 3);
    last = t;
  }
  requestAnimationFrame(tick);
}

draw(hero, -0.6, 3);
setStage(0);

window.addEventListener('resize', () => {
  draw(hero, -0.6, 3);
  draw(proc, -0.63, stage, layerCount);
});

if (!reduced) {
  requestAnimationFrame(tick);
}

if (!reduced && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('js');

  const obs = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.remove('wait');
          obs.unobserve(e.target);
        }
      }),
    { threshold: 0.08 }
  );

  document.querySelectorAll('.reveal').forEach((el) => {
    el.classList.add('wait');
    obs.observe(el);
  });
}
