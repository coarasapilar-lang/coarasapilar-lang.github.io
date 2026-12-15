/* Recorrido por escenas: cada apartado ocupa la pantalla y el siguiente
   se apila encima al hacer scroll. Sin librerías. */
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
  var starts = [];
  var vh = window.innerHeight;

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function layout() {
    vh = window.innerHeight;
    var y = deck.offsetTop;
    starts = scenes.map(function (s) {
      var h = s.offsetHeight;
      /* una escena más alta que la pantalla se queda pegada por abajo */
      s.style.top = h > vh ? (vh - h) + 'px' : '0px';
      var start = y; y += h; return start;
    });
    tick();
  }

  function current() {
    var y = window.scrollY + vh * 0.45, idx = 0;
    starts.forEach(function (s, i) { if (y >= s) idx = i; });
    return idx;
  }

  function goTo(i) {
    i = Math.max(0, Math.min(scenes.length - 1, i));
    window.scrollTo({ top: starts[i], behavior: reduce ? 'auto' : 'smooth' });
  }

  function tick() {
    ticking = false;
    var max = document.documentElement.scrollHeight - vh;
    if (bar) bar.style.height = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
    var c = current();
    if (label && label.textContent !== scenes[c].dataset.name) label.textContent = scenes[c].dataset.name;
    if (reduce) return;

    scenes.forEach(function (s, i) {
      var inner = s.querySelector('.scene__inner');
      var shade = s.querySelector('.scene__shade');
      var r = s.getBoundingClientRect();
      var enter = clamp(1 - r.top / vh);                 /* 0 → 1 mientras entra */
      var next = scenes[i + 1];
      var cover = next ? clamp(1 - next.getBoundingClientRect().top / vh) : 0; /* 0 → 1 mientras la tapa la siguiente */

      if (inner) inner.style.transform = cover ? 'translateY(' + (-4 * cover) + '%) scale(' + (1 - 0.08 * cover) + ') rotate(' + (-1.6 * cover) + 'deg)' : '';
      if (shade) shade.style.opacity = (0.45 * cover).toFixed(3);

      var t = enter + cover;                             /* 0 → 2 a lo largo de toda la escena */
      var track = s.querySelector('.marquee__track');
      if (track) track.style.transform = 'translateX(' + (-8 - t * 22) + '%)';

      var phones = s.querySelectorAll('.folder__phones img');
      if (phones.length === 3) {
        var e = enter;
        phones[0].style.transform = 'translateY(' + (60 - 60 * e) + '%) rotate(' + (-9 * e) + 'deg)';
        phones[1].style.transform = 'translateY(' + (70 - 78 * e) + '%)';
        phones[2].style.transform = 'translateY(' + (60 - 60 * e) + '%) rotate(' + (9 * e) + 'deg)';
      }
      var p1 = s.querySelector('.pile .p1'), p2 = s.querySelector('.pile .p2');
      if (p1 && p2) {
        p1.style.transform = 'translateY(' + (30 - 30 * enter) + '%) rotate(' + (10 - 14 * enter) + 'deg)';
        p2.style.transform = 'translate(' + (40 - 40 * enter) + '%,' + (20 - 20 * enter) + '%) rotate(' + (-14 + 20 * enter) + 'deg)';
      }
    });
  }

  var ticking = false;
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(tick); } }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', layout);
  addEventListener('load', layout);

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
