import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, 'dist');

const port = Number(process.env.PORT || 3011);
const apiTarget = new URL(process.env.PROXY_API_TARGET || 'http://127.0.0.1:3012');
const wsTarget = new URL(process.env.PROXY_WS_TARGET || 'http://127.0.0.1:8000');

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

function sendFile(response, filePath) {
  fs.readFile(filePath, (error, content) => {
    if (error) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }

    const ext = path.extname(filePath);
    response.writeHead(200, {
      'Content-Type': mimeTypes[ext] || 'application/octet-stream',
      'Cache-Control': filePath.endsWith('index.html') ? 'no-cache' : 'public, max-age=31536000, immutable'
    });
    response.end(content);
  });
}

function proxyHttp(request, response) {
  const targetPath = request.url || '/';
  const proxyRequest = http.request(
    {
      hostname: apiTarget.hostname,
      port: apiTarget.port || 80,
      path: targetPath,
      method: request.method,
      headers: {
        ...request.headers,
        host: apiTarget.host
      }
    },
    (proxyResponse) => {
      response.writeHead(proxyResponse.statusCode || 502, proxyResponse.headers);
      proxyResponse.pipe(response);
    }
  );

  proxyRequest.on('error', () => {
    response.writeHead(502, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ error: 'PROXY_ERROR', message: 'Backend tidak bisa dihubungi dari frontend proxy.' }));
  });

  request.pipe(proxyRequest);
}

function serveStatic(request, response) {
  const urlPath = decodeURIComponent((request.url || '/').split('?')[0]);
  const requestedPath = urlPath === '/' ? '/index.html' : urlPath;
  const filePath = path.normalize(path.join(distDir, requestedPath));

  if (!filePath.startsWith(distDir)) {
    response.writeHead(403);
    response.end('Forbidden');
    return;
  }

  fs.stat(filePath, (error, stat) => {
    if (!error && stat.isFile()) {
      sendFile(response, filePath);
      return;
    }

    sendFile(response, path.join(distDir, 'index.html'));
  });
}

const server = http.createServer((request, response) => {
  if ((request.url || '').startsWith('/api/')) {
    proxyHttp(request, response);
    return;
  }

  serveStatic(request, response);
});

server.on('upgrade', (request, socket, head) => {
  if (!(request.url || '').startsWith('/connection/websocket')) {
    socket.destroy();
    return;
  }

  const upstream = net.connect(Number(wsTarget.port || 80), wsTarget.hostname, () => {
    upstream.write(
      `${request.method} ${request.url} HTTP/${request.httpVersion}\r\n` +
        Object.entries({
          ...request.headers,
          host: wsTarget.host
        })
          .map(([key, value]) => `${key}: ${value}`)
          .join('\r\n') +
        '\r\n\r\n'
    );
    if (head.length) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
  });

  upstream.on('error', () => socket.destroy());
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Kuru Quiz frontend listening on ${port}`);
  console.log(`Proxy /api -> ${apiTarget.origin}`);
  console.log(`Proxy /connection/websocket -> ${wsTarget.origin}`);
});
