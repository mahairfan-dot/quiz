# Kuru Quiz Frontend

Kuru Quiz adalah frontend React/Vite untuk game quiz interaktif. Frontend ini tidak lagi terhubung langsung ke Supabase; semua auth, database, scoring, room state, dan realtime token berjalan melalui `kuru-quiz-backend`.

## Kebutuhan

- Node.js 22 atau lebih baru untuk development lokal
- Backend `kuru-quiz-backend` berjalan di `http://CASAOS_IP:3012/api`
- Centrifugo berjalan di `ws://CASAOS_IP:8000/connection/websocket`
- Production frontend menjalankan `server.js` untuk serve UI sekaligus proxy `/api` dan `/connection/websocket`

## Environment

Frontend membaca environment Vite saat build:

```env
VITE_API_BASE_URL=/api
VITE_CENTRIFUGO_WS_URL=/connection/websocket
PROXY_API_TARGET=http://CASAOS_IP:3012
PROXY_WS_TARGET=http://CASAOS_IP:8000
```

Dengan konfigurasi ini browser selalu memanggil origin frontend sendiri. Container frontend yang meneruskan request ke backend dan Centrifugo.

## Jalankan Lokal

```bash
npm install
npm run dev
```

Untuk build production:

```bash
npm run build
```

## Jalankan Dengan Docker Compose

Salin file contoh environment:

```bash
cp .env.example .env
```

Build dan jalankan:

```bash
docker compose up -d
```

Aplikasi akan tersedia di:

```text
http://CASAOS_IP:3011
```

## Deployment Di CasaOS

1. Pastikan backend, PostgreSQL, dan Centrifugo sudah siap.
2. Buka CasaOS.
3. Masuk ke App Store, lalu pilih Custom Install.
4. Pilih mode Docker Compose.
5. Paste isi `docker-compose.yml`, atau arahkan ke folder project ini jika CasaOS membaca compose dari filesystem.
6. Isi environment:
   - `VITE_API_BASE_URL`
   - `VITE_CENTRIFUGO_WS_URL`
   - `PROXY_API_TARGET`
   - `PROXY_WS_TARGET`
7. Deploy atau recreate container `kuru-quiz`.

## Keamanan Password

Password user tidak disimpan sebagai plain text di PostgreSQL. Backend menyimpan password di kolom `users.password_hash`.

Metode yang dipakai adalah `bcrypt` melalui package `bcryptjs`, dengan cost factor `12`.

Alur signup/admin bootstrap:

1. Password asli diterima backend dari request signup atau dari `BOOTSTRAP_ADMIN_PASSWORD`.
2. Backend menjalankan `bcrypt.hashSync(password, 12)`.
3. Hasil hash disimpan ke `users.password_hash`.
4. Password asli tidak disimpan ke database.

Alur login:

1. User mengirim email/username dan password.
2. Backend mengambil `password_hash` dari database.
3. Backend menjalankan `bcrypt.compareSync(password, password_hash)`.
4. Jika cocok, backend membuat JWT login dengan masa berlaku 7 hari.

Catatan penting: ini bukan enkripsi bolak-balik. `bcrypt` adalah hash satu arah, jadi password asli tidak bisa didekripsi dari database. Jika user lupa password, solusinya bukan membaca password lama, tetapi mengganti password dengan hash baru.

Selain password user, token sesi player tidak disimpan mentah. Backend menyimpan hash SHA-256 dari token player untuk mencocokkan sesi peserta.

## JWT Dan Role User

JWT login dipakai sebagai bukti sesi login, bukan sebagai sumber kebenaran role.

Versi terbaru backend hanya memakai JWT untuk mengambil `user id`. Setelah token diverifikasi, backend membaca data user terbaru dari PostgreSQL:

```sql
SELECT id, email, role FROM users WHERE id = $1 LIMIT 1;
```

Artinya:

- Jika role di database berubah, request berikutnya akan memakai role terbaru.
- Jika seseorang mengubah isi role di JWT, backend tidak memakai role palsu itu.
- Jika user id di JWT tidak ada di database, request ditolak sebagai `UNAUTHORIZED`.

`APP_JWT_SECRET` tetap sangat penting. Kalau bocor, orang bisa membuat token dengan tanda tangan valid. Namun backend sekarang tetap mengecek apakah `user id` token ada di database dan mengambil role dari database, bukan dari token.

## Role Yang Ada

Saat ini ada 2 role user host:

```text
admin
instructor
```

`admin`:

- Dibuat otomatis dari `BOOTSTRAP_ADMIN_EMAIL` dan `BOOTSTRAP_ADMIN_PASSWORD`.
- Bisa login ke Host Panel.
- Bisa membuat, melihat, mengedit, menghapus, dan menduplikasi quiz miliknya sendiri.
- Bisa membuat room dari quiz miliknya sendiri.
- Bisa start, next, dan end room miliknya sendiri.
- Di UI bisa memilih mode quiz `classic` atau `pyramid`.
- Di host view, mode `pyramid` memakai tampilan khusus `PyramidHostView`.

`instructor`:

- Dibuat dari fitur Sign Up.
- Bisa login ke Host Panel.
- Bisa membuat, melihat, mengedit, menghapus, dan menduplikasi quiz miliknya sendiri.
- Bisa membuat room dari quiz miliknya sendiri.
- Bisa start, next, dan end room miliknya sendiri.
- Di UI tidak ditampilkan pilihan mode quiz.
- Tidak mendapat tampilan host pyramid khusus admin.

Catatan ownership:

- Quiz terikat ke `quizzes.created_by`.
- Room terikat ke `rooms.host_id`.
- User hanya bisa mengakses quiz/room miliknya sendiri lewat backend.
- Admin saat ini bukan super-admin global untuk semua quiz user lain.

## Catatan Penting

- Aplikasi memakai HashRouter, jadi URL join berbentuk `/#/join?pin=123456`.
- Browser mengakses backend dan Centrifugo lewat proxy frontend: `/api` dan `/connection/websocket`.
- Schema database sekarang berada di `kuru-quiz-backend/migrations`.
