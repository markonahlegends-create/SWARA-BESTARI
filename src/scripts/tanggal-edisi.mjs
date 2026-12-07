// Halaman statis tidak boleh menyimpan tanggal ketika build. Edisi mengikuti
// tanggal Cilegon (WIB), bukan zona waktu server atau perangkat pembaca.
export function tanggalEdisi(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta', day: '2-digit', month: '2-digit', year: 'numeric',
  }).formatToParts(date);
  const nilai = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return { teks: `${nilai.day} ${bulan[Number(nilai.month) - 1]} ${nilai.year}`, iso: `${nilai.year}-${nilai.month}-${nilai.day}` };
}

export function initTanggalEdisi(doc) {
  const el = doc.querySelector('[data-edisi]');
  if (!el) return;
  const update = () => {
    const { teks, iso } = tanggalEdisi();
    el.textContent = teks;
    el.dateTime = iso;
  };
  update();
  // Juga memperbarui tab yang dibiarkan terbuka melewati tengah malam.
  const timer = setInterval(update, 60_000);
  const terlihat = () => { if (!doc.hidden) update(); };
  doc.addEventListener('visibilitychange', terlihat);
  return () => { clearInterval(timer); doc.removeEventListener('visibilitychange', terlihat); };
}
