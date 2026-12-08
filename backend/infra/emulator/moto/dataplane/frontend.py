"""Listens for the data planes the Moto container serves and hands each request to the one that serves its host.

Every endpoint a data plane of the emulator serves, the DNS name of a load balancer or of an HTTP API, resolves to
the Moto container, so they share its ports as the endpoints of AWS share port 443. The frontend listens on each port
a data plane asks for, completes the TLS handshake of a connection that starts one with the certificate of its server
name, reads the request head and hands the request to the first data plane that serves the host its Host header
names.
"""

import socket
import ssl
import threading
import time

from dataplane.http import HttpExchange, HttpRequestHead


class Frontend:
    """The listening ports, TLS and dispatch by host of the data planes of the emulator."""

    INTERVAL_SECONDS = 2
    TLS_HANDSHAKE = 0x16

    def __init__(self, planes, certificates, address="0.0.0.0"):
        """Takes the data planes, the issuer of TLS certificates and the address to listen on."""
        self.planes = planes
        self.certificates = certificates
        self.address = address
        self.listening = {}
        self.tls = None

    def plane(self, host):
        """Returns the data plane that serves a host name, or None."""
        return next((plane for plane in self.planes if plane.serves(host)), None)

    def resolve(self, name):
        """Tells whether a data plane serves a host name."""
        return self.plane((name or "").lower().rstrip(".")) is not None

    def ports(self):
        """Returns every port a data plane listens on."""
        return set().union(*(plane.ports() for plane in self.planes))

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
        """Serves the request of one connection with the data plane of its host."""
        try:
            connection.settimeout(HttpExchange.IDLE_SECONDS)
            connection, secure = self.secure(connection)
            request, rest = HttpRequestHead.read(connection)
            if request is None:
                return
            plane = self.plane(request.host)
            if plane is None:
                HttpExchange.respond(connection, 404, "text/plain", "Nothing in the emulator serves this host.\n")
                return
            plane.answer(connection, request, rest, source, port, secure)
        except (OSError, ValueError, ssl.SSLError):
            pass
        finally:
            connection.close()
