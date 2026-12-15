/* Recorrido por apartados: cada apartado se queda fijo un momento en pantalla
   y sus piezas (fichas, fotos, stickers) entran, se reacomodan y salen
   a medida que haces scroll. El color de fondo cambia entre apartados.
   Sin librerías. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* entrada suave de bloques en las páginas de caso */
  var rev = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } });
    }, { threshold: 0.12 });
    rev.forEach(function (e) { io.observe(e); });
  } else { rev.forEach(function (e) { e.classList.add('in'); }); }

  var deck = document.querySelector('.deck');
  if (!deck) return;
  var scenes = [].slice.call(deck.querySelectorAll('.scene'));
  var bar = document.querySelector('.progress i');
  var label = document.querySelector('.chapter b');
  var bgs = {};
  document.querySelectorAll('.bgs i').forEach(function (b) { bgs[b.className.replace('bg--', '')] = b; });
  var vh = window.innerHeight;

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function outCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function inQuad(t) { return t * t; }
  function inOut(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  /* piezas animadas de cada apartado */
  var data = scenes.map(function (s) {
    var cls = s.className.match(/scene--(\w+)/);
    return {
      el: s,
      stage: s.querySelector('.scene__inner'),
      bg: cls ? cls[1] : 'lino',
      hold: parseFloat(s.dataset.hold || '0.5'),
      track: s.querySelector('.marquee__track'),
      parts: [].slice.call(s.querySelectorAll('[data-m]')).map(function (el) {
        var m = JSON.parse(el.getAttribute('data-m'));
        return { el: el, i: m['in'], h: m.hold, o: m.out, d: m.d || 0 };
      }),
      stageH: 0, holdPx: 0, exitPx: 0
    };
  });
  data[data.length - 1].last = true;

  function layout() {
    vh = window.innerHeight;
    data.forEach(function (d) {
      d.el.style.height = '';
      d.stageH = d.stage.offsetHeight;
      d.holdPx = reduce ? 0 : Math.round(d.hold * vh);
      /* un apartado más alto que la pantalla se recorre entero y luego se queda pegado por abajo */
      d.stage.style.top = d.stageH > vh ? (vh - d.stageH) + 'px' : '0px';
      d.el.style.zIndex = data.indexOf(d) + 1;
      /* mientras sale, el apartado sigue fijo y el siguiente entra por encima */
      d.exitPx = (reduce || d.last) ? 0 : vh;
      d.el.style.height = (Math.max(d.stageH, vh) + d.holdPx + d.exitPx) + 'px';
      d.el.style.marginBottom = d.exitPx ? (-d.exitPx) + 'px' : '';
    });
    tick();
  }

  function current() {
    var y = vh * 0.45, idx = 0;
    scenes.forEach(function (s, i) { if (s.getBoundingClientRect().top <= y) idx = i; });
    return idx;
  }

  function goTo(i) {
    i = Math.max(0, Math.min(scenes.length - 1, i));
    var top = scenes[i].getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
  }

  /* mezcla los tres estados de una pieza: entrada, reacomodo y salida */
  function apply(p, e, h, x) {
    var tx = 0, ty = 0, r = 0, sc = 1, op = 1, k;
    if (p.i) {
      k = 1 - outCubic(clamp((e - p.d) / (1 - p.d)));
      tx += p.i[0] * k; ty += p.i[1] * k; r += p.i[2] * k;
      sc *= 1 + (p.i[3] - 1) * k;
      if (p.i.length > 4) op = Math.min(op, 1 - (1 - p.i[4]) * k);
    }
    if (p.h) {
      k = inOut(h);
      tx += p.h[0] * k; ty += p.h[1] * k; r += p.h[2] * k;
      sc *= 1 + (p.h[3] - 1) * k;
    }
    if (p.o) {
      k = inQuad(x);
      tx += p.o[0] * k; ty += p.o[1] * k; r += p.o[2] * k;
      sc *= 1 + (p.o[3] - 1) * k;
      if (p.o.length > 4) op = Math.min(op, 1 - (1 - p.o[4]) * k);
    }
    var st = p.el.style;
    st.translate = tx.toFixed(2) + 'vw ' + ty.toFixed(2) + 'vh';
    st.rotate = r.toFixed(2) + 'deg';
    st.scale = sc.toFixed(4);
    st.opacity = op.toFixed(3);
  }

  function tick() {
    ticking = false;
    var max = document.documentElement.scrollHeight - vh;
    if (bar) bar.style.height = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
    var c = current();
    if (label && label.textContent !== scenes[c].dataset.name) label.textContent = scenes[c].dataset.name;
    if (reduce) return;

    var w = { lino: 0, rosa: 0, oliva: 0 };
    data.forEach(function (d) {
      var r = d.el.getBoundingClientRect();
      if (r.bottom < -vh || r.top > 2 * vh) { w[d.bg] += 0; return; }
      var e = clamp(1 - r.top / vh);                                   /* entra */
      var h = d.holdPx ? clamp((-r.top - Math.max(0, d.stageH - vh)) / d.holdPx) : 1; /* se queda */
      var x = d.exitPx ? clamp((-r.top - Math.max(0, d.stageH - vh) - d.holdPx) / d.exitPx) : 0; /* sale */
      w[d.bg] += e * (1 - x);
      d.parts.forEach(function (p) { apply(p, e, h, x); });
      if (d.track) {
        var g = clamp((vh - r.top) / (r.height + vh));
        d.track.style.transform = 'translateX(' + (-4 - g * 40) + '%)';
        d.track.style.opacity = (e * (1 - x)).toFixed(3);
      }
    });
    var tot = w.lino + w.rosa + w.oliva || 1;
    if (bgs.rosa) bgs.rosa.style.opacity = (w.rosa / tot).toFixed(3);
    if (bgs.oliva) bgs.oliva.style.opacity = ((w.oliva) / tot).toFixed(3);
  }

  var ticking = false;
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(tick); } }
  addEventListener('scroll', onScroll, { passive: true });
  var rz; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(layout, 120); });
  addEventListener('load', layout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);

  /* enlaces internos y botones del capítulo */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    var id = a.getAttribute('href').slice(1);
    var i = scenes.findIndex(function (s) { return s.id === id; });
    if (i < 0) return;
    a.addEventListener('click', function (ev) { ev.preventDefault(); goTo(i); });
  });
  var prev = document.querySelector('.chapter .prev'), nxt = document.querySelector('.chapter .next');
  if (prev) prev.addEventListener('click', function () { goTo(current() - 1); });
  if (nxt) nxt.addEventListener('click', function () { goTo(current() + 1); });
  addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input,textarea')) return;
    if (e.key === 'PageDown') { e.preventDefault(); goTo(current() + 1); }
    if (e.key === 'PageUp') { e.preventDefault(); goTo(current() - 1); }
  });

  layout();
})();
