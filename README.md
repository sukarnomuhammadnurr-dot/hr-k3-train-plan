# TrainFlow Pro

Buatkan saya aplikasi web bernama "TrainPlan - Training Scheduler".

Aplikasi ini adalah sistem manajemen jadwal training K3/HSE untuk mengatur pemateri/trainer, program training, jadwal otomatis, dan laporan kinerja trainer.

Gunakan desain profesional seperti dashboard perusahaan:

- Dominan warna biru dan putih.

- Tampilan modern, clean, dan mudah digunakan.

- Responsive untuk desktop dan mobile.

========================================

STRUKTUR MENU SIDEBAR

========================================

Buat menu:

1. Dashboard

2. Trainer

3. Program Training

4. Jadwal

5. Grafik Kinerja Trainer

6. Laporan

========================================

DASHBOARD

========================================

Buat dashboard dengan kartu informasi:

- Total Trainer

- Jumlah Kelas

- Total Sesi Trainer / Hari

- Jumlah Jadwal Dibuat

Tambahkan banner:

"Manajemen Jadwal Training"

Tambahkan tombol:

"Buat Jadwal Otomatis"

Tambahkan ringkasan:

- Trainer paling banyak mengisi materi

- Jumlah sesi per trainer

- Statistik training berjalan

========================================

MENU TRAINER

========================================

Buat halaman daftar trainer.

Data awal:

1. Sukarno M. Nur

2. Doni Payer

3. Safrin

4. Fadel M Intje

5. Sutarmo Thalib

Fitur:

- Tambah trainer

- Edit trainer

- Hapus trainer

Tambahkan status:

- Aktif

- Cuti

- Sakit

- Tidak tersedia

Trainer yang statusnya tidak aktif tidak boleh masuk generate jadwal.

========================================

PROGRAM TRAINING

========================================

Buat halaman struktur program training harian.

Materi pagi:

07.00 - 08.00

Safety Riding

08.10 - 10.10

K3 Umum

10.10 - 11.00

Perilaku Safety

11.00 - 11.50

Post Test Safety

11.50 - 12.00

Pembagian Makan Siang

Materi siang:

14.00 - 15.30

Pengoperasian Alat Berat

14.00 - 15.30

Bekerja di Ketinggian & Pengelasan

15.30 - 16.30

Environmental

Aturan:

Trainer yang mengisi:

"Bekerja di Ketinggian & Pengelasan"

WAJIB melanjutkan:

"Environmental"

Trainer Environmental harus sama.

========================================

MENU JADWAL

========================================

Buat fitur generate jadwal otomatis.

Form:

Judul Jadwal

Tanggal Mulai

Jumlah Hari

Pilihan Jumlah Kelas:

- 1 Kelas

- 2 Kelas

========================================

MODE 1 KELAS

========================================

Jika memilih 1 kelas:

Pagi:

Safety Riding

K3 Umum

Perilaku Safety

Post Test Safety

Pembagian Makan Siang

Sistem membagi trainer:

Contoh:

Sukarno:

Safety Riding + Post Test Safety

Safrin:

K3 Umum

Siang:

Fadel:

Pengoperasian Alat Berat

Doni:

Bekerja di Ketinggian & Pengelasan

+

Environmental

========================================

MODE 2 KELAS

========================================

Jika memilih 2 kelas:

Buat:

Kelas A

Kelas B

Pagi:

Kelas A dan B mendapatkan materi yang sama.

Kelas A:

Safety Riding

K3 Umum

Perilaku Safety

Post Test Safety

Kelas B:

Safety Riding

K3 Umum

Perilaku Safety

Post Test Safety

Trainer harus berbeda.

Siang:

Kelas A:

Pengoperasian Alat Berat

Kelas B:

Bekerja di Ketinggian & Pengelasan

Dilanjutkan:

Environmental

========================================

ALGORITMA ROTASI TRAINER

========================================

Gunakan sistem:

ROUND ROBIN ROTATION

Aturan:

- Jangan random.

- Trainer bergeser setiap hari.

- Beban sesi trainer harus seimbang.

- Hindari trainer mendapat materi sama terus menerus.

Trainer yang mengajar sesi siang harus mendapatkan jadwal materi pagi.

========================================

EDIT JADWAL

========================================

Pada tabel jadwal tambahkan tombol:

Edit Pemateri

Fungsi:

Jika trainer sakit/cuti:

Admin bisa mengganti pemateri.

Contoh:

Materi:

Safety Riding

Pemateri:

Sukarno M. Nur

Edit menjadi:

Doni Payer

Perubahan langsung tersimpan.

Tambahkan history:

"Sukarno M. Nur diganti Doni Payer"

========================================

FITUR EXPORT

========================================

Tambahkan:

- Export Excel

- Export PDF

- Print Jadwal

========================================

MENU GRAFIK KINERJA TRAINER

========================================

Buat halaman baru:

"GRAFIK KINERJA TRAINER"

Tujuan:

Melihat jumlah sesi dan aktivitas trainer selama 1 bulan.

Fitur:

Pilih:

- Bulan

- Tahun

Tampilkan grafik:

1. Grafik jumlah sesi trainer per hari

Contoh:

Tanggal 1:

Sukarno 3 sesi

Doni 2 sesi

Safrin 2 sesi

Tanggal 2:

Sukarno 1 sesi

Doni 3 sesi

Gunakan:

- Bar Chart

- Line Chart

2. Grafik total sesi per trainer selama 1 bulan.

Contoh:

Sukarno:

25 sesi

Doni:

20 sesi

Safrin:

22 sesi

3. Ranking berdasarkan jumlah sesi.

Tambahkan tombol:

Download Grafik

Format download:

- PDF

- PNG

- Excel

========================================

DATABASE

========================================

Simpan data:

- Trainer

- Jadwal

- Materi

- Jumlah sesi trainer

- History perubahan

========================================

HASIL AKHIR

========================================

Buat aplikasi seperti sistem manajemen training perusahaan.

Prioritas:

1. Jadwal otomatis

2. Rotasi trainer

3. Edit pemateri

4. Grafik kinerja trainer

5. Export laporan

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://train-plan-hr.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/d7b0f49f-ea87-438e-b92e-dee2eba275ea).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
