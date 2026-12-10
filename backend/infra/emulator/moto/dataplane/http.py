"""The HTTP/1 exchange the data planes of the emulator share: request heads, bodies, responses and relays."""

import select
import socket
import ssl
import urllib.parse
from http import HTTPStatus


class HttpRequestHead:
    """The request line and headers of an HTTP/1 request, as a load balancer reads them."""

    LIMIT = 65536

    def __init__(self, method, target, version, headers):
        """Takes the request line and the headers, in order, as name and value pairs."""
        self.method = method
        self.target = target
        self.version = version
        self.headers = headers
        parsed = urllib.parse.urlsplit(target)
        self.path = parsed.path or "/"
        self.query = parsed.query
        self.endpoint = None

    @staticmethod
    def read(connection):
        """Reads a request head from a connection and returns it with the bytes that followed it, or None at EOF."""
        data = b""
        while b"\r\n\r\n" not in data:
            chunk = connection.recv(4096)
            if not chunk:
                return None, b""
            data += chunk
            if len(data) > HttpRequestHead.LIMIT:
                raise ValueError("request head too large")
        head, rest = data.split(b"\r\n\r\n", 1)
        lines = head.decode("latin-1").split("\r\n")
        method, target, version = lines[0].split(" ", 2)
        headers = []
        for line in lines[1:]:
            name, _, value = line.partition(":")
            headers.append((name.strip(), value.strip()))
        return HttpRequestHead(method, target, version, headers), rest

    def header(self, name):
        """Returns the first value of a header, by its name in any case, or None."""
        return next((value for key, value in self.headers if key.lower() == name.lower()), None)

    @property
    def host(self):
        """Returns the host the Host header names, without its port."""
        host = (self.header("host") or "").lower()
        if host.startswith("["):
            return host.split("]")[0] + "]"
        return host.split(":")[0]

    @property
    def served_host(self):
        """Returns the name of the endpoint the request reached: the one a DNS record of the host points at, or the host."""
        return self.endpoint or self.host

    @property
    def upgrade(self):
        """Tells whether the request asks to upgrade the connection, as a WebSocket handshake does."""
        return "upgrade" in (self.header("connection") or "").lower() and self.header("upgrade") is not None

    def query_pairs(self):
        """Returns the query string as decoded key and value pairs."""
        return urllib.parse.parse_qsl(self.query, keep_blank_values=True)

    def encode(self, extra):
        """Returns the head as bytes for a target, with forwarded headers and without keep-alive unless upgrading."""
        replaced = {name.lower() for name, _ in extra}
        if not self.upgrade:
            replaced.add("connection")
            extra = extra + [("Connection", "close")]
        lines = [f"{self.method} {self.target} {self.version}"]
        lines += [f"{name}: {value}" for name, value in self.headers if name.lower() not in replaced]
        lines += [f"{name}: {value}" for name, value in extra]
        return ("\r\n".join(lines) + "\r\n\r\n").encode("latin-1")


class HttpResponseHead:
    """The status line and headers of an HTTP/1 response, which an edge may change before the client gets them."""

    def __init__(self, version, status, reason, headers):
        """Takes the status line and the headers, in order, as name and value pairs."""
        self.version = version
        self.status = status
        self.reason = reason
        self.headers = headers

    @staticmethod
    def parse(data):
        """Parses the bytes of a response head, without its final blank line."""
        lines = data.decode("latin-1").split("\r\n")
        version, status, reason = (lines[0].split(" ", 2) + [""])[:3]
        headers = []
        for line in lines[1:]:
            name, _, value = line.partition(":")
            headers.append((name.strip(), value.strip()))
        return HttpResponseHead(version, int(status), reason, headers)

    def header(self, name):
        """Returns the first value of a header, by its name in any case, or None."""
        return next((value for key, value in self.headers if key.lower() == name.lower()), None)

    def set(self, name, value, override=True):
        """Sets a header, replacing the one the origin sent only when asked to."""
        if self.header(name) is not None:
            if not override:
                return
            self.remove(name)
        self.headers.append((name, value))

    def remove(self, name):
        """Removes every value of a header."""
        self.headers = [(key, value) for key, value in self.headers if key.lower() != name.lower()]

    def encode(self):
        """Returns the head as bytes, with its final blank line."""
        lines = [f"{self.version} {self.status} {self.reason}".rstrip()]
        lines += [f"{name}: {value}" for name, value in self.headers]
        return ("\r\n".join(lines) + "\r\n\r\n").encode("latin-1")


class HttpExchange:
    """Reads request bodies, answers responses and relays bytes between a client and an upstream."""

    CONNECT_SECONDS = 5
    IDLE_SECONDS = 60
    CHUNK = 65536

    @staticmethod
    def reason(status):
        """Returns the reason phrase of an HTTP status."""
        try:
            return HTTPStatus(status).phrase
        except ValueError:
            return "Status"

    @staticmethod
    def respond(connection, status, content_type, body, headers=(), server="awselb/2.0"):
        """Answers a request with a status, headers and a body, and closes the exchange."""
        payload = body if isinstance(body, bytes) else (body or "").encode("utf-8")
        lines = [f"HTTP/1.1 {status} {HttpExchange.reason(status)}", f"Server: {server}"]
        if content_type:
            lines.append(f"Content-Type: {content_type}")
        lines += [f"{name}: {value}" for name, value in headers]
        lines += [f"Content-Length: {len(payload)}", "Connection: close"]
        connection.sendall(("\r\n".join(lines) + "\r\n\r\n").encode("latin-1") + payload)

    @staticmethod
    def read_body(connection, request, rest):
        """Reads the whole body of a request, by its Content-Length or its chunks, after the bytes already read."""
        data = rest
        length = request.header("content-length")
        if length is not None:
            while len(data) < int(length):
                chunk = connection.recv(HttpExchange.CHUNK)
                if not chunk:
                    break
                data += chunk
            return data[: int(length)]
        if "chunked" not in (request.header("transfer-encoding") or "").lower():
            return b""
        body = b""
        while True:
            while b"\r\n" not in data:
                data += HttpExchange.receive(connection)
            size_line, data = data.split(b"\r\n", 1)
            size = int(size_line.split(b";")[0], 16)
            while len(data) < size + 2:
                data += HttpExchange.receive(connection)
            if size == 0:
                return body
            body += data[:size]
            data = data[size + 2 :]

    @staticmethod
    def receive(connection):
        """Receives more bytes from a connection, failing at EOF."""
        chunk = connection.recv(HttpExchange.CHUNK)
        if not chunk:
            raise ValueError("the client closed the request body")
        return chunk

    @staticmethod
    def connect(host, port, tls=False, server_name=None):
        """Opens a connection to an upstream, over TLS without verifying it when asked, as AWS reaches its targets."""
        upstream = socket.create_connection((host, int(port)), timeout=HttpExchange.CONNECT_SECONDS)
        if tls:
            context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
            context.check_hostname = False
            context.verify_mode = ssl.CERT_NONE
            upstream = context.wrap_socket(upstream, server_hostname=server_name)
        upstream.settimeout(HttpExchange.IDLE_SECONDS)
        return upstream

    @staticmethod
    def splice(first, second, idle=IDLE_SECONDS):
        """Copies bytes both ways between two connections until one closes or both stay idle."""
        sockets = [first, second]
        while True:
            ready = [item for item in sockets if isinstance(item, ssl.SSLSocket) and item.pending()]
            if not ready:
                ready, _, _ = select.select(sockets, [], [], idle)
                if not ready:
                    return
            for item in ready:
                data = item.recv(HttpExchange.CHUNK)
                if not data:
                    return
                (second if item is first else first).sendall(data)

    @staticmethod
    def relay(client, upstream, request, on_head, idle=IDLE_SECONDS):
        """Sends a request to an upstream and relays the exchange, letting `on_head` change the response head before
        the client gets it, or keep it from the client by returning None. Returns the response head, or None when the
        upstream closed before answering."""
        upstream.sendall(request)
        sockets = [client, upstream]
        buffer = b""
        while True:
            ready = [item for item in sockets if isinstance(item, ssl.SSLSocket) and item.pending()]
            if not ready:
                ready, _, _ = select.select(sockets, [], [], idle)
                if not ready:
                    return None
            for item in ready:
                data = item.recv(HttpExchange.CHUNK)
                if item is client:
                    if not data:
                        return None
                    upstream.sendall(data)
                    continue
                if not data:
                    return None
                buffer += data
                while b"\r\n\r\n" in buffer:
                    head_bytes, buffer = buffer.split(b"\r\n\r\n", 1)
                    head = HttpResponseHead.parse(head_bytes)
                    if head.status == 100:
                        client.sendall(head.encode())
                        continue
                    changed = on_head(head)
                    if changed is None:
                        return head
                    client.sendall(changed.encode() + buffer)
                    HttpExchange.splice(client, upstream, idle)
                    return head
