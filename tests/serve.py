#!/usr/bin/env python3
"""Simple local dev server with proper MIME types for ES modules and PWA files.
Also supports POST /report and POST /screenshot for automated browser tests.
Usage: python tests/serve.py [port]  (default 8080)
"""
import base64
import http.server
import mimetypes
import os
import sys
import tempfile

mimetypes.add_type('text/javascript', '.js')
mimetypes.add_type('text/javascript', '.mjs')
mimetypes.add_type('application/manifest+json', '.webmanifest')
mimetypes.add_type('image/svg+xml', '.svg')
mimetypes.add_type('text/css', '.css')


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript',
        '.mjs': 'text/javascript',
        '.webmanifest': 'application/manifest+json',
        '.svg': 'image/svg+xml',
        '.json': 'application/json',
        '.css': 'text/css',
        '.html': 'text/html',
    }

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_POST(self):
        length = int(self.headers.get('Content-Length', '0'))
        body = self.rfile.read(length)
        tmp = os.path.join(tempfile.gettempdir(), 'opencode')
        os.makedirs(tmp, exist_ok=True)
        if self.path.startswith('/report'):
            with open(os.path.join(tmp, 'durak-smoke-report.txt'), 'wb') as f:
                f.write(body)
        elif self.path.startswith('/screenshot'):
            name = self.path.split('name=')[-1].split('&')[0] if 'name=' in self.path else 'screen'
            name = ''.join(ch for ch in name if ch.isalnum() or ch in ('-', '_'))
            data = body.decode('utf-8')
            if data.startswith('data:image/png;base64,'):
                data = data.split(',', 1)[1]
            with open(os.path.join(tmp, f'durak-{name}.png'), 'wb') as f:
                f.write(base64.b64decode(data))
        self.send_response(200)
        self.send_header('Content-Type', 'text/plain')
        self.end_headers()
        self.wfile.write(b'ok')

    def log_message(self, fmt, *args):
        # silence routine logs to stderr
        pass


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    os.chdir(root)
    with http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler) as httpd:
        print(f'Serving {root} at http://127.0.0.1:{port}/', flush=True)
        httpd.serve_forever()


if __name__ == '__main__':
    main()
