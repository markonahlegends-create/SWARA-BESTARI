/** Animasi hanya jika logo melampaui lebar yang tersedia. Tanpa JS,
 *  deretan tetap dapat digulir secara horizontal. */
export function initSponsors(viewport) {
  const list = viewport.querySelector('[data-sponsor-list]');
  if (!list) return () => {};
  const win = viewport.ownerDocument.defaultView;
  const motion = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const update = () => {
    const overflow = list.scrollWidth > viewport.clientWidth + 1;
    const aktif = overflow && list.children.length > 1 && !motion?.matches;
    viewport.classList.toggle('is-scrolling', aktif);
    // Kecepatan konstan, bukan durasi tetap yang makin cepat saat logo bertambah.
    viewport.style.setProperty('--sponsor-duration', `${Math.max(18, list.scrollWidth / 35)}s`);
  };
  const observer = win.ResizeObserver ? new win.ResizeObserver(update) : null;
  observer?.observe(viewport);
  observer?.observe(list);
  win.addEventListener('resize', update);
  motion?.addEventListener?.('change', update);
  update();
  return () => {
    observer?.disconnect();
    win.removeEventListener('resize', update);
    motion?.removeEventListener?.('change', update);
  };
}
