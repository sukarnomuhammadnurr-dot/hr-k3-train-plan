# PDF Jadwal dengan Tampilan Web

## Hasil
- Tambahkan tombol **Download PDF Tampilan Web** pada halaman detail jadwal.
- PDF memakai format A4 landscape dan mempertahankan tampilan jadwal seperti halaman aplikasi.
- Header “Jadwal Training”, identitas TrainPlan, judul jadwal, periode, badge hari/tanggal, warna tabel, dan judul kelas tetap tampil.
- Kelas A dan Kelas B disusun berdampingan; kolom Aksi tidak dimasukkan.

## Implementasi
- Buat area khusus ekspor yang memakai data jadwal yang sama, tetapi ditata stabil untuk ukuran landscape dan siap dicetak.
- Ubah area tersebut menjadi gambar resolusi tinggi, lalu susun ke halaman PDF landscape tanpa mengubah proporsi.
- Pecah PDF per hari agar tabel tidak terpotong dan hasil tetap mudah dibaca.
- Pertahankan Export PDF lama sebagai opsi data ringkas; opsi baru khusus tampilan web.

## Verifikasi
- Uji tombol unduh pada jadwal dua kelas.
- Periksa PDF secara visual: keterbacaan, warna, jarak, tabel sejajar, tidak ada kolom Aksi, dan tidak ada bagian terpotong.
- Pastikan halaman aplikasi tetap berjalan tanpa kesalahan.
