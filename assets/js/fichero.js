/* El fichero: intro de cajones, fichas y apartados */
(function () {
  var body = document.body;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isEn = document.documentElement.lang === 'en';

  /* ---------- pared de cajones ---------- */
  var grid = document.querySelector('.wall__grid');
  if (grid) {
    var labels = isEn
      ? ['research', 'interviews', 'personas', 'journeys', 'wireframes', 'prototypes', 'tests', 'UI', 'portfolio', 'archive', 'ideas', 'notes', 'sketches', 'type', 'colour', 'grids', 'icons', 'cases', 'CV', 'misc']
      : ['research', 'entrevistas', 'personas', 'journeys', 'wireframes', 'prototipos', 'tests', 'UI', 'portfolio', 'archivo', 'ideas', 'notas', 'bocetos', 'tipos', 'color', 'retículas', 'iconos', 'casos', 'CV', 'varios'];
    var mobile = window.innerWidth < 760;
    var count = mobile ? 15 : 20;
    var openIdx = mobile ? 7 : 12;
    var html = '';
    for (var i = 0; i < count; i++) {
      var open = i === openIdx;
      html += '<div class="dw' + (open ? ' dw--open' : '') + '" style="--d:' + ((i * 7) % count) + '">' +
        (open ? '<div class="dw__inside">' + Array.apply(null, Array(11)).map(function (_, k) { return '<i style="left:' + (k * 9 + 1) + '%"></i>'; }).join('') + '</div>' : '') +
        (i % 3 === 0 ? '<span class="dw__label">' + (i % 2 ? 'B' : 'A') + '</span>' : '') +
        '<span class="dw__num">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<span class="dw__holder"><span>' + (open ? 'PILAR C. D.' : labels[i % labels.length].toUpperCase()) + '</span></span>' +
        '<span class="dw__screw"></span><span class="dw__handle"></span></div>';
    }
    grid.innerHTML = html;
  }

  var timers = [];
  function stage(n) { body.classList.add('stage-' + n); }
  function finishIntro() {
    timers.forEach(clearTimeout);
    stage(1); stage(2); stage(3); stage(4);
    try { sessionStorage.setItem('fichero-visto', '1'); } catch (e) {}
  }

  var seen = false;
  try { seen = sessionStorage.getItem('fichero-visto') === '1'; } catch (e) {}
  var startHash = location.hash.replace('#', '');

  if (reduce || seen || startHash) {
    finishIntro();
  } else {
    var skip = document.createElement('button');
    skip.className = 'skip-intro';
    skip.type = 'button';
    skip.textContent = isEn ? 'Skip intro' : 'Saltar intro';
    skip.addEventListener('click', finishIntro);
    body.appendChild(skip);
    requestAnimationFrame(function () {
      timers.push(setTimeout(function () { stage(1); }, 60));
      timers.push(setTimeout(function () { stage(2); }, 1300));
      timers.push(setTimeout(function () { stage(3); }, 2700));
      timers.push(setTimeout(finishIntro, 3500));
    });
  }

  /* ---------- apartados ---------- */
  var current = null;
  function openSheet(id, fromFolder) {
    var sheet = document.getElementById(id);
    if (!sheet || !sheet.classList.contains('sheet')) return;
    if (current && current !== sheet) closeSheet(true);
    current = sheet;
    sheet.hidden = false;
    sheet.scrollTop = 0;
    if (fromFolder) fromFolder.classList.add('pull');
    requestAnimationFrame(function () { requestAnimationFrame(function () { sheet.classList.add('open'); }); });
    body.style.overflow = 'hidden';
    var t = sheet.querySelector('.sheet__title');
    if (t) { t.setAttribute('tabindex', '-1'); setTimeout(function () { t.focus({ preventScroll: true }); }, 500); }
  }
  function closeSheet(instant) {
    if (!current) return;
    var sheet = current;
    current = null;
    sheet.classList.remove('open');
    document.querySelectorAll('.folder.pull').forEach(function (f) { f.classList.remove('pull'); });
    body.style.overflow = '';
    setTimeout(function () { if (!sheet.classList.contains('open')) sheet.hidden = true; }, instant ? 0 : 900);
    var f = document.querySelector('[data-open="' + sheet.id + '"]');
    if (f) f.focus({ preventScroll: true });
  }

  document.querySelectorAll('[data-open]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      history.pushState(null, '', '#' + a.dataset.open);
      openSheet(a.dataset.open, a);
    });
  });
  document.querySelectorAll('[data-close]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      history.pushState(null, '', location.pathname);
      closeSheet();
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && current) { history.pushState(null, '', location.pathname); closeSheet(); }
  });
  window.addEventListener('popstate', function () {
    var h = location.hash.replace('#', '');
    if (h) openSheet(h); else closeSheet();
  });
  if (startHash) openSheet(startHash);
})();

/* portada: la carpeta bajo el cursor sube entera; clic en la carpeta abre su apartado */
(function () {
  var papers = document.querySelectorAll('.tab__paper');
  function lift(tab) {
    document.querySelectorAll('.tab.lift').forEach(function (t) { if (t !== tab) t.classList.remove('lift'); });
    if (tab) tab.classList.add('lift');
  }
  papers.forEach(function (p) {
    var tab = p.parentElement;
    p.addEventListener('pointerenter', function () { lift(tab); });
    p.addEventListener('click', function () {
      var l = tab.querySelector(':scope > .tab__label');
      if (l) l.click();
    });
    var l = tab.querySelector(':scope > .tab__label');
    if (l) {
      l.addEventListener('pointerenter', function () { lift(tab); });
      l.addEventListener('focus', function () { lift(tab); });
      p.style.cursor = 'pointer';
    }
  });
  var nav = document.querySelector('.cover__tabs');
  if (nav) nav.addEventListener('pointerleave', function () { lift(null); });
})();
