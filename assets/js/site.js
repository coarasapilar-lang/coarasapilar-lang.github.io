/* Páginas de caso: entrada suave de cada bloque al hacer scroll */
(function () {
  var rev = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) { rev.forEach(function (e) { e.classList.add('in'); }); return; }
  var io = new IntersectionObserver(function (en) {
    en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } });
  }, { threshold: 0.12 });
  rev.forEach(function (e) { io.observe(e); });
})();
