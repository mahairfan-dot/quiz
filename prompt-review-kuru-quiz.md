# Prompt: Review Project "Kuru Quiz" (Kahoot-like)

Gunakan prompt di bawah ini untuk agent AI (Claude Code, Cursor, dsb) yang punya akses ke seluruh source code project.

---

## PROMPT

Kamu adalah senior software engineer & code reviewer. Lakukan review menyeluruh terhadap project quiz real-time bergaya Kahoot berikut ini.

### Struktur Project
- `kuru-quiz/` — Frontend (host/player app untuk quiz)
- `kuru-quiz-backend/` — Backend API & business logic
- `centrifugo/` — Real-time messaging server (websocket, publish/subscribe untuk sinkronisasi quiz live)
- Database: **PostgreSQL**

### Langkah Kerja
1. **Pemetaan awal**: Jelajahi ketiga folder utama, buat ringkasan arsitektur — bagaimana `kuru-quiz` (frontend), `kuru-quiz-backend`, dan `centrifugo` saling berkomunikasi (REST API, WebSocket channel, event/topic naming, auth token flow ke Centrifugo, dsb). Sertakan diagram alur (boleh dalam bentuk teks/ASCII) untuk siklus hidup sebuah sesi quiz (create room → player join → soal ditampilkan → jawaban masuk → skor dihitung → leaderboard update).

2. **Review Backend (`kuru-quiz-backend`)**
   - Struktur folder & pemisahan layer (controller/service/repository, atau setara)
   - Skema database PostgreSQL: normalisasi, index, foreign key, kolom yang berpotensi bermasalah (tipe data, nullable, default value)
   - Query yang berpotensi N+1, tidak pakai index, atau rawan race condition (contoh: update skor bersamaan dari banyak player)
   - Validasi input & sanitasi (SQL injection, XSS bila ada render HTML)
   - Autentikasi & otorisasi (host vs player, siapa yang boleh trigger next question, dsb)
   - Penanganan error & logging
   - Konfigurasi environment variable / secret (pastikan tidak hardcoded)
   - Endpoint yang idempoten vs tidak, khususnya endpoint submit jawaban

3. **Review Real-time Layer (`centrifugo`)**
   - Konfigurasi Centrifugo (channel namespace, presence, history, JWT/HMAC untuk auth koneksi)
   - Desain nama channel/topic — apakah cukup terisolasi per room/sesi quiz agar tidak bocor data antar room
   - Skalabilitas: apakah setup ini siap kalau jumlah room/player naik (broadcast storm, publish rate limit)
   - Reconnect handling di sisi client saat koneksi Centrifugo putus (player bisa "ketinggalan" soal atau tidak)

4. **Review Frontend (`kuru-quiz`)**
   - State management saat quiz berlangsung (state soal aktif, timer countdown, skor) — apakah source of truth ada di server atau bisa disalahgunakan (misal player ubah local state untuk curang)
   - Sinkronisasi timer antar player (server time vs client time — potensi cheating kalau timer murni di client)
   - UX saat koneksi terputus/reconnect
   - Optimistic update vs update setelah konfirmasi server

5. **Keamanan & Anti-Cheat** (penting untuk aplikasi quiz kompetitif)
   - Apakah jawaban benar/salah pernah terkirim ke client sebelum waktunya (misal ikut di payload soal)
   - Apakah player bisa spoof identitas / submit jawaban atas nama player lain
   - Rate limiting submit jawaban
   - Validasi bahwa jawaban hanya diterima dalam window waktu yang sah

6. **Performa & Skalabilitas**
   - Bottleneck potensial saat banyak player submit jawaban bersamaan
   - Efisiensi query leaderboard/skor real-time
   - Caching (Redis dsb) yang sudah/perlu dipakai

7. **Kualitas Kode Umum**
   - Konsistensi penamaan, duplikasi kode, dead code
   - Test coverage (unit/integration) yang ada — kalau minim, sebutkan bagian kritikal yang butuh test
   - Dependency yang outdated atau punya known vulnerability

### Format Output
Buat laporan review dalam format berikut:

```
# Hasil Review Project Kuru Quiz

## 1. Ringkasan Arsitektur
...

## 2. Temuan Kritikal (harus diperbaiki)
- [Severity: High] Deskripsi temuan, lokasi file, dampak, rekomendasi perbaikan

## 3. Temuan Sedang (sebaiknya diperbaiki)
- [Severity: Medium] ...

## 4. Temuan Minor / Saran (nice to have)
- [Severity: Low] ...

## 5. Hal Positif (sudah dikerjakan dengan baik)
- ...

## 6. Rekomendasi Prioritas Perbaikan
1. ...
2. ...
```

Untuk setiap temuan, sertakan **path file dan baris (jika memungkinkan)**, **penjelasan risiko/dampak**, dan **contoh perbaikan (code snippet)** bila relevan. Fokuskan analisis pada kebenaran fungsional, keamanan (khususnya anti-cheat karena ini quiz kompetitif), skalabilitas real-time, dan konsistensi data antara backend, Centrifugo, dan PostgreSQL.

---

## Cara Pakai
1. Jalankan agent (mis. Claude Code) di root folder yang berisi `kuru-quiz`, `kuru-quiz-backend`, dan `centrifugo`.
2. Paste bagian **PROMPT** di atas.
3. Minta agent menyimpan hasilnya ke file, misal: `review-hasil.md`.
