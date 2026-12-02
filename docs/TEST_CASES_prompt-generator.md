# Test case — Prompt Generator & penundaan Foto ke Gambar

Lingkup: fitur `POST /prompts/generate` (baru), halaman Prompt Generator (pengganti Prompt Video), penundaan
mode Foto ke Gambar di Studio, dan fitur lama yang berpotensi terdampak.

- Build: branch `haykal`, commit `a6d7554` + `447a95e` (+ commit test case ini).
- Lingkungan eksekusi: Windows 11, Node 22, Postgres 16 + Redis + MinIO lewat `docker compose up -d`,
  API `http://127.0.0.1:3000`, web `http://127.0.0.1:5173`.
- Model teks: `9Router DeepSeek V4.1 Flash (text)` lewat `POST /prompts/generate`; fallback deterministik =
  `backend/src/engine/promptKinds.ts`.

Kolom **Otomatisasi** menunjukkan test yang menjaga kasus itu, supaya tidak perlu diuji manual lagi.

## A. Prompt Generator (fitur baru)

| ID | Skenario | Hasil yang diharapkan | Otomatisasi | Status |
|---|---|---|---|---|
| TC-PG-01 | `kind=video`, brief valid, model teks aktif | 200, `source=model`, prompt terisi, `settings` + `shot_list` (total detik = durasi) | `promptGenerate.spec.ts` › shot plan · skrip `TC-G-01` | PASS |
| TC-PG-02 | `kind=image` | 200, `source=model`, `settings=null`, `shot_list=[]`, `negative_prompt=""` | `promptGenerate.spec.ts` › every kind · `TC-G-02` | PASS |
| TC-PG-03 | `kind=social` | 200, caption siap posting (bukan mengulang instruksi) | `promptGenerate.spec.ts` · `TC-G-03` | PASS |
| TC-PG-04 | `kind=copy` | 200, naskah iklan (judul + isi + CTA) | `promptGenerate.spec.ts` · `TC-G-04` | PASS |
| TC-PG-05 | Tanpa token | 401 | `promptGenerate.spec.ts` › requires authentication · `TC-G-05` | PASS |
| TC-PG-06 | `brief` < 5 karakter | 400 `VALIDATION_ERROR` | idem · `TC-G-06` | PASS |
| TC-PG-07 | `brief` > 600 karakter | 400 | `promptGenerate.spec.ts` › requires authentication and rejects… | PASS |
| TC-PG-08 | `kind` tidak dikenal (`podcast`) | 400 | idem · `TC-G-07` | PASS |
| TC-PG-09 | Field asing dikirim (`warna`) | 400 (schema strict) | idem · `TC-G-08` | PASS |
| TC-PG-10 | Brief melanggar kebijakan konten | 422 `CONTENT_POLICY_VIOLATION`, istilah terlarang tidak dikembalikan | `promptGenerate.spec.ts` › rejects a brief… · `TC-G-09` | PASS |
| TC-PG-11 | Tanpa model teks (hanya mock aktif) | 200, `source=template`, prompt = scaffold deterministik, bukan gema brief | `promptGenerate.spec.ts` › answers every kind… | PASS |
| TC-PG-12 | Model menjawab terlalu pendek / kena blokir / error | Jatuh ke scaffold, `source=template`, HTTP tetap 200 | `promptGenerate.spec.ts` › falls back to the scaffold… | PASS |
| TC-PG-13 | Model menjawab normal | `source=model`, `model_name` = nama baris model yang menjawab, prompt = jawaban model | `promptGenerate.spec.ts` › uses the configured text model… | PASS |
| TC-PG-14 | Instruksi yang dikirim ke model | System memuat "HANYA prompt siap tempel"; user memuat tugas per jenis + `Brief dari pengguna:` + "Balas dengan … saja." | `promptKinds.spec.ts` (unit) + di atas | PASS |
| TC-PG-15 | Struktur scaffold tiap jenis | Semua jenis menghasilkan prompt dan tips; hanya `video` punya `settings`/`shot_list` | `promptKinds.spec.ts` (6 kasus) | PASS |
| TC-PG-16 | Halaman UI: tombol disabled < 5 karakter | Tombol "Buat Prompt" disabled sampai brief cukup | `PromptGenerator.test.tsx` › keeps the button disabled… | PASS |
| TC-PG-17 | Halaman UI: kirim `kind`, model, durasi | Body `POST /prompts/generate` membawa nilai pilihan; badge "ditulis <model>" tampil | `PromptGenerator.test.tsx` › sends the chosen kind… | PASS |
| TC-PG-18 | Halaman UI: kontrol khusus video disembunyikan untuk jenis lain | Pilihan model/durasi hilang saat `kind=image`, blok "Rencana shot" tidak tampil | `PromptGenerator.test.tsx` › drops the video-only controls… | PASS |
| TC-PG-19 | Halaman UI: error server ditampilkan | `role="status"` memuat pesan kebijakan konten | `PromptGenerator.test.tsx` › shows the server message… | PASS |

## B. Studio: Foto ke Gambar ditunda (fitur lama yang diubah)

| ID | Skenario | Hasil yang diharapkan | Otomatisasi | Status |
|---|---|---|---|---|
| TC-ST-01 | Buka Studio | Dropdown "Metode Pembuatan" hanya berisi Teks ke Gambar; nilai awal `t2i` | `StudioGenerator.test.tsx` › builds the form… | PASS |
| TC-ST-02 | Template mendukung `both` | Hanya satu opsi; `modeOptions` mengembalikan `['t2i']` | `studioLogic.test.ts` › narrows the modes… | PASS |
| TC-ST-03 | Template hanya `i2i` | Form tetap tampil, dropdown "Foto ke Gambar (belum tersedia)", tombol disabled + pesan pilih template lain | `StudioGenerator.test.tsx` › blocks a template… | PASS |
| TC-ST-04 | Deep link `?mode=i2i` | Jatuh ke `t2i`, tidak ada kotak unggah referensi | `StudioGenerator.test.tsx` › ignores an i2i deep link… | PASS |
| TC-ST-05 | Deep link `?mode=t2i` | Dibuka di `t2i` | `StudioGenerator.test.tsx` › opens in the mode a deep link… | PASS |
| TC-ST-06 | Kotak unggah & daftar referensi | Tidak pernah dirender; request selalu `mode: "t2i"` tanpa `reference_ids` | `StudioGenerator.test.tsx` › keeps the reference upload out… | PASS |
| TC-ST-07 | Template `human_model` | Checkbox persetujuan tetap tampil (server mewajibkan `consent_confirmed` untuk subjek itu) | idem TC-ST-03 | PASS |
| TC-ST-08 | `modeUnavailable` untuk tiap jenis template | `i2i` → true; `both`/`t2i`/null → false | `studioLogic.test.ts` › says a template is unavailable… | PASS |
| TC-ST-09 | Alur penuh di browser (register → t2i → unduh) | Poster terunduh; lalu `/creator/video-prompt` dialihkan ke `/creator/prompt-generator` | `e2e/creator-flow.spec.ts` | PASS |

## C. Regresi fitur lama

| ID | Skenario | Hasil yang diharapkan | Otomatisasi | Status |
|---|---|---|---|---|
| TC-RG-01 | `POST /prompts/video` (endpoint lama) | Masih 200, prompt diawali "Sebuah video 9:16…", tanpa field `source` | `promptGenerate.spec.ts` › keeps the old /prompts/video… | PASS |
| TC-RG-02 | `POST /prompts/improve` & `/analyze` | Perilaku tak berubah (model → heuristik, skor, simpan riwayat) | `prompts.spec.ts` (11 kasus) | PASS |
| TC-RG-03 | `improveText` tanpa `system`/`maxTokens` | Tetap memakai `IMPROVE_SYSTEM_PROMPT` dan `MAX_TEXT_TOKENS`; parameter baru hanya berlaku bila dikirim | `providers.spec.ts` (33 kasus, 2 di antaranya mengunci aturan ini) | PASS |
| TC-RG-04 | Pembacaan respons provider | JSON normal tetap terbaca; body `{...}data: [DONE]` terbaca; body non-JSON tetap `PROVIDER_BAD_RESPONSE` | `readJson.spec.ts` (4 kasus) | PASS |
| TC-RG-05 | Pembuatan poster t2i end-to-end | Pipeline (analisis → komposisi → render → komposit) tetap jalan, teks Indonesia tergambar | `generations.spec.ts` (33 kasus), `e2e/creator-flow.spec.ts` | PASS |
| TC-RG-06 | Payload tidak bocor | Prompt inti/final prompt, remarks, slot values tidak muncul di respons admin maupun log | `test/security/prompt-leak.spec.ts` (8 kasus) | PASS |
| TC-RG-07 | Filter tanggal log admin | `from`/`to` memakai hari kalender APP_TIMEZONE | `adminGenerations.spec.ts`, `adminAuditDashboard.spec.ts` (setelah perbaikan) | PASS |
| TC-RG-08 | Data seed model | Kandidat `9Router DeepSeek V4.1 Flash (text)` lolos validasi seed dan tidak aktif dengan sendirinya | `seedData.spec.ts` (25 kasus) | PASS |
| TC-RG-09 | Halaman lain creator & admin | Dashboard, galeri, riwayat, profil, 12 layar admin tetap terbuka | `request-budget.spec.ts`, `admin-flow.spec.ts` (e2e) + unit per halaman | PASS |

## D. Eksekusi

Dijalankan berurutan, tidak paralel (dua suite yang berbagi `sukamenak_test` bisa saling deadlock).

| Perintah | Hasil |
|---|---|
| `cd backend && npm run typecheck && npm run build` | ok |
| `cd backend && npm run test:ci` | **577/577 lulus, 0 gagal, 0 skip** (64 file) |
| `cd frontend && npm run typecheck && npm run typecheck:e2e` | ok |
| `cd frontend && npm test` | **207/207 lulus** (18 file) |
| `cd frontend && npm run build` | ok, entry 348.36 kB (gzip 98.72 kB) |
| `cd frontend && E2E_CHANNEL=chrome npm run test:e2e` | **3/3 lulus** (22.3 s) |
| Skrip API `qa_prompt_generator.py` (dev stack, model DeepSeek asli) | **10/10 PASS** |

Hasil skrip API (angka nyata, dieksekusi 3 Des 2026 00:4x WIB):

```
TC-G-01 kind=video   200 source=model  916 char shot=3  12328 ms
TC-G-02 kind=image   200 source=model  909 char shot=0   7227 ms
TC-G-03 kind=social  200 source=model  419 char shot=0  10585 ms
TC-G-04 kind=copy    200 source=model  570 char shot=0  14771 ms
TC-G-05 tanpa token 401 · TC-G-06/07/08 → 400 · TC-G-09 422 · TC-G-10 endpoint lama 200
```

## E. Temuan selama pengujian

1. **Bug zona waktu pada dua spec lama (pre-existing, bukan dari perubahan ini).** `adminGenerations.spec.ts`
   dan `adminAuditDashboard.spec.ts` menghitung "hari ini" dari `toISOString()` (UTC), sedangkan API menafsirkan
   `from`/`to` sebagai hari kalender `APP_TIMEZONE` (Asia/Jakarta). Antara 00:00–07:00 WIB filternya jatuh ke
   kemarin dan kedua spec gagal. Diperbaiki memakai `toLocaleDateString('en-CA', { timeZone: APP_TIMEZONE })`;
   setelah itu keduanya lulus.
2. **Latensi model teks 7–15 detik** untuk satu prompt (DeepSeek V4.1 Flash adalah model reasoning). Halaman
   menampilkan status "Menyusun prompt…"; batas `timeout_ms` model 60 s tidak tersentuh.
3. **Gateway 9router mengirim `data: [DONE]` menempel pada JSON** (`application/json`) sehingga `JSON.parse`
   gagal. Ditangani `readJson` dan dijaga `readJson.spec.ts`.
4. **Mock text provider tidak boleh dipakai di fitur ini** — jawabannya hanya menggemakan brief. Fitur melewati
   provider `mock` dan memakai scaffold sebagai gantinya (TC-PG-11).

## F. Produksi (setelah push ke `main` dan redeploy)

`main` sekarang `dc4527e`; panel `sukamenak-studio.kii.lat` menarik dari `main`, build ulang terdeteksi
("Compiled output is older than the source code; rebuilding it"), aplikasi restart 05:39 WIB.

Verifikasi langsung ke produksi:

```
bundle  assets/index-C5BAidOV.js        memuat label "Prompt Generator", "Prompt Video" sudah hilang
chunk   PromptGenerator-CjIIrmzU.js     memuat "Buat Prompt"
chunk   StudioGenerator-2sQmalqC.js     memuat "belum tersedia" + "sedang disiapkan"
model   model_configs: 9Router DeepSeek V4.1 Flash (text) aktif + default (Mock Text diturunkan)
POST /prompts/generate kind=image       200, 5.4 s, source=model, 9Router DeepSeek V4.1 Flash, 743 char
POST /prompts/generate kind=video       200, 10.2 s, source=model, 902 char, 3 shot
POST /prompts/video (regresi)           200, prompt diawali "Sebuah video 9:16…", tanpa field source
POST /prompts/improve (regresi)         200, source=model, skor 28 → 88
```

Catatan: `/prompts/improve` di produksi kini ikut memakai DeepSeek (sebelumnya jatuh ke heuristik karena belum ada
model teks aktif). Akun uji `qa-prod-…@example.com` dinonaktifkan setelah pengujian.

## G. Belum diuji / di luar lingkup

- Jalur dengan **model gambar** sungguhan di produksi (yang berjalan masih mock sesuai konfigurasi prod).
- Mode Foto ke Gambar itu sendiri (ditunda) — hanya status "tidak tersedia" yang diuji.
- Beban bersamaan (beberapa pengguna menekan Buat Prompt serentak): limiter 10/menit belum diuji dengan beban nyata.
