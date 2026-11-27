/* ═══════════════════════════════════════════════════════════════
   start-up: language, navigation, widgets
   ═══════════════════════════════════════════════════════════════ */
const pageTitle = () => L('훔친 시간의 기하학', 'The Geometry of Stolen Time');
function setLang(l) {
  if (l === LANG) return;
  LANG = l; root.lang = l; root.setAttribute('data-lang', l);
  try { localStorage.setItem('rubato-lang', l); } catch (e) {}
  document.title = pageTitle();
  redrawAll();
  Hero.size(); Hero.draw();
}
$$('[data-set]').forEach(b => b.addEventListener('click', () => setLang(b.dataset.set)));
document.title = pageTitle();

if (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) $('#sound-hint').classList.add('is-ios');

const SECTIONS = ['hero', 'sec-listen', 'sec-plane', 'sec-map', 'sec-beta', 'sec-law', 'sec-sonata', 'sec-score', 'closing'];
if ('IntersectionObserver' in window) {
  /* blocks rest visible; the ones below the fold rise once as they are first reached */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
  const vh = window.innerHeight || 800;
  $$('.reveal').forEach(el => { if (el.getBoundingClientRect().top > vh) io.observe(el); });
  const nav = $('#nav-dots');
  SECTIONS.forEach(id => {
    const d = document.createElement('button');
    d.className = 'nav-dot'; d.setAttribute('aria-label', id);
    d.addEventListener('click', () => $('#' + id).scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' }));
    nav.appendChild(d);
  });
  const dots = $$('.nav-dot', nav);
  const so = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { const i = SECTIONS.indexOf(e.target.id); dots.forEach((d, k) => d.classList.toggle('active', k === i)); }
  }), { rootMargin: '-45% 0px -45% 0px' });
  SECTIONS.forEach(id => so.observe($('#' + id)));
}

const boot = fn => { try { fn(); } catch (e) { console.error(e); } };
boot(() => Hero.build());
boot(() => Zip.init());
boot(() => Plane.init());
boot(() => Maps.init());
boot(() => Agree.init());
boot(() => Beta.init());
boot(() => Strips.init());
boot(() => Law.init());
boot(() => Sonata.init());
boot(() => ScoreDemo.init());

/* for the test scripts: page.html?debug */
if (/[?&]debug\b/.test(location.search)) window.__rubato = { Hero, Zip, Plane, Maps, Beta, Law, Sonata, ScoreDemo, Piano, MAZ };

let lastW = window.innerWidth, rz = 0;
window.addEventListener('resize', () => {
  Hero.size(); Hero.draw();
  if (window.innerWidth === lastW) return;                       // mobile address bar: height only
  lastW = window.innerWidth;
  clearTimeout(rz);
  rz = setTimeout(() => widgets.forEach(w => { try { if (w.refresh) w.refresh(); else w.draw(); } catch (e) { console.error(e); } }), 160);
});
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { redrawAll(); Hero.size(); Hero.draw(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) stopSound(); });
