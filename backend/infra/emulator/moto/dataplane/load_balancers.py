"""Serves the application load balancers of the Moto server, the ELB data plane.

Moto 5.2 records load balancers, listeners, rules and target groups but serves no traffic. In the full profile the
Moto container is also the node of every application load balancer, as the ELB nodes are in AWS: the DNS of the
emulator resolves the DNS name of each load balancer to it, and it listens on the port of each listener. A request is
served as the load balancer would serve it:

- the load balancer is the one whose DNS name the Host header names, and the listener its listener on that port; a
  connection that starts a TLS handshake gets the certificate of its server name, issued by the CA of the emulator;
- the rules of the listener are evaluated by priority, the default rule last, with the conditions of ELB: host header,
  path pattern, HTTP header, request method, query string and source IP, with the wildcards `*` and `?`;
- a forward action sends the request, with the X-Forwarded headers, to a registered target of its target group, or of
  one of its weighted target groups, in turn, over TLS when the target group protocol is HTTPS; a WebSocket upgrade
  stays open in both directions; a redirect action answers its location and a fixed response its status and body.
"""

import fnmatch
import ipaddress
import itertools
import random
import select
import socket
import ssl
import threading
import time
import urllib.parse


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


class ListenerRules:
    """Chooses the actions of a request among the rules of a listener, as ELB evaluates them."""

    TERMINAL = ("forward", "redirect", "fixed-response")

    @staticmethod
    def ordered(listener):
        """Returns the rules of a Moto listener by priority, with the default rule last."""
        rules = list(listener.rules.values())
        others = sorted((rule for rule in rules if not rule.is_default), key=lambda rule: int(rule.priority))
        return others + [rule for rule in rules if rule.is_default]

    @staticmethod
    def wildcard(pattern, value, case_sensitive):
        """Tells whether a value matches an ELB pattern with `*` and `?`."""
        if not case_sensitive:
            pattern, value = pattern.lower(), value.lower()
        return fnmatch.fnmatchcase(value, pattern.replace("[", "[[]"))

    @staticmethod
    def values(condition, config, key="Values"):
        """Returns the values of a condition, from its configuration block or its Values."""
        return (condition.get(config) or {}).get(key) or condition.get("Values") or []

    def matches(self, condition, request, source):
        """Tells whether a request matches one condition of a rule."""
        field = condition.get("Field")
        if field == "host-header":
            return any(self.wildcard(item, request.host, False) for item in self.values(condition, "HostHeaderConfig"))
        if field == "path-pattern":
            return any(self.wildcard(item, request.path, True) for item in self.values(condition, "PathPatternConfig"))
        if field == "http-header":
            config = condition.get("HttpHeaderConfig") or {}
            name = config.get("HttpHeaderName", "")
            sent = [value for key, value in request.headers if key.lower() == name.lower()]
            return any(self.wildcard(item, value, False) for item in config.get("Values", []) for value in sent)
        if field == "http-request-method":
            return request.method in self.values(condition, "HttpRequestMethodConfig")
        if field == "query-string":
            pairs = request.query_pairs()
            return any(
                any(
                    (item.get("Key") is None or self.wildcard(item["Key"], key, False))
                    and self.wildcard(item.get("Value", ""), value, False)
                    for key, value in pairs
                )
                for item in self.values(condition, "QueryStringConfig")
            )
        if field == "source-ip":
            address = ipaddress.ip_address(source)
            return any(address in ipaddress.ip_network(item, strict=False) for item in self.values(condition, "SourceIpConfig"))
        return False

    def actions(self, listener, request, source):
        """Returns the actions of the first rule of a listener that a request matches."""
        for rule in self.ordered(listener):
            if all(self.matches(condition, request, source) for condition in rule.conditions or []):
                return sorted(rule.actions, key=lambda action: int(action.data.get("Order", 0) or 0))
        return []

    def terminal(self, listener, request, source):
        """Returns the action that answers a request: the first forward, redirect or fixed response of its rule."""
        return next((action for action in self.actions(listener, request, source) if action.type in self.TERMINAL), None)


class LoadBalancerDirectory:
    """Finds the application load balancers, listeners and target groups the Moto server holds."""

    def __init__(self, backends):
        """Takes the Moto ELBv2 backends, by account and region."""
        self.backends = backends

    def every_backend(self):
        """Yields each ELBv2 backend that exists."""
        for _, regions in list(self.backends.items()):
            for _, backend in list(regions.items()):
                yield backend

    def load_balancers(self):
        """Yields each application load balancer with its backend."""
        for backend in self.every_backend():
            for balancer in list(backend.load_balancers.values()):
                if getattr(balancer, "loadbalancer_type", "application") == "application":
                    yield backend, balancer

    def find(self, host):
        """Returns the backend and load balancer whose DNS name is a host name, or None."""
        host = (host or "").lower().rstrip(".")
        return next(
            ((backend, balancer) for backend, balancer in self.load_balancers() if balancer.dns_name.lower() == host),
            None,
        )

    def ports(self):
        """Returns every port a listener of an application load balancer listens on."""
        return {int(listener.port) for _, balancer in self.load_balancers() for listener in balancer.listeners.values()}

    @staticmethod
    def listener(balancer, port):
        """Returns the listener of a load balancer on a port, or None."""
        return next((item for item in balancer.listeners.values() if int(item.port) == int(port)), None)

    @staticmethod
    def target_group(backend, arn):
        """Returns a target group of a backend by its ARN, or None."""
        return backend.target_groups.get(arn)


class LoadBalancerGateway:
    """Listens on the port of each listener and serves each request as its load balancer would."""

    INTERVAL_SECONDS = 2
    CONNECT_SECONDS = 5
    IDLE_SECONDS = 60
    TLS_HANDSHAKE = 0x16

    def __init__(self, directory, certificates, address="0.0.0.0"):
        """Takes the directory of the load balancers, the issuer of TLS certificates and the address to listen on."""
        self.directory = directory
        self.certificates = certificates
        self.address = address
        self.rules = ListenerRules()
        self.listening = {}
        self.turns = {}
        self.tls = None

    def resolve(self, name):
        """Tells whether a host name is the DNS name of a load balancer."""
        return self.directory.find(name) is not None

    def reconcile(self):
        """Listens on each new port of a listener."""
        for port in sorted(self.directory.ports() - set(self.listening)):
            server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                server.bind((self.address, port))
            except OSError as error:
                print(f"load balancers: cannot listen on {port}: {error}", flush=True)
                server.close()
                self.listening[port] = None
                continue
            server.listen(128)
            self.listening[port] = server
            threading.Thread(target=self.accept, args=(server, port), name=f"alb-{port}", daemon=True).start()

    def loop(self):
        """Opens the ports of new listeners every few seconds, logging a failed round without stopping."""
        while True:
            try:
                self.reconcile()
            except Exception as error:
                print(f"load balancers: {error}", flush=True)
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
        """Returns the TLS context of the listeners, which presents the certificate of each server name."""
        if self.tls is None:
            context = self.certificates.issue("localhost")

            def by_name(tls, name, _):
                if name:
                    tls.context = self.certificates.context(name)

            context.sni_callback = by_name
            self.tls = context
        return self.tls

    def serve(self, connection, source, port):
        """Serves the requests of one connection."""
        try:
            connection.settimeout(self.IDLE_SECONDS)
            connection, secure = self.secure(connection)
            request, rest = HttpRequestHead.read(connection)
            if request is not None:
                self.answer(connection, request, rest, source, port, secure)
        except (OSError, ValueError, ssl.SSLError):
            pass
        finally:
            connection.close()

    def answer(self, connection, request, rest, source, port, secure):
        """Answers one request with the action of its rule."""
        found = self.directory.find(request.host)
        listener = self.directory.listener(found[1], port) if found else None
        if listener is None:
            return self.respond(connection, 404, "text/plain", "No load balancer listens on this name and port.\n")
        action = self.rules.terminal(listener, request, source)
        if action is None:
            return self.respond(connection, 503, "text/plain", "No rule of the listener answers the request.\n")
        if action.type == "fixed-response":
            config = action.data.get("FixedResponseConfig") or {}
            return self.respond(
                connection, int(config.get("StatusCode", 200)), config.get("ContentType", "text/plain"), config.get("MessageBody", "")
            )
        if action.type == "redirect":
            return self.redirect(connection, action.data.get("RedirectConfig") or {}, request, port, secure)
        backend = found[0]
        group = self.directory.target_group(backend, self.choose_group(action))
        target = self.next_target(group)
        if target is None:
            return self.respond(connection, 503, "text/plain", "The target group has no registered target.\n")
        self.forward(connection, request, rest, source, port, secure, group, target)

    @staticmethod
    def choose_group(action):
        """Returns the ARN of the target group a forward action sends a request to, by weight."""
        groups = (action.data.get("ForwardConfig") or {}).get("TargetGroups") or []
        weighted = [(item["TargetGroupArn"], int(item.get("Weight", 1) or 0)) for item in groups]
        if not weighted:
            return action.data.get("TargetGroupArn")
        total = sum(weight for _, weight in weighted)
        if total == 0:
            return weighted[0][0]
        pick = random.uniform(0, total)
        for arn, weight in weighted:
            pick -= weight
            if pick <= 0:
                return arn
        return weighted[-1][0]

    def next_target(self, group):
        """Returns the next registered target of a target group, in turn, or None."""
        if group is None or not group.targets:
            return None
        targets = sorted(group.targets.values(), key=lambda item: (item["Id"], int(item["Port"])))
        turn = self.turns.setdefault(group.arn, itertools.count())
        return targets[next(turn) % len(targets)]

    def forward(self, connection, request, rest, source, port, secure, group, target):
        """Sends a request to a target and relays the exchange until either side closes."""
        try:
            upstream = socket.create_connection((target["Id"], int(target["Port"])), timeout=self.CONNECT_SECONDS)
        except OSError:
            return self.respond(connection, 502, "text/plain", "The target did not accept the connection.\n")
        try:
            if (getattr(group, "protocol", "HTTP") or "HTTP").upper() == "HTTPS":
                insecure = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
                insecure.check_hostname = False
                insecure.verify_mode = ssl.CERT_NONE
                upstream = insecure.wrap_socket(upstream)
            forwarded = request.header("x-forwarded-for")
            upstream.sendall(
                request.encode(
                    [
                        ("X-Forwarded-For", f"{forwarded}, {source}" if forwarded else source),
                        ("X-Forwarded-Proto", "https" if secure else "http"),
                        ("X-Forwarded-Port", str(port)),
                    ]
                )
                + rest
            )
            upstream.settimeout(self.IDLE_SECONDS)
            self.splice(connection, upstream)
        finally:
            upstream.close()

    def splice(self, first, second):
        """Copies bytes both ways between two connections until one closes or both stay idle."""
        sockets = [first, second]
        while True:
            ready = [item for item in sockets if isinstance(item, ssl.SSLSocket) and item.pending()]
            if not ready:
                ready, _, _ = select.select(sockets, [], [], self.IDLE_SECONDS)
                if not ready:
                    return
            for item in ready:
                data = item.recv(65536)
                if not data:
                    return
                (second if item is first else first).sendall(data)

    @staticmethod
    def respond(connection, status, content_type, body):
        """Answers a request with a status and a body, and closes the exchange."""
        payload = (body or "").encode("utf-8")
        connection.sendall(
            (
                f"HTTP/1.1 {status} {LoadBalancerGateway.reason(status)}\r\nServer: awselb/2.0\r\n"
                f"Content-Type: {content_type}\r\nContent-Length: {len(payload)}\r\nConnection: close\r\n\r\n"
            ).encode("latin-1")
            + payload
        )

    @staticmethod
    def reason(status):
        """Returns the reason phrase of an HTTP status."""
        from http import HTTPStatus

        try:
            return HTTPStatus(status).phrase
        except ValueError:
            return "Status"

    def redirect(self, connection, config, request, port, secure):
        """Answers a redirect action with its location, keeping each part it leaves as #{part}."""
        parts = {
            "protocol": "https" if secure else "http",
            "host": request.host,
            "port": str(port),
            "path": request.path.lstrip("/"),
            "query": request.query,
        }

        def fill(template, part):
            value = template if template is not None else f"#{{{part}}}"
            for key, known in parts.items():
                value = value.replace(f"#{{{key}}}", known)
            return value

        protocol = fill(config.get("Protocol"), "protocol").lower()
        host = fill(config.get("Host"), "host")
        target_port = fill(config.get("Port"), "port")
        path = fill(config.get("Path"), "path")
        query = fill(config.get("Query"), "query")
        default = {"http": "80", "https": "443"}.get(protocol)
        authority = host if target_port == default else f"{host}:{target_port}"
        location = f"{protocol}://{authority}/{path.lstrip('/')}" + (f"?{query}" if query else "")
        status = 301 if config.get("StatusCode", "HTTP_301") == "HTTP_301" else 302
        payload = b""
        connection.sendall(
            (
                f"HTTP/1.1 {status} {self.reason(status)}\r\nServer: awselb/2.0\r\nLocation: {location}\r\n"
                f"Content-Length: {len(payload)}\r\nConnection: close\r\n\r\n"
            ).encode("latin-1")
        )
