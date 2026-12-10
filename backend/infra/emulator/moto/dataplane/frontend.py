"""Listens for the data planes the Moto container serves and hands each request to the one that serves its host.

Every endpoint a data plane of the emulator serves, the DNS name of a load balancer, of an HTTP API or of a CloudFront
distribution, resolves to the Moto container, so they share its ports as the endpoints of AWS share port 443. The
frontend listens on each port a data plane asks for, completes the TLS handshake of a connection that starts one with
the certificate of its server name, reads the request head and hands the request to the first data plane that serves
the host its Host header names.

The host of the emulator cannot use its DNS, so the frontend is also an HTTP proxy on the proxy port, which
`emulator:env` names in HTTPS_PROXY: a CONNECT to a name the DNS of the emulator answers with the address of the Moto
container is served as a connection to that port, and any other is tunneled to the host it names, as a resolver that
knows the emulator would send it there.
"""

import socket
import ssl
import threading
import time

from dataplane.http import HttpExchange, HttpRequestHead


class Frontend:
    """The listening ports, TLS, dispatch by host and host proxy of the data planes of the emulator."""

    INTERVAL_SECONDS = 2
    TLS_HANDSHAKE = 0x16

    def __init__(self, planes, certificates, address="0.0.0.0", proxy_port=None):
        """Takes the data planes, the issuer of TLS certificates, the address to listen on and the proxy port."""
        self.planes = planes
        self.certificates = certificates
        self.address = address
        self.proxy_port = proxy_port
        self.listening = {}
        self.tls = None
        self.names = lambda name: None
        self.aliases = lambda name: None
        self.own_address = None

    def plane(self, host):
        """Returns the data plane that serves a host name, or None."""
        return next((plane for plane in self.planes if plane.serves(host)), None)

    def resolve(self, name):
        """Tells whether a name is one AWS gives a data plane, which the DNS of the emulator answers with Moto."""
        name = (name or "").lower().rstrip(".")
        return any(plane.owns(name) for plane in self.planes)

    def emulated(self, name):
        """Tells whether the DNS of the emulator resolves a name to the Moto container."""
        return self.resolve(name) or (self.own_address is not None and self.names(name) == self.own_address)

    def ports(self):
        """Returns every port a data plane listens on, and the proxy port."""
        ports = set().union(*(plane.ports() for plane in self.planes))
        return ports | ({self.proxy_port} if self.proxy_port else set())

    def reconcile(self):
        """Listens on each new port of a data plane."""
        for port in sorted(self.ports() - set(self.listening)):
            server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                server.bind((self.address, port))
            except OSError as error:
                print(f"data planes: cannot listen on {port}: {error}", flush=True)
                server.close()
                self.listening[port] = None
                continue
            server.listen(128)
            self.listening[port] = server
            threading.Thread(target=self.accept, args=(server, port), name=f"frontend-{port}", daemon=True).start()

    def loop(self):
        """Opens the ports of the data planes every few seconds, logging a failed round without stopping."""
        while True:
            try:
                self.reconcile()
            except Exception as error:
                print(f"data planes: {error}", flush=True)
            time.sleep(self.INTERVAL_SECONDS)

    def accept(self, server, port):
        """Accepts the connections of one port, each in its own thread."""
        while True:
            connection, client = server.accept()
            threading.Thread(target=self.serve, args=(connection, client[0], port), daemon=True).start()

    def secure(self, connection):
        """Completes the TLS handshake of a connection that starts one, with the certificate of its server name."""
        first = connection.recv(1, socket.MSG_PEEK)
        if not first or first[0] != self.TLS_HANDSHAKE:
            return connection, False
        return self.server_context().wrap_socket(connection, server_side=True), True

    def server_context(self):
        """Returns the TLS context of the frontend, which presents the certificate of each server name."""
        if self.tls is None:
            context = self.certificates.issue("localhost")

            def by_name(tls, name, _):
                if name:
                    tls.context = self.certificates.context(name)

            context.sni_callback = by_name
            self.tls = context
        return self.tls

    def serve(self, connection, source, port):
        """Serves one connection: a request to a data plane, or a proxy request on the proxy port."""
        try:
            connection.settimeout(HttpExchange.IDLE_SECONDS)
            if port == self.proxy_port:
                return self.proxy(connection, source)
            connection, secure = self.secure(connection)
            self.dispatch(connection, source, port, secure)
        except (OSError, ValueError, ssl.SSLError):
            pass
        finally:
            connection.close()

    def dispatch(self, connection, source, port, secure):
        """Reads the request head of a connection and hands the request to the data plane of its host."""
        request, rest = HttpRequestHead.read(connection)
        if request is None:
            return
        self.hand(connection, request, rest, source, port, secure)

    def hand(self, connection, request, rest, source, port, secure):
        """Hands a request to the data plane of its host, or of the endpoint a Route 53 record of its host points at, as
        the DNS sent the client there, or answers 404."""
        plane = self.plane(request.host)
        if plane is None:
            endpoint = self.aliases(request.host)
            plane = self.plane(endpoint) if endpoint else None
            request.endpoint = endpoint if plane else None
        if plane is None:
            HttpExchange.respond(connection, 404, "text/plain", "Nothing in the emulator serves this host.\n")
            return
        plane.answer(connection, request, rest, source, port, secure)

    def open(self, host, port, tls):
        """Opens a connection to a host as an origin: through the frontend itself for a name the emulator serves,
        over TLS when asked, or to the host it names."""
        if not self.emulated(host):
            return HttpExchange.connect(host, port, tls=tls, server_name=host)
        outer, inner = socket.socketpair()

        def serve_inner():
            try:
                inner.settimeout(HttpExchange.IDLE_SECONDS)
                self.dispatch(inner, self.own_address or "127.0.0.1", int(port), tls)
            except (OSError, ValueError, ssl.SSLError):
                pass
            finally:
                inner.close()

        threading.Thread(target=serve_inner, daemon=True).start()
        outer.settimeout(HttpExchange.IDLE_SECONDS)
        return outer

    def proxy(self, connection, source):
        """Serves a request to the HTTP proxy of the host: a CONNECT tunnel or a request in absolute form."""
        request, rest = HttpRequestHead.read(connection)
        if request is None:
            return
        if request.method == "CONNECT":
            host, _, port = request.target.rpartition(":")
            host = host.strip("[]").lower()
            if self.emulated(host):
                connection.sendall(b"HTTP/1.1 200 Connection Established\r\n\r\n")
                connection, secure = self.secure(connection)
                return self.dispatch(connection, source, int(port), secure)
            try:
                upstream = HttpExchange.connect(host, int(port))
            except OSError:
                return HttpExchange.respond(connection, 502, "text/plain", f"Cannot reach {host}:{port}.\n")
            try:
                connection.sendall(b"HTTP/1.1 200 Connection Established\r\n\r\n")
                if rest:
                    upstream.sendall(rest)
                HttpExchange.splice(connection, upstream)
            finally:
                upstream.close()
            return
        if not request.target.startswith("http://"):
            return HttpExchange.respond(connection, 400, "text/plain", "The proxy takes CONNECT or http:// URLs.\n")
        authority, _, path = request.target[len("http://") :].partition("/")
        host, _, port = authority.partition(":")
        local = HttpRequestHead(request.method, "/" + path, request.version, request.headers)
        if self.emulated(host.lower()):
            return self.hand(connection, local, rest, source, int(port or 80), False)
        try:
            upstream = HttpExchange.connect(host, int(port or 80))
        except OSError:
            return HttpExchange.respond(connection, 502, "text/plain", f"Cannot reach {host}.\n")
        try:
            upstream.sendall(local.encode([]) + rest)
            HttpExchange.splice(connection, upstream)
        finally:
            upstream.close()
