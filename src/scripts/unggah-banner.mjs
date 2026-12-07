// Base64 menambah ukuran sekitar 33%; pertahankan ukuran file yang dikirim
// jauh di bawah batas body platform 4,5 MB. Logo sponsor tidak melewati jalur
// ini sehingga format dan byte aslinya tetap terjaga.
const BATAS_KIRIM = 2_500_000;
const BATAS_ASLI = 25_000_000;
const JENIS = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);

function bacaDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Berkas gambar tidak dapat dibaca.'));
    reader.readAsDataURL(file);
  });
}

async function kecilkanBanner(file) {
  const alamat = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Gambar tidak dapat dibuka. Coba JPG, PNG, atau WebP lain.'));
      img.src = alamat;
    });
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height || width * height > 80_000_000) {
      throw new Error('Dimensi gambar terlalu besar. Kurangi ukuran gambar sebelum mengunggah.');
    }
    // Sama dengan pengolahan di server: gambar disesuaikan tanpa pemotongan.
    let skala = Math.min(1, 1600 / width, 2000 / height);
    for (const kualitas of [0.82, 0.68, 0.54, 0.42]) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * skala));
      canvas.height = Math.max(1, Math.round(height * skala));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Peramban tidak dapat mengompres gambar. Coba gambar yang lebih kecil.');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', kualitas));
      if (!blob) throw new Error('Gambar tidak dapat dikompres. Coba berkas lain.');
      if (blob.size <= BATAS_KIRIM) return blob;
      skala *= 0.8;
    }
    throw new Error('Gambar masih terlalu besar setelah dikompres. Coba gambar yang lebih kecil.');
  } finally {
    URL.revokeObjectURL(alamat);
  }
}

/** Persiapkan dan kirim banner, lalu tangani juga kesalahan non-JSON dari proxy. */
export async function unggahBanner(file, filename) {
  if (!JENIS.has(file.type)) throw new Error('Pilih gambar JPG, PNG, WebP, GIF, atau AVIF.');
  if (!file.size) throw new Error('Berkas gambar kosong.');
  if (file.size > BATAS_ASLI) throw new Error('Ukuran gambar maksimal 25 MB. Kecilkan berkas dan coba lagi.');
  const gambar = file.size > BATAS_KIRIM ? await kecilkanBanner(file) : file;
  const dataUrl = await bacaDataURL(gambar);
  const res = await fetch('/api/upload', {
    method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename, dataUrl }),
  });
  let data;
  try { data = JSON.parse(await res.text()); } catch { data = null; }
  if (!res.ok) {
    if (res.status === 413) throw new Error('Ukuran gambar terlalu besar untuk diunggah. Kecilkan gambar dan coba lagi.');
    throw new Error(data?.error || `Unggah gagal (kode ${res.status}). Coba lagi.`);
  }
  if (!data || typeof data.path !== 'string' || !/^\/img\/[a-z0-9.-]+$/i.test(data.path)) {
    throw new Error('Respons unggahan tidak valid. Coba lagi.');
  }
  return data;
}
