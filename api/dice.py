from http.server import BaseHTTPRequestHandler
import json
import secrets


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        body = json.dumps({"value": secrets.randbelow(6) + 1}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)