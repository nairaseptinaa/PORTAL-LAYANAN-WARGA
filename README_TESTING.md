# Website Kecamatan Lumajang — White Box Testing FS-001 s.d. FS-008

## Menjalankan website
1. Ekstrak ZIP.
2. Buka folder di VS Code dan jalankan `index.html` melalui Live Server.
3. Halaman login warga: `masuk.html`; login admin: `login.html`.

## Menjalankan unit test
Memerlukan Node.js >= 18. Dari direktori proyek:

```bash
npm test
```

Hasil eksekusi yang disertakan: `TEST_RESULTS.txt` — 35 test lulus, 0 gagal.

## Perubahan penting
- Validasi password warga mengikuti RQ-001: 8–32 karakter, minimal satu huruf dan satu angka.
- Validasi WhatsApp mengikuti awalan 08, 628, atau +628 dan total panjang 10–13 digit.
- Penambahan modul aturan bisnis murni `assets/js/domain.js` agar dapat diuji terpisah dan dipakai UI.
- FS-004 ditambahkan sebagai form pengajuan layanan, validasi maksimum 3 lampiran dan 1,5 MB per file, nomor permohonan, status awal Diterima, dan fitur pelacakan.
- Validasi antrean memakai aturan tanggal, hari kerja, waktu, kuota lima orang, dan satu antrean aktif per akun per tanggal.
- Aturan filter/statistik/perubahan status/paginasi laporan admin diuji sebagai unit.

## Batasan yang harus diketahui
- Ini tetap aplikasi frontend statis. Data akun, laporan, pengajuan, lampiran, dan antrean tersimpan di browser/localStorage; bukan backend/database server. Pengajuan dan pelacakan hanya tersedia pada browser yang sama.
- Login admin masih menggunakan kredensial demo yang tertanam di JavaScript (`admin` / `Lumajang123!`). Ini tidak aman untuk produksi dan tidak memenuhi autentikasi server-side. Ganti dengan backend sebelum publikasi.
- Modul uji `domain.js` menguji aturan bisnis dan validasi terisolasi. Pengujian ini bukan pengujian browser end-to-end atas semua interaksi DOM.
- `npm test` memakai Node.js built-in test runner. Persentase statement/branch/function/line coverage tidak dihitung oleh perintah ini; jangan menafsirkan 35/35 sebagai 100% code coverage.
- FS-009 Pengelolaan Berita Admin tidak termasuk ruang lingkup yang dipilih (FS-001 s.d. FS-008).
- Daftar formulir statis yang ada masih berupa template unduhan demo; FS-004 online request sudah disediakan terpisah pada bagian Pengajuan Layanan Online.
