"""Servidor local opcional para probar también rutas de proyecto de GitHub Pages."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        prefix = '/noir-reservas'
        if path == prefix or path.startswith(prefix + '/'):
            path = path[len(prefix):] or '/'
        return super().translate_path(path)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=5500)
    args = parser.parse_args()
    public = Path(__file__).resolve().parents[1] / 'public'
    server = ThreadingHTTPServer(('127.0.0.1', args.port), partial(Handler, directory=str(public)))
    print(f'Noir: http://127.0.0.1:{args.port} y /noir-reservas/', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
