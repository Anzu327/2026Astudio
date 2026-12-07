"""Open the CARAPACE production build on a local browser."""

import argparse
import hashlib
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
from threading import Thread
from urllib.request import urlopen
import webbrowser


HOST, PORT = '127.0.0.1', 43983
URL = f'http://{HOST}:{PORT}/'
STATUS_PATH = '/__carapace_launcher'


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure'):
            try:
                stream.reconfigure(encoding='utf-8', errors='replace')
            except (OSError, ValueError):
                pass
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--no-browser', action='store_true')
    args = parser.parse_args()
    root = Path(__file__).resolve().parent.parent
    client = root / 'dist' / 'client'
    if not (client / 'index.html').is_file():
        parser.exit(1, 'Cannot find dist/client/index.html. Copy the complete dist/client folder next to the launcher.\n')
    identifier = hashlib.sha256(str(root).encode('utf-8')).hexdigest().encode('ascii')

    class FullEditionRequest(SimpleHTTPRequestHandler):
        extensions_map = {
            **SimpleHTTPRequestHandler.extensions_map,
            '.css': 'text/css; charset=utf-8',
            '.js': 'application/javascript; charset=utf-8',
            '.mjs': 'application/javascript; charset=utf-8',
            '.svg': 'image/svg+xml',
            '.ttf': 'font/ttf',
            '.wasm': 'application/wasm',
            '.webp': 'image/webp',
            '.woff2': 'font/woff2',
        }

        def do_GET(self):
            if self.path != STATUS_PATH:
                super().do_GET()
                return
            self.send_response(200)
            self.send_header('Content-Type', 'text/plain')
            self.send_header('Content-Length', str(len(identifier)))
            self.end_headers()
            self.wfile.write(identifier)

        def log_message(self, *args):
            pass

    request = partial(FullEditionRequest, directory=str(client))
    try:
        server = ThreadingHTTPServer((HOST, PORT), request)
    except OSError as error:
        try:
            with urlopen(URL.rstrip('/') + STATUS_PATH, timeout=1) as response:
                running = response.read(len(identifier) + 1) == identifier
        except OSError:
            running = False
        if not running:
            parser.exit(1, f'Cannot start the local server on port {PORT}: {error}\n')
        if not args.no_browser:
            webbrowser.open(URL)
        return

    with server:
        print(f'CARAPACE Full Edition: {URL}', flush=True)
        print('Keep this window open while reading. Press Ctrl+C to stop.', flush=True)
        if not args.no_browser:
            Thread(target=webbrowser.open, args=(URL,), daemon=True).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
