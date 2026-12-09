"""Serves the VPC Lattice services of the Moto server, the VPC Lattice data plane.

Moto 5.2 records VPC Lattice service networks, services, listeners, rules, target groups and auth policies but serves
no request. In the full profile the DNS of the emulator resolves the DNS name of each service to the Moto container,
and the frontend hands this data plane each request to it, which serves it as VPC Lattice would:

- the listener is the one of the service on the port of the request, and its rules, by priority, choose the action
  by method, path (exact or prefix, with its case sensitivity) and headers; with none the default action applies;
- where the service or a service network it is associated with uses AWS_IAM, the request must carry a SigV4
  signature for `vpc-lattice-svcs`, checked with the secret of the STS session that signed it, and the auth policy of
  each of them must allow `vpc-lattice-svcs:Invoke` on the service path to the role of that session; otherwise 403;
- a forward action sends the request to a target of its target group: an IP target over its protocol and port, in
  turn, or a Lambda target invoked with the V2 event; the identity of the caller reaches the target in
  `x-amzn-lattice-identity` (or the event), and any such header the client sent is dropped first;
- a fixed response action answers its status.
"""

import base64
import datetime
import itertools
import json
import threading
import time
import urllib.error
import urllib.request

from dataplane.auth_policies import AuthPolicies
from dataplane.http import HttpExchange
from dataplane.sigv4 import SigV4Request, SigV4Verifier


class StsSessions:
    """Reads the STS session of an access key from LocalStack, which issued it, and keeps it."""

    PATH = "/_emulator/sts/sessions/"

    def __init__(self, endpoint, opener=urllib.request.urlopen):
        """Takes the URL of LocalStack and the function that opens a URL."""
        self.endpoint = endpoint.rstrip("/")
        self.opener = opener
        self.known = {}

    def session(self, access_key_id):
        """Returns the session of an access key id, or None when STS issued no such key."""
        if access_key_id in self.known:
            return self.known[access_key_id]
        try:
            with self.opener(f"{self.endpoint}{self.PATH}{access_key_id}", timeout=5) as answer:
                session = json.loads(answer.read())
        except urllib.error.HTTPError:
            return None
        self.known[access_key_id] = session
        return session


class LatticeRules:
    """Chooses the action of a request among the rules of a listener, as VPC Lattice matches them."""

    @staticmethod
    def path_matches(path_match, path):
        """Tells whether a path matches the exact or prefix path match of a rule."""
        match = path_match.get("match") or {}
        sensitive = path_match.get("caseSensitive", True)
        actual = path if sensitive else path.lower()
        if "exact" in match:
            expected = match["exact"] if sensitive else match["exact"].lower()
            return actual == expected
        if "prefix" in match:
            expected = match["prefix"] if sensitive else match["prefix"].lower()
            return actual.startswith(expected)
        return True

    @staticmethod
    def header_matches(header_match, request):
        """Tells whether a header of the request matches the exact, prefix or contains match of a rule."""
        value = request.header(header_match.get("name", ""))
        if value is None:
            return False
        match = header_match.get("match") or {}
        if not header_match.get("caseSensitive", False):
            value = value.lower()
            match = {key: item.lower() for key, item in match.items()}
        if "exact" in match:
            return value == match["exact"]
        if "prefix" in match:
            return value.startswith(match["prefix"])
        if "contains" in match:
            return match["contains"] in value
        return True

    def matches(self, rule, request):
        """Tells whether a rule matches the method, path and headers of a request."""
        http = (rule.match or {}).get("httpMatch") or {}
        if http.get("method") and http["method"].upper() != request.method.upper():
            return False
        if http.get("pathMatch") and not self.path_matches(http["pathMatch"], request.path):
            return False
        return all(self.header_matches(item, request) for item in http.get("headerMatches") or [])

    def action(self, rules, listener, request):
        """Returns the action of the first rule that matches, by priority, or the default action of the listener."""
        for rule in sorted(rules, key=lambda item: int(item.priority)):
            if self.matches(rule, request):
                return rule.action
        return listener.default_action


class LatticeServices:
    """The data plane of VPC Lattice: serves each request to the DNS name of a service as VPC Lattice would."""

    ACTION = "vpc-lattice-svcs:Invoke"
    SIGNING_SERVICE = "vpc-lattice-svcs"
    IAM = "AWS_IAM"
    IDENTITY = "x-amzn-lattice-identity"
    DROPPED = ("x-amzn-lattice-", "x-amzn-source-vpc")

    def __init__(self, backends, sessions, invoker, clock=time.time):
        """Takes the Moto VPC Lattice backends, the STS sessions, the Lambda invoker and the clock."""
        self.backends = backends
        self.sessions = sessions
        self.invoker = invoker
        self.clock = clock
        self.rules = LatticeRules()
        self.verifier = SigV4Verifier()
        self.turns = {}
        self.lock = threading.Lock()

    def every_service(self):
        """Yields each service with its backend."""
        for _, regions in list(self.backends.items()):
            for _, backend in list(regions.items()):
                for service in list(backend.services.values()):
                    yield backend, service

    def find(self, host):
        """Returns the backend and service whose DNS name or custom domain name is a host name, or None."""
        name = (host or "").lower().rstrip(".")
        return next(
            (
                (backend, service)
                for backend, service in self.every_service()
                if name and name in (service.dns_entry.domain_name.lower(), (service.custom_domain_name or "").lower())
            ),
            None,
        )

    def serves(self, host):
        """Tells whether a host name is the name of a VPC Lattice service."""
        return self.find(host) is not None

    def owns(self, host):
        """Tells whether a host name is a name the DNS of the emulator answers for this data plane."""
        return self.serves(host)

    def ports(self):
        """Returns the port of each listener of a service."""
        return {
            int(listener.port)
            for _, regions in list(self.backends.items())
            for _, backend in list(regions.items())
            for listener in list(backend.listeners.values())
        }

    @staticmethod
    def same(resource, identifier):
        """Tells whether an identifier, an id or an ARN, names a resource."""
        return identifier in (resource.id, resource.arn) or (identifier or "").endswith("/" + resource.id)

    def networks(self, backend, service):
        """Returns the service networks a service is associated with."""
        associated = [
            association.service_network_id
            for association in list(backend.service_network_service_associations.values())
            if association.service_id in (service.id, service.arn)
        ]
        return [
            network
            for network in list(backend.service_networks.values())
            if any(self.same(network, identifier) for identifier in associated)
        ]

    def listener(self, backend, service, port):
        """Returns the listener of a service on a port, or None."""
        return next(
            (
                listener
                for listener in list(backend.listeners.values())
                if self.same(service, listener.service_identifier) and int(listener.port) == int(port)
            ),
            None,
        )

    @staticmethod
    def message(connection, status, text):
        """Answers an error of VPC Lattice."""
        HttpExchange.respond(connection, status, "text/plain", text, server="")

    def caller(self, request, body):
        """Returns the identity of the signer of a request and its condition keys, or the reason it has none."""
        signature = SigV4Request.parse(request.header("authorization"))
        if signature is None:
            return "the request is not signed"
        if signature.service != self.SIGNING_SERVICE:
            return f"the request is signed for {signature.service}, not {self.SIGNING_SERVICE}"
        session = self.sessions.session(signature.access_key_id)
        if session is None:
            return "the access key is not one STS issued"
        if request.header("x-amz-security-token") != session["sessionToken"]:
            return "the security token does not belong to the access key"
        now = datetime.datetime.fromtimestamp(self.clock(), datetime.timezone.utc)
        problem = self.verifier.problem(request, body, signature, session["secretAccessKey"], now)
        if problem is not None:
            return problem
        return {
            "principal": session["arn"],
            "sessionName": session["sessionName"],
            "aws:PrincipalArn": session["roleArn"],
            "aws:PrincipalAccount": session["accountId"],
            "aws:PrincipalType": "AssumedRole",
        }

    def authorize(self, backend, service, networks, request, body, port):
        """Returns the identity of the caller when every AWS_IAM policy on its way allows the request, its absence
        when none applies, or the reason VPC Lattice refuses it."""
        guarded = [item for item in [*networks, service] if item.auth_type == self.IAM]
        if not guarded:
            return None
        caller = self.caller(request, body)
        if isinstance(caller, str):
            return ("refused", caller)
        keys = {
            **caller,
            "vpc-lattice-svcs:RequestMethod": request.method.upper(),
            "vpc-lattice-svcs:ServiceArn": service.arn,
            "vpc-lattice-svcs:Port": str(port),
        }
        if networks:
            keys["vpc-lattice-svcs:ServiceNetworkArn"] = networks[0].arn
        resource = service.arn + request.path
        for item in guarded:
            policy = backend.auth_policies.get(item.id)
            if policy is None or not AuthPolicies.allows(policy.policy, keys, self.ACTION, resource):
                return ("refused", f"no auth policy of {item.arn} allows {caller['principal']}")
        return caller

    def answer(self, connection, request, rest, source, port, secure):
        """Answers one request to the DNS name of a VPC Lattice service."""
        backend, service = self.find(request.served_host)
        listener = self.listener(backend, service, port)
        if listener is None:
            return self.message(connection, 404, "No listener of the service is on this port.\n")
        body = HttpExchange.read_body(connection, request, rest)
        networks = self.networks(backend, service)
        caller = self.authorize(backend, service, networks, request, body, port)
        if isinstance(caller, tuple):
            return self.message(connection, 403, f"AccessDeniedException: {caller[1]}\n")
        rules = [rule for rule in list(backend.rules.values()) if self.same(listener, rule.listener_identifier)]
        action = self.rules.action(rules, listener, request)
        if "fixedResponse" in action:
            return HttpExchange.respond(connection, int(action["fixedResponse"]["statusCode"]), None, b"", server="")
        groups = [item for item in (action.get("forward") or {}).get("targetGroups") or [] if item.get("weight", 1)]
        group = next(
            (
                found
                for item in groups
                for found in list(backend.target_groups.values())
                if self.same(found, item["targetGroupIdentifier"])
            ),
            None,
        )
        if group is None:
            return self.message(connection, 500, "The action forwards to no target group.\n")
        context = {
            "serviceArn": service.arn,
            "serviceNetworkArn": networks[0].arn if networks else None,
            "targetGroupArn": group.arn,
        }
        if group.type == "LAMBDA":
            return self.invoke(connection, group, request, body, caller, context, backend.region_name)
        return self.forward(connection, group, request, body, caller, context)

    def next_target(self, group):
        """Returns the next registered target of a target group, in turn, or None."""
        targets = list(getattr(group, "_targets", {}).values())
        if not targets:
            return None
        with self.lock:
            turn = self.turns.setdefault(group.arn, itertools.count())
            return targets[next(turn) % len(targets)]

    @staticmethod
    def identity_header(caller):
        """Returns the value of x-amzn-lattice-identity for a caller."""
        return f"Principal={caller['principal']}; SessionName={caller['sessionName']}; Type=AWSIAM"

    def forward(self, connection, group, request, body, caller, context):
        """Sends a request to an IP target of a target group and relays its answer."""
        target = self.next_target(group)
        if target is None:
            return self.message(connection, 503, "The target group has no target.\n")
        config = group.config or {}
        port = target.get("port") or config.get("port")
        try:
            upstream = HttpExchange.connect(target["id"], port, tls=(config.get("protocol") or "HTTP").upper() == "HTTPS")
        except OSError:
            return self.message(connection, 502, "The target did not accept the connection.\n")
        kept = [(name, value) for name, value in request.headers if not name.lower().startswith(self.DROPPED)]
        added = [
            ("x-amzn-lattice-target", "; ".join(f"{key}={value}" for key, value in context.items() if value)),
        ]
        if caller is not None:
            added.append((self.IDENTITY, self.identity_header(caller)))
        if request.header("content-length") is None and body:
            kept = [(name, value) for name, value in kept if name.lower() != "transfer-encoding"]
            added.append(("Content-Length", str(len(body))))
        request.headers = kept
        try:
            upstream.sendall(request.encode(added) + body)
            HttpExchange.splice(connection, upstream)
        finally:
            upstream.close()

    def event(self, request, body, caller, context, region):
        """Returns the V2 event VPC Lattice invokes a Lambda target with."""
        headers = {}
        for name, value in request.headers:
            if not name.lower().startswith(self.DROPPED):
                headers.setdefault(name.lower(), []).append(value)
        query = {}
        for key, value in request.query_pairs():
            query.setdefault(key, []).append(value)
        try:
            text, encoded = body.decode("utf-8"), False
        except UnicodeDecodeError:
            text, encoded = base64.b64encode(body).decode("ascii"), True
        identity = {"type": "AWS_IAM", "principal": caller["principal"], "sessionName": caller["sessionName"]} if caller else {}
        return {
            "version": "2.0",
            "path": request.target,
            "method": request.method.upper(),
            "headers": headers,
            "queryStringParameters": query,
            "body": text,
            "isBase64Encoded": encoded,
            "requestContext": {
                **{key: value for key, value in context.items() if value},
                "identity": identity,
                "region": region,
                "timeEpoch": str(int(self.clock() * 1_000_000)),
            },
        }

    def invoke(self, connection, group, request, body, caller, context, region):
        """Invokes the Lambda target of a target group with the V2 event and answers what it returns."""
        target = self.next_target(group)
        if target is None:
            return self.message(connection, 503, "The target group has no target.\n")
        try:
            result = self.invoker.invoke(target["id"], self.event(request, body, caller, context, region))
        except Exception as error:
            print(f"lattice: target {target['id']}: {error}", flush=True)
            return self.message(connection, 502, "The Lambda target failed.\n")
        result = result if isinstance(result, dict) else {}
        payload = result.get("body") or ""
        payload = base64.b64decode(payload) if result.get("isBase64Encoded") else payload.encode("utf-8")
        headers = [(name, str(value)) for name, value in (result.get("headers") or {}).items()]
        content_type = next((value for name, value in headers if name.lower() == "content-type"), None)
        headers = [(name, value) for name, value in headers if name.lower() not in ("content-type", "content-length")]
        HttpExchange.respond(connection, int(result.get("statusCode", 200)), content_type, payload, headers, server="")
