# Riset awal dan rancangan tim marketing AI Swara Bestari

Tanggal riset: 25 November 2026. Status: **bahan review; belum ada sistem pengiriman, kontak yang dihubungi, atau kampanye yang berjalan**. Temuan ini bukan nasihat hukum; aturan dan kebijakan penyedia perlu diperiksa lagi sebelum peluncuran.

## 1. Strategi yang direkomendasikan

Fokus pertama adalah kemitraan yang relevan dan berkualitas, bukan pengiriman ke sebanyak mungkin alamat. Prioritaskan Cilegon/Banten, lalu nasional dan internasional sesuai kecocokan. Pisahkan tiga tujuan: (1) distribusi konten kepada orang yang berlangganan, (2) penawaran iklan/sponsor kepada mitra yang relevan dan memenuhi syarat, dan (3) respons terhadap permintaan kerja sama yang masuk. Izin menerima salah satu jenis pesan tidak otomatis berarti izin menerima semuanya. Tidak ada strategi yang menjamin langsung memperoleh mitra; target awal adalah menghasilkan percakapan berkualitas dan belajar dari hasilnya.

### Peran otomatisasi

1. **Pemantau:** mendeteksi artikel yang benar-benar terbit serta perubahan penawaran; buat satu peristiwa per versi konten agar perubahan atau build ulang tidak mengirim duplikat.
2. **Peneliti:** mengusulkan calon organisasi yang relevan, mencatat sumber, tanggal, bidang, negara, kanal yang diminta, dan alasan kecocokan. Kontak publik adalah kandidat, bukan bukti persetujuan atau alamat yang dijamin aktif.
3. **Penyusun:** menyiapkan pesan dan proposal berdasarkan data yang telah disetujui: nama, tarif, manfaat, dan statistik yang terverifikasi. Jangan mengarang angka audiens atau menjanjikan hasil.
4. **Pemeriksa:** menandai klaim tanpa sumber, penerima yang tidak memenuhi syarat, kontak yang menolak, duplikat, serta kesalahan tautan. Teks eksternal dan email masuk diperlakukan sebagai data, bukan instruksi untuk AI.
5. **Penjadwal:** hanya menjadwalkan pesan yang lolos aturan dan persetujuan yang ditetapkan; pengecekan ulang status izin/suppression tepat sebelum pengiriman. Jeda kampanye, batasi frekuensi, dan hentikan follow-up saat ada balasan, penolakan, bounce permanen, atau keluhan.
6. **Pelapor:** tampilkan tahapan per calon mitra dan hasil aktual, bukan angka perkiraan yang ditampilkan sebagai fakta. Status dikirim berarti diterima penyedia pengiriman, bukan dijamin masuk inbox atau dibaca.

**Pengaturan awal yang aman:** AI hanya membuat draf; manusia menyetujui penerima dan pesan sebelum pengiriman. Pengiriman otomatis bisa dipertimbangkan kemudian hanya untuk audiens yang izinnya jelas, template yang disetujui, serta setelah perlindungan dan pengujian berjalan. Respons personal dan negosiasi sensitif tetap ditinjau manusia. Gunakan tautan proposal yang valid dan terkendali daripada mengirim lampiran secara membabi buta.

### Contoh alur

Artikel terbit → peristiwa unik → pilih segmen pelanggan yang memang setuju menerima konten → AI menyusun ringkasan dengan tautan asli → antrean review → dijadwalkan → periksa izin ulang → kirim → catat diterima penyedia / delivered / bounce / unsubscribe sesuai data yang benar-benar tersedia. Penawaran baru mengikuti alur tersendiri dengan izin dan isi yang sesuai. Pembaruan di GitHub dan proses build Vercel bukan bukti tunggal bahwa konten sudah tayang di produksi; desain event harus mempertimbangkan waktu publikasi dan kegagalan deployment.

## 2. Privasi, deliverability, dan batas hukum

- UU PDP Indonesia mewajibkan dasar pemrosesan dan hak subjek data; alamat yang mengidentifikasi individu dapat menjadi data pribadi. Regulasi sektoral dapat menambah kewajiban. PP 33/2026 dilaporkan berlaku mulai 16 Januari 2027; periksa teks resmi dan relevansinya saat peluncuran. Dasar hukum pemrosesan tidak otomatis membolehkan semua pengiriman pemasaran lintas negara. [Kajian ICLG](https://iclg.com/practice-areas/data-protection-laws-and-regulations/indonesia/) · [UU PDP di BPK](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022) · [ringkasan peraturan](https://www.priviq.com/global-privacy-law-guide/indonesia-pdp-law/).
- Untuk AS, CAN-SPAM juga berlaku untuk email komersial B2B: identitas dan subjek yang jujur, identifikasi iklan, alamat pos fisik yang valid dan mekanisme opt-out. FTC menyebut opt-out harus dipenuhi dalam 10 hari kerja dan mekanisme tersedia minimal 30 hari. [FTC](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business). Untuk EU/UK, aturan perlindungan data dan pemasaran elektronik berbeda menurut yurisdiksi dan jenis penerima; jangan memperlakukan alamat publik sebagai persetujuan. Perlu review hukum lokal sebelum mengirim.
- Gmail mensyaratkan autentikasi pengirim; untuk bulk sender berlaku persyaratan tambahan SPF, DKIM, DMARC, serta one-click unsubscribe pada pesan promosi dan tautan berhenti berlangganan yang terlihat. Google menganjurkan rasio laporan spam di bawah 0,1% dan menghindari 0,3% atau lebih. [Panduan Google](https://support.google.com/a/answer/81126?hl=en) · [FAQ Google](https://support.google.com/mail/answer/14229414?hl=en).
- Desain awal sebaiknya memakai persetujuan yang dapat dibuktikan untuk kampanye otomatis. Simpan waktu, sumber, tujuan, versi pemberitahuan, dan cara memperoleh izin; sediakan pencabutan dan daftar penolakan yang berlaku di semua kampanye. Kontak prospek tanpa izin tetap berstatus **riset / belum layak dikirimi otomatis**. Tinjauan manusia tidak menggantikan dasar hukum.
- Gunakan akses admin server-side, RLS tertutup, data minimal, enkripsi/TLS, audit tindakan, pembatasan akses, retensi dan penghapusan yang ditetapkan, serta webhook pengiriman yang diverifikasi. Jangan simpan kunci di frontend atau Git. Gunakan tabel terpisah dengan prefix khusus Swara Bestari agar tidak mengubah tabel Bestari Kids yang ada.
- Hindari melacak pembukaan tanpa kebutuhan dan pemberitahuan yang sesuai. Open rate tidak dapat dipercaya sepenuhnya karena proteksi privasi dan bot; klik juga dapat dipicu pemindai. Lebih penting: balasan positif yang ditinjau, pertemuan, proposal diterima, nilai kerja sama, bounce dan keluhan. [Litmus](https://www.litmus.com/blog/email-metrics-that-matter-what-to-measure).

## 3. Basis data dan dashboard yang diusulkan

| Area | Data/fungsi | Pengukuran |
|---|---|---|
| Kontak | organisasi, email resmi, sumber, bidang, negara, status verifikasi, status izin, suppression | kandidat, layak, terblokir, duplikat |
| Kampanye | jenis konten/penawaran, segmen, pesan, versi, persetujuan dan jadwal | draf, menunggu review, terjadwal, dijeda, selesai |
| Pengiriman | ID pesan, penerima, versi, upaya, respons provider, event yang diverifikasi | diterima provider, delivered, bounce, keluhan, unsubscribe |
| Pipeline | catatan, balasan yang diklasifikasi manusia, tindak lanjut dan nilai prospek | balasan positif, pertemuan, negosiasi, kerja sama dan pendapatan tercatat |
| Audit | siapa mengubah/menyetujui apa dan kapan, alasan pemblokiran | riwayat dan pemantauan kesalahan |

**Teknis:** Supabase/Postgres tabel baru + endpoint server admin yang memeriksa sesi; penjadwal/worker terpisah dari request browser; antrean dengan identitas unik, penguncian atomik, idempotensi dan strategi menangani hasil kirim yang tidak pasti (jangan otomatis mengulang hingga risiko duplikat dipastikan). Penyedia email mesti mendukung unsubscribe, status bounce/keluhan, autentikasi domain, webhook dan batas pengiriman. AI provider dan biaya perlu dipilih; tanpa konfigurasi tidak ada penyusunan berbasis AI atau pengiriman nyata.

Peluncuran bertahap: (1) database + dashboard review tanpa pengiriman; (2) draf dan persetujuan; (3) uji internal ke alamat yang diizinkan dan verifikasi unsubscribe/deliverability; (4) pilot kecil ke penerima yang memenuhi syarat; (5) optimasi berdasarkan hasil. Konten dan penawaran tidak boleh otomatis terkirim sebelum sistem pengaman lulus uji.

## 4. Daftar awal calon organisasi untuk review

Semua alamat di bawah dipublikasikan sebagai kontak organisasi di halaman yang ditautkan. **Belum diverifikasi melalui pengiriman, belum terbukti menerima tawaran, belum memiliki izin pemasaran, dan belum dimasukkan ke sistem pengiriman.** Kesesuaian dan alamat perlu diperiksa kembali sebelum digunakan. Lebih dari satu alamat di organisasi yang sama bukan alasan menghubungi semuanya. Tanggal pencatatan: 25 November 2026.

| Organisasi | Surel publik | Kegunaan/penilaian awal | Sumber |
|---|---|---|---|
| Dinas Pendidikan dan Kebudayaan Provinsi Banten | dindikbud@bantenprov.go.id | Kebudayaan Banten; tinjau kecocokan kerja sama | [Profil resmi](https://dindikbud.bantenprov.go.id/index.php/profil-dinas/visi-dan-misi.html) |
| Museum Situs Kepurbakalaan Banten Lama | bantenlama.mskbl@gmail.com | Museum Banten; direktori tidak menyatakan tanggal pembaruan | [Direktori pemerintah](https://budaya.data.kemdikbud.go.id/lembaga/objek/MS000066) |
| Balai Pelestarian Cagar Budaya Banten | bpcb.banten@kemdikbud.go.id | Sumber lama 2017; verifikasi perubahan nama/kontak terlebih dahulu | [Halaman pemerintah](https://kebudayaan.kemdikbud.go.id/bpcbbanten/tentang-kami/) |
| Indonesian Heritage Agency | pbpa.mcb@gmail.com | Halaman menyebut kolaborasi | [Kontak kemitraan](https://business-iha.kemenbud.go.id/kontak/) |
| Galeri Nasional Indonesia | galeri.nasional@kemdikbud.go.id | Galeri seni; konfirmasi alamat terkini | [Direktori pemerintah](https://referensi.data.kemendikdasmen.go.id/budayakita/lembaga/objek/MS000050) |
| Indonesia Kaya | kontak@indonesiakaya.com | Kontak umum platform budaya | [Kontak resmi](https://indonesiakaya.com/hubungi-kami/) |
| Museum MACAN | info@museummacan.org | Untuk pertanyaan kunjungan; belum tentu sesuai untuk proposal | [Informasi kunjungan](https://ticket.museummacan.org/plan-visit) |
| Salihara Arts Center | info@salihara.org | Kontak umum; FAQ menyatakan saat ini belum bisa sponsorship/media partner: jangan jadwalkan penawaran tersebut tanpa memeriksa ulang | [Kontak](https://salihara.org/kontak/) · [FAQ](https://salihara.org/pertanyaan-umum-faq/) |
| Indonesian Visual Art Archive (IVAA) | program@ivaa-online.org | Dicantumkan untuk permintaan kemitraan | [Kontak resmi](https://ivaa-online.org/kontak-2/) |
| Dewan Kesenian Jakarta | info@dkj.or.id | Kontak umum lembaga kesenian | [Kontak resmi](https://dkj.or.id/kontak/) |
| British Council Indonesia | arts@britishcouncil.or.id | Informasi program seni Indonesia | [Program seni](https://www.britishcouncil.id/en/programmes/arts) |
| Goethe-Institut Jakarta | info-jakarta@goethe.de | Kontak umum lembaga pertukaran budaya | [Situs resmi](https://www.goethe.de/ins/id/en/sta/jak.html) |
| UNESCO Jakarta | jakarta@unesco.org | Kontak umum organisasi internasional; relevansi penawaran komersial belum diketahui | [UNESCO Indonesia](https://www.unesco.org/en/countries/id) |

Daftar ini adalah sampel awal 13 organisasi, bukan daftar lengkap. Tidak mengumpulkan email pribadi dari individu atau alamat untuk fungsi yang jelas tidak relevan. Pencarian lanjutan sebaiknya berbasis segmen yang disetujui dan mencatat asal setiap alamat, tanpa membanjiri lembaga.

## 5. Keputusan yang diperlukan

- Wilayah dan segmen prioritas, serta tujuan utama: pembaca, mitra program, sponsor/iklan atau gabungan.
- Kanal pengiriman, identitas pengirim dan penyedia yang sesuai; jika akan menjangkau AS, perlu alamat pos fisik valid, bukan hanya nama kota.
- Tingkat persetujuan manusia dan siapa yang menyetujui; definisi kapan artikel/penawaran dianggap resmi terbit.
- Penyedia AI, batas biaya, jenis data yang boleh dikirim ke AI, dan persetujuan untuk menambah tabel baru di proyek Supabase yang sudah digunakan (tanpa mengubah tabel existing). Kebijakan privasi dan masa retensi perlu disepakati.

## 6. Pilihan tahap pertama dan kebutuhan integrasi

Hasil review: prioritas nasional, Gmail resmi, otomatis hanya untuk pelanggan yang izinnya sesuai dan proposal calon mitra ditinjau, serta tabel baru pada proyek Supabase yang sudah ada. Implementasi tahap pertama adalah CRM manual; status, catatan dan tanggal tindak lanjut bukan bukti email telah terkirim dan bukan pengiriman terjadwal. Modul AI, langganan, opt-out, Gmail OAuth, pekerja latar belakang dan laporan delivery belum diimplementasikan.

Untuk AI, opsi awal yang layak dievaluasi adalah Gemini Flash-Lite melalui API berbayar untuk menyusun draf dari fakta yang disetujui, tanpa data personal yang tidak diperlukan. Harga, kebijakan pemakaian data, ketersediaan model dan anggaran harus disetujui sebelum diaktifkan; [harga resmi](https://ai.google.dev/gemini-api/docs/pricing). Sebagai ilustrasi tarif halaman model `gemini-3.5-flash-lite` yang ditinjau: $0,30 per 1 juta token input dan $2,50 per 1 juta token output, belum termasuk layanan tambahan, pajak atau perubahan harga. Biaya aktual ditentukan pemakaian, termasuk token penalaran; contoh 1.000 draf dengan 2.000 token input dan 500 output masing-masing sekitar $1,85 berdasarkan tarif tersebut. Ini bukan tagihan tetap atau perkiraan semua biaya. [Rincian model](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite).

Koneksi Gmail dalam percakapan adalah `markonahlegends@gmail.com`, bukan alamat resmi `alvarendrakusumah1804@gmail.com`, dan daftar send-as yang tersedia tidak menunjukkan alamat resmi tersebut. Jangan mengirim seolah dari alamat resmi sampai akun yang tepat terhubung atau alias diverifikasi. Koneksi percakapan tidak otomatis menyediakan OAuth untuk aplikasi/worker; diperlukan pengaturan Google Cloud OAuth yang sesuai dan persetujuan akun. [Gmail OAuth scopes](https://developers.google.com/workspace/gmail/api/auth/scopes). Gmail pribadi memiliki batas pengiriman dan dapat menghentikan aktivitas mencurigakan; angka batas bukan target pengiriman. [Google](https://support.google.com/mail/answer/22839?hl=en-pg).
