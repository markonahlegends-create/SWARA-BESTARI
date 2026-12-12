/** Berfungsi tanpa JS: semua poster terlihat; JS menambah carousel. */
export function initPosterCarousel(root) {
  const slides = [...root.querySelectorAll('[data-poster-slide]')];
  const controls = root.querySelector('[data-poster-controls]');
  if (slides.length < 2 || !controls) return () => {};
  const doc = root.ownerDocument, win = doc.defaultView;
  const toggle = root.querySelector('[data-poster-pause]');
  const count = root.querySelector('[data-poster-count]');
  const media = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  // Tetap berputar otomatis; pengunjung dapat menjeda dengan tombol.
  let index = 0, paused = false, timer, fadeTimer;
  let hovered = false, focused = false;
  const hide = (slide) => { slide.hidden = true; slide.setAttribute('aria-hidden', 'true'); slide.setAttribute('inert', ''); slide.classList.remove('is-entering'); };
  const reveal = (slide) => { slide.hidden = false; slide.removeAttribute('aria-hidden'); slide.removeAttribute('inert'); };
  function show(n, animate = true) {
    const next = (n + slides.length) % slides.length;
    if (next === index && animate) return;
    win.clearTimeout(fadeTimer);
    // Bersihkan sisa transisi jika carousel dimulai ulang sebelum selesai.
    slides.forEach((slide, i) => { if (i !== index) hide(slide); });
    const outgoing = slides[index];
    index = next;
    const incoming = slides[index];
    reveal(incoming);
    if (animate && !media?.matches && outgoing !== incoming) {
      outgoing.setAttribute('aria-hidden', 'true'); outgoing.setAttribute('inert', '');
      incoming.classList.add('is-entering');
      fadeTimer = win.setTimeout(() => { hide(outgoing); incoming.classList.remove('is-entering'); }, 700);
    } else {
      slides.forEach((slide, i) => { if (i !== index) hide(slide); });
    }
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
  const onToggle = () => setPaused(!paused);
  const onEnter = () => { hovered = true; schedule(); };
  const onLeave = () => { hovered = false; schedule(); };
  const onFocus = () => { focused = true; schedule(); };
  const onBlur = e => { if (!root.contains(e.relatedTarget)) { focused = false; schedule(); } };
  const onVisibility = () => schedule();
  const onMotion = e => {
    if (e.matches) {
      win.clearTimeout(fadeTimer);
      slides.forEach((slide, i) => { if (i !== index) hide(slide); else slide.classList.remove('is-entering'); });
    }
  };
  toggle.addEventListener('click', onToggle);
  root.addEventListener('mouseenter', onEnter); root.addEventListener('mouseleave', onLeave);
  root.addEventListener('focusin', onFocus); root.addEventListener('focusout', onBlur);
  doc.addEventListener('visibilitychange', onVisibility); media?.addEventListener?.('change', onMotion);
  root.classList.add('is-enhanced'); show(0, false); controls.hidden = false; setPaused(paused);
  return () => {
    win.clearInterval(timer); win.clearTimeout(fadeTimer);
    toggle.removeEventListener('click', onToggle);
    root.removeEventListener('mouseenter', onEnter); root.removeEventListener('mouseleave', onLeave);
    root.removeEventListener('focusin', onFocus); root.removeEventListener('focusout', onBlur);
    doc.removeEventListener('visibilitychange', onVisibility); media?.removeEventListener?.('change', onMotion);
    controls.hidden = true; root.classList.remove('is-enhanced');
    slides.forEach(slide => { reveal(slide); slide.classList.remove('is-entering'); });
  };
}
