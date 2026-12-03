# Latihan restore database produksi — 3 Desember 2026

Bukti bahwa data Sukamenak Studio bisa dipulihkan dari backup, bukan hanya "backup-nya ada".

## Yang dijalankan

1. Backup: `kroombox_export_database_backup` → `/tmp/backup_pkm_sukamenak_st_1796269653534.sql.gz`,
   98.869 byte, `pg_dump` plain SQL gzip.
2. Export baris: skrip sementara di dalam site membaca tiap tabel `public` dan menulis
   `drill/<tabel>.jsonl` (644 baris, 24 tabel) plus `drill/counts.json`.
3. Restore: skrip sementara yang sama membuat schema `drill_restore`, mengkloning tiap tabel dengan
   `create table drill_restore.<t> (like public.<t> including defaults including constraints)`, lalu
   meng-insert semua baris dengan urutan dependensi FK dari `information_schema`.
4. Verifikasi: `count(*)` per tabel dibandingkan dengan `public`, lalu schema drill di-`drop ... cascade`.
   Skrip dan folder `drill/` dihapus dari site setelah selesai.

## Hasil

- 24/24 tabel, 644/644 baris, 0 mismatch, 0 error.
- Waktu restore 526 ms (di server yang sama, tanpa hitung transfer dump).
- Isi penting setelah restore: `core_prompts` 5 aktif, `templates` 21, `users` admin aktif 5.
- Produksi tidak tersentuh: schema `public` hanya dibaca; `/api/v1/health` tetap `ok` sesudahnya.

## Batasan yang harus disebut di laporan

- Tenant DB user `pgt_pkm` **tidak punya CREATEDB**, dan panel menolak database kedua per project
  ("Project already has a database"), jadi restore tidak bisa ke database kosong yang benar-benar baru.
  Drill memakai schema terpisah di database yang sama.
- Host DB (`100.90.80.95:5433`) tidak terjangkau dari laptop, dan `pg_dump` tidak ada di daftar perintah
  sandbox, sehingga dump tidak bisa diunduh dan di-restore ke Postgres lokal.
- Restore penuh ke cluster baru tetap perlu satu kali latihan di VPS/Postgres lokal dengan dump yang
  diunduh dari panel, sebelum klaim "siap restore produksi" dipakai di laporan PKM.

## Cara mengulang

Pola skrip (export jsonl → kloning `LIKE` di schema terpisah → insert urut FK → `count(*)` → drop schema)
ada di skill `sukamenak-studio` bagian "Backup/restore drill di panel". Jangan menyentuh tabel `public`
selain `SELECT`.
