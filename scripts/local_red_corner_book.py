"""Serve only the standalone book for the native red-corner launcher."""

from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import copyfileobj
from threading import Thread
import webbrowser


@contextmanager
def local_book():
    book = Path(__file__).resolve().parent.parent / 'CARAPACE.html'
    if not book.is_file():
        raise RuntimeError('Cannot find CARAPACE.html next to the launcher.')

    class BookRequest(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path not in ('/', '/?camera=red-corners'):
                self.send_error(404)
                return
            with book.open('rb') as source:
                self.send_response(200)
                self.send_header('Content-Type', 'text/html; charset=utf-8')
                self.send_header('Content-Length', str(book.stat().st_size))
                self.end_headers()
                try:
                    copyfileobj(source, self.wfile)
                except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                    pass

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(('127.0.0.1', 0), BookRequest) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        url = f'http://127.0.0.1:{server.server_port}/?camera=red-corners'

        def open_book():
            print(f'Open the book at {url}', flush=True)
            Thread(target=webbrowser.open, args=(url,), daemon=True).start()

        try:
            yield open_book
        finally:
            server.shutdown()
            thread.join()
