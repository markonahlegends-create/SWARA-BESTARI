/** Berfungsi tanpa JS: semua poster terlihat; JS menambah carousel. */
export function initPosterCarousel(root) {
  const slides = [...root.querySelectorAll('[data-poster-slide]')];
  const controls = root.querySelector('[data-poster-controls]');
  if (slides.length < 2 || !controls) return () => {};
  const doc = root.ownerDocument, win = doc.defaultView;
  const prev = root.querySelector('[data-poster-prev]');
  const next = root.querySelector('[data-poster-next]');
  const toggle = root.querySelector('[data-poster-pause]');
  const count = root.querySelector('[data-poster-count]');
  const media = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  let index = 0, paused = !!media?.matches, timer;
  let hovered = false, focused = false;
  function show(n) {
    index = (n + slides.length) % slides.length;
    slides.forEach((slide, i) => { slide.hidden = i !== index; });
    count.textContent = `${index + 1} / ${slides.length}`;
  }
  function schedule() {
    win.clearInterval(timer);
    if (!paused && !hovered && !focused && !doc.hidden) timer = win.setInterval(() => show(index + 1), 6000);
  }
  function setPaused(value) {
    paused = value;
    toggle.textContent = paused ? 'Putar' : 'Jeda';
    toggle.setAttribute('aria-pressed', String(paused));
    schedule();
  }
  const onPrev = () => { show(index - 1); setPaused(true); };
  const onNext = () => { show(index + 1); setPaused(true); };
  const onToggle = () => setPaused(!paused);
  const onEnter = () => { hovered = true; schedule(); };
  const onLeave = () => { hovered = false; schedule(); };
  const onFocus = () => { focused = true; schedule(); };
  const onBlur = e => { if (!root.contains(e.relatedTarget)) { focused = false; schedule(); } };
  const onVisibility = () => schedule();
  const onMotion = e => { if (e.matches) setPaused(true); };
  prev.addEventListener('click', onPrev); next.addEventListener('click', onNext); toggle.addEventListener('click', onToggle);
  root.addEventListener('mouseenter', onEnter); root.addEventListener('mouseleave', onLeave);
  root.addEventListener('focusin', onFocus); root.addEventListener('focusout', onBlur);
  doc.addEventListener('visibilitychange', onVisibility); media?.addEventListener?.('change', onMotion);
  show(0); controls.hidden = false; setPaused(paused);
  return () => {
    win.clearInterval(timer);
    prev.removeEventListener('click', onPrev); next.removeEventListener('click', onNext); toggle.removeEventListener('click', onToggle);
    root.removeEventListener('mouseenter', onEnter); root.removeEventListener('mouseleave', onLeave);
    root.removeEventListener('focusin', onFocus); root.removeEventListener('focusout', onBlur);
    doc.removeEventListener('visibilitychange', onVisibility); media?.removeEventListener?.('change', onMotion);
    controls.hidden = true; slides.forEach(slide => { slide.hidden = false; });
  };
}
