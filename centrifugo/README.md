# Kuru Quiz Centrifugo

Centrifugo dipakai sebagai realtime server untuk update room quiz, peserta join, game start, pindah soal, dan jumlah jawaban masuk.

## File

```text
docker-compose.yml
```

`docker-compose.yml` adalah file standar untuk deploy Centrifugo di CasaOS atau Docker Compose.

## Port

```text
8000 -> client websocket
9100 -> admin/internal HTTP port 9000
```

Frontend akan memakai websocket lewat proxy:

```text
/connection/websocket -> http://CASAOS_IP:8000/connection/websocket
```

Backend akan publish event lewat Docker network:

```text
http://centrifugo:9000/api
```

## Network

Container memakai external network:

```text
game-network
```

Buat network ini sebelum deploy jika belum ada:

```bash
docker network create game-network
```

Backend `kuru-quiz-backend` juga harus masuk network yang sama agar hostname `centrifugo` bisa dipakai.

## Secret Yang Harus Diisi

Ganti placeholder berikut sebelum deploy:

```env
CENTRIFUGO_ADMIN_PASSWORD=CHANGE_ME_CENTRIFUGO_ADMIN_PASSWORD
CENTRIFUGO_ADMIN_SECRET=CHANGE_ME_CENTRIFUGO_ADMIN_SECRET
CENTRIFUGO_HTTP_API_KEY=CHANGE_ME_CENTRIFUGO_API_KEY
CENTRIFUGO_CLIENT_TOKEN_HMAC_SECRET_KEY=CHANGE_ME_CENTRIFUGO_CLIENT_SECRET
CENTRIFUGO_CLIENT_ALLOWED_ORIGINS=http://CASAOS_IP:3011,https://YOUR_DOMAIN
```

Nilai ini harus sama dengan backend:

```env
CENTRIFUGO_HTTP_API_KEY
CENTRIFUGO_CLIENT_TOKEN_HMAC_SECRET_KEY
```

## Urutan Deploy

1. Buat network `game-network`.
2. Deploy Centrifugo dari `docker-compose.yml`.
3. Deploy backend `kuru-quiz-backend`.
4. Deploy frontend `kuru-quiz`.

## Cek Service

Admin/internal HTTP:

```text
http://CASAOS_IP:9100
```

Websocket client:

```text
ws://CASAOS_IP:8000/connection/websocket
```

Catatan: URL `ws://...` tidak bisa dites dengan membuka langsung di address bar browser seperti halaman web biasa. Uji realtime lewat aplikasi Kuru Quiz.
