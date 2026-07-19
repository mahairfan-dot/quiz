# Docker Compose Instructions for Codex Agents

Gunakan instruksi ini saat perlu membuat atau memperbaiki `docker-compose.yml` untuk project ini.

## Tujuan

Project ini adalah Vite + React static site. Untuk deployment CasaOS/container:

- Build app dengan `npm run build`.
- Serve hasil build dari folder `dist`.
- Jangan pakai `vite preview` untuk production/container.
- Jangan pakai Nginx.
- Gunakan package `serve` lewat `npm start`.

## Package Script yang Diharapkan

Pastikan `package.json` memiliki script berikut:

```json
{
  "scripts": {
    "build": "vite build",
    "start": "serve -s dist -l tcp://0.0.0.0:4173"
  }
}
```

Pastikan dependency berikut ada:

```json
{
  "dependencies": {
    "serve": "14.2.5"
  }
}
```

## Docker Compose yang Benar

Buat `docker-compose.yml` seperti ini:

```yaml
name: portfolio-homepage

services:
  portfolio-homepage:
    container_name: portfolio-homepage
    image: node:lts-bookworm
    working_dir: /app
    command:
      - sh
      - -c
      - npm install --include=dev && npm run build && npm start
    environment:
      - TZ=Asia/Jakarta
      - NPM_CONFIG_PRODUCTION=false
    hostname: portfolio-homepage
    labels:
      icon: https://icon.casaos.io/main/all/nodejs.png
    ports:
      - target: 4173
        published: "4173"
        protocol: tcp
    restart: unless-stopped
    volumes:
      - type: bind
        source: /DATA/AppData/portfolio-homepage
        target: /app
    network_mode: bridge
    privileged: false
    cap_add: []
    devices: []

x-casaos:
  author: self
  category: self
  hostname: ""
  icon: https://icon.casaos.io/main/all/nodejs.png
  index: /
  is_uncontrolled: false
  port_map: "4173"
  scheme: http
  store_app_id: portfolio-homepage
  title:
    custom: portfolio-homepage
    en_us: Portfolio Homepage
```

## Aturan Penting

- Gunakan `node:lts-bookworm`, bukan wajib Alpine.
- Jangan gunakan command `vite preview`.
- Jangan tambahkan `preview.allowedHosts` di `vite.config.ts` sebagai solusi utama.
- Jangan expose port selain `4173` kecuali user meminta.
- Jangan ubah ke Nginx kecuali user meminta secara eksplisit.
- Jangan hilangkan metadata `x-casaos` kalau targetnya CasaOS.
- `source` volume di CasaOS adalah `/DATA/AppData/portfolio-homepage`.
- `target` volume di container adalah `/app`.
- `working_dir` harus `/app`.

## Kenapa Tidak Pakai Vite Preview

`vite preview` dapat menolak domain/tunnel eksternal dengan error seperti:

```txt
Blocked request. This host is not allowed.
```

Karena itu production/container harus menjalankan:

```bash
npm run build && npm start
```

Dengan `npm start` yang memakai `serve`.

