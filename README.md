# Kuru Quiz

Kuru Quiz adalah aplikasi quiz interaktif untuk host dan peserta. Pengalaman bermainnya terinspirasi dari format quiz realtime seperti Kahoot, tetapi proyek ini bukan produk resmi Kahoot dan tidak berafiliasi dengan Kahoot.

## Catatan Pembuatan

Project ini dibuat seluruhnya dengan bantuan AI. Versi awal dibuat menggunakan AI Studio dengan Supabase sebagai auth/database/realtime backend. Setelah itu project dipindahkan ke homelab berbasis CasaOS agar bisa berjalan mandiri di server lokal.

Arsitektur akhirnya dipisah menjadi 4 container/service:

```text
PostgreSQL          -> database utama
kuru-quiz           -> UI/frontend
kuru-quiz-backend   -> API/backend authoritative
centrifugo          -> realtime websocket server
```

Repo ini berisi 3 folder aplikasi utama. PostgreSQL diasumsikan sudah tersedia sebagai container/service terpisah di CasaOS:

```text
centrifugo          -> realtime server
kuru-quiz-backend  -> API, auth, database, scoring, room state
kuru-quiz          -> frontend React/Vite + proxy production
```

## Arsitektur

```text
Browser
  -> kuru-quiz frontend :3011
       -> proxy /api ke backend :3012
       -> proxy /connection/websocket ke Centrifugo :8000

kuru-quiz-backend :3012
  -> PostgreSQL :5432
  -> Centrifugo internal API http://centrifugo:9000/api

centrifugo
  -> client websocket :8000
  -> admin/internal HTTP :9100
```

## Folder

```text
centrifugo/
  docker-compose.yml
  README.md

kuru-quiz-backend/
  docker-compose.yml
  migrations/
  src/
  README.md

kuru-quiz/
  docker-compose.yml
  src/
  pages/
  server.js
  README.md
```

## Kebutuhan

- CasaOS atau Docker Compose
- PostgreSQL berjalan di port `5432`
- Docker network `game-network`
- Node.js 22 jika menjalankan lokal tanpa Docker

## Urutan Deploy Di CasaOS

1. Buat Docker network:

```bash
docker network create game-network
```

2. Buat database PostgreSQL.

Masuk ke PostgreSQL sebagai user admin/superuser, lalu jalankan:

```sql
CREATE USER "kuru-quiz-user" WITH PASSWORD 'CHANGE_ME_DB_PASSWORD';
CREATE DATABASE "kuru-quiz" OWNER "kuru-quiz-user";
GRANT ALL PRIVILEGES ON DATABASE "kuru-quiz" TO "kuru-quiz-user";
```

Jika database sudah dibuat oleh user lain atau migration dijalankan memakai user PostgreSQL admin, pastikan user aplikasi tetap punya akses schema/tabel:

```sql
\c "kuru-quiz"
GRANT ALL ON SCHEMA public TO "kuru-quiz-user";
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO "kuru-quiz-user";
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO "kuru-quiz-user";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO "kuru-quiz-user";
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO "kuru-quiz-user";
```

3. Jalankan migrasi backend ke database `kuru-quiz`.

File `000_initial_schema.sql` sudah menjalankan:

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
```

Jadi pastikan user yang menjalankan migrasi punya izin membuat extension, atau jalankan migrasi sebagai PostgreSQL admin.

Urutan migrasi:

```text
kuru-quiz-backend/migrations/000_initial_schema.sql
kuru-quiz-backend/migrations/001_gameplay_authoritative.sql
kuru-quiz-backend/migrations/002_remove_supabase_auth_and_sessions.sql
```

Contoh dengan `psql`:

```bash
psql "postgresql://postgres:POSTGRES_ADMIN_PASSWORD@CASAOS_IP:5432/kuru-quiz" -f kuru-quiz-backend/migrations/000_initial_schema.sql
psql "postgresql://postgres:POSTGRES_ADMIN_PASSWORD@CASAOS_IP:5432/kuru-quiz" -f kuru-quiz-backend/migrations/001_gameplay_authoritative.sql
psql "postgresql://postgres:POSTGRES_ADMIN_PASSWORD@CASAOS_IP:5432/kuru-quiz" -f kuru-quiz-backend/migrations/002_remove_supabase_auth_and_sessions.sql
```

4. Deploy Centrifugo dari:

```text
centrifugo/docker-compose.yml
```

5. Deploy backend dari:

```text
kuru-quiz-backend/docker-compose.yml
```

6. Deploy frontend dari:

```text
kuru-quiz/docker-compose.yml
```

## Placeholder Yang Harus Diganti

Sebelum deploy, ganti placeholder berikut di compose/env CasaOS:

```text
CASAOS_IP
YOUR_DOMAIN
CHANGE_ME_DB_PASSWORD
CHANGE_ME_LONG_RANDOM_SECRET
CHANGE_ME_CENTRIFUGO_ADMIN_PASSWORD
CHANGE_ME_CENTRIFUGO_ADMIN_SECRET
CHANGE_ME_CENTRIFUGO_API_KEY
CHANGE_ME_CENTRIFUGO_CLIENT_SECRET
CHANGE_ME_ADMIN_PASSWORD
```

Nilai ini harus sama antara Centrifugo dan backend:

```text
CENTRIFUGO_HTTP_API_KEY
CENTRIFUGO_CLIENT_TOKEN_HMAC_SECRET_KEY
```

## Port Default

```text
3011 -> frontend
3012 -> backend API
8000 -> Centrifugo websocket
9100 -> Centrifugo admin/internal HTTP
5432 -> PostgreSQL
```

## URL Cek

Frontend:

```text
http://CASAOS_IP:3011
```

Backend health:

```text
http://CASAOS_IP:3012/api/health
```

Centrifugo admin/internal:

```text
http://CASAOS_IP:9100
```

## Domain HTTPS

Jika memakai domain, arahkan reverse proxy domain ke frontend:

```text
https://YOUR_DOMAIN -> http://CASAOS_IP:3011
```

Browser akan memanggil:

```text
/api
/connection/websocket
```

Lalu `kuru-quiz/server.js` meneruskan request ke backend dan Centrifugo.

## Keamanan Password

Password user tidak disimpan sebagai plain text. Backend menyimpan password sebagai hash bcrypt satu arah dengan cost factor `12`.

Artinya:

- Password asli tidak bisa didekripsi dari database.
- Jika user lupa password, password lama tidak bisa dibaca.
- Saat ini belum ada fitur forgot password via email.
- Reset password perlu dilakukan oleh admin/operator database atau fitur admin reset password yang ditambahkan di kemudian hari.

Disarankan memakai email/username khusus untuk aplikasi quiz ini, bukan email pribadi atau email kerja yang valid, karena email saat ini berfungsi sebagai identitas login, bukan mailbox untuk recovery.

## Role

Role user host:

```text
admin
instructor
```

`admin` dibuat dari bootstrap env. `instructor` dibuat dari Sign Up.

Admin saat ini bukan super-admin global. Quiz dan room tetap terikat ke pembuatnya:

```text
quizzes.created_by
rooms.host_id
```

## Aman Untuk GitHub

Repo ini memakai placeholder untuk secret. Jangan commit:

```text
.env
node_modules/
dist/
*.zip
*.mp4
secret asli CasaOS
database dump berisi data user
```

Jika secret asli pernah terlanjur ter-push ke GitHub, ganti/rotate:

```text
APP_JWT_SECRET
CENTRIFUGO_HTTP_API_KEY
CENTRIFUGO_CLIENT_TOKEN_HMAC_SECRET_KEY
CENTRIFUGO_ADMIN_PASSWORD
CENTRIFUGO_ADMIN_SECRET
BOOTSTRAP_ADMIN_PASSWORD
password PostgreSQL
```

## Dokumentasi Per Folder

- [centrifugo/README.md](centrifugo/README.md)
- [kuru-quiz-backend/README.md](kuru-quiz-backend/README.md)
- [kuru-quiz/README.md](kuru-quiz/README.md)
