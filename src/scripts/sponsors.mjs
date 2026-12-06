/** Empat sponsor atau lebih selalu bergerak, juga pada layar lebar.
 *  Deretan yang lebih pendek bergerak hanya saat meluap. Tanpa JavaScript,
 *  kelas awal HTML tetap bekerja; pengurangan gerak tetap dihormati. */
export function initSponsors(viewport) {
  const list = viewport.querySelector('[data-sponsor-list]');
  if (!list) return () => {};
  const button = viewport.querySelector('[data-sponsor-toggle]');
  const win = viewport.ownerDocument.defaultView;
  const motion = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const update = () => {
    // Jangan menganggap lebar nol (panel belum terlihat) sebagai overflow.
    if (!viewport.clientWidth) return;
    const overflow = list.scrollWidth > viewport.clientWidth + 1;
    const aktif = list.children.length > 1 && (list.children.length >= 4 || overflow) && !motion?.matches;
    viewport.classList.toggle('is-scrolling', aktif);
    // Kecepatan konstan, bukan durasi tetap yang makin cepat saat logo bertambah.
    viewport.style.setProperty('--sponsor-duration', `${Math.max(18, Math.max(list.scrollWidth, viewport.clientWidth) / 35)}s`);
  };
  const toggle = () => {
    const paused = viewport.classList.toggle('is-paused');
    button.setAttribute('aria-pressed', String(paused));
    button.textContent = paused ? 'Lanjutkan animasi' : 'Jeda animasi';
  };
  button?.addEventListener('click', toggle);
  viewport.setAttribute('data-sponsor-ready', '');
  const observer = win.ResizeObserver ? new win.ResizeObserver(update) : null;
  observer?.observe(viewport);
  observer?.observe(list);
  win.addEventListener('resize', update);
  motion?.addEventListener?.('change', update);
  update();
  return () => {
    observer?.disconnect();
    button?.removeEventListener('click', toggle);
    win.removeEventListener('resize', update);
    motion?.removeEventListener?.('change', update);
  };
}
