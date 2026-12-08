/** Deretan panjang bergerak otomatis; fokus keyboard menampilkan logo diam. */
export function initSponsors(viewport) {
  const list = viewport.querySelector('[data-sponsor-list]');
  const windowEl = viewport.querySelector('[data-sponsor-window]');
  if (!list || !windowEl) return () => {};
  const win = viewport.ownerDocument.defaultView;

  const update = () => {
    const width = windowEl.clientWidth;
    if (!width) return;
    // Ukur jumlah lebar logo, bukan lebar daftar: daftar diam membungkus,
    // sedangkan daftar berjalan melebar. Mengukur daftar memicu osilasi.
    const gap = parseFloat(win.getComputedStyle(list).columnGap) || 0;
    const items = [...list.children];
    const total = items.reduce((sum, item) => sum + item.getBoundingClientRect().width, 0) + gap * items.length;
    const eligible = items.length > 1 && (items.length >= 4 || total > width + 1);
    const aktif = eligible;
    viewport.classList.toggle('is-scrolling', aktif);
    viewport.style.setProperty('--sponsor-duration', `${Math.max(18, Math.max(total, width) / 35)}s`);
  };
  // Fokus akibat klik tidak boleh memindahkan logo tepat sebelum klik terjadi.
  let pointerFocus = false;
  let pointerTimer;
  const pointerDown = (event) => {
    pointerFocus = true;
    win.clearTimeout(pointerTimer);
    pointerTimer = win.setTimeout(() => { pointerFocus = false; }, 0);
    // Salinan hanya untuk pointer, bukan untuk urutan fokus atau pembaca layar.
    if (event.pointerType === 'mouse' && event.target.closest('.sponsors__list--copy a')) event.preventDefault();
  };
  const focusIn = () => { if (!pointerFocus) viewport.classList.add('is-focused'); };
  const focusOut = (event) => {
    if (!windowEl.contains(event.relatedTarget)) viewport.classList.remove('is-focused');
  };
  windowEl.addEventListener('pointerdown', pointerDown);
  windowEl.addEventListener('focusin', focusIn);
  windowEl.addEventListener('focusout', focusOut);
  const observer = win.ResizeObserver ? new win.ResizeObserver(update) : null;
  observer?.observe(windowEl);
  win.addEventListener('resize', update);
  update();
  return () => {
    observer?.disconnect();
    win.clearTimeout(pointerTimer);
    windowEl.removeEventListener('pointerdown', pointerDown);
    windowEl.removeEventListener('focusin', focusIn);
    windowEl.removeEventListener('focusout', focusOut);
    win.removeEventListener('resize', update);
  };
}
