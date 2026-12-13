"""A small local web server for the diorama engine (0.27).

Serves the folder this file sits in (one level up) at http://localhost:PORT/ on this computer only, and always
sends JavaScript and JSON with the right type. On some Windows computers Python reads a wrong type for .js from
the registry, and the browser then refuses to run the engine's modules.

    python tools/serve.py 8765

Stop it with Ctrl+C, or by closing its window.
"""
import functools
import http.server
import os
import sys

TYPES = {
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.json': 'application/json',
    '.css': 'text/css',
    '.html': 'text/html',
    '.svg': 'image/svg+xml',
    '.wasm': 'application/wasm',
}


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}

    def end_headers(self):
        # Always the newest files, so a change shows on the next reload
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    handler = functools.partial(Handler, directory=root)
    with http.server.ThreadingHTTPServer(('127.0.0.1', port), handler) as server:
        print(f'Diorama engine: http://localhost:{port}/   (Ctrl+C to stop)', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
