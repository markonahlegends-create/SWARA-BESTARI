/** Deretan panjang bergerak otomatis; jika gerak dikurangi, tampilkan semua
 * logo tanpa gerak dan tawarkan pilihan untuk menyalakannya secara sadar. */
export function initSponsors(viewport) {
  const list = viewport.querySelector('[data-sponsor-list]');
  const windowEl = viewport.querySelector('[data-sponsor-window]');
  const button = viewport.querySelector('[data-sponsor-toggle]');
  if (!list || !windowEl || !button) return () => {};
  const win = viewport.ownerDocument.defaultView;
  const motion = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  let override = false;
  let paused = false;

  const update = () => {
    const width = windowEl.clientWidth;
    if (!width) return;
    // Ukur jumlah lebar logo, bukan lebar daftar: daftar diam membungkus,
    // sedangkan daftar berjalan melebar. Mengukur daftar memicu osilasi.
    const gap = parseFloat(win.getComputedStyle(list).columnGap) || 0;
    const items = [...list.children];
    const total = items.reduce((sum, item) => sum + item.getBoundingClientRect().width, 0) + gap * items.length;
    const eligible = items.length > 1 && (items.length >= 4 || total > width + 1);
    const aktif = eligible && (!motion?.matches || override);
    viewport.classList.toggle('is-scrolling', aktif);
    viewport.classList.toggle('is-motion-override', Boolean(motion?.matches && override));
    viewport.classList.toggle('is-paused', aktif && paused);
    viewport.style.setProperty('--sponsor-duration', `${Math.max(18, Math.max(total, width) / 35)}s`);
    button.hidden = !eligible;
    const berhenti = !aktif || paused;
    button.setAttribute('aria-pressed', String(berhenti));
    button.textContent = berhenti ? 'Mulai animasi' : 'Jeda animasi';
  };
  const toggle = () => {
    if (motion?.matches && !override) { override = true; paused = false; }
    else paused = !paused;
    update();
  };
  const focusIn = () => viewport.classList.add('is-focused');
  const focusOut = (event) => {
    if (!windowEl.contains(event.relatedTarget)) viewport.classList.remove('is-focused');
  };
  const motionChanged = () => { override = false; paused = false; update(); };
  button.addEventListener('click', toggle);
  windowEl.addEventListener('focusin', focusIn);
  windowEl.addEventListener('focusout', focusOut);
  const observer = win.ResizeObserver ? new win.ResizeObserver(update) : null;
  observer?.observe(windowEl);
  win.addEventListener('resize', update);
  motion?.addEventListener?.('change', motionChanged);
  update();
  return () => {
    observer?.disconnect();
    button.removeEventListener('click', toggle);
    windowEl.removeEventListener('focusin', focusIn);
    windowEl.removeEventListener('focusout', focusOut);
    win.removeEventListener('resize', update);
    motion?.removeEventListener?.('change', motionChanged);
  };
}
