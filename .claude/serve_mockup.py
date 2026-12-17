# Server mockup di 127.0.0.1:8790 tanpa cache, supaya perubahan file langsung terlihat.
import http.server, functools
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
http.server.ThreadingHTTPServer(('127.0.0.1', 8790), functools.partial(H, directory='mockup')).serve_forever()
