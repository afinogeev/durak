#!/usr/bin/env python3
"""Static server for production dist-web/ bundle (no directory listing, clean MIME).

Usage: python scripts/serve-web.py [port] [bind_host]
Default: port 8085, bind 127.0.0.1 (safe to expose via localhost tunnel).
"""
import http.server
import os
import sys

MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2',
}


class Handler(http.server.SimpleHTTPRequestHandler):
    def guess_type(self, path):
        ext = os.path.splitext(path)[1].lower()
        return MIME.get(ext, 'application/octet-stream')

    def end_headers(self):
        # Avoid stale HTML/JS after redeploys; SW handles offline caching on-device.
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def list_directory(self, path):
        # No directory listings in production serving; send index.html only at root
        self.send_error(404, 'Not Found')
        return None

    def do_POST(self):
        self.send_error(405, 'Method Not Allowed')

    def log_message(self, fmt, *args):
        sys.stdout.write(f'{self.address_string()} - {fmt % args}\n')
        sys.stdout.flush()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8085
    host = sys.argv[2] if len(sys.argv) > 2 else '127.0.0.1'
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'dist-web'))
    if not os.path.isdir(root):
        raise SystemExit(f'dist-web not found at {root}. Run python scripts/build-web.py first.')
    os.chdir(root)
    with http.server.ThreadingHTTPServer((host, port), Handler) as httpd:
        print(f'Serving {root} at http://{host}:{port}/', flush=True)
        httpd.serve_forever()


if __name__ == '__main__':
    main()
