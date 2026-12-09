"""Serves the public endpoints of the AWS APIs, `<service>.<region>.amazonaws.com`, with the AWS router of the emulator.

A program that names an AWS endpoint instead of reading AWS_ENDPOINT_URL, as OpenObserve names the endpoint of S3,
reaches the emulator as it reaches AWS: the DNS of the emulator answers every `amazonaws.com` name that no other data
plane serves with the Moto container, the frontend completes TLS with a certificate of the emulator CA for that name,
and this plane relays the request to the AWS router. A virtual-hosted S3 request, `<bucket>.s3.<region>.amazonaws.com`,
is relayed in path style, `/<bucket>/<key>`, which the emulators of S3 serve for any host.

LocalStack names its own resources under `localhost.localstack.cloud:4566`, as the URL of an SQS queue, which a client
calls whatever endpoint it was given. The internet resolves that name to the loopback, where the host of the emulator
publishes the AWS router and a LocalStack Lambda finds LocalStack; a task the ECS agent runs asks the DNS of the
emulator, which answers it with the Moto container, where this plane relays it to the AWS router as well.
"""

import re

from dataplane.http import HttpExchange, HttpRequestHead


class AwsEndpoints:
    """Relays the requests to the public endpoints of the AWS APIs to the AWS router of the emulator."""

    DOMAIN = ".amazonaws.com"
    LOCALSTACK_DOMAIN = "localhost.localstack.cloud"
    OTHER_PLANES = (".elb.amazonaws.com", ".execute-api.")
    S3_VIRTUAL_HOST = re.compile(r"^(?P<bucket>[a-z0-9][a-z0-9.-]*)\.s3[.-](?:[a-z0-9-]+\.)?amazonaws\.com$")
    PORTS = (80, 443, 4566)

    def __init__(self, router):
        """Takes the address of the AWS router, `http://<host>:<port>`."""
        address = router.removeprefix("http://").rstrip("/")
        host, _, port = address.partition(":")
        self.router = (host, int(port or 80))

    def owns(self, name):
        """Tells whether a name is the endpoint of an AWS API that no other data plane serves, or a LocalStack name."""
        name = (name or "").lower().rstrip(".")
        if name == self.LOCALSTACK_DOMAIN or name.endswith("." + self.LOCALSTACK_DOMAIN):
            return True
        return name.endswith(self.DOMAIN) and not any(part in name for part in self.OTHER_PLANES)

    def serves(self, host):
        """Tells whether a request to a host is one this plane relays."""
        return self.owns(host)

    def ports(self):
        """Returns the ports of the AWS endpoints, HTTPS and HTTP, and the LocalStack port."""
        return set(self.PORTS)

    def path_style(self, request):
        """Returns a virtual-hosted S3 request in path style, or the request as it came."""
        match = self.S3_VIRTUAL_HOST.match(request.host)
        if match is None:
            return request
        target = f"/{match.group('bucket')}{request.target if request.target.startswith('/') else '/' + request.target}"
        return HttpRequestHead(request.method, target, request.version, request.headers)

    def answer(self, connection, request, rest, source, port, secure):
        """Relays one request to the AWS router and the exchange until either side closes."""
        try:
            upstream = HttpExchange.connect(*self.router)
        except OSError:
            return HttpExchange.respond(connection, 502, "text/plain", "The AWS router of the emulator is down.\n")
        try:
            upstream.sendall(self.path_style(request).encode([]) + rest)
            HttpExchange.splice(connection, upstream)
        finally:
            upstream.close()
