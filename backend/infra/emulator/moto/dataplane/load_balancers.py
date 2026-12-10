"""Serves the application load balancers of the Moto server, the ELB data plane.

Moto 5.2 records load balancers, listeners, rules and target groups but serves no traffic. In the full profile the
Moto container is also the node of every application load balancer, as the ELB nodes are in AWS: the DNS of the
emulator resolves the DNS name of each load balancer to it, and the frontend of the data planes listens on the port of
each listener. A request is served as the load balancer would serve it:

- the load balancer is the one whose DNS name the Host header names, and the listener its listener on that port;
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

from dataplane.http import HttpExchange
from dataplane.target_health import TargetHealth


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

    def listener_by_arn(self, arn):
        """Returns the backend, load balancer and listener of a listener ARN, or None."""
        for backend, balancer in self.load_balancers():
            listener = balancer.listeners.get(arn)
            if listener is not None:
                return backend, balancer, listener
        return None

    @staticmethod
    def target_group(backend, arn):
        """Returns a target group of a backend by its ARN, or None."""
        return backend.target_groups.get(arn)


class LoadBalancers:
    """The data plane of the application load balancers: serves each request as its load balancer would."""

    def __init__(self, directory):
        """Takes the directory of the load balancers."""
        self.directory = directory
        self.rules = ListenerRules()
        self.turns = {}

    def serves(self, host):
        """Tells whether a host name is the DNS name of a load balancer."""
        return self.directory.find(host) is not None

    def owns(self, host):
        """Tells whether a host name is a name AWS gives this data plane, which the DNS of the emulator answers."""
        return self.serves(host)

    def ports(self):
        """Returns every port a listener listens on."""
        return self.directory.ports()

    def answer(self, connection, request, rest, source, port, secure):
        """Answers one request to the DNS name of a load balancer with the action of its rule."""
        backend, balancer = self.directory.find(request.served_host)
        listener = self.directory.listener(balancer, port)
        if listener is None:
            return HttpExchange.respond(connection, 404, "text/plain", "No listener of the load balancer listens on this port.\n")
        self.answer_listener(connection, request, rest, source, port, secure, backend, listener)

    def answer_listener(self, connection, request, rest, source, port, secure, backend, listener):
        """Answers one request that reached a listener, by the action of its rule."""
        action = self.rules.terminal(listener, request, source)
        if action is None:
            return HttpExchange.respond(connection, 503, "text/plain", "No rule of the listener answers the request.\n")
        if action.type == "fixed-response":
            config = action.data.get("FixedResponseConfig") or {}
            return HttpExchange.respond(
                connection,
                int(config.get("StatusCode", 200)),
                config.get("ContentType", "text/plain"),
                config.get("MessageBody", ""),
            )
        if action.type == "redirect":
            return self.redirect(connection, action.data.get("RedirectConfig") or {}, request, port, secure)
        group = self.directory.target_group(backend, self.choose_group(action))
        target = self.next_target(group)
        if target is None:
            return HttpExchange.respond(connection, 503, "text/plain", "The target group has no registered target.\n")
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
        """Returns the next registered target of a target group, in turn, among the healthy ones while one is, as ELB
        routes, or None."""
        if group is None or not group.targets:
            return None
        targets = sorted(group.targets.values(), key=lambda item: (item["Id"], int(item["Port"])))
        checker = TargetHealth.shared
        if checker is not None and checker.checked(group):
            healthy = [item for item in targets if checker.healthy(group, item["Id"], item["Port"])]
            targets = healthy or targets
        turn = self.turns.setdefault(group.arn, itertools.count())
        return targets[next(turn) % len(targets)]

    def forward(self, connection, request, rest, source, port, secure, group, target):
        """Sends a request to a target and relays the exchange until either side closes."""
        https = (getattr(group, "protocol", "HTTP") or "HTTP").upper() == "HTTPS"
        try:
            upstream = HttpExchange.connect(target["Id"], target["Port"], tls=https)
        except OSError:
            return HttpExchange.respond(connection, 502, "text/plain", "The target did not accept the connection.\n")
        try:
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
            HttpExchange.splice(connection, upstream)
        finally:
            upstream.close()

    @staticmethod
    def redirect(connection, config, request, port, secure):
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
        HttpExchange.respond(connection, status, None, b"", [("Location", location)])
