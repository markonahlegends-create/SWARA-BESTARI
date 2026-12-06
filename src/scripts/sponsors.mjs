/** Animasi bergerak saat deretan melampaui viewport. Jika JavaScript tidak
 *  tersedia, empat logo atau lebih sudah mulai bergerak lewat kelas HTML;
 *  pengunjung dengan preferensi pengurangan gerak dapat menggulir manual. */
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
    const aktif = overflow && list.children.length > 1 && !motion?.matches;
    viewport.classList.toggle('is-scrolling', aktif);
    // Kecepatan konstan, bukan durasi tetap yang makin cepat saat logo bertambah.
    viewport.style.setProperty('--sponsor-duration', `${Math.max(18, list.scrollWidth / 35)}s`);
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
