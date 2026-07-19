# Kuru Quiz Backend

Backend ini adalah API authoritative untuk Kuru Quiz. Semua auth, quiz, room, scoring, submit jawaban, dan realtime token berjalan lewat backend ini.

## Stack

```text
Node.js 22
Fastify
PostgreSQL
JWT
bcryptjs
Centrifugo HTTP API
```

## Port

```text
3012 -> HTTP API
```

Health check:

```text
http://CASAOS_IP:3012/api/health
```

## Database

Default contoh deployment memakai:

```text
Database: kuru-quiz
User: kuru-quiz-user
```

Jalankan migrasi berurutan:

```text
migrations/000_initial_schema.sql
migrations/001_gameplay_authoritative.sql
migrations/002_remove_supabase_auth_and_sessions.sql
```

Jika nama database/user memakai tanda minus, gunakan tanda petik di SQL:

```sql
CREATE USER "kuru-quiz-user" WITH PASSWORD 'CHANGE_ME_DB_PASSWORD';
CREATE DATABASE "kuru-quiz" OWNER "kuru-quiz-user";
GRANT ALL PRIVILEGES ON DATABASE "kuru-quiz" TO "kuru-quiz-user";
```

## Environment

Contoh:

```env
DATABASE_URL=postgresql://kuru-quiz-user:CHANGE_ME_DB_PASSWORD@CASAOS_IP:5432/kuru-quiz
APP_JWT_SECRET=CHANGE_ME_LONG_RANDOM_SECRET
CORS_ORIGIN=http://CASAOS_IP:3011,https://YOUR_DOMAIN
CENTRIFUGO_API_URL=http://centrifugo:9000/api
CENTRIFUGO_HTTP_API_KEY=CHANGE_ME_CENTRIFUGO_API_KEY
CENTRIFUGO_CLIENT_TOKEN_HMAC_SECRET_KEY=CHANGE_ME_CENTRIFUGO_CLIENT_SECRET
BOOTSTRAP_ADMIN_EMAIL=admin@kuruquiz.com
BOOTSTRAP_ADMIN_PASSWORD=CHANGE_ME_ADMIN_PASSWORD
```

Nilai `CENTRIFUGO_HTTP_API_KEY` dan `CENTRIFUGO_CLIENT_TOKEN_HMAC_SECRET_KEY` harus sama dengan config Centrifugo.

## Jalankan Lokal

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
npm start
```

## Docker Compose / CasaOS

Gunakan:

```text
docker-compose.yml
```

Sebelum deploy, ganti semua placeholder:

```text
CASAOS_IP
YOUR_DOMAIN
CHANGE_ME_DB_PASSWORD
CHANGE_ME_LONG_RANDOM_SECRET
CHANGE_ME_CENTRIFUGO_API_KEY
CHANGE_ME_CENTRIFUGO_CLIENT_SECRET
CHANGE_ME_ADMIN_PASSWORD
```

Backend harus berada di network:

```text
game-network
```

agar bisa memanggil Centrifugo dengan hostname:

```text
http://centrifugo:9000/api
```

## Auth Dan Password

Password user disimpan di PostgreSQL sebagai hash bcrypt satu arah:

```text
users.password_hash
```

Backend memakai:

```text
bcrypt cost factor 12
```

Password asli tidak disimpan dan tidak bisa didekripsi dari database.

JWT login hanya menjadi bukti sesi. Backend tidak percaya role dari isi JWT; backend membaca role terbaru dari tabel `users` pada setiap request auth.

## Role

Role host yang tersedia:

```text
admin
instructor
```

`admin` dibuat dari bootstrap env. `instructor` dibuat dari Sign Up.

Saat ini admin bukan super-admin global. Quiz dan room tetap berbasis ownership:

```text
quizzes.created_by
rooms.host_id
```

## Endpoint Utama

```text
GET  /api/health
POST /api/auth/login
POST /api/auth/signup
GET  /api/auth/me
GET  /api/quizzes
POST /api/quizzes
PUT  /api/quizzes/:quizId
POST /api/rooms
POST /api/rooms/:roomId/join
GET  /api/rooms/:roomId/state
POST /api/rooms/:roomId/start
POST /api/rooms/:roomId/next
POST /api/rooms/:roomId/end
POST /api/rooms/:roomId/answers
POST /api/realtime/token
```
